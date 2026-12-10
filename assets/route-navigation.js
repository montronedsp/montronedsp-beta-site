(function () {
  'use strict';
  const settings = document.getElementById('site-route-data');
  if (!settings) return;
  const { lang, supported, translations, legacy, redirect } = JSON.parse(settings.textContent);
  const preference = 'montronedsp.lang';
  const url = new URL(location.href);
  const requested = (url.searchParams.get('lang') || '').toLowerCase().split(/[-_]/)[0];
  const explicit = requested === 'en' || requested === 'it' ? requested : null;

  function remember(language) {
    try { localStorage.setItem(preference, language); } catch {}
  }

  function go(path, replace, fragment = location.hash) {
    const destination = new URL(path, location.origin);
    destination.search = location.search;
    destination.searchParams.delete('lang');
    destination.hash = fragment;
    if (destination.href === location.href) return;
    if (replace) location.replace(destination);
    else location.assign(destination);
  }

  function migrateLegacyFragment() {
    if (!legacy) return false;
    let fragment;
    try { fragment = decodeURIComponent(location.hash.slice(1)); } catch { return false; }
    if (!Object.hasOwn(legacy, fragment)) return false;
    const [path, anchor] = legacy[fragment].split('#');
    go((explicit || lang) === 'it' ? '/it' + path : path, true, anchor ? '#' + anchor : '');
    return true;
  }

  if (explicit) remember(explicit);
  else if (lang === 'it') remember('it');

  if (migrateLegacyFragment()) return;
  if (redirect || (explicit && explicit !== lang && !translations)) {
    go(supported[explicit || lang], true);
    return;
  }
  if (url.searchParams.has('lang')) {
    url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
  }

  window.addEventListener('hashchange', migrateLegacyFragment);
  const select = document.querySelector('.site-lang-select');
  if (select) {
    select.value = lang;
    select.addEventListener('change', () => {
      const language = select.value;
      if (!Object.hasOwn(supported, language)) return;
      remember(language);
      go(supported[language], false);
    });
    window.addEventListener('pageshow', () => { select.value = lang; });
  }

  const player = document.querySelector('[data-soundcloud-player]');
  if (player) {
    const loadPlayer = () => {
      player.replaceChildren(player.querySelector('template').content.cloneNode(true));
    };
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        loadPlayer();
      }, { rootMargin: '100px' });
      observer.observe(player);
    } else {
      loadPlayer();
    }
  }

  const printManual = document.querySelector('[data-print-manual]');
  if (printManual) {
    printManual.hidden = false;
    printManual.addEventListener('click', () => window.print());
  }

  // English-only resources retain the chosen language when linking back to a
  // translated part of the site. Their own content and metadata stay English.
  if (translations) {
    let useItalian = explicit === 'it';
    if (!explicit) {
      try { useItalian = localStorage.getItem(preference) === 'it'; } catch {}
    }
    if (useItalian) {
      document.querySelectorAll('a[href^="/"]').forEach(link => {
        const target = new URL(link.href);
        if (!Object.hasOwn(translations, target.pathname)) return;
        target.pathname = translations[target.pathname];
        link.href = target.pathname + target.search + target.hash;
      });
    }
  }
})();
