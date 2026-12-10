import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { origin, pages, products } from '../site-src/routes.mjs';

const require = process.env.SITE_TOOLING
  ? createRequire(resolve(process.env.SITE_TOOLING, 'package.json'))
  : createRequire(import.meta.url);
const { parse } = require('parse5');
const out = resolve(process.argv[2]);
const get = (node, key) => node.attrs?.find(attr => attr.name === key)?.value;
function* walk(node) {
  yield node;
  for (const child of node.childNodes || []) yield* walk(child);
}
const sourceOf = node => (node.childNodes || []).map(child => child.value || '').join('');
const fileFor = path => join(out, decodeURIComponent(path) + (path.endsWith('/') ? 'index.html' : ''));
const inventory = new Map(pages.flatMap(page => Object.entries(page.paths).map(([lang, path]) => [path, { page, lang }])));
const errors = [];
const documents = new Map();
const titles = new Set();
const descriptions = new Set();
const seenImages = new Set();
const productRoutes = [];
const check = (condition, label) => { if (!condition) errors.push(label); };
const allowHashless = new Set(['#']);

for (const [path, { page, lang }] of inventory) {
  const html = await readFile(fileFor(path), 'utf8');
  const parserErrors = [];
  const document = parse(html, { onParseError: error => parserErrors.push(error.code + ':' + error.startLine), scriptingEnabled: false });
  check(parserErrors.length === 0, path + ' HTML parser errors: ' + parserErrors.join(', '));
  const nodes = [...walk(document)];
  const tag = name => nodes.filter(node => node.tagName === name);
  const headers = tag('header').filter(node => (get(node, 'class') || '').split(' ').includes('site-header--studio'));
  check(headers.length === 1, path + ' shared site navigation');
  if (headers.length === 1) {
    const destinations = [...walk(headers[0])].filter(node => node.tagName === 'a').map(node => get(node, 'href'));
    const home = lang === 'it' ? '/it/' : '/';
    for (const target of [home, home + '#instrument-tour', home + 'products.html', 'https://store.montronedsp.com/',
      ...products.map(product => home + 'products/' + product.slug + '/'), '/privacy.html', '/security.html']) {
      check(destinations.includes(target), path + ' missing navigation link ' + target);
    }
  }
  const metas = name => tag('meta').filter(node => get(node, 'name') === name || get(node, 'property') === name)
    .map(node => get(node, 'content'));
  const documentTitles = tag('title').filter(node => node.parentNode.tagName === 'head');
  const [title] = documentTitles.map(sourceOf);
  const [description] = metas('description');
  const canonical = origin + path;
  const links = tag('link');
  const canonicals = links.filter(node => get(node, 'rel') === 'canonical').map(node => get(node, 'href'));
  check(get(tag('html')[0], 'lang') === lang, path + ' document language');
  check(documentTitles.length === 1 && title && !titles.has(title), path + ' lacks a unique title');
  check(metas('description').length === 1 && description && !descriptions.has(description), path + ' lacks a unique description');
  titles.add(title);
  descriptions.add(description);
  check(canonicals.length === 1 && canonicals[0] === canonical, path + ' canonical mismatch');
  check(metas('robots').length === 1 && /(?:^|,)noindex(?:,|$)/.test(metas('robots')[0]) === Boolean(page.noindex),
    path + ' robots mismatch');
  for (const [key, expected] of [['og:url', canonical], ['og:site_name', 'MontroneDSP'], ['og:title', title],
    ['twitter:title', title], ['og:description', description], ['twitter:description', description]]) {
    check(metas(key).length === 1 && metas(key)[0] === expected, path + ' inconsistent ' + key);
  }
  const image = metas('og:image')[0];
  check(image?.startsWith(origin + '/') && existsSync(fileFor(new URL(image).pathname)) &&
    image === metas('twitter:image')[0] && metas('og:image:alt')[0] &&
    metas('og:image:alt')[0] === metas('twitter:image:alt')[0], path + ' sharing image mismatch');

  const alternates = links.filter(node => get(node, 'hreflang') !== undefined);
  const variants = page.paths.it ? Object.entries({ ...page.paths, 'x-default': page.paths.en }) : [];
  check(alternates.length === variants.length && variants.every(([code, variant]) => alternates.some(
    node => get(node, 'hreflang') === code && get(node, 'href') === origin + variant && inventory.get(variant)?.page === page)),
    path + ' invalid or nonreciprocal language alternates');

  const entities = tag('script').filter(node => get(node, 'type') === 'application/ld+json').flatMap(node => {
    try {
      const ld = JSON.parse(sourceOf(node));
      check(ld['@context'] === 'https://schema.org', path + ' JSON-LD context');
      return ld['@graph'] || [ld];
    } catch (error) {
      errors.push(path + ' invalid JSON-LD: ' + error.message);
      return [];
    }
  });
  const a = tag('a');
  const iframe = tag('iframe');
  const ids = new Set();
  for (const node of nodes) {
    const id = get(node, 'id');
    if (!id) continue;
    check(!ids.has(id), path + ' duplicate ID #' + id);
    ids.add(id);
  }
  for (const node of tag('img')) {
    check(get(node, 'alt') !== undefined, path + ' missing alt for ' + get(node, 'src'));
  }
  if (page.product) {
    productRoutes.push(path);
    const product = page.product;
    check(tag('h1').length === 1 && tag('main').length === 1, path + ' product heading or main landmark');
    check(nodes.filter(node => get(node, 'data-hero-panel') !== undefined).map(node => get(node, 'data-hero-panel')).join() === product.key,
      path + ' unexpected product hero');
    check(nodes.filter(node => get(node, 'data-product-only') !== undefined).map(node => get(node, 'data-product-only')).join() === product.key,
      path + ' unexpected product story');
    const app = entities.filter(entity => entity['@type'] === 'SoftwareApplication');
    check(app.length === 1 && app[0].name === product.name && app[0].url === canonical &&
      app[0].softwareVersion === product.version && app[0].inLanguage === lang && app[0].description === description,
      path + ' inconsistent software entity');
    check(!app[0]?.review && !app[0]?.aggregateRating, path + ' unexpected review markup');
    check(!['early-access', 'development'].includes(product.status) || !app[0]?.offers, path + ' preview has a release offer');
    if (product.status !== 'released') check(Boolean(app[0]?.creativeWorkStatus), path + ' missing preview status');
    check(nodes.some(node => get(node, 'class') === 'product-breadcrumb'), path + ' missing visible breadcrumb');
    if (product.price) check(app[0]?.offers?.some(offer => offer.price === product.price && offer.url === product.purchase), path + ' price mismatch');
    check(entities.some(entity => entity['@type'] === 'BreadcrumbList' && entity.itemListElement.at(-1).item === canonical),
      path + ' product breadcrumbs');
    check(!seenImages.has(lang + image), path + ' reused another product’s social image');
    seenImages.add(lang + image);
    check(iframe.length === 1 && get(iframe[0], 'title') && get(iframe[0], 'loading') === 'lazy' &&
      get(iframe[0], 'src')?.startsWith('https://w.soundcloud.com/player/'), path + ' SoundCloud iframe');
    if (product.playlist) check(a.some(node => get(node, 'href') === (product.listen || product.playlist)) &&
      decodeURIComponent(get(iframe[0], 'src') || '').includes(product.playlist), path + ' historical playlist mismatch');
    if (product.purchase) check(a.some(node => get(node, 'href') === product.purchase &&
      get(node, 'data-gumroad-overlay-checkout') === 'true') &&
      tag('script').some(node => get(node, 'src') === 'https://gumroad.com/js/gumroad.js'), path + ' checkout integration mismatch');
    else check(!tag('script').some(node => get(node, 'src')?.includes('gumroad.com')), path + ' unnecessary Gumroad request');
    const captures = nodes.map(node => get(node, 'data-laya-capture-slot')).filter(Boolean);
    check(captures.join() === (product.captures || []).join(), path + ' LAYA screenshot slots');
    const photos = tag('img').filter(node => get(node, 'fetchpriority') === 'high');
    check(photos.length === (product.screenshot ? 1 : 0), path + ' high-priority screenshot count');
    check(photos.every(node => get(node, 'srcset') && get(node, 'sizes') && Number(get(node, 'width')) > 0 &&
      Number(get(node, 'height')) > 0), path + ' hero responsive image dimensions');
    check(!title.includes('Martello') && !description.includes('Martello'), path + ' stale public name');
    if (lang === 'it') check(!html.includes('Open playlist on SoundCloud') && !html.includes('In development'),
      path + ' stale English product copy');
  }
  if (page.source === 'index.html') {
    const tour = nodes.find(node => get(node, 'id') === 'instrument-tour');
    check(Boolean(tour), path + ' missing Instrument Tour');
    if (tour) {
      const items = [...walk(tour)];
      const player = items.find(node => node.tagName === 'iframe');
      check(Boolean(player && get(player, 'loading') === 'lazy' && get(player, 'title') &&
        get(player, 'src')?.startsWith('https://w.soundcloud.com/player/') &&
        new URL(get(player, 'src')).searchParams.get('url') === 'https://soundcloud.com/montronedsp/sets/instruments-tour' &&
        new URL(get(player, 'src')).searchParams.get('auto_play') === 'false'), path + ' Instrument Tour player mismatch');
      check(items.some(node => get(node, 'href') === 'https://store.montronedsp.com/'), path + ' missing Instrument Tour store CTA');
      check(items.some(node => get(node, 'href') === 'https://soundcloud.com/montronedsp/sets/instruments-tour'), path + ' missing playlist fallback');
    }
  }
  if (page.source === 'products.html') {
    check(tag('h1').length === 1 && iframe.length === 0 && !html.includes('data-hero-panel='), path + ' not an independent catalogue');
    const main = tag('main')[0];
    const cards = new Set([...walk(main)].map(node => get(node, 'data-route-product')).filter(Boolean));
    check(cards.size === 5, path + ' catalogue does not link all products');
  }
  documents.set(path, { nodes, ids });
}

