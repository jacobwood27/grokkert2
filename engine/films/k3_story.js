// Concept 3 — Storybook. A clean sepia brush line draws the scene at an even, unhurried pace, then soft washes fill it:
// a blue sky with white clouds left as paper, a green hill, a meadow, a stream, a small maple. Each rock is drawn and
// washed as it is named, and their faces can act (brows, smiles) because they are drawn in line.
import { SimLayer } from '../brush.js';
import { lerp, clamp01, chaikin, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, fillV, blush, drawFace, n01Faces } from './lib2.js';

const DUR = 12, LINES = { N01: 2.6 };
let L = null, W = null;
const MO = { x: 1150, y: 846, w: 236, h: 160 }, FA = { x: 872, y: 862, w: 286, h: 192 };
const INK = { mix: { sumi: 0.75, taisha: 0.4 }, dens: 1.25, bleed: 0.25, bleedW: 0.8, rough: 0.02, kasure: 0, core: 0.25, striate: 0 };

const smooth = pts => chaikin(pts, 2, false);
const HILL = smooth([[-60, 610], [260, 574], [620, 598], [980, 556], [1320, 480], [1600, 456], [1800, 486], [1980, 470]]);
const BANK1 = chaikin([[-60, 948], [360, 930], [760, 952], [1160, 924], [1560, 938], [1980, 918]], 1, false);
const BANK2 = chaikin([[-60, 1030], [420, 1012], [860, 1036], [1280, 1008], [1700, 1026], [1980, 1004]], 1, false);
function scallop(cx, cy, rx, ry, bumps, amp, flatBottom = true, n = 40) {
  const pts = [];
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, s = Math.sin(a);
    // bumps along the top only, fading to nothing at the sides so the outline stays continuous; a gently flattened underside
    const k = 1 + amp * Math.abs(Math.sin(a * bumps / 2)) * (flatBottom ? sm(-s / 0.35) : 1);
    pts.push([cx + Math.cos(a) * rx * k, cy + s * ry * (s < 0 || !flatBottom ? k : 0.55)]);
  }
  return pts;
}
const CROWN = scallop(372, 430, 178, 150, 9, 0.12, false);
const TRUNK = smooth([[352, 850], [338, 740], [360, 640], [350, 560]]);
const BR1 = smooth([[356, 640], [300, 580], [262, 540]]), BR2 = smooth([[358, 600], [420, 540], [452, 506]]);
const CLOUD1 = scallop(1160, 196, 150, 58, 7, 0.28), CLOUD2 = scallop(1560, 300, 112, 44, 6, 0.3);
const TUFTS = [[640, 858], [700, 866], [1340, 850], [1400, 858], [1500, 848], [180, 880]].map(([x, y], i) => [
  [[x - 14, y], [x - 20, y - 22]], [[x, y + 2], [x + 2, y - 30]], [[x + 12, y], [x + 22, y - 20]]]);
const FLOWERS = [[560, 800], [1440, 790], [1560, 820], [240, 820], [760, 900]];

// the line drawing: [pts, t0, dur]; a pen that draws at an even pace and eases in and out of each line
function lines(t) {
  const L1 = [[HILL, 0.15, 0.6], [BANK1, 0.55, 0.5], [BANK2, 0.7, 0.5], [TRUNK, 0.95, 0.3], [BR1, 1.18, 0.16], [BR2, 1.26, 0.16],
    [[...CROWN, CROWN[0]], 1.3, 0.55], [[...CLOUD1, CLOUD1[0]], 1.6, 0.4], [[...CLOUD2, CLOUD2[0]], 1.78, 0.34]];
  TUFTS.forEach((tf, i) => tf.forEach((p, k) => L1.push([p, 1.95 + i * 0.05 + k * 0.03, 0.1])));
  const rockLine = (rk, ctrl, t0) => { const c = rockShape(rk, ctrl); return [[...c, [rk.x - rk.w * 0.5, rk.y], c[0]], t0, 0.45]; };
  L1.push(rockLine(MO, ROCK_GIRL, W.N01.girl - 0.3), rockLine(FA, ROCK_BOY, W.N01.boy - 0.3));
  const out = [];
  L1.forEach(([pts, t0, dur], i) => {
    const k = ease((t - t0) / dur);
    if (k <= 0) return;
    out.push({ pts, w: 2.6, seed: 600 + i, start: 'taper', end: 'taper', dry: 0, reveal: k });
  });
  return out;
}

