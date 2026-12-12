export const origin = 'https://www.montronedsp.com';
export const stableYear = '2026';

const copy = (title, description) => ({ title, description });
const productCopy = (title, description, imageAlt) => ({
  ...copy(title + ' | MontroneDSP', description), imageAlt,
});

export const products = [
  {
    key: 'swara', slug: 'swara-xt', name: 'SWARA XT', theme: '#000000', freeVersion: '1.4.2', status: 'released', lastmod: '2026-12-09',
    terms: { en: 'Hybrid monosynth & sequencer', it: 'Sintetizzatore ibrido e sequencer' },
    sheet: '/assets/swara-presentation.css?v=7',
    screenshot: '/assets/screenshots/swara/editorial/windows/hero-jungle-1600.webp',
    systems: { Windows: ['VST3', 'Standalone'], Linux: ['VST3', 'Standalone'], macOS: ['VST3', 'AU', 'Standalone'] },
    purchase: 'https://store.montronedsp.com/l/swara?wanted=true',
    playlist: 'https://soundcloud.com/montronedsp/sets/swara-xt-monophonic',
    listen: 'https://on.soundcloud.com/Ywj2pBpqWmt6nlIiF4',
    manual: { en: '/swara-xt-manual.html' },
    freeRelease: 'https://github.com/montronedsp/SWARAXT/releases/tag/v1.4.2',
    code: 'https://github.com/montronedsp/SWARAXT',
    license: 'https://www.gnu.org/licenses/gpl-3.0.html',
    en: productCopy('SWARA XT — Open-Source Hybrid Synthesizer & Sequencer',
      'A hybrid monophonic synthesizer with resonant filters, microtonal tuning and an integrated sequencer. Free GPLv3 builds for Windows and Linux. macOS via the store.',
      'SWARA XT interface in the Jungle finish'),
    it: productCopy('SWARA XT — Sintetizzatore ibrido e sequencer open source',
      'Sintetizzatore monofonico ibrido con filtri risonanti, accordature microtonali e sequencer integrato. Versioni GPLv3 gratuite per Windows e Linux. macOS sullo store.',
      'Interfaccia di SWARA XT nella finitura Jungle'),
  },
  {
    key: 'martello', slug: 'mx2', name: 'MX2', theme: '#000000', version: '1.3.0', status: 'released',
    terms: { en: 'Drum synthesizer', it: 'Sintetizzatore di batteria' },
    sheet: '/assets/mx2-presentation.css?v=5',
    screenshot: '/assets/screenshots/martello/mx2-final-dark-960.webp',
    systems: { macOS: ['VST3', 'AU'], Windows: ['VST3'], Linux: ['VST3'] },
    purchase: 'https://store.montronedsp.com/l/martello?wanted=true', price: '29.90',
    playlist: 'https://soundcloud.com/montronedsp/sets/martello-sound-examples',
    manual: { en: '/martello-manual.html', it: '/martello-manual-it.html' },
    en: productCopy('MX2 — Drum Synthesizer Plugin',
      'Shape electronic drums and percussion with six playable voices, two synthesis engines and multi-output routing. VST3 for macOS, Windows and Linux. AU for macOS.',
      'MX2 drum synthesizer in its dark skin, showing six voices'),
    it: productCopy('MX2 — Plugin di sintesi per batteria elettronica',
      'Modella batterie e percussioni elettroniche con sei voci, due motori di sintesi e uscite multiple. VST3 per macOS, Windows e Linux. AU per macOS.',
      'Interfaccia scura di MX2 con le sei voci di batteria'),
  },
  {
    key: 'aurashimmer', slug: 'aura-shimmer', name: 'Aura Shimmer', theme: '#000000', version: '1.2.0', status: 'released',
    terms: { en: 'Shimmer reverb', it: 'Riverbero shimmer' },
    sheet: '/assets/aura-presentation.css?v=3',
    screenshot: '/assets/screenshots/aura/aura-shimmer-visualizer-1280.webp',
    formats: ['VST3'],
    purchase: 'https://store.montronedsp.com/l/aura?wanted=true',
    playlist: 'https://soundcloud.com/montronedsp/sets/aura-shimmer-reverb-vst3-au',
    en: productCopy('Aura Shimmer — Shimmer Reverb Plugin',
      'A VST3 reverb with eight engines for moving harmonic tails, pitch feedback and spacious atmospheric effects. Hear the sound examples and explore the controls.',
      'Aura Shimmer interface with the Dual Halo visualizer active'),
    it: productCopy('Aura Shimmer — Plugin di riverbero shimmer',
      'Riverbero VST3 con otto motori per code armoniche in movimento, feedback intonato e ampi effetti atmosferici. Ascolta gli esempi ed esplora i controlli.',
      'Interfaccia di Aura Shimmer con il visualizzatore Dual Halo attivo'),
  },
  {
    key: 'laya', slug: 'laya', name: 'LAYA', status: 'released', theme: '#000000',
    terms: { en: 'Generative drum machine & sequencer', it: 'Drum machine generativa e sequencer' },
    sheet: '/assets/laya-presentation.css?v=3',
    screenshot: '/assets/screenshots/laya/editorial/windows/hero-main-1600.webp',
    formats: ['VST3'],
    playlist: 'https://soundcloud.com/montronedsp/sets/laya-generative-drums',
    captures: ['main', 'voices', 'map', 'macros', 'performance', 'effects', 'workflow'],
    en: productCopy('LAYA — Generative Drum Machine & Sequencer',
      'A released instrument with six drum voices, four pattern generator families and hands-on performance controls. Explore the sequencer and hear the sound examples.',
      'LAYA instrument interface with six voices and a Techno step matrix in phosphor green'),
    it: productCopy('LAYA — Drum machine generativa e sequencer',
      'Strumento disponibile con sei voci di batteria, quattro famiglie di generatori di pattern e controlli per la performance. Esplora il sequencer e ascolta gli esempi sonori.',
      'Interfaccia di LAYA in verde fosforo con sei voci e matrice Techno'),
  },
  {
    key: 'membrana', slug: 'membrana', name: 'Membrana', status: 'early-access', theme: '#0a0812',
    terms: { en: 'Physical modelling synthesizer', it: 'Sintetizzatore a modellazione fisica' },
    sheet: '/assets/membrana-presentation.css?v=8',
    playlist: 'https://soundcloud.com/montronedsp/sets/membrana-multimodal',
    en: productCopy('Membrana — Physical Modelling Synthesizer',
      'Explore FiDi, MoDi and Rings, three physical modelling engines for plucked sounds, resonant textures and rhythmic modulation. Ask about early access.',
      'Membrana wordmark on the instrument’s dark canvas'),
    it: productCopy('Membrana — Sintetizzatore a modellazione fisica',
      'Esplora FiDi, MoDi e Rings, tre motori a modellazione fisica per suoni pizzicati, texture risonanti e modulazioni ritmiche. Chiedi informazioni sull’accesso anticipato.',
      'Marchio Membrana sul fondo scuro dello strumento'),
  },
];