for (const [path, { nodes, ids }] of documents) {
  for (const node of nodes) {
    const references = ['href', 'src', 'poster', 'data-license-src'].map(attr => get(node, attr)).filter(Boolean);
    const srcset = get(node, 'srcset');
    if (srcset && !srcset.startsWith('data:')) references.push(...srcset.split(',').map(candidate => candidate.trim().split(/\s+/)[0]));
    for (const reference of references) {
      if (allowHashless.has(reference)) continue;
      const link = new URL(reference, origin + path);
      if (link.origin !== origin) continue;
      const target = link.pathname;
      check(existsSync(fileFor(target)), path + ' broken local reference ' + reference);
      if (link.hash) {
        const targetIds = target === path ? ids : documents.get(target)?.ids;
        if (targetIds) check(targetIds.has(decodeURIComponent(link.hash.slice(1))), path + ' missing anchor ' + reference);
      }
    }
    for (const attr of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for']) {
      const keys = (get(node, attr) || '').split(/\s+/).filter(Boolean);
      check(keys.every(key => ids.has(key)), path + ' invalid ' + attr + ' target: ' + keys.join(', '));
    }
  }
}

const siteMap = await readFile(join(out, 'sitemap.xml'), 'utf8');
const xml = spawnSync('python3', ['-B', '-c', [
  'from xml.etree import ElementTree as ET',
  'import json, sys',
  'tree = ET.parse(sys.stdin)',
  'ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"',
  'assert tree.getroot().tag == ns + "urlset"',
  'print(json.dumps([(u.findtext(ns+"loc"), u.findtext(ns+"lastmod")) for u in tree.getroot()]))',
].join('\n')], { input: siteMap, encoding: 'utf8' });
assert.equal(xml.status, 0, xml.stderr);
const sitemapEntries = JSON.parse(xml.stdout);
const sitemapPaths = sitemapEntries.map(([url]) => url);
check(sitemapEntries.every(([url, date]) => {
  const page = inventory.get(new URL(url).pathname)?.page;
  return (page?.lastmod || null) === date && (!date || /^\d{4}-\d{2}-\d{2}$/.test(date));
}), 'Sitemap lastmod must match the verified date in the route registry');
const configuredDomain = (await readFile(join(out, 'CNAME'), 'utf8')).trim();
check(configuredDomain === new URL(origin).hostname, 'GitHub Pages CNAME mismatch');
const alias = parse(await readFile(fileFor('/products/martello/'), 'utf8'));
const aliasNodes = [...walk(alias)];
check(aliasNodes.filter(node => get(node, 'rel') === 'canonical').map(node => get(node, 'href')).join() ===
  origin + '/products/mx2/' && aliasNodes.some(node => node.tagName === 'a' && get(node, 'href') === '/products/mx2/'),
  'Martello alias must point to MX2 in HTML');