function paint(Lr) {
  // sky: clouds left as paper; blue high, warming toward the hill
  const sky = [[-100, -80], [2020, -80], [2020, 470], ...HILL.slice().reverse(), [-100, 610]];
  Lr.reserve(CLOUD1, 1.2, 2.6); Lr.reserve(CLOUD2, 1.2, 2.6);
  fill(Lr, sky, { t0: 1.3, dur: 0.6, r: 60, water: 0.5, pig: { ai: 0.13, turq: 0.08 }, pigLast: { too: 0.04, turq: 0.025 }, seed: 10, gap: 0.6, rowDur: 0.5, yTo: 600 });
  Lr.dry(2.0, 0.3, 40);
  // hill and meadow
  const meadow = [...HILL, [1980, 940], [-60, 940]];
  Lr.reserve(rockShape(MO, ROCK_GIRL), 2.0, W.N01.girl + 0.18); Lr.reserve(rockShape(FA, ROCK_BOY), 2.0, W.N01.boy + 0.18);
  fill(Lr, meadow, { t0: 2.1, dur: 0.55, r: 44, water: 0.5, pig: { kusa: 0.13, too: 0.1, turq: 0.03 }, pigLast: { kusa: 0.08, too: 0.16 }, seed: 20, gap: 0.6, rowDur: 0.5 });
  // the stream
  const stream = [...BANK1, ...BANK2.slice().reverse()];
  fill(Lr, stream, { t0: 2.72, dur: 0.3, r: 22, water: 0.45, pig: { turq: 0.16, ai: 0.1 }, pigLast: { ai: 0.14, turq: 0.08 }, seed: 30, gap: 0.6, rowDur: 0.25 });
  const below = [...BANK2, [1980, 1150], [-60, 1150]];
  fill(Lr, below, { t0: 2.8, dur: 0.25, r: 40, water: 0.4, pig: { kusa: 0.1, too: 0.12 }, seed: 35, gap: 0.6, rowDur: 0.2 });
  Lr.dry(2.66, 0.12, 40);
  Lr.dry(3.1, 0.25, 40);
  // the maple: warm red-orange, a deeper red touched in; the trunk
  fill(Lr, CROWN, { t0: 3.35, dur: 0.4, r: 40, water: 0.45, pig: { shu: 0.22, too: 0.2, enji: 0.06 }, pigLast: { shu: 0.26, enji: 0.12 }, seed: 40, gap: 0.75, rowDur: 0.3 });
  [[320, 470], [430, 400], [380, 520]].forEach(([x, y], i) => Lr.drop({ at: [x, y], t: 3.7 + i * 0.06, r: 40, water: 0.1, pig: { enji: 0.3, shu: 0.1 }, seed: 45 + i, mask: CROWN }));
  Lr.stroke({ pts: TRUNK, t0: 3.5, dur: 0.3, r: 8, water: 0.3, pig: { taisha: 0.5, sumi: 0.1 }, seed: 48, taper: [0.1, 0.4] });
  FLOWERS.forEach(([x, y], i) => Lr.drop({ at: [x, y], t: 3.8 + i * 0.05, r: 9, water: 0.1, pig: { enji: 0.5 }, seed: 50 + i }));
  Lr.dry(4.05, 0.3, 40);
  // the rocks, washed after their line is drawn
  rockWash(Lr, MO, rockShape(MO, ROCK_GIRL), W.N01.girl + 0.2, 300, { stone: 0.06, enji: 0.06, too: 0.05 }, { stone: 0.12, enji: 0.07, ai: 0.04 });
  rockWash(Lr, FA, rockShape(FA, ROCK_BOY), W.N01.boy + 0.2, 400, { stone: 0.07, ai: 0.06, turq: 0.02 }, { stone: 0.14, ai: 0.1 });
  blush(Lr, MO, W.N01.loved + 0.4, 0.42, 500);
  blush(Lr, FA, W.N01.loved + 0.3, 0.36, 510);
}
function rockWash(Lr, rk, poly, t0, seed, light, shade) {
  fillV(Lr, poly, { t0, dur: 0.45, r: rk.w * 0.12, water: 0.42, pig: light, pigLast: shade, seed });
  Lr.dry(t0 + 0.55, 0.3, 40);
}
// brows: they lift when the two look at each other
function brows(S, rk, st, t, lift, seed) {
  if (!st) return;
  const er = rk.w * 0.035, y = rk.y - rk.h * 0.56 - er * (2.4 + 1.1 * lift), strokes = [];
  for (const sx of [-1, 1]) {
    const cx = rk.x + sx * rk.w * 0.13 + st.lookX * er * 2.0, arch = er * (0.35 + 0.35 * lift);
    strokes.push({ pts: [[cx - er * 1.15, y + arch * 0.6], [cx, y - arch], [cx + er * 1.15, y + arch * 0.6]], w: 2.0, seed: seed + sx, start: 'taper', end: 'taper', dry: 0 });
  }
  S.ink(strokes, { ...INK, dens: 1.0 * st.alpha, seed });
}

