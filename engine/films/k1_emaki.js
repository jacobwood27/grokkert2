// Concept 1 — Emaki. A handscroll read right to left: the camera travels along one long painting that paints itself as it comes
// into view (mineral blue-green mountains, a river with drawn waves, pines), with gold mist bands unrolling across it, until
// it arrives at the two rocks beneath an old pine.
import { SimLayer } from '../brush.js';
import { lerp, clamp01, chaikin, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, fillV, ridgePoly, blush, drawFace, n01Faces } from './lib2.js';

const DUR = 12, LINES = { N01: 2.6 };
let L = null, F = null, W = null;
const MO = { x: 1300, y: 846, w: 210, h: 142 }, FA = { x: 1068, y: 860, w: 250, h: 168 };
const INK = { mix: { sumi: 1 }, dens: 1.2, bleed: 0.25, bleedW: 0.8, rough: 0.02, kasure: 0, core: 0.25, striate: 0 };
const WAVEINK = { mix: { sumi: 0.5, ai: 0.6 }, dens: 0.9, bleed: 0.25, bleedW: 0.8, rough: 0.02, kasure: 0, core: 0.2, striate: 0 };
const ridge = pts => chaikin(pts, 1, false);
const CAM = cameraPath([[0, 2800, 540, 1.0], [0.8, 2760, 540, 1.0], [4.6, 1262, 548, 1.02], [8.0, 1182, 556, 1.05], [12, 1120, 562, 1.07]]);

// mountains in three groups (right to left), each painted as the scroll reaches it
const MTN = [
  { t: 0.15, pts: [[2440, 760], [2600, 560], [2740, 470], [2880, 424], [3020, 468], [3170, 384], [3340, 438], [3520, 400], [3860, 470]], seed: 100 },
  { t: 1.25, pts: [[1560, 760], [1700, 580], [1820, 500], [1960, 454], [2110, 498], [2250, 470], [2400, 540], [2560, 640], [2700, 760]], seed: 120 },
  { t: 2.3, pts: [[220, 760], [380, 600], [520, 520], [690, 470], [860, 518], [1040, 486], [1240, 538], [1420, 590], [1600, 700], [1720, 780]], seed: 140 },
];
const RIVER = [{ t: 0.35, x0: 2380, x1: 3800 }, { t: 1.7, x0: 1260, x1: 2480 }, { t: 2.9, x0: -100, x1: 1360 }];   // (for the drawn waves)
const RIVER_Y = 900;
const PINES = [
  { t: 0.75, x: 2240, base: 870, h: 360, lean: 0.12, seed: 200 },
  { t: 1.15, x: 1930, base: 880, h: 300, lean: -0.1, seed: 220 },
];
const OLD_PINE = { t: 3.3, seed: 240 };
// gold mist bands: [x0, x1, y, h, t (starts unrolling), drift]
const BANDS = [[2200, 3700, 150, 104, 0.45, 6], [1480, 2700, 700, 88, 1.7, -5], [360, 1900, 128, 110, 3.35, 5], [-200, 700, 690, 84, 3.8, -4]];

