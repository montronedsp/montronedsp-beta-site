import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scoreFormats, signalScore, resonancePrint, voices } from '../site-src/signal-score.mjs';
import { origin, pages, products, stableYear } from '../site-src/routes.mjs';

const require = process.env.SITE_TOOLING
  ? createRequire(resolve(process.env.SITE_TOOLING, 'package.json'))
  : createRequire(import.meta.url);
const { parse, parseFragment, serialize, serializeOuter } = require('parse5');
const root = fileURLToPath(new URL('../', import.meta.url));
const dest = resolve(process.argv[2] || root);
const insideSource = relative(root, dest);
if (!process.argv[2] || !(insideSource === '..' || insideSource.startsWith('..' + sep))) {
  throw new Error('Provide a fresh output directory outside the source checkout');
}
await mkdir(dest, { recursive: true });
if ((await readdir(dest)).length) throw new Error('Output directory must be empty');

const read = path => readFile(join(root, path), 'utf8');
const catalogs = Object.fromEntries(await Promise.all(['en', 'it'].map(async lang =>
  [lang, JSON.parse((await read('locales/' + lang + '.json')).replace(/^\uFEFF/, ''))]
)));
const get = (node, name) => node?.attrs?.find(attr => attr.name === name)?.value;
function set(node, name, value) {
  const attr = node.attrs.find(item => item.name === name);
  if (attr) attr.value = value;
  else node.attrs.push({ name, value });
}
const removeAttr = (node, name) => { node.attrs = node.attrs.filter(attr => attr.name !== name); };
const children = node => node.childNodes || [];
function* walk(node) {
  yield node;
  for (const child of children(node)) yield* walk(child);
}
const first = (node, test) => [...walk(node)].find(test);
const byTag = tag => node => node.tagName === tag;
const byClass = name => node => (get(node, 'class') || '').split(/\s+/).includes(name);
const byId = id => node => get(node, 'id') === id;
const textOf = node => [...walk(node)].filter(item => item.nodeName === '#text').map(item => item.value).join('');
function drop(node) {
  const siblings = node.parentNode.childNodes;
  siblings.splice(siblings.indexOf(node), 1);
}
function insert(parent, markup, index = children(parent).length) {
  const nodes = parseFragment(markup).childNodes;
  for (const node of nodes) node.parentNode = parent;
  parent.childNodes.splice(index, 0, ...nodes);
}
function content(node, value, html = false) {
  node.childNodes = [];
  if (html) insert(node, value);
  else node.childNodes.push({ nodeName: '#text', value, parentNode: node });
}
const esc = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');

const home = parse(await read('index.html'));
const sharedHeader = serializeOuter(first(home, byTag('header')));
const sharedSocial = serializeOuter(first(home, byClass('social-section')));
const sharedFooter = serializeOuter(first(home, byTag('footer')));
const sharedFooterStyles = serializeOuter(first(home, node => get(node, 'href')?.startsWith('/assets/home-laya-chrome.css')));
const productTemplate = await read('site-src/product-page.html');
const wheelTemplate = await read('site-src/product-wheel.html');
const presentations = Object.fromEntries(await Promise.all(products.map(async product =>
  [product.key, await read('site-src/products/' + product.slug + '.html')]
)));

const productPaths = Object.fromEntries(pages.filter(page => page.product).map(page => [page.product.key, page.paths.en]));
const fragmentMap = Object.fromEntries(products.map(product => [product.key, productPaths[product.key]]));
for (const product of products) {
  for (const node of walk(parseFragment(presentations[product.key]))) {
    const id = get(node, 'id');
    if (id && !Object.hasOwn(fragmentMap, id)) fragmentMap[id] = productPaths[product.key] + '#' + id;
  }
}
fragmentMap.mx2 = productPaths.martello;
fragmentMap['swara-xt'] = productPaths.swara;
fragmentMap['aura-shimmer'] = productPaths.aurashimmer;

