// Concept 2 — Ink & Vermilion. Layered ink mountains in smooth bokashi gradients, crisp ridgelines, a perfect red sun, still water.
// Only one color: the sun (and, later, the blush). The rocks are ink, painted as they are named.
import { SimLayer } from '../brush.js';
import { lerp, clamp01, chaikin } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, fillV, ridgePoly, blush, drawFace, n01Faces } from './lib2.js';

const DUR = 12, LINES = { N01: 2.6 };
let L = null, W = null;
const SUN = { x: 700, y: 330, r: 92 };
const MO = { x: 1262, y: 822, w: 196, h: 128 }, FA = { x: 1030, y: 846, w: 238, h: 158 };
const WATER_Y = 790;
const circle = (cx, cy, r, n = 40) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cy + r * Math.sin(i / n * 2 * Math.PI)]);
const ridge = pts => chaikin(pts, 1, false);

function paint(Lr) {
  // the sun: one circling stroke inside a perfect circle
  const sunMask = circle(SUN.x, SUN.y, SUN.r);
  const sp = []; for (let k = 0; k <= 20; k++) { const a = -1.2 + k / 20 * Math.PI * 2.1; sp.push([SUN.x + Math.cos(a) * 44, SUN.y + Math.sin(a) * 44]); }
  Lr.stroke({ pts: sp, t0: 0.3, dur: 0.5, r: 56, water: 0.32, pig: { shu: 0.5, enji: 0.32 }, seed: 10, taper: [0.02, 0.02], loadEnd: 1, mask: sunMask });
  Lr.dry(0.95, 0.3, 40);
  // far range: pale, graded into mist
  const far = ridge([[-80, 560], [150, 522], [330, 476], [480, 498], [640, 462], [820, 506], [1000, 520], [1180, 482], [1380, 436], [1560, 468], [1760, 444], [2000, 492]]);
  fill(Lr, ridgePoly(far, 1150), { yTo: 700, t0: 0.9, dur: 0.6, r: 26, water: 0.4, waterLast: 0.5, pig: { sumi: 0.04, ai: 0.035 }, pigLast: { sumi: 0.02, ai: 0.018 }, fadeFrom: 0.45, seed: 100, gap: 0.6, rowDur: 0.5 });
  Lr.dry(1.5, 0.3, 40);
  // middle range, left and right
  const mid1 = ridge([[-80, 600], [120, 572], [300, 548], [470, 586], [640, 566], [820, 612], [980, 650], [1120, 700], [1260, 800], [1320, 1150]]);
  const mid2 = ridge([[1020, 1150], [1080, 800], [1200, 690], [1300, 640], [1440, 598], [1600, 576], [1780, 598], [2000, 580]]);
  fill(Lr, ridgePoly(mid1, 1150), { yTo: 740, t0: 1.55, dur: 0.5, r: 22, water: 0.4, waterLast: 0.5, pig: { sumi: 0.1, ai: 0.06 }, pigLast: { sumi: 0.05, ai: 0.03 }, fadeFrom: 0.4, seed: 120, gap: 0.6, rowDur: 0.5 });
  fill(Lr, ridgePoly(mid2, 1150), { yTo: 740, t0: 1.65, dur: 0.5, r: 22, water: 0.4, waterLast: 0.5, pig: { sumi: 0.09, ai: 0.055 }, pigLast: { sumi: 0.045, ai: 0.028 }, fadeFrom: 0.4, seed: 130, gap: 0.6, rowDur: 0.5 });
  Lr.dry(2.1, 0.3, 40);
  // near slope, dark, from the left
  const near1 = ridge([[-80, 640], [90, 596], [250, 572], [420, 610], [600, 668], [760, 720], [900, 800], [960, 1150]]);
  const near2 = ridge([[1380, 1150], [1470, 800], [1600, 728], [1740, 690], [1880, 680], [2020, 700]]);
  fill(Lr, ridgePoly(near1, 1150), { yTo: 780, t0: 2.15, dur: 0.45, r: 20, water: 0.38, waterLast: 0.46, pig: { sumi: 0.32, ai: 0.08 }, pigLast: { sumi: 0.12, ai: 0.04 }, fadeFrom: 0.38, seed: 140, gap: 0.6, rowDur: 0.5 });
  fill(Lr, ridgePoly(near2, 1150), { yTo: 790, t0: 2.3, dur: 0.4, r: 18, water: 0.38, waterLast: 0.46, pig: { sumi: 0.26, ai: 0.07 }, pigLast: { sumi: 0.1, ai: 0.035 }, fadeFrom: 0.38, seed: 150, gap: 0.6, rowDur: 0.5 });
  Lr.dry(2.7, 0.3, 40);
  // the sun's reflection: wet the column, then short bands of vermilion laid into it melt into one soft glow
  Lr.stroke({ pts: [[SUN.x, WATER_Y - 40], [SUN.x, WATER_Y + 280]], t0: 2.8, dur: 0.25, r: 80, water: 0.55, pig: {}, seed: 199, taper: [0.02, 0.6], rough: 0.2 });
  Lr.stroke({ pts: [[SUN.x, WATER_Y + 16], [SUN.x, WATER_Y + 210]], t0: 3.05, dur: 0.3, r: 34, water: 0.25, pig: { shu: 0.2, enji: 0.12 }, pigEnd: {}, seed: 200,
    taper: [0.15, 0.6], loadEnd: 1 });
  Lr.dry(3.5, 0.3, 40);
  // the rocks: ink, dark at the crown fading toward the water, then their reflections
  rockInk(Lr, MO, rockShape(MO, ROCK_GIRL), W.N01.girl - 0.1, 300, 0.19);
  rockInk(Lr, FA, rockShape(FA, ROCK_BOY), W.N01.boy - 0.1, 400, 0.24);
  blush(Lr, MO, W.N01.loved + 0.4, 0.35, 500, { pig: 'shu' });
  blush(Lr, FA, W.N01.loved + 0.3, 0.35, 510, { pig: 'shu' });
}
function rockInk(Lr, rk, poly, t0, seed, dark) {
  fillV(Lr, poly, { t0, dur: 0.5, r: rk.w * 0.12, water: 0.42, pig: { sumi: dark * 0.4, ai: 0.03 }, pigLast: { sumi: dark, ai: 0.06 }, seed });
  Lr.dry(t0 + 0.55, 0.3, 40);
  // reflection: the silhouette turned over, pale, fading down
  const refl = poly.map(([x, y]) => [x, 2 * rk.y - y + 4]).reverse();
  fill(Lr, refl, { t0: t0 + 0.62, dur: 0.3, r: rk.h * 0.14, water: 0.4, pig: { sumi: dark * 0.28, ai: 0.02 }, pigLast: {}, seed: seed + 20, gap: 0.72, rowDur: 0.2 });
}