function paint(Lr) {
  for (const m of MTN) {
    const pts = ridge(m.pts);
    fill(Lr, ridgePoly(pts, 1150), { yTo: 690, t0: m.t, dur: 0.6, r: 24, water: 0.42, pig: { ai: 0.26, turq: 0.12 }, pigLast: { turq: 0.14, kusa: 0.08 },
      fadeFrom: 0.5, seed: m.seed, gap: 0.6, rowDur: 0.45 });
  }
  const riverEase = u => (u < 0.12 ? (u / 0.12) * 0.5 : 0.5 + ((u - 0.12) / 0.88) * 0.5);
  const riverPoly = [[-120, RIVER_Y - 34], [3820, RIVER_Y - 34], [3820, 1150], [-120, 1150]];
  for (let k = 0; k < 5; k++) {
    const y = RIVER_Y - 8 + k * 48, u = k / 4;
    Lr.stroke({ pts: [[3820, y], [1850, y + 6 * Math.sin(k)], [-120, y]], t0: 0.3, dur: 4.1, r: 40, water: 0.5,
      pig: { ai: lerp(0.1, 0.2, u), turq: lerp(0.1, 0.07, u) }, seed: 300 + k, taper: [0.02, 0.02], loadEnd: 1, ease: riverEase, mask: riverPoly });
  }
  // the bank beneath the old pine and the rocks: ochre and pale green
}
function paintFront(Fr) {
  for (const p of PINES) pine(Fr, p.x, p.base, p.h, p.lean, p.t, p.seed);
  // a soft island of bank, rounded at both ends
  const bank = ellipse(1170, 874, 560, 30, 40);
  fill(Fr, bank, { t0: 3.1, dur: 0.35, r: 22, water: 0.42, pig: { too: 0.16, taisha: 0.05, kusa: 0.06 }, pigLast: { kusa: 0.12, too: 0.1 }, seed: 350, gap: 0.6, rowDur: 0.3 });
  Fr.dry(3.5, 0.2, 40);
  oldPine(Fr, OLD_PINE.t, OLD_PINE.seed);
  rockWash(Fr, MO, rockShape(MO, ROCK_GIRL), W.N01.girl + 0.2, 400, { stone: 0.06, enji: 0.06, too: 0.04 }, { stone: 0.12, enji: 0.06, ai: 0.05 });
  rockWash(Fr, FA, rockShape(FA, ROCK_BOY), W.N01.boy + 0.2, 420, { stone: 0.07, ai: 0.07, turq: 0.02 }, { stone: 0.14, ai: 0.12 });
  blush(Fr, MO, W.N01.loved + 0.4, 0.42, 500);
  blush(Fr, FA, W.N01.loved + 0.3, 0.36, 510);
}
// a pine: an ink trunk, then flat clusters of malachite needles with their darker undersides dropped in
function cluster(cx, cy, rx, ry) {
  const pts = [];
  for (let i = 0; i <= 16; i++) { const a = Math.PI + i / 16 * Math.PI; pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  for (let i = 1; i < 6; i++) pts.push([cx + rx - (i / 6) * 2 * rx, cy + ry * 0.18 * Math.sin(i / 6 * Math.PI)]);
  return pts;
}
const CLUSTERS = [];
function needles(Lr, list, t0, seed) {
  list.forEach(([cx, cy, rx, ry], i) => {
    const poly = cluster(cx, cy, rx, ry);
    CLUSTERS.push({ poly, t: t0 + i * 0.1 });
    fill(Lr, poly, { t0: t0 + i * 0.1, dur: 0.22, r: ry * 0.6, water: 0.42, pig: { turq: 0.2, kusa: 0.16 }, pigLast: { turq: 0.2, kusa: 0.22, ai: 0.05 }, seed: seed + i * 3, gap: 0.7, rowDur: 0.15 });
    Lr.drop({ at: [cx, cy - ry * 0.1], t: t0 + i * 0.1 + 0.2, r: rx * 0.5, water: 0.06, pig: { ai: 0.1, kusa: 0.12 }, seed: seed + i * 3 + 1, mask: poly });
  });
}
function pine(Lr, x, base, h, lean, t0, seed) {
  const top = [x + lean * h, base - h];
  Lr.stroke({ pts: [[x, base], [x + lean * h * 0.3 - 6, base - h * 0.4], [x + lean * h * 0.7 + 4, base - h * 0.75], top], t0, dur: 0.3, r: 8, water: 0.25,
    pig: { sumi: 1.0, taisha: 0.2 }, seed, taper: [0.02, 0.7], loadEnd: 0.8 });
  needles(Lr, [[top[0], top[1] + 14, 78, 34], [x + lean * h * 0.55 - 50, base - h * 0.6, 66, 28], [x + lean * h * 0.4 + 54, base - h * 0.42, 60, 26],
    [x + lean * h * 0.8 + 40, base - h * 0.8, 50, 22]], t0 + 0.25, seed + 5);
  Lr.dry(t0 + 0.8, 0.2, 40);
}
function oldPine(Lr, t0, seed) {
  // the old pine leaning out over the pair, its needles a canopy above them
  const trunk = ridge([[700, 872], [720, 760], [680, 640], [760, 520], [900, 460], [1060, 440]]);
  Lr.stroke({ pts: trunk, t0: t0 + 0.3, dur: 0.45, r: 14, water: 0.25, pig: { sumi: 1.1, taisha: 0.25 }, seed, taper: [0.02, 0.55], loadEnd: 0.8 });
  needles(Lr, [[1090, 430, 140, 50], [880, 456, 116, 44], [1290, 470, 104, 40], [760, 580, 84, 34], [1000, 520, 70, 28]], t0 + 0.7, seed + 5);
  Lr.dry(t0 + 1.35, 0.25, 40);
}
function rockWash(Lr, rk, poly, t0, seed, light, shade) {
  fillV(Lr, poly, { t0, dur: 0.45, r: rk.w * 0.12, water: 0.42, pig: light, pigLast: shade, seed });
  Lr.dry(t0 + 0.55, 0.3, 40);
}

// overlays: drawn waves on the river, rock outlines, and the gold mist bands
function waves(t) {
  const out = [];
  RIVER.forEach((r, ri) => {
    for (let k = 0; k < 3; k++) {
      const y = RIVER_Y + 26 + k * 46, pts = [];
      for (let x = r.x1; x >= r.x0; x -= 24) pts.push([x, y + 7 * Math.sin(x / 70 + k * 1.3 + t * 0.8) * (0.6 + 0.4 * Math.sin(x / 400 + k))]);
      const kk = ease((t - r.t - 0.35 - k * 0.12) / 0.9);
      if (kk > 0) out.push({ pts, w: 1.6, seed: 700 + ri * 10 + k, start: 'taper', end: 'taper', dry: 0, reveal: kk });
    }
  });
  return out;
}
function bandPoly(x0, x1, y, h) {
  // a flat cloud: full-bodied along its length, easing thinner toward rounded ends
  const top = [], bot = [], n = 24, cap = (cx, th, a0, a1) => Array.from({ length: 7 }, (_, i) => { const a = lerp(a0, a1, i / 6); return [cx + Math.cos(a) * th * 0.5, y + 0.05 * th + Math.sin(a) * th * 0.5]; });
  const thAt = u => h * (0.45 + 0.55 * Math.pow(Math.sin(Math.PI * u), 0.35)) * (0.85 + 0.15 * Math.sin(u * 9 + x0 * 0.01));
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = lerp(x0, x1, u), th = thAt(u);
    top.push([x, y - th * 0.45 + 5 * Math.sin(x / 150)]);
    bot.push([x, y + th * 0.55 - 6 * Math.abs(Math.sin(x / 60))]);
  }
  const t0 = thAt(0), t1 = thAt(1);
  return [...top, ...cap(x1, t1, -Math.PI / 2, Math.PI / 2), ...bot.reverse(), ...cap(x0, t0, Math.PI / 2, Math.PI * 1.5)];
}
function goldBands(S, t) {
  const polys = [], outlines = [];
  for (const [x0, x1, y, h, tb, drift] of BANDS) {
    const k = ease((t - tb) / 1.1);
    if (k <= 0) continue;
    const dx = drift * (t - tb), left = lerp(x1 - h * 2, x0, k);
    const p = bandPoly(left + dx, x1 + dx, y, h);
    polys.push(p); outlines.push({ pts: [...p, p[0]], w: 1.3, seed: 750, start: 'blunt', end: 'blunt', dry: 0 });
  }
  if (!polys.length) return;
  S.wash({ polys }, { mix: { gold: 0.8, too: 0.18 }, dens: 0.8, soft: 0.35, edge: [0.2, 0.1, 0.05], edgeScale: [12, 5, 2], rim: 0.3, rimW: 0.6, seed: 760 });
  S.ink(outlines, { mix: { taisha: 0.6, too: 0.4 }, dens: 0.55, bleed: 0.2, bleedW: 0.6, rough: 0.02, kasure: 0, core: 0.2, striate: 0, seed: 770 });
}

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    L = new SimLayer(film, { region: [-100, -60, 3800, 1140], density: 0.75, paperSeed: 23, pigments: ['ai', 'turq', 'kusa', 'too', 'taisha', 'sumi', 'stone', 'enji'],
      params: { swirl: 0.25, pin: 0.9, maskRough: 0.15, rim: 0.8, level: 0.8, relax: 0.7, sigma: 9, ...simOverrides() }, defaults: { rough: 0.2, bristle: 0.02 } });
    paint(L);
    F = new SimLayer(film, { region: [480, 250, 2560, 1000], density: 1, paperSeed: 23, pigments: ['ai', 'turq', 'kusa', 'too', 'taisha', 'sumi', 'stone', 'enji'],
      params: { swirl: 0.2, pin: 0.9, maskRough: 0.15, rim: 0.8, level: 0.8, relax: 0.7, ...simOverrides() }, defaults: { rough: 0.2, bristle: 0.02 } });
    paintFront(F);
  },
  scenes: [{
    id: 'k1', t0: 0, paperSeed: 23,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.04 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      F.advanceTo(t); F.renderInto(S, ctx.comp);
      S.ink(waves(t), { ...WAVEINK, seed: 710 });
      // the rocks are outlined in a fine ink line as they are named
      const outline = [];
      [[MO, ROCK_GIRL, W.N01.girl - 0.3], [FA, ROCK_BOY, W.N01.boy - 0.3]].forEach(([rk, c, t0], i) => {
        const k = ease((t - t0) / 0.45);
        if (k <= 0) return;
        const pts = rockShape(rk, c);
        outline.push({ pts: [...pts, [rk.x - rk.w * 0.5, rk.y], pts[0]], w: 2.2, seed: 780 + i, start: 'taper', end: 'taper', dry: 0, reveal: k });
      });
      if (outline.length) S.ink(outline, { ...INK, seed: 790 });
      const tops = CLUSTERS.filter(c => t > c.t + 0.25).map((c, i) => ({ pts: c.poly.slice(0, 17), w: 1.3, seed: 850 + i, start: 'taper', end: 'taper', dry: 0,
        reveal: ease((t - c.t - 0.25) / 0.3) }));
      if (tops.length) S.ink(tops, { mix: { sumi: 0.7, kusa: 0.4 }, dens: 0.8, bleed: 0.2, bleedW: 0.6, rough: 0.02, kasure: 0, core: 0.2, striate: 0, seed: 860 });
      goldBands(S, t);
      const f = n01Faces(t, W, { moWake: W.N01.girl + 0.8, faWake: W.N01.boy + 0.8, moBlinks: [9.0], faBlinks: [10.9] });
      drawFace(S, MO, f.mo, { ey: 0.56, dx: 0.13, er: 0.035 }, 900);
      drawFace(S, FA, f.fa, { ey: 0.56, dx: 0.13, er: 0.033 }, 910);
    },
  }],
};