const canonicalByPath = new Map();
for (const page of pages) {
  for (const path of Object.values(page.paths)) {
    canonicalByPath.set(path, page);
    if (path.endsWith('/')) canonicalByPath.set(path + 'index.html', page);
  }
  for (const alias of page.aliases || []) canonicalByPath.set(alias, page);
}
const translations = Object.fromEntries(pages.filter(page => page.paths.it).map(page => [page.paths.en, page.paths.it]));

function localize(document, lang) {
  const catalog = catalogs[lang];
  for (const node of [...walk(document)]) {
    if (!node.attrs) continue;
    for (const [source, target] of [
      ['data-i18n', null], ['data-i18n-aria', 'aria-label'], ['data-i18n-alt', 'alt'],
      ['data-i18n-title', 'title'], ['data-i18n-placeholder', 'placeholder'],
    ]) {
      const key = get(node, source);
      if (!key) continue;
      const translated = key.split('.').reduce((value, part) => value?.[part], catalog);
      if (lang === 'it' && typeof translated !== 'string') throw new Error('Missing Italian copy for ' + key);
      if (lang === 'it' && target) set(node, target, translated.replaceAll('{year}', stableYear));
      else if (lang === 'it') content(node, translated.replaceAll('{year}', stableYear), get(node, 'data-i18n-html') !== undefined);
      removeAttr(node, source);
    }
    removeAttr(node, 'data-i18n-html');
    if (byClass('skip-link')(node) && lang === 'it') content(node, 'Salta al contenuto');
    if (byClass('footer-copy')(node)) content(node, textOf(node).replaceAll('{year}', stableYear));
    if (get(node, 'data-i18n-manual') !== undefined) {
      set(node, 'href', lang === 'it' ? '/martello-manual-it.html' : '/martello-manual.html');
      removeAttr(node, 'data-i18n-manual');
    }
    removeAttr(node, 'data-i18n-swara-manual');
  }
}

