import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';
import { origin, products } from '../site-src/routes.mjs';

const require = process.env.SITE_TOOLING
  ? createRequire(resolve(process.env.SITE_TOOLING, 'package.json'))
  : createRequire(import.meta.url);
const { chromium } = require('playwright');
const output = resolve(process.argv[2]);
const mime = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}));

const server = createServer(async (request, response) => {
  try {
    let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (path === '/alsconverter') path += '.html'; // GitHub Pages serves this established .html alias.
    let file = resolve(output, '.' + path);
    if (!file.startsWith(output + sep) && file !== output) throw new Error('Bad path');
    if ((await stat(file)).isDirectory()) {
      if (!path.endsWith('/')) {
        response.writeHead(308, { Location: path + '/' }).end();
        return;
      }
      file = resolve(file, 'index.html');
    }
    const size = (await stat(file)).size;
    response.writeHead(200, {
      'Content-Type': mime.get(extname(file)) || 'application/octet-stream',
      'Content-Length': size,
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch();
const localFailures = new Set();
const pageErrors = new Set();
const viewports = [
  ['desktop', { width: 1440, height: 1000 }],
  ['tablet', { width: 820, height: 1180 }],
  ['mobile', { width: 390, height: 844 }],
];
const productPath = (product, lang = 'en') => (lang === 'it' ? '/it' : '') + '/products/' + product.slug + '/';
const find = key => products.find(product => product.key === key);

async function newContext(options = {}) {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === base) return route.continue();
    if (url.hostname === 'w.soundcloud.com' && url.pathname === '/player/') {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>SoundCloud test player</title><p id="player">Playlist ready</p>' });
    }
    if (url.href === 'https://gumroad.com/js/gumroad.js') {
      return route.fulfill({ contentType: 'text/javascript', body: 'window.checkoutScriptLoaded = true;' });
    }
    if (url.hostname === 'api.github.com' && url.pathname.endsWith('/SWARAXT/releases/latest')) {
      return route.fulfill({ json: { assets: [] } });
    }
    if (url.hostname.endsWith('sonarcloud.io') || url.hostname === 'bestpractices.coreinfrastructure.org') {
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="20"/>' });
    }
    return route.abort();
  });
  context.on('page', page => {
    page.on('pageerror', error => pageErrors.add(page.url() + ': ' + error.message));
    page.on('response', response => {
      if (response.url().startsWith(base) && response.status() >= 400) localFailures.add(response.url());
    });
    page.on('requestfailed', request => {
      const reason = request.failure()?.errorText;
      if (request.url().startsWith(base) && reason !== 'net::ERR_ABORTED') localFailures.add(request.url() + ' (' + reason + ')');
    });
    page.on('console', message => {
      if (message.type() === 'error' && message.location().url?.startsWith(base) &&
          !message.text().includes('ERR_BLOCKED_BY_CLIENT')) pageErrors.add(message.text());
    });
  });
  return context;
}

async function assertProduct(page, path, product, lang) {
  assert.equal(new URL(page.url()).pathname, path);
  assert.equal(await page.locator('html').getAttribute('lang'), lang);
  assert.equal(await page.locator('html').getAttribute('data-product'), product.key);
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), origin + path);
  assert.equal(await page.title(), product[lang].title);
  assert.equal(await page.locator('meta[name=description]').getAttribute('content'), product[lang].description);
  assert.equal(await page.locator('h1').count(), 1);
  assert.equal(await page.locator('h1').isVisible(), true);
  assert.equal(await page.locator('main .hero-punchline').isVisible(), true);
  assert.equal(await page.locator('[data-soundcloud-player]').count(), 1);
  assert.equal(await page.locator('[data-soundcloud-player]').evaluate(node => node.getBoundingClientRect().height), 280);
  assert.ok(await page.locator('iframe.soundcloud-embed').count() <= 1);
  assert.equal(await page.locator('.studio-product-options [aria-current=page]').count(), 2);
  assert.equal(await page.locator('main [data-product-only]').count(), 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true,
    path + ' overflows the viewport');
}