const page = (source, en, it, options = {}) => ({
  source, paths: { en: '/' + source, ...(it && { it: '/it/' + source }) },
  en, it, ...options,
});

export const pages = [
  page('index.html',
    copy('POST TECHNO BUNDLE 2027 — Instruments & Effects | MontroneDSP', 'Explore SWARA XT, MX2, Aura Shimmer, LAYA and Membrana from MontroneDSP, an independent studio building instruments and effects for electronic music.'),
    copy('POST TECHNO BUNDLE 2027 — Strumenti ed effetti | MontroneDSP', 'Esplora SWARA XT, MX2, Aura Shimmer, LAYA e Membrana di MontroneDSP, studio indipendente che sviluppa strumenti ed effetti per la musica elettronica.'),
    { paths: { en: '/', it: '/it/' }, lastmod: '2026-12-10' }),
  page('products.html',
    copy('Audio Instruments & Effects | MontroneDSP', 'Browse five MontroneDSP instruments and effects, from hybrid synthesis and electronic drums to shimmer reverb, generative rhythm and physical modelling.'),
    copy('Strumenti ed effetti audio | MontroneDSP', 'Scopri cinque strumenti ed effetti MontroneDSP, dalla sintesi ibrida e le batterie elettroniche al riverbero shimmer, al ritmo generativo e alla modellazione fisica.'), { lastmod: '2026-12-02' }),
  page('about.html', copy('About the Studio | MontroneDSP', 'Meet the independent studio behind MontroneDSP’s audio instruments and learn how synthesis, interface design and engineering inform its work.')),
  page('contact.html', copy('Contact & Product Support | MontroneDSP', 'Contact MontroneDSP for product support, installation, licensing, orders and general inquiries.'),
    copy('Contatti e assistenza | MontroneDSP', 'Contatta MontroneDSP per assistenza sugli strumenti, installazione, licenze, ordini e informazioni generali.')),
  page('security.html', copy('Store and Payment Security | MontroneDSP', 'How MontroneDSP handles purchases, checkout powered by Gumroad and the processing of payment data.')),
  page('alsconverter.html', undefined, undefined, { aliases: ['/alsconverter'] }),
  page('linux-for-musicians.html', undefined, copy('Linux per musicisti | MontroneDSP', 'Strumenti MontroneDSP, progetti open source e risorse per fare musica su Linux.')),
  page('visual-game-audio.html', undefined, copy('Strumenti visivi e audio per videogiochi | MontroneDSP', 'Scopri LANTERNE, strumento visivo open source per musicisti, e i progetti audio per Unreal Engine, Godot e Unity in sviluppo.')),
  page('font.html', copy('Studio Typography | MontroneDSP', 'Typography and font notes for MontroneDSP’s website and visual identity.')),
  page('martello-manual.html', copy('MX2 — Legacy Martello & MartelloX2 User Manual | MontroneDSP', 'The version 1.1.2 Martello and MartelloX2 user manual covers installation, drum models, modulation, routing and activation.'),
    copy('MX2 — Manuale storico di Martello e MartelloX2 | MontroneDSP', 'Manuale della versione 1.1.2 di Martello e MartelloX2 con installazione, modelli di batteria, modulazione, routing e attivazione.'),
    { paths: { en: '/martello-manual.html', it: '/martello-manual-it.html' }, italianSource: 'martello-manual-it.html' }),
  page('swara-xt-manual.html', copy('SWARA XT — User Manual | MontroneDSP', 'Read the SWARA XT manual for synthesis controls, sequencing, MIDI, installation and troubleshooting.')),
  page('mx2-trial.html', undefined, undefined, { noindex: true }),
  page('privacy.html', undefined, undefined, { noindex: true, robots: 'noindex,nofollow,noarchive,nosnippet,noimageindex' }),
  page('swara-license.html', undefined, undefined, { noindex: true, robots: 'noindex,nofollow,noarchive,nosnippet,noimageindex' }),
  page('versione.html', undefined, undefined, { noindex: true, robots: 'noindex,nofollow' }),
];

for (const product of products) {
  pages.push({
    product,
    paths: { en: '/products/' + product.slug + '/', it: '/it/products/' + product.slug + '/' },
    en: product.en, it: product.it, lastmod: product.lastmod || (product.key === 'laya' ? '2026-12-04' : '2026-12-02'),
  });
}
