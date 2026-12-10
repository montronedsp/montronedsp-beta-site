/* Mobile radial selector. The header has equivalent direct HTML links. */
(function () {
  'use strict';
  const wheel = document.getElementById('product-wheel');
  if (!wheel) return;

  const WHEEL_CLOCKWISE = ['aurashimmer', 'membrana', 'swara', 'martello', 'laya'];
  const WHEEL_LAYOUT_RADIUS = 38;
  const body = document.body;
  const wheelTrigger = document.getElementById('product-wheel-trigger');
  const wheelStage = wheel.querySelector('.product-wheel-stage');
  const wheelBackdrop = wheel.querySelector('.product-wheel-backdrop');
  const wheelSegments = Array.from(wheel.querySelectorAll('.product-wheel-segment'));
  const wheelWedges = Array.from(wheel.querySelectorAll('[data-wheel-wedge]'));
  const wheelHubName = wheel.querySelector('[data-wheel-hub-name]');
  const wheelHubType = wheel.querySelector('[data-wheel-hub-type]');
  const mobileWheelQuery = window.matchMedia('(max-width: 768px)');
  const product = document.documentElement.dataset.product;
  let wheelOpen = false;
  let wheelPreviewProduct = null;
  let suppressBackdropClose = false;
  let wheelRestoreFocus = null;

  function getCurrentProduct() {
    return product;
  }

  function updateWheelChrome(current, preview = current) {
    for (const segment of wheelSegments) {
      segment.classList.toggle('is-active', segment.dataset.product === current);
      segment.classList.toggle('is-highlighted', segment.dataset.product === preview);
    }
    for (const wedge of wheelWedges) {
      wedge.classList.toggle('is-highlighted', wedge.dataset.wheelWedge === preview);
    }
    const selected = wheelSegments.find(segment => segment.dataset.product === preview);
    wheelHubName.textContent = selected.querySelector('.product-wheel-segment-name').textContent;
    wheelHubType.textContent = selected.dataset.wheelLabel;
  }

  function pointerCoords(event) {
    if (event.touches && event.touches.length) {
      return { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
    if (event.changedTouches && event.changedTouches.length) {
      return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
    }
    return { x: event.clientX, y: event.clientY };
  }

  function visibleWheelSegments() {
    return wheelSegments.slice().sort(function (a, b) {
      return WHEEL_CLOCKWISE.indexOf(a.dataset.product) - WHEEL_CLOCKWISE.indexOf(b.dataset.product);
    });
  }

  function polarPoint(angleDeg, radius) {
    const rad = angleDeg * Math.PI / 180;
    return {
      x: 50 + Math.sin(rad) * radius,
      y: 50 - Math.cos(rad) * radius
    };
  }

  function wedgeClipPath(startDeg, endDeg) {
    const points = ['50% 50%'];
    const steps = 10;
    const span = endDeg - startDeg;
    for (let i = 0; i <= steps; i += 1) {
      const point = polarPoint(startDeg + span * (i / steps), 50);
      points.push(point.x.toFixed(2) + '% ' + point.y.toFixed(2) + '%');
    }
    return 'polygon(' + points.join(', ') + ')';
  }

  function layoutWheel() {
    if (!wheelStage) return;

    const visible = visibleWheelSegments();
    const count = visible.length;
    if (!count) return;

    const step = 360 / count;
    /* 4 products: sit in quadrant centers so Aura|Galleria share the top row and MX2|Swara the bottom */
    const startAngle = count === 4 ? -45 : 0;

    visible.forEach(function (segment, index) {
      const angle = startAngle + step * index;
      const point = polarPoint(angle, WHEEL_LAYOUT_RADIUS);
      segment.style.left = point.x.toFixed(2) + '%';
      segment.style.top = point.y.toFixed(2) + '%';
      segment.style.right = 'auto';
      segment.style.bottom = 'auto';
      segment.dataset.wheelAngle = String(angle);

      const wedge = wheelWedges.find(function (item) {
        return item.dataset.wheelWedge === segment.dataset.product;
      });
      if (wedge) {
        const half = step / 2;
        wedge.style.clipPath = wedgeClipPath(angle - half, angle + half);
        wedge.hidden = false;
      }
    });

  }

  function segmentFromPoint(clientX, clientY) {
    if (!wheelStage) return null;

    const rect = wheelStage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const distance = Math.hypot(dx, dy);

    if (distance < rect.width * 0.12) {
      return wheelPreviewProduct || getCurrentProduct();
    }

    if (distance > rect.width * 0.82) return null;

    let best = null;
    let bestScore = Infinity;

    visibleWheelSegments().forEach(function (segment) {
      const product = segment.dataset.product;
      const box = segment.getBoundingClientRect();
      const sx = box.left + box.width / 2;
      const sy = box.top + box.height / 2;
      const score = Math.hypot(clientX - sx, clientY - sy);
      const inside =
        clientX >= box.left &&
        clientX <= box.right &&
        clientY >= box.top &&
        clientY <= box.bottom;
      const adjusted = inside ? score * 0.2 : score;

      if (adjusted < bestScore) {
        bestScore = adjusted;
        best = product;
      }
    });

    return best;
  }

  function previewAt(event) {
    const coords = pointerCoords(event);
    const preview = segmentFromPoint(coords.x, coords.y);
    if (preview) setWheelPreview(preview);
  }

  function selectSegment(product) {
    setWheelPreview(product);
    closeWheel(true);
  }

  function setWheelPreview(product) {
    wheelPreviewProduct = product;
    updateWheelChrome(getCurrentProduct(), product);
  }

  function openWheel() {
    if (!wheel || !mobileWheelQuery.matches || wheelOpen) return;

    wheelOpen = true;
    wheelRestoreFocus = document.activeElement;
    wheel.classList.add('is-open');
    wheel.setAttribute('aria-hidden', 'false');
    body.classList.add('product-wheel-open');
    const site = document.querySelector('.site');
    if (site) site.inert = true;
    suppressBackdropClose = true;

    window.setTimeout(function () {
      suppressBackdropClose = false;
    }, 350);

    if (wheelTrigger) {
      wheelTrigger.setAttribute('aria-expanded', 'true');
      wheelTrigger.inert = true;
    }

    layoutWheel();
    setWheelPreview(getCurrentProduct());
    const activeSegment = visibleWheelSegments().find(function (segment) {
      return segment.dataset.product === getCurrentProduct();
    });
    if (activeSegment) activeSegment.focus();
  }

  function closeWheel(applySelection) {
    if (!wheel || !wheelOpen) return;

    const currentProduct = getCurrentProduct();
    const chosenProduct = applySelection ? (wheelPreviewProduct || currentProduct) : currentProduct;

    wheelOpen = false;
    wheel.classList.remove('is-open');
    wheel.setAttribute('aria-hidden', 'true');
    body.classList.remove('product-wheel-open');
    const site = document.querySelector('.site');
    if (site) site.inert = false;

    if (wheelTrigger) {
      wheelTrigger.setAttribute('aria-expanded', 'false');
      wheelTrigger.inert = false;
    }

    wheelPreviewProduct = null;
    updateWheelChrome(currentProduct);

    if (applySelection && chosenProduct !== currentProduct) {
      const link = document.querySelector('.studio-product-options [data-route-product="' + chosenProduct + '"]');
      if (link) window.location.assign(link.href);
    }

    const focusTarget = wheelRestoreFocus || wheelTrigger;
    wheelRestoreFocus = null;
    if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
  }

  function bindWheel() {
    if (!wheel || !wheelTrigger || !wheelStage || !wheelBackdrop) return;

    function openFromTrigger(event) {
      if (!mobileWheelQuery.matches || wheelOpen) return;
      event.preventDefault();
      event.stopPropagation();
      openWheel();
    }

    wheelTrigger.addEventListener('click', openFromTrigger);

    function closeFromBackdrop(event) {
      if (!wheelOpen || suppressBackdropClose) return;
      event.preventDefault();
      closeWheel(false);
    }

    wheelBackdrop.addEventListener('click', closeFromBackdrop);

    wheelStage.addEventListener('touchstart', function (event) {
      if (!wheelOpen) return;
      previewAt(event);
    }, { passive: true });

    wheelStage.addEventListener('touchmove', function (event) {
      if (!wheelOpen) return;
      previewAt(event);
    }, { passive: true });

    wheelStage.addEventListener('pointermove', function (event) {
      if (!wheelOpen) return;
      previewAt(event);
    });

    wheelSegments.forEach(function (segment) {
      function chooseSegment(event) {
        if (!wheelOpen || !mobileWheelQuery.matches) return;
        event.preventDefault();
        event.stopPropagation();
        suppressBackdropClose = true;
        selectSegment(segment.dataset.product);
      }

      segment.addEventListener('click', chooseSegment);
      segment.addEventListener('pointerup', function (event) {
        if (!wheelOpen || !mobileWheelQuery.matches || event.pointerType === 'mouse') return;
        if (event.button != null && event.button !== 0) return;
        chooseSegment(event);
      });
      segment.addEventListener('pointerenter', function () {
        if (!wheelOpen || !mobileWheelQuery.matches) return;
        setWheelPreview(segment.dataset.product);
      });
      segment.addEventListener('focus', function () {
        if (!wheelOpen || !mobileWheelQuery.matches) return;
        setWheelPreview(segment.dataset.product);
      });
    });

    wheelStage.addEventListener('click', function (event) {
      if (!wheelOpen || !mobileWheelQuery.matches) return;
      if (event.target.closest && event.target.closest('.product-wheel-segment')) return;
      const coords = pointerCoords(event);
      const product = segmentFromPoint(coords.x, coords.y);
      if (!product) return;
      event.preventDefault();
      event.stopPropagation();
      suppressBackdropClose = true;
      selectSegment(product);
    });

    wheelStage.addEventListener('pointerup', function (event) {
      if (!wheelOpen || !mobileWheelQuery.matches || event.pointerType === 'mouse') return;
      if (event.button != null && event.button !== 0) return;
      if (event.target.closest && event.target.closest('.product-wheel-segment')) return;
      const coords = pointerCoords(event);
      const product = segmentFromPoint(coords.x, coords.y);
      if (!product) return;
      event.preventDefault();
      event.stopPropagation();
      suppressBackdropClose = true;
      selectSegment(product);
    });

    document.addEventListener('keydown', function (event) {
      if (!wheelOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeWheel(false);
        return;
      }
      if (event.key === 'Tab') {
        const focusableSegments = visibleWheelSegments();
        if (!focusableSegments.length) return;
        const index = focusableSegments.indexOf(document.activeElement);
        const nextIndex = event.shiftKey
          ? (index <= 0 ? focusableSegments.length - 1 : index - 1)
          : (index === focusableSegments.length - 1 ? 0 : index + 1);
        event.preventDefault();
        focusableSegments[nextIndex].focus();
      }
    });

    mobileWheelQuery.addEventListener('change', function (event) {
      if (!event.matches && wheelOpen) closeWheel(false);
      else if (event.matches) layoutWheel();
    });

    window.addEventListener('resize', function () {
      if (wheelOpen) layoutWheel();
    });

    layoutWheel();
  }

  bindWheel();
  updateWheelChrome(product);
  wheelTrigger.hidden = false;
})();
