// One silent, discrete clock drives the score. The relief and onsets exist in the static SVG.
(() => {
  const score = document.querySelector('[data-score]');
  if (!score || !('IntersectionObserver' in window)) return;
  const control = score.querySelector('button');
  const layer = score.querySelector('.score-clock');
  const picture = score.querySelector('picture');
  const formats = JSON.parse(score.dataset.formats);
  const events = score.dataset.voices.split(',');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const italian = document.documentElement.lang === 'it';
  const ns = 'http://www.w3.org/2000/svg';
  let paused = reduced.matches;
  let visible = false;
  let timer;
  let phase = 0;

  const svg = document.createElementNS(ns, 'svg');
  const event = document.createElementNS(ns, 'path');
  const impulse = document.createElementNS(ns, 'path');
  const tail = document.createElementNS(ns, 'path');
  const variation = document.createElementNS(ns, 'path');
  variation.setAttribute('fill', 'none');
  variation.setAttribute('stroke', '#b69b8c');
  event.setAttribute('fill', '#d2f2c2');
  impulse.setAttribute('fill', 'none');
  impulse.setAttribute('stroke', '#b9a58c');
  tail.setAttribute('fill', 'none');
  tail.setAttribute('stroke', '#c2abc8');
  svg.append(event, variation, impulse, tail);
  layer.append(svg);
  function paint() {
    const name = picture.querySelector('img').currentSrc.match(/score-(wide|medium|narrow)\.svg/)?.[1];
    if (!name) return;
    const { width, height, matrix, trace, tail: harmonic } = formats[name];
    const [x, y, pitch, row] = matrix;
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    const column = phase % 16;
    const marks = events.flatMap((voice, i) => voice[column] === '1' ?
      ['M' + (x + column * pitch) + ' ' + (y + i * row) + 'h' + (pitch - 3) + 'v' + (row - 3) + 'h-' + (pitch - 3) + 'z'] : []);
    event.setAttribute('d', marks.join('') + 'M' + (x + column * pitch) + ' ' + (y - 5) + 'h' + (pitch - 3) + 'v2h-' + (pitch - 3) + 'z');
    // Each new bar proposes one ghost onset in a captured rest. A fine outline
    // distinguishes this illustrative variation from the filled, published events.
    const bar = Math.floor(phase / 16);
    const voice = (bar + 1) % events.length;
    const rests = [...events[voice]].flatMap((step, index) => step === '0' ? [index] : []);
    const ghost = rests[(bar * 3) % rests.length];
    const edge = 'M' + (x + ghost * pitch) + ' ' + (y + voice * row) + 'h' + (pitch - 3) + 'v' + (row - 3) + 'h-' + (pitch - 3) + 'z';
    variation.setAttribute('d', bar ? edge : '');
    const [origin, line, bend] = trace;
    const advance = column * bend / 16;
    impulse.setAttribute('d', 'M' + (origin + advance) + ' ' + line + 'h' + (3 + marks.length * 2));
    const [tailX, tailY, span, amplitude] = harmonic;
    // Accent a short segment of the same harmonic trajectory as the print.
    const curve = [];
    for (let j = 0; j <= 8; j++) {
      const u = .58 + column * .012 + j * .018;
      const dy = amplitude * Math.sin(u * Math.PI) * Math.exp(-1.9 * u) * Math.sin(6.3 * u + .96);
      curve.push((j ? 'L' : 'M') + (tailX + span * u).toFixed(1) + ' ' + (tailY + dy).toFixed(1));
    }
    tail.setAttribute('d', curve.join(''));

  }
  function reconcile() {
    clearInterval(timer);
    control.setAttribute('aria-pressed', String(paused));
    control.querySelector('b').textContent = paused ? (italian ? 'Riprendi animazione' : 'Resume motion') : (italian ? 'Pausa animazione' : 'Pause motion');
    layer.hidden = paused;
    if (paused || !visible || document.hidden) return;
    paint();
    timer = setInterval(() => { phase++; paint(); }, 520);
  }
  control.hidden = false;
  control.addEventListener('click', () => { paused = !paused; reconcile(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; reconcile(); });
  picture.querySelector('img').addEventListener('load', () => { if (!paused && visible) paint(); });
  document.addEventListener('visibilitychange', reconcile);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; reconcile(); }).observe(score);
  reconcile();
})();