const CAM = cameraPath([[0, 960, 540, 1.0], [3.0, 962, 546, 1.01], [12, 1000, 610, 1.08]]);

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    L = new SimLayer(film, { region: [-100, -60, 2020, 1140], density: 1, paperSeed: 19, pigments: ['ai', 'turq', 'kusa', 'too', 'shu', 'enji', 'stone', 'taisha'],
      params: { swirl: 0.3, pin: 0.9, maskRough: 0.15, rim: 0.8, level: 0.8, relax: 0.7, ...simOverrides() }, defaults: { rough: 0.2, bristle: 0.02 } });
    paint(L);
  },
  scenes: [{
    id: 'k3', t0: 0, paperSeed: 19,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.04 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      S.ink(lines(t), { ...INK, seed: 610 });
      const f = n01Faces(t, W, { moWake: W.N01.girl + 0.8, faWake: W.N01.boy + 0.8, moBlinks: [9.0], faBlinks: [10.9] });
      const lift = between(t, W.N01.loved - 0.1, W.N01.loved + 0.3);
      if (f.mo) { f.mo.mouth = 0; }
      drawFace(S, MO, f.mo, { ey: 0.56, dx: 0.13, er: 0.035 }, 900, { mix: INK.mix });
      drawFace(S, FA, f.fa, { ey: 0.56, dx: 0.13, er: 0.033 }, 910, { mix: INK.mix });
      brows(S, MO, f.mo, t, lift, 920);
      brows(S, FA, f.fa, t, lift, 930);
      // smiles, drawn in line once they are happy
      const sm = between(t, W.N01.much + 0.1, W.N01.much + 0.45), smiles = [];
      for (const rk of [MO, FA]) {
        if (sm <= 0) break;
        const er = rk.w * 0.035, y = rk.y - rk.h * 0.33;
        smiles.push({ pts: [[rk.x - er * 1.6, y], [rk.x, y + er * 1.1], [rk.x + er * 1.6, y]], w: 2.4, seed: 940, start: 'taper', end: 'taper', dry: 0, reveal: sm });
      }
      if (smiles.length) S.ink(smiles, { ...INK, seed: 945 });
    },
  }],
};