function normalizeLinks(document, lang, currentPath) {
  for (const node of walk(document)) {
    if (node.tagName === 'a' && get(node, 'href') === '#' && get(node, 'data-swara-free-download') !== undefined) continue;
    for (const attr of ['href', 'src', 'poster', 'data-license-src']) {
      const value = get(node, attr);
      if (!value || /^(#|data:|mailto:|tel:|blob:)/i.test(value)) continue;
      const url = new URL(value, origin + '/');
      if (!['montronedsp.com', 'www.montronedsp.com'].includes(url.hostname)) continue;
      if (attr === 'href' && node.tagName === 'a') {
        const fragmentDestination = url.hash && fragmentMap[url.hash.slice(1)];
        if ((url.pathname === '/products.html' || url.pathname === '/') && fragmentDestination) {
          const [path, fragment] = fragmentDestination.split('#');
          const product = pages.find(page => page.product && page.paths.en === path);
          url.pathname = product.paths[lang];
          url.hash = fragment || '';
        }
        const target = canonicalByPath.get(url.pathname);
        if (target) {
          if (target.italianSource && url.pathname === target.paths.it) {
            // The source explicitly linked the historical Italian manual.
          } else {
            url.pathname = target.paths[lang] || target.paths.en;
          }
          if (target.product) {
            set(node, 'data-route-product', target.product.key);
            if (url.pathname === currentPath && byClass('studio-product-options')(node.parentNode)) {
              set(node, 'aria-current', 'page');
            }
          }
        }
      }
      if (attr === 'href' && node.tagName === 'link') {
        if (url.pathname === '/assets/studio-header.css') url.search = '?v=studio-historical-1';
        if (url.pathname === '/style.css') url.search = '?v=seo-latin-1';
        if (url.pathname === '/montronedsp-fonts.css') url.search = '?v=seo-latin-1';
      }
      set(node, attr, url.pathname + url.search + url.hash);
    }
    if (get(node, 'src')?.startsWith('/assets/site-navigation.js')) set(node, 'src', '/assets/site-navigation.js?v=editionNav2');
    const srcset = get(node, 'srcset');
    if (srcset && !srcset.startsWith('data:')) {
      set(node, 'srcset', srcset.split(',').map(candidate => {
        const [path, descriptor] = candidate.trim().split(/\s+/);
        const url = new URL(path, origin + '/');
        return [url.origin === origin ? url.pathname + url.search : path, descriptor].filter(Boolean).join(' ');
      }).join(', '));
    }
  }
}

const orgId = origin + '/#organization';
const websiteId = origin + '/#website';
const siteGraph = [
  { '@type': 'Organization', '@id': orgId, name: 'MontroneDSP', url: origin + '/',
    logo: origin + '/assets/montronedsp-logo.svg',
    sameAs: ['https://www.instagram.com/montronedsp/', 'https://soundcloud.com/montronedsp'] },
  { '@type': 'WebSite', '@id': websiteId, name: 'MontroneDSP', url: origin + '/',
    inLanguage: ['en', 'it'], publisher: { '@id': orgId } },
];

function productCrumbs(product, lang) {
  const italian = lang === 'it';
  return [
    ['MontroneDSP', italian ? '/it/' : '/'],
    [italian ? 'Strumenti ed effetti' : 'Instruments & effects', italian ? '/it/products.html' : '/products.html'],
    [product.name, (italian ? '/it' : '') + '/products/' + product.slug + '/'],
  ];
}

function application(product, page, lang, canonical, description) {
  const systems = product.systems && Object.keys(product.systems);
  const formats = product.formats || (systems && [...new Set(Object.values(product.systems).flat())]);
  const status = {
    development: { en: 'In development', it: 'In sviluppo' },
    'early-access': { en: 'Early access', it: 'Accesso anticipato' },
  }[product.status];
  const manual = product.manual?.[lang] || product.manual?.en;
  const offers = [];
  if (product.price && product.purchase) {
    offers.push({ '@type': 'Offer', url: product.purchase, price: product.price, priceCurrency: 'EUR' });
  }
  if (product.freeRelease) {
    const label = lang === 'it' ? 'Versioni gratuite per Windows e Linux' : 'Free Windows and Linux builds';
    offers.push({ '@type': 'Offer', name: product.freeVersion ? label + ' ' + product.freeVersion : label,
      url: product.freeRelease, price: 0 });
  }
  return {
    '@type': 'SoftwareApplication', '@id': origin + page.paths.en + '#software',
    name: product.name, applicationCategory: 'MultimediaApplication', applicationSubCategory: product.terms[lang],
    url: canonical, description, inLanguage: lang, publisher: { '@id': orgId },
    ...(product.version && { softwareVersion: product.version }),
    ...(status && { creativeWorkStatus: status[lang] }),
    ...(manual && { softwareHelp: { '@type': 'CreativeWork', url: origin + manual } }),
    ...(systems && { operatingSystem: systems.join(', ') }),
    ...(formats && { featureList: formats }),
    ...(product.screenshot && { screenshot: { '@type': 'ImageObject', contentUrl: origin + product.screenshot,
      caption: product[lang].imageAlt } }),
    ...(product.code && { subjectOf: { '@type': 'SoftwareSourceCode', codeRepository: product.code, license: product.license } }),
    ...(product.purchase && !product.price && { potentialAction: {
      '@type': 'BuyAction', target: product.purchase,
      ...(product.freeRelease && { name: lang === 'it' ? 'Versione macOS sullo store' : 'macOS edition from the store' }),
    } }),
    ...(offers.length && { offers }),
  };
}

function addMetadata(document, page, lang) {
  const head = first(document, byTag('head'));
  const canonical = origin + page.paths[lang];
  const descriptionNode = first(head, node => get(node, 'name') === 'description');
  const existingTitle = first(head, byTag('title'));
  const { title, description, imageAlt } = page[lang] || {
    title: existingTitle && textOf(existingTitle).trim(),
    description: get(descriptionNode, 'content'),
  };
  if (!title || !description) throw new Error('Missing page metadata for ' + canonical);
  const product = page.product;
  for (const node of [...children(head)]) {
    if (node.tagName === 'title' || get(node, 'rel') === 'canonical' ||
        ['description', 'robots'].includes(get(node, 'name')) ||
        get(node, 'name')?.startsWith('twitter:') || get(node, 'property')?.startsWith('og:')) drop(node);
  }
  const image = origin + (product ? '/assets/social/' + product.slug + '.jpg' : '/android-chrome-512x512.png');
  const alt = imageAlt || 'MontroneDSP';
  const alternates = page.paths.it ? Object.entries({ en: page.paths.en, it: page.paths.it, 'x-default': page.paths.en })
    .map(([code, path]) => '<link rel="alternate" hreflang="' + code + '" href="' + origin + path + '">').join('\n') : '';
  const properties = {
    type: 'website', site_name: 'MontroneDSP', title, description, url: canonical, image, 'image:alt': alt,
    'image:width': product ? 1200 : 512, 'image:height': product ? 630 : 512, locale: lang === 'it' ? 'it_IT' : 'en_US',
    ...(page.paths.it && { 'locale:alternate': lang === 'it' ? 'en_US' : 'it_IT' }),
  };
  const twitter = { card: product ? 'summary_large_image' : 'summary', title, description, image, 'image:alt': alt };
  const tags = [
    '<title>' + esc(title) + '</title>',
    '<meta name="description" content="' + esc(description) + '">',
    '<link rel="canonical" href="' + canonical + '">',
    '<meta name="robots" content="' + (page.robots || (page.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large')) + '">',
    alternates,
    ...Object.entries(properties).map(([key, value]) => '<meta property="og:' + key + '" content="' + esc(value) + '">'),
    ...Object.entries(twitter).map(([key, value]) => '<meta name="twitter:' + key + '" content="' + esc(value) + '">'),
  ];
  if (!page.noindex && page.source !== 'alsconverter.html') {
    const webpage = { '@type': 'WebPage', '@id': canonical + '#page', url: canonical, name: title, description,
      inLanguage: lang, isPartOf: { '@id': websiteId } };
    const graph = [...siteGraph, webpage];
    if (product) {
      const app = application(product, page, lang, canonical, description);
      const items = productCrumbs(product, lang).map(([name, path], index) =>
        ({ '@type': 'ListItem', position: index + 1, name, item: origin + path }));
      const crumbs = { '@type': 'BreadcrumbList', '@id': canonical + '#breadcrumbs', itemListElement: items };
      webpage.mainEntity = { '@id': app['@id'] };
      webpage.breadcrumb = { '@id': crumbs['@id'] };
      graph.push(app, crumbs);
    }
    tags.push('<script type="application/ld+json">' + json({ '@context': 'https://schema.org', '@graph': graph }) + '</script>');
  }
  insert(head, '\n' + tags.join('\n') + '\n', 3);
}

function productNavigation(document, page, lang, links) {
  const product = page.product;
  for (const option of walk(document)) {
    if (!byClass('studio-product-options')(option)) continue;
    for (const productLink of children(option)) {
      const current = products.find(item => item.key === get(productLink, 'data-route-product'));
      if (current) content(first(productLink, byTag('strong')), current.name);
    }
    const link = '<a class="studio-catalogue-link" href="' + links.catalogue + '">' +
      (lang === 'it' ? 'Tutti gli strumenti e gli effetti' : 'All instruments &amp; effects') + '</a>';
    insert(option, link);
  }
  if (!product) return;
  const wheel = first(document, byId('product-wheel'));
  for (const segment of walk(wheel)) {
    if (!byClass('product-wheel-segment')(segment)) continue;
    const item = products.find(candidate => candidate.key === get(segment, 'data-product'));
    set(segment, 'data-wheel-label', item.terms[lang]);
    content(first(segment, byClass('product-wheel-segment-name')), item.name);
    removeAttr(segment, 'hidden');
    if (item === product) set(segment, 'class', get(segment, 'class') + ' is-active');
  }
  content(first(wheel, byClass('product-wheel-hub-name')), product.name);
  content(first(wheel, byClass('product-wheel-hub-type')), product.terms[lang]);
  content(first(document, byClass('product-wheel-trigger-name')), product.name);
}

function productFooter(document, product, lang) {
  const italian = lang === 'it';
  const inner = first(document, byClass('footer-inner'));
  const [home, catalogue, current] = productCrumbs(product, lang);
  const related = [[italian ? 'Contatti e assistenza' : 'Contact & support', italian ? '/it/contact.html' : '/contact.html']];
  if (product.manual) {
    related.unshift([product.key === 'martello'
      ? (italian ? 'Manuale storico di MX2' : 'MX2 legacy manual')
      : (italian ? 'Manuale SWARA XT (inglese)' : 'SWARA XT manual'),
    product.manual[lang] || product.manual.en]);
  }
  if (product.key === 'swara') {
    related.push([italian ? 'Linux per musicisti' : 'Linux for Musicians',
      italian ? '/it/linux-for-musicians.html' : '/linux-for-musicians.html']);
  }
  const link = ([name, href]) => '<a href="' + href + '">' + esc(name) + '</a>';
  const trail = [home, catalogue].map(entry => '<li>' + link(entry) + '</li>').join('');
  insert(inner, '<nav aria-label="' + (italian ? 'Percorso di navigazione' : 'Breadcrumb') +
    '" class="product-breadcrumb"><ol>' + trail + '<li aria-current="page">' + esc(current[0]) + '</li></ol></nav>' +
    '<nav aria-label="' + (italian ? 'Risorse per il prodotto' : 'Product resources') +
    '" class="product-resource-links">' + related.map(link).join('') + '</nav>', 0);
}

function siteNavigation(document, page, lang) {
  const head = first(document, byTag('head'));
  const body = first(document, byTag('body'));
  const italian = lang === 'it';
  const currentPath = page.paths[lang];
  const links = { catalogue: italian ? '/it/products.html' : '/products.html' };
  const supported = page.paths.it ? page.paths : { en: currentPath, it: '/it/' };
  const targetLang = italian ? 'en' : 'it';
  const otherLanguage = italian ? 'English' : 'Italiano';
  const header = first(document, byClass('site-header--studio'));
  if (header) {
    for (const link of walk(header)) {
      if (link.tagName === 'a' && get(link, 'href') === currentPath) set(link, 'aria-current', 'page');
    }
    const langSelect = first(header, byClass('site-lang-select'));
    if (langSelect) {
      insert(langSelect, '<option value="en"' + (!italian ? ' selected' : '') + '>English</option>' +
        '<option value="it"' + (italian ? ' selected' : '') + '>Italiano</option>');
      const actions = first(header, byClass('site-header-actions'));
      insert(actions, '<noscript><a class="nav-link" lang="' + targetLang + '" href="' + supported[targetLang] + '">' +
        otherLanguage + '</a> <a class="nav-link" href="' + links.catalogue + '">' +
        (italian ? 'Prodotti' : 'Products') + '</a></noscript>');
    }
    insert(head, '<noscript><style>.site-header--studio .site-menu-toggle,.site-header--studio .site-lang{display:none!important}</style></noscript>');
  }
  const routeData = {
    lang, supported,
    ...(!page.paths.it && { translations }),
    ...(['index.html', 'products.html'].includes(page.source) && { legacy: fragmentMap }),
  };
  insert(head, '<script type="application/json" id="site-route-data">' + json(routeData) + '</script>\n' +
    '<script src="/assets/route-navigation.js?v=2" defer></script>\n');
  productNavigation(document, page, lang, links);
  if (page.product) productFooter(document, page.product, lang);
  if (!first(body, node => get(node, 'src')?.startsWith('/assets/site-navigation.js'))) {
    insert(body, '<script src="/assets/site-navigation.js?v=editionNav2" defer></script>');
  }
}

function renderSource(document, page, lang) {
  const product = page.product;
  const site = first(document, byClass('site'));
  const main = first(document, byTag('main'));
  if (product) {
    let presentation = presentations[product.key];
    if (product.key === 'swara' && lang === 'it') {
      presentation = presentation.replace('Enable JavaScript to accept the license and use these download buttons.',
        'Attiva JavaScript per accettare la licenza e usare i pulsanti di download.');
    }
    insert(main, presentation);
    const title = first(main, byTag('h1'));
    const wordmark = first(title, byTag('img'));
    if (wordmark) {
      insert(title, '<span class="sr-only">' + esc(product.name) + '</span>', 0);
      set(wordmark, 'alt', '');
      removeAttr(wordmark, 'data-i18n-alt');
    }
    const html = first(document, byTag('html'));
    set(html, 'data-product', product.key);
    set(html, 'class', 'standalone-product');
    const head = first(document, byTag('head'));
    set(first(head, node => get(node, 'name') === 'theme-color'), 'content', product.theme || '#101312');
    if (product.key === 'laya') insert(head, '<link rel="stylesheet" href="/assets/swara-presentation.css?v=5">');
    insert(head, '<link rel="stylesheet" href="' + product.sheet + '">');
    // Match the source cascade: studio chrome follows product presentation CSS.
    const chrome = first(head, node => get(node, 'href')?.startsWith('/assets/studio-header.css'));
    drop(chrome);
    insert(head, serializeOuter(chrome));
    if (['swara', 'martello'].includes(product.key)) insert(head, sharedFooterStyles);
    if (product.purchase) insert(head, '<script src="https://gumroad.com/js/gumroad.js" defer></script>');
    insert(first(document, byTag('body')), wheelTemplate +
      '<script src="/product-selector.js?v=seo-routes-2" defer></script>' +
      '<script src="/script.js?v=seo-routes-1" defer></script>');
  } else {
    const section = first(main, byId('instruments'));
    drop(first(section, byClass('home-section-heading')));
    insert(section, '<header class="home-section-heading"><div><h1 id="collection-title" data-i18n="nav.catalogue">' +
      'Instruments &amp; effects</h1><p data-i18n="landing.catalogueBody">From the first drum hit to the space around it. Each instrument has a clear purpose and a sound of its own.</p></div></header>', 0);
    for (const heading of walk(section)) {
      if (heading.tagName === 'h3') heading.tagName = heading.nodeName = 'h2';
    }
  }
  insert(site, sharedSocial + sharedFooter);
}

function preserveAuthoredBehavior(document, page, lang) {
  for (const node of [...walk(document)]) {
    if (node.tagName !== 'script') continue;
    if (get(node, 'type') === 'application/ld+json' && page.source === 'alsconverter.html') {
      content(node, textOf(node).replace(/https:\/\/www\.montronedsp\.com\/alsconverter(?!\.html)/g, origin + page.paths[lang]));
    }
  }
}

async function emit(path, value) {
  const output = join(dest, path.endsWith('/') ? path + 'index.html' : path);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, value);
}

function restoreImageSemantics(document, page) {
  if (!page.product && page.source !== 'index.html') return;
  const photo = first(document, node => get(node, 'fetchpriority') === 'high' && node.tagName === 'img');
  if (photo) {
    set(photo, 'decoding', 'async');
    set(photo, 'loading', 'eager');
  }
  for (const image of [...walk(document)]) {
    if (image.tagName === 'iframe' && get(image, 'src')?.startsWith('https://w.soundcloud.com/')) {
      set(image, 'width', '640');
      if (page.product?.key === 'aurashimmer') {
        set(image, 'title', get(image, 'title').replace(/VST3\/AU/, 'VST3'));
      }
      const parent = image.parentNode;
      const position = children(parent).indexOf(image);
      const iframe = serializeOuter(image);
      drop(image);
      insert(parent, '<div class="soundcloud-player" data-soundcloud-player>' +
        '<template>' + iframe + '</template><noscript>' + iframe + '</noscript></div>', position);
    }
  }
}

for (const page of pages) {
  for (const [lang, path] of Object.entries(page.paths)) {
    const source = page.product ? productTemplate :
      await read(lang === 'it' && page.italianSource ? page.italianSource : page.source);
    const document = parse(source);
    if (page.product || page.source === 'products.html') renderSource(document, page, lang);
    if (page.source !== 'index.html') {
      const current = first(document, byClass('site-header--studio'));
      const reference = current || first(document, byTag('main'));
      const parent = reference.parentNode;
      insert(parent, sharedHeader, children(parent).indexOf(reference));
      if (current) drop(current);
    }
    const header = first(document, byClass('site-header--studio'));
    if (page.source !== 'index.html' && !['laya', 'swara', 'martello', 'aurashimmer'].includes(page.product?.key)) {
      const brand = first(header, byClass('home-brand'));
      set(first(brand, byTag('img')), 'src', '/assets/branding/montrone_dsp_logo_header_mono.svg');
    }
    if (page.source === 'index.html') {
      const score = first(document, byClass('edition-score'));
      set(score, 'data-voices', voices.join(','));
      const motion = Object.fromEntries(Object.entries(scoreFormats).map(([name, { width, height, matrix, trace, tail }]) =>
        [name, { width, height, matrix, trace, tail }]));
      set(score, 'data-formats', json(motion));
    }
    preserveAuthoredBehavior(document, page, lang);
    set(first(document, byTag('html')), 'lang', lang);
    localize(document, lang);
    normalizeLinks(document, lang, path);
    restoreImageSemantics(document, page);
    addMetadata(document, page, lang);
    siteNavigation(document, page, lang);
    await emit(path, serialize(document) + '\n');
  }
}

const mx2 = productPaths.martello;
await emit('/products/martello/', '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1"><title>MX2 | MontroneDSP</title>' +
  '<link rel="canonical" href="' + origin + mx2 + '"><script type="application/json" id="site-route-data">' +
  json({ lang: 'en', supported: { en: mx2, it: '/it' + mx2 }, redirect: true }) +
  '</script><script src="/assets/route-navigation.js?v=1" defer></script></head>' +
  '<body><main><h1>MX2</h1><p><a href="' + mx2 + '">Continue to the MX2 drum synthesizer</a></p>' +
  '<p><a href="/it' + mx2 + '" lang="it">Vai al sintetizzatore MX2</a></p></main></body></html>\n');

const sitemap = pages.filter(page => !page.noindex).flatMap(page => Object.values(page.paths).map(path =>
  '  <url><loc>' + origin + path + '</loc>' +
  (page.lastmod ? '<lastmod>' + page.lastmod + '</lastmod>' : '') + '</url>'
));
await emit('/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + sitemap.join('\n') + '\n</urlset>\n');

for (const entry of await readdir(root, { withFileTypes: true })) {
  if (entry.isFile() && (/^(CNAME|robots\.txt|humans\.txt|site\.webmanifest)$/.test(entry.name) ||
      /\.(?:css|png|svg|ico|js)$/.test(entry.name))) {
    await cp(join(root, entry.name), join(dest, entry.name));
  }
}
await cp(join(root, 'assets'), join(dest, 'assets'), {
  recursive: true,
  filter: path => relative(root, path) !== 'assets/downloads',
});
for (const [name, format] of Object.entries(scoreFormats)) {
  await emit('/assets/score-' + name + '.svg', signalScore(format));
}
await emit('/assets/score-resonance.svg', resonancePrint());
console.log('Generated ' + sitemap.length + ' canonical indexable pages in ' + dest);
