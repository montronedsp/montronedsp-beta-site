// Event onsets sampled at the 96 cell centres in the released LAYA Techno capture.
// assets/screenshots/laya/editorial/windows/techno-generator-597.webp
export const voices = [
  '1000100010001001', '0001100000001000', '0011111101111110',
  '0000011001110011', '0000010100000100', '0000001000000010',
];

const round = Math.round;
const wave = Math.sin;
const ink = '#0c100e';
const bone = '#dadfcb';
const phosphor = '#9bcd87';

function path(points) {
  const vertices = points.map(([x, y]) => [round(x), round(y)]);
  const [x, y] = vertices[0];
  const offsets = vertices.slice(1).map(([px, py], i) => (px - vertices[i][0]) + ' ' + (py - vertices[i][1]));
  return 'M' + x + ' ' + y + 'l' + offsets.join(' ');
}

function eventPlate(x, y, pitch, height) {
  return voices.map((row, voice) => {
    const active = [];
    const idle = [];
    for (let step = 0; step < row.length; step++) {
      const px = x + step * pitch;
      const py = y + voice * height;
      if (row[step] === '1') active.push('M' + px + ' ' + py + 'h' + (pitch - 3) + 'v' + (height - 3) + 'h-' + (pitch - 3) + 'z');
      else idle.push('M' + px + ' ' + (py + height - 4) + 'h' + (pitch - 4));
    }
    return '<path fill="' + (voice % 2 ? '#719971' : phosphor) + '" d="' + active.join('') + '"/>' +
      '<path fill="none" stroke="#394a3b" d="' + idle.join('') + '"/>';
  }).join('');
}

// Each sheet is a section through the same decaying impulses. Successive sections
// shear the attacks across the score and fan the upper partials out at its tail.
function relief(mobile) {
  const sheets = [];
  const count = mobile ? 65 : 87;
  const impulses = Array.from({length: 16}, (_, step) =>
    voices.reduce((sum, row, voice) => sum + Number(row[step]) * [1.5, 1.15, .55, .7, .8, .9][voice], 0));
  for (let i = 0; i < count; i++) {
    const depth = i / (count - 1);
    const points = [];
    for (let j = 0; j <= 112; j++) {
      const u = j / 112;
      const t = u * 15.8;
      let height = 0;
      for (let step = 0; step < 16; step++) {
        const shift = .54 * wave(depth * 4.2 + step * .7);
        const age = t - step - shift;
        if (age <= -.42) continue;
        const attack = age < 0 ? 1 + age / .42 : Math.exp(-age * 1.64);
        height += impulses[step] * attack;
      }
      const window = Math.pow(Math.sin(Math.PI * u), 1.35);
      const crest = Math.exp(-Math.pow((u - .53 + .11 * wave(depth * 3.1)) / .22, 2));
      const fold = .34 + .66 * Math.abs(wave(u * 5 + depth * 2.25));
      const amplitude = height * (mobile ? 20 : 23) * window + crest * fold * (mobile ? 94 : 105);
      const x = mobile ? 5 + u * 271 + depth * 109 : 208 + u * 796 + depth * 189;
      const y = mobile ? 197 + depth * 58 - u * 72 : 184 + depth * 81 - u * 43;
      points.push([x, y - amplitude]);
    }
    const line = path(points);
    const [ex, ey] = points.at(-1), [sx, sy] = points[0];
    const colour = i % 9 === 0 ? bone : i % 9 === 1 ? '#979d82' : i < count * .31 ? '#7f9b85' : '#afb59f';
    // Opaque foreground edges erase hidden lines, like a stack of engraved sections.
    sheets.push('<path fill="' + ink + '" d="' + line + 'L' + round(ex) + ' ' + round(ey + 16) + 'L' + round(sx) + ' ' + round(sy + 16) + 'Z"/>' +
      '<path d="' + line + '" fill="none" stroke="' + colour + '" stroke-width="' + (i % 9 === 0 ? 1.55 : .86) + '"/>');
    if (i === count - 1) {
      // Etch the front cut of the plate at the attack and decay of each event.
      const cuts = [];
      for (let j = 1; j < points.length - 1; j++) {
        const [px, py] = points[j];
        const fraction = j / 112;
        const base = sy + (ey - sy) * fraction;
        cuts.push('M' + round(px) + ' ' + round(py + 2) + 'v' + round(Math.max(0, (base - py) * .54)));
      }
      sheets.push('<path fill="none" stroke="#52564b" stroke-width=".7" d="' + cuts.join('') + '"/>');
    }
  }
  return sheets.join('\n');
}