const eligible = [...inventory].filter(([, { page }]) => !page.noindex).map(([path]) => origin + path);
check(new Set(sitemapPaths).size === sitemapPaths.length && sitemapPaths.length === eligible.length &&
  eligible.every(url => sitemapPaths.includes(url)), 'Ineligible, missing, or duplicate sitemap URLs');
const robots = await readFile(join(out, 'robots.txt'), 'utf8');
check(/^Sitemap: https:\/\/www\.montronedsp\.com\/sitemap\.xml$/m.test(robots), 'robots.txt sitemap pointer');
const blocked = [...robots.matchAll(/^Disallow:\s*(\S+)/gm)].map(match => match[1]);
check(blocked.every(rule => ![...inventory.keys(), '/assets/', '/style.css'].some(path => path.startsWith(rule))),
  'robots.txt blocks a public document or its assets');
const extras = (await readdir(out, { recursive: true })).filter(file => file.endsWith('.html')).map(file => '/' + file.replace(/(^|\/)index\.html$/, '$1'))
  .filter(path => !inventory.has(path));
check(extras.join() === '/products/martello/', 'Unexpected generated HTML routes: ' + extras.join(', '));
if (errors.length) assert.fail(errors.join('\n'));
console.log('SEO structure passed for ' + inventory.size + ' pages, ' + productRoutes.length + ' product versions, and ' + sitemapPaths.length + ' sitemap entries.');