// a small flight of birds crossing the sky, flapping slowly
const BIRDS = [[0, 0], [-46, 22], [38, 30], [-90, 48], [-20, 64]];
function birds(S, t) {
  const t0 = 3.2;
  if (t < t0) return;
  const u = t - t0, strokes = [];
  BIRDS.forEach(([ox, oy], i) => {
    const x = 1780 - u * 62 + ox, y = 238 + oy + 6 * Math.sin(u * 0.9 + i);
    const f = Math.sin(u * 5.2 + i * 1.3), s = 11 + (i % 2) * 2;
    const tip = s * 0.45 * f;
    strokes.push({ pts: [[x - s, y - tip], [x - s * 0.45, y - s * 0.12 - tip * 0.3], [x, y]], w: 2.0, seed: 700 + i, start: 'taper', end: 'blunt', dry: 0 });
    strokes.push({ pts: [[x, y], [x + s * 0.45, y - s * 0.12 - tip * 0.3], [x + s, y - tip]], w: 2.0, seed: 710 + i, start: 'blunt', end: 'taper', dry: 0 });
  });
  S.ink(strokes, { dens: 1.3 * clamp01(u / 0.6), bleed: 0.2, bleedW: 0.8, rough: 0.03, kasure: 0, core: 0.1, striate: 0, seed: 720 });
}
// calm water: a few fine lines drawn across the white
const LINES_W = [[380, 620, 830], [1440, 1800, 860], [200, 560, 904], [1500, 1860, 946], [440, 600, 992]];
function waterLines(S, t) {
  const strokes = [];
  LINES_W.forEach(([x0, x1, y], i) => {
    const k = ease((t - 3.2 - i * 0.12) / 0.45);
    if (k <= 0) return;
    const drift = 4 * Math.sin(t * 0.6 + i);
    strokes.push({ pts: [[x0 + drift, y], [lerp(x0, x1, k) + drift, y]], w: 1.4, seed: 800 + i, start: 'taper', end: 'taper', dry: 0 });
  });
  if (strokes.length) S.ink(strokes, { dens: 0.55, bleed: 0.2, bleedW: 0.8, rough: 0.02, kasure: 0, core: 0.1, striate: 0, seed: 810 });
}

const CAM = cameraPath([[0, 960, 540, 1.0], [2.5, 962, 542, 1.005], [12, 1010, 575, 1.075]]);

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    L = new SimLayer(film, { region: [-100, -60, 2020, 1140], density: 1, paperSeed: 11, pigments: ['sumi', 'ai', 'shu', 'enji', 'too', 'stone', 'kusa', 'turq'],
      params: { swirl: 0.2, pin: 0.9, maskRough: 0.2, rim: 0.9, level: 0.8, relax: 0.7, ...simOverrides() }, defaults: { rough: 0.25, bristle: 0.03 } });
    paint(L);
  },
  scenes: [{
    id: 'k2', t0: 0, paperSeed: 11,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.04 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      waterLines(S, t);
      birds(S, t);
      const f = n01Faces(t, W, { moWake: W.N01.girl + 0.95, faWake: W.N01.boy + 0.95, moBlinks: [9.0], faBlinks: [10.9] });
      drawFace(S, MO, f.mo, { ey: 0.58, dx: 0.13, er: 0.036 }, 900);
      drawFace(S, FA, f.fa, { ey: 0.58, dx: 0.13, er: 0.034 }, 910);
    },
  }],
};