function signalPaths(mobile) {
  const lines = [];
  for (let i = 0; i < 12; i++) {
    const x = mobile ? 29 : 26;
    const ypos = mobile ? 219 + i * 4 : 97 + i * 5;
    const bend = mobile ? 72 : 128;
    const end = mobile ? 230 : 515;
    lines.push('<path d="M' + x + ' ' + ypos + 'h' + (bend + i * 4) + 'l' + (20 + i * 2) + ' ' + (-20 - i * 2) + 'H' + end +
      '" fill="none" stroke="' + (i % 4 === 0 ? '#aaa382' : '#475b4a') + '" stroke-width="1"/>');
  }
  return lines.join('');
}

function tails(mobile) {
  const lines = [];
  for (let i = 0; i < 18; i++) {
    const points = [];
    for (let j = 0; j < 81; j++) {
      const u = j / 80;
      const amplitude = Math.sin(u * Math.PI) * Math.exp(-1.9 * u);
      points.push([mobile ? 136 + u * 254 : 792 + u * 442,
        (mobile ? 114 : 137) + (i - 8) * (1 - u) * 2 +
        (mobile ? 58 : 78) * amplitude * wave(6.3 * u + i * .12)]);
    }
    lines.push('<path d="' + path(points) + '" fill="none" stroke="' + (i % 4 ? '#776d88' : '#b8aaca') + '" stroke-width=".85"/>');
  }
  return lines.join('');
}

export function signalScore({ mobile = false, diamond }) {
  const width = mobile ? 390 : 1260, height = mobile ? 286 : 292;
  const matrix = mobile ? eventPlate(21, 233, 7, 7) : eventPlate(24, 164, 10, 10);
  const mark = mobile ? 'translate(26 190) scale(.24)' : 'translate(58 74) scale(.42)';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '">' +
    '<rect width="100%" height="100%" fill="' + ink + '"/>' + tails(mobile) + signalPaths(mobile) +
    relief(mobile) + matrix + '<g transform="' + mark + '"><g transform="translate(-261.43 -175.55)">' + diamond + '</g></g></svg>';
}

export function resonancePrint() {
  const traces = [];
  for (let lane = 0; lane < 61; lane++) {
    const points = [];
    for (let j = 0; j <= 100; j++) {
      const t = j / 100;
      const depth = lane / 60;
      const mode = Math.sin(t * Math.PI) * Math.sin(2 * Math.PI * depth);
      const harmonic = Math.sin(3 * Math.PI * t) * Math.sin(Math.PI * depth);
      points.push([18 + t * 466 + depth * 133, 100 + depth * 128 - t * 63 - mode * 56 - harmonic * 44]);
    }
    traces.push('<path d="' + path(points) + '" stroke="' + (lane % 5 ? '#877f92' : '#cbbcd0') + '"/>');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" fill="none">' + traces.join('') + '</svg>';
}

export function coda() {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 16">' +
    voices[0].split('').map((event, step) => '<rect x="' + step * 16 + '" y="' + (event === '1' ? 1 : 10) +
      '" width="' + (event === '1' ? 12 : 4) + '" height="' + (event === '1' ? 14 : 5) + '" fill="#53634d"/>').join('') + '</svg>';
}
