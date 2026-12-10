/* Compact site navigation: keyboard and pointer accessible. */
(function () {
  'use strict';
  const header = document.querySelector('.site-header');
  const toggle = header && header.querySelector('[data-site-menu-toggle]');
  const panel = header && header.querySelector('[data-site-mobile-menu]');
  if (!toggle || !panel) return;

  const selectors = Array.from(header.querySelectorAll('details'));
  function closeSelectors() {
    selectors.forEach(function (selector) { selector.open = false; });
  }

  header.addEventListener('click', function (event) {
    if (event.target.closest('details a')) closeSelectors();
  });

  document.addEventListener('pointerdown', function (event) {
    selectors.forEach(function (selector) {
      if (!selector.contains(event.target)) selector.open = false;
    });
  });

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    header.classList.toggle('nav-open', open);
  }

  toggle.addEventListener('click', function () {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  panel.addEventListener('click', function (event) {
    if (event.target.closest('a[href]')) setOpen(false);
  });

  document.addEventListener('pointerdown', function (event) {
    if (!panel.hidden && !header.contains(event.target)) setOpen(false);
  });

  document.addEventListener('keydown', function (event) {
    const openSelector = selectors.find(function (selector) { return selector.open; });
    if (event.key === 'Escape' && openSelector) {
      closeSelectors();
      openSelector.querySelector('summary').focus();
      return;
    }
    if (event.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });

  window.addEventListener('resize', function () {
    if (!panel.hidden && !toggle.getClientRects().length) setOpen(false);
  });
})();
