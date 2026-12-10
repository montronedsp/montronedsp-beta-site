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

// Each format has its own projection and signal path. The static image and the
// moving playhead share the matrix and routing coordinates.
export const scoreFormats = {
  wide: {
    width: 1200, height: 258, matrix: [30, 141, 9, 10],
    trace: [30, 76, 110, 512, 4], field: [184, 155, 710, 194, 66, 34, 20, 86],
    tail: [778, 116, 392, 63], sections: 87,
  },
  medium: {
    width: 760, height: 226, matrix: [20, 139, 6, 8],
    trace: [20, 78, 55, 286, 3], field: [114, 139, 429, 130, 53, 26, 17, 74],
    tail: [482, 102, 256, 52], sections: 72,
  },
  narrow: {
    width: 420, height: 243, matrix: [16, 179, 7, 8],
    trace: [16, 128, 27, 154, 3], field: [48, 150, 236, 83, 34, 48, 16, 74],
    tail: [233, 89, 171, 45], sections: 60,
  },
};

// Each sheet is a section through the same decaying impulses. Successive sections
// shear the attacks across the score and fan the upper partials out at its tail.
function relief({ field, sections: count }) {
  const [originX, originY, span, shear, depthHeight, tilt, attackGain, crestGain] = field;
  const sheets = [];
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
      const amplitude = height * attackGain * window + crest * fold * crestGain;
      const x = originX + u * span + depth * shear;
      const y = originY + depth * depthHeight - u * tilt;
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

function signalPaths({ trace }) {
  const [x, y, bend, end, gap] = trace;
  const lines = [];
  for (let lane = 0; lane < 12; lane++) {
    const turn = 16 + lane;
    const points = [[x, y + lane * gap], [x + bend + lane * 2, y + lane * gap],
      [x + bend + lane * 2 + turn, y + lane * gap - turn], [end, y + lane * gap - turn]];
    lines.push('<path d="' + path(points) + '" stroke="' + (lane % 4 === 0 ? '#aaa382' : '#475b4a') + '"/>');
  }
  return '<g fill="none">' + lines.join('') + '</g>';
}

function tails({ tail }) {
  const [x, y, span, height] = tail;
  const lines = [];
  for (let lane = 0; lane < 18; lane++) {
    const points = [];
    for (let j = 0; j <= 80; j++) {
      const u = j / 80;
      const amplitude = Math.sin(u * Math.PI) * Math.exp(-1.9 * u);
      points.push([x + u * span, y + (lane - 8) * (1 - u) * 2 +
        height * amplitude * wave(6.3 * u + lane * .12)]);
    }
    lines.push('<path d="' + path(points) + '" stroke="' + (lane % 4 ? '#837790' : '#b8aaca') + '"/>');
  }
  return '<g fill="none" stroke-width=".85">' + lines.join('') + '</g>' +
    '<circle cx="' + (x + span) + '" cy="' + y + '" r="2" fill="#b8aaca"/>';
}

export function signalScore(format) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + format.width + ' ' + format.height + '">' +
    '<rect width="100%" height="100%" fill="' + ink + '"/>' + tails(format) + signalPaths(format) +
    relief(format) + eventPlate(...format.matrix) + '</svg>';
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