async function navigateSelector(page, viewport, product) {
  if (viewport.width <= 1240) {
    const menuButton = page.locator('[data-site-menu-toggle]');
    await menuButton.focus();
    await page.keyboard.press('Enter');
    assert.equal(await menuButton.getAttribute('aria-expanded'), 'true');
    const selector = page.locator('.studio-product-selector--mobile > summary');
    await selector.focus();
    await page.keyboard.press('Enter');
    assert.equal(await selector.locator('..').getAttribute('open'), '');
    await page.keyboard.press('Escape');
    assert.equal(await selector.locator('..').getAttribute('open'), null);
    await page.keyboard.press('Enter');
    const link = page.locator('.studio-product-selector--mobile [data-route-product=' + product.key + ']');
    await link.focus();
    await page.keyboard.press('Enter');
  } else {
    const selector = page.locator('.header-inner > .studio-product-selector > summary');
    await selector.focus();
    await page.keyboard.press('Enter');
    const link = selector.locator('..').locator('[data-route-product=' + product.key + ']');
    await link.focus();
    await page.keyboard.press('Enter');
  }
}

try {
  // Compare the computed footer styles across the homepage and matching product pages.
  for (const [label, viewport] of viewports) {
    const context = await newContext({ viewport });
    const page = await context.newPage();
    const snapshot = () => page.evaluate(() => {
      const fields = {
        '.social-section': ['backgroundColor', 'borderTopColor', 'borderTopWidth', 'boxShadow', 'paddingTop', 'paddingBottom'],
        '.social-title': ['color', 'fontFamily', 'fontSize', 'fontWeight', 'letterSpacing'],
        '.social-link': ['backgroundColor', 'backgroundImage', 'borderTopColor', 'borderTopWidth', 'borderRadius', 'boxShadow', 'width', 'height'],
        '.social-icon': ['width', 'height', 'filter'],
        '.site-footer': ['backgroundColor', 'borderTopColor', 'borderTopWidth', 'boxShadow', 'paddingTop', 'paddingBottom', 'marginTop'],
        '.footer-copy': ['color', 'fontFamily', 'fontSize', 'fontWeight'],
        '.footer-inner': ['flexDirection', 'gap', 'alignItems', 'justifyContent'],
      };
      return Object.fromEntries(Object.entries(fields).map(([selector, properties]) => {
        const style = getComputedStyle(document.querySelector(selector));
        return [selector, Object.fromEntries(properties.map(property => [property, style[property]]))];
      }));
    });
    for (const lang of ['en', 'it']) {
      await page.goto(base + (lang === 'it' ? '/it/' : '/'));
      const reference = await snapshot();
      for (const key of ['laya', 'swara', 'martello']) {
        await page.goto(base + productPath(find(key), lang));
        assert.deepEqual(await snapshot(), reference, 'Homepage footer mismatch: ' + key + ' ' + label + ' ' + lang);
      }
    }
    await context.close();
  }
  let directCount = 0;
  for (const [label, viewport] of viewports) {
    for (const js of [true, false]) {
      const context = await newContext({ viewport, javaScriptEnabled: js, locale: 'it-IT' });
      const page = await context.newPage();
      for (const lang of ['en', 'it']) {
        for (const product of products) {
          const path = productPath(product, lang);
          const response = await page.goto(base + path, { waitUntil: 'load' });
          assert.equal(response.status(), 200);
          await assertProduct(page, path, product, lang);
          assert.equal((await page.reload()).status(), 200);
          assert.equal(await page.locator('main h1').isVisible(), true);
          if (!js) assert.equal(await page.locator('iframe.soundcloud-embed').count(), 1);
          if (!js && viewport.width <= 768) {
            assert.equal(await page.locator('.site-header noscript a[href$="products.html"]').isVisible(), true);
          }
          if (js && label === 'mobile') {
            if (product.key === 'laya') assert.equal(await page.locator('[data-laya-capture-slot]').count(), 7);
            const player = page.locator('[data-soundcloud-player]');
            const bounds = await player.boundingBox();
            if (bounds.y > viewport.height + 100) assert.equal(await page.locator('iframe.soundcloud-embed').count(), 0);
            await player.scrollIntoViewIfNeeded();
            await page.frameLocator('iframe.soundcloud-embed').locator('#player').waitFor();
          }
          directCount++;
        }
      }
      if (js) {
        const mx2 = find('martello');
        const laya = find('laya');
        await page.goto(base + productPath(mx2, 'it'));
        await navigateSelector(page, viewport, laya);
        await page.waitForURL(base + productPath(laya, 'it'));
        await page.goBack();
        await assertProduct(page, productPath(mx2, 'it'), mx2, 'it');
        await page.goForward();
        await assertProduct(page, productPath(laya, 'it'), laya, 'it');
      }
      await context.close();
    }
  }

  const context = await newContext({ viewport: viewports[2][1], hasTouch: true, isMobile: true });
  const page = await context.newPage();
  for (const old of ['/', '/products.html']) {
    for (const product of products) {
      const search = '?lang=it_IT&utm_source=qualification&campaign=summer';
      await page.goto(base + old + search + '#' + product.key);
      await page.waitForURL(base + productPath(product, 'it') + '?utm_source=qualification&campaign=summer');
    }
  }
  await page.goto(base + '/products/martello/?utm_source=manual#mx2-listen');
  await page.waitForURL(base + '/products/mx2/?utm_source=manual#mx2-listen');
  await page.goto(base + '/products.html?lang=it&ref=archive#swara-downloads');
  await page.waitForURL(base + '/it/products/swara-xt/?ref=archive#swara-downloads');
  await page.goto(base + '/?lang=it&ref=archive#instruments');
  await page.waitForURL(base + '/it/?ref=archive#instruments');
  await page.goto(base + '/products/mx2/?lang=de&utm_medium=test');
  await page.waitForURL(base + '/products/mx2/?utm_medium=test');
  await page.goto(base + '/products/mx2/?utm_source=switch#mx2-listen');
  assert.equal(await page.evaluate(() => window.checkoutScriptLoaded), true);
  await page.locator('.site-lang-select').selectOption('it');
  await page.waitForURL(base + '/it/products/mx2/?utm_source=switch#mx2-listen');
  await page.goto(base + '/about.html');
  assert.equal(await page.locator('.home-brand').getAttribute('href'), '/it/');
  await page.goto(base + '/it/products/mx2/');
  const wheel = page.locator('#product-wheel-trigger');
  await wheel.focus();
  await page.keyboard.press('Enter');
  assert.equal(await wheel.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest('.product-wheel-stage'))), true);
  await page.keyboard.press('Escape');
  assert.equal(await wheel.getAttribute('aria-expanded'), 'false');
  assert.equal(await wheel.evaluate(node => node === document.activeElement), true);
  await wheel.tap();
  await page.locator('.product-wheel-segment[data-product=laya]').tap();
  await page.waitForURL(base + '/it/products/laya/');

  await page.goto(base + '/products/mx2/');
  const skinTabs = page.locator('[data-martello-skins] [role=tab]');
  assert.equal(await skinTabs.count(), 2);
  await skinTabs.first().focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await skinTabs.last().getAttribute('aria-selected'), 'true');

  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 96000,
  });
  await page.goto(base + '/products/swara-xt/#swara-downloads', { timeout: 45000 });
  assert.equal(await page.locator('main h1').isVisible(), true);
  const links = page.locator('[data-swara-free-download]');
  assert.equal(await links.first().getAttribute('aria-disabled'), 'true');
  await page.locator('[data-swara-license-accept]').check();
  assert.equal(await links.first().getAttribute('aria-disabled'), null);
  assert.match(await links.first().getAttribute('href'), /^https:\/\/github\.com\/montronedsp\/SWARAXT\/releases\/download\//);
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
  });
  await page.goto(base + '/martello-manual-it.html');
  await page.evaluate(() => { window.print = () => { window.manualPrintInvoked = true; }; });
  await page.locator('[data-print-manual]').click();
  assert.equal(await page.evaluate(() => window.manualPrintInvoked), true);
  for (const path of ['/alsconverter', '/alsconverter.html']) {
    assert.equal((await page.goto(base + path)).status(), 200);
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), origin + '/alsconverter.html');
    assert.equal(await page.locator('main h1').isVisible(), true);
  }
  await context.close();
  assert.deepEqual([...localFailures], [], 'Local requests failed');
  assert.deepEqual([...pageErrors], [], 'Browser errors');
  console.log('Chromium passed ' + directCount + ' product viewport/language/JS cases plus refresh, selectors, history, legacy URLs, slow network, third-party embedding, and manual print.');
} finally {
  await browser.close();
  server.close();
}
