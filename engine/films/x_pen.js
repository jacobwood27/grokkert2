// Experiment: the world drawn in felt pen, then colored only with drops of pigment. The pen draws the whole picture line by line
// (an even, dark, slightly wobbly line, the way a felt tip moves); then each area is wetted with clear water and drops of color
// fall into it and bloom out to the edges of the wet, and everything is left to dry (blooms, tide lines, granulation).
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse, catmull, arcLengths } from '../shapes.js';
import { simOverrides, cameraPath, fill } from './lib2.js';
import { rockPolyPts } from './lib3.js';

const DUR = 16;
const PEN_END = 4.6, LIFT = 0.02, PEN0 = 0.3;          // the pen finishes by PEN_END; a short lift between lines; it starts at PEN0
let L = null, PEN = [];

// a hand-drawn line through pts: resampled finely, with a slow tremor across it
function hand(pts, seed, amp = 1.1, closed = false) {
  const P = catmull(closed ? [...pts, pts[0]] : pts, 5, false), R = rng('hand', seed), a = R() * 6.3, b = R() * 6.3;
  return P.map((p, i) => {
    const q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
    const n = (Math.sin(i * 0.19 + a) * 0.6 + Math.sin(i * 0.053 + b) * 0.4) * amp;
    return [p[0] - (q[1] - o[1]) / d * n, p[1] + (q[0] - o[0]) / d * n];
  });
}
const circle = (x, y, r, n = 28) => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * 6.2832) * r, y + Math.sin(k / n * 6.2832) * r]);
// a scalloped outline (a blossom cloud, a bush): bumps around a circle
function scallop(x, y, r, bumps, seed) {
  const R = rng('scallop', seed), out = [];
  for (let k = 0; k < bumps; k++) {
    const a0 = (k / bumps) * 6.2832, a1 = ((k + 1) / bumps) * 6.2832, rr = r * (0.9 + 0.2 * R());
    for (let j = 0; j <= 6; j++) { const u = j / 6, a = lerp(a0, a1, u), bump = Math.sin(Math.PI * u) * r * 0.16; out.push([x + Math.cos(a) * (rr + bump), y + Math.sin(a) * (rr + bump) * 0.85]); }
  }
  return out;
}
const rockAt = (x, y, w, h, seed) => rockPolyPts(w, h, seed).map(([u, v]) => [x + u, y + v]);

// ---- the drawing: [points, closed?] in the order a hand would draw them
const RIDGE = [[-40, 470], [140, 420], [300, 360], [420, 400], [560, 330], [720, 395], [900, 350], [1100, 420], [1300, 380], [1480, 430], [1700, 390], [1960, 440]];
const NEAR = [[-40, 540], [200, 492], [420, 520], [640, 498], [860, 552]];
const SHORE_FAR = [[-40, 562], [700, 556], [1400, 560], [1960, 554]], SHORE = [[-40, 712], [500, 700], [1000, 706], [1500, 698], [1960, 708]];
const SUN = [470, 245, 58];
const TRUNK = [[1650, 1090], [1632, 900], [1604, 760], [1582, 640], [1562, 560]];
const BRANCHES = [[[1586, 655], [1480, 562], [1340, 472], [1180, 432]], [[1572, 600], [1622, 482], [1702, 402]], [[1562, 562], [1522, 452], [1442, 362]], [[1612, 765], [1762, 702], [1862, 692]]];
const BLOSSOM = [[1190, 420, 62], [1320, 380, 70], [1450, 340, 74], [1580, 410, 70], [1705, 380, 66], [1830, 470, 62], [1410, 470, 54], [1880, 640, 56]];
const BOY = rockAt(790, 905, 250, 205, 600), GIRL = rockAt(1070, 912, 205, 170, 650);
const FLOWERS = [[120, 990], [230, 1040], [330, 960], [80, 1060], [1500, 1010], [1640, 1050], [1760, 980], [1860, 1050], [420, 1060]];
const IRISES = [[160, 700], [260, 690], [1880, 700]];

function drawing() {
  const out = [], add = (pts, seed, closed = false, amp = 1.1) => out.push(hand(pts, seed, amp, closed));
  add(RIDGE, 1); add(NEAR, 2);
  add(circle(...SUN, 30), 3, true, 0.7);
  add(scallop(1150, 170, 70, 7, 4).map(([x, y]) => [x * 1.0, y]), 4, true, 0.6); add(scallop(300, 120, 55, 6, 5), 5, true, 0.6);
  add(SHORE_FAR, 6); add(SHORE, 7);
  [[260, 620, 120], [700, 640, 160], [1180, 610, 100], [520, 670, 90]].forEach(([x, y, l], i) => add([[x - l / 2, y], [x + l / 2, y + 2]], 8 + i, false, 0.5));
  // the tree: both sides of the trunk, then the branches
  const side = s => TRUNK.map(([x, y], i) => [x + s * lerp(20, 8, i / (TRUNK.length - 1)), y]);
  add(side(-1), 20); add(side(1), 21);
  BRANCHES.forEach((b, i) => add(b, 22 + i));
  BLOSSOM.forEach(([x, y, r], i) => add(scallop(x, y, r, 7, 30 + i), 30 + i, true, 0.6));
  // the two rocks, their eyes (happy, closed), a little smile each
  add(BOY, 50, true, 0.8); add(GIRL, 51, true, 0.8);
  for (const [cx, cy, w] of [[790, 905 - 120, 250], [1070, 912 - 100, 205]]) for (const s of [-1, 1]) add([[cx + s * w * 0.14 - 10, cy + 4], [cx + s * w * 0.14, cy - 6], [cx + s * w * 0.14 + 10, cy + 4]], 52 + s + cx, false, 0.3);
  // irises at the water, grass, flowers in the corners
  IRISES.forEach(([x, y], i) => { for (let k = 0; k < 4; k++) add([[x + k * 12 - 18, y + 40], [x + k * 12 - 14 + (k - 1.5) * 8, y - 50 - (k % 2) * 25]], 60 + i * 10 + k, false, 0.4);
    add(scallop(x - 4, y - 70, 14, 3, 70 + i), 70 + i, true, 0.3); });
  for (let k = 0; k < 11; k++) { const x = 90 + k * 170 + (k % 3) * 25, y = 790 + (k % 4) * 70; if (x > 640 && x < 1200 && y < 930) continue; add([[x - 12, y - 16], [x - 4, y], [x, y - 24], [x + 4, y], [x + 12, y - 15]], 80 + k, false, 0.3); }
  FLOWERS.forEach(([x, y], i) => add(scallop(x, y, 22, 5, 100 + i), 100 + i, true, 0.4));
  // the pen's timetable
  const lens = out.map(pts => arcLengths(pts)), total = lens.reduce((a, Ls) => a + Ls[Ls.length - 1], 0);
  const speed = total / (PEN_END - PEN0 - LIFT * (out.length - 1));
  let t = PEN0;
  return out.map((pts, i) => { const Ls = lens[i], len = Ls[Ls.length - 1], dur = Math.max(0.02, len / speed); const e = { pts, Ls, len, t0: t, dur }; t += dur + LIFT; return e; });
}

// ---- the color: clear water on an area, then drops that bloom through it
function color(Lr) {
  let t = PEN_END + 0.35;
  const wet = (poly, s, water = 0.62, r = 34) => { fill(Lr, poly, { t0: t, dur: 0.3, r, gap: 0.8, water, pig: {}, seed: s, rowDur: 0.18 }); t += 0.34; };
  const K = p => Object.fromEntries(Object.entries(p).map(([n, v]) => [n, v * 1.9]));
  const drops = (list, pig, s, r = 38, water = 0.3, gap = 0.08) => { list.forEach(([x, y], k) => Lr.drop({ at: [x, y], t: t + k * gap, r: r * 1.9, water, pig: K(pig), seed: s + k, rough: 1.3 })); t += list.length * gap + 0.1; };
  const CLOUDS = [scallop(1150, 170, 70, 7, 4), scallop(300, 120, 55, 6, 5)];
  CLOUDS.forEach(c => Lr.reserve(c, 0, DUR + 1));
  const keep = []; BLOSSOM.forEach(([x, y, r], i) => keep.push(['tree', scallop(x, y, r, 7, 30 + i)]));
  keep.push(['rocks', BOY], ['rocks', GIRL]); FLOWERS.forEach(([x, y], i) => keep.push(['flowers', scallop(x, y, 22, 5, 100 + i)]));
  const until = {};
  const sky = [[-40, -80], [1960, -80], ...[...RIDGE].reverse()];
  wet(sky, 900, 0.6, 50);
  drops([[60, 40], [330, 20], [600, 50], [870, 20], [1140, 50], [1410, 25], [1680, 50], [1920, 30]], { ai: 0.5, turq: 0.2 }, 910, 60, 0.3, 0.05);
  drops([[180, 170], [560, 150], [950, 190], [1330, 160], [1720, 200]], { enji: 0.36 }, 920, 52, 0.3, 0.05);
  drops([[100, 330], [430, 300], [760, 320], [1090, 300], [1420, 330], [1750, 320]], { too: 0.45, enji: 0.1 }, 930, 50, 0.3, 0.05);
  Lr.drop({ at: [SUN[0], SUN[1]], t, r: SUN[2] * 0.95, water: 0.25, pig: { shu: 1.1, enji: 0.2 }, seed: 940, rough: 1 }); t += 0.3;
  Lr.dry(t, 0.4, 30); t += 0.5;
  wet([...RIDGE, [1960, 562], [-40, 562]], 950, 0.55, 30);
  drops([[150, 460], [450, 430], [760, 450], [1050, 470], [1350, 450], [1650, 450], [1900, 480]], { ai: 0.32, enji: 0.2 }, 960, 36);
  drops([[200, 520], [520, 530]], { ai: 0.3, kusa: 0.12 }, 970, 30);
  wet([...SHORE_FAR, [1960, 700], [-40, 712]], 980, 0.55, 30);
  drops([[200, 620], [650, 640], [1100, 630], [1550, 630], [1850, 650]], { ai: 0.3, turq: 0.2 }, 990, 40);
  Lr.drop({ at: [SUN[0], 640], t, r: 26, water: 0.3, pig: { shu: 0.35 }, seed: 995, rough: 1 }); t += 0.2;
  Lr.dry(t, 0.4, 30); t += 0.5;
  wet([...SHORE, [1960, 1170], [-40, 1170]], 1000, 0.55, 40);
  const G = []; for (let y = 770; y < 1120; y += 110) for (let x = -20 + ((y / 110) % 2) * 120; x < 1960; x += 240) G.push([x, y]);
  drops(G, { kusa: 0.42, too: 0.16 }, 1010, 42, 0.32, 0.02);
  drops([[600, 880], [1400, 880], [1000, 1080], [200, 1100], [1750, 1060]], { kusa: 0.4, ai: 0.15 }, 1040, 40, 0.3, 0.05);
  Lr.dry(t, 0.4, 30); t += 0.5;
  // the tree: the trunk in one warm brown stroke, the blossoms each a small wet cloud with pink dropped in
  until.tree = t;
  Lr.stroke({ pts: TRUNK, t0: t, dur: 0.3, r: 13, water: 0.3, pig: { sumi: 0.5, shu: 0.12, too: 0.1 }, seed: 1040, taper: [0.02, 0.4] }); t += 0.3;
  BRANCHES.forEach((b, i) => Lr.stroke({ pts: b, t0: t + i * 0.04, dur: 0.15, r: 4, water: 0.2, pig: { sumi: 0.4, shu: 0.1 }, seed: 1045 + i, taper: [0.05, 0.8] })); t += 0.3;
  BLOSSOM.forEach(([x, y, r], i) => { Lr.drop({ at: [x, y], t: t + i * 0.06, r: r * 0.95, water: 0.55, pig: {}, seed: 1050 + i, rough: 1.3 });
    Lr.drop({ at: [x - r * 0.2, y - r * 0.15], t: t + i * 0.06 + 0.12, r: r * 0.5, water: 0.3, pig: i % 2 ? { enji: 1.0 } : { enji: 0.75, too: 0.06 }, seed: 1060 + i, rough: 1.2 });
    Lr.drop({ at: [x + r * 0.3, y + r * 0.2], t: t + i * 0.06 + 0.2, r: r * 0.32, water: 0.25, pig: { enji: 1.2, ai: 0.08 }, seed: 1070 + i, rough: 1.2 }); });
  t += BLOSSOM.length * 0.06 + 0.4;
  // the rocks: each wetted to its outline, gray dropped in, and a blush
  until.rocks = t;
  [[BOY, { stone: 0.45, ai: 0.12 }, 790, 905, 250, 205], [GIRL, { stone: 0.35, enji: 0.2, too: 0.06 }, 1070, 912, 205, 170]].forEach(([poly, pig, x, y, w, h], i) => {
    fill(Lr, poly, { t0: t, dur: 0.2, r: 24, gap: 0.8, water: 0.55, pig: {}, seed: 1100 + i * 10, rowDur: 0.12 });
    Lr.drop({ at: [x - w * 0.15, y - h * 0.6], t: t + 0.25, r: w * 0.3, water: 0.3, pig, seed: 1101 + i * 10, rough: 1.2, mask: poly });
    Lr.drop({ at: [x + w * 0.2, y - h * 0.3], t: t + 0.35, r: w * 0.25, water: 0.3, pig, seed: 1102 + i * 10, rough: 1.2, mask: poly });
    for (const s of [-1, 1]) Lr.drop({ at: [x + s * w * 0.2, y - h * 0.42], t: t + 0.8, r: 12, water: 0.12, pig: { enji: 0.5 }, seed: 1105 + i * 10 + s, mask: poly });
    t += 0.45;
  });
  // flowers and irises last: one drop each
  until.flowers = t;
  keep.forEach(([k, poly]) => Lr.reserve(poly, 0, until[k] - 0.02));
  FLOWERS.forEach(([x, y], i) => Lr.drop({ at: [x, y], t: t + i * 0.07, r: 20, water: 0.35, pig: [{ enji: 0.8 }, { too: 0.8 }, { enji: 0.5, ai: 0.25 }, { enji: 0.6, shu: 0.1 }][i % 4], seed: 1150 + i, rough: 1.2 }));
  IRISES.forEach(([x, y], i) => Lr.drop({ at: [x - 4, y - 70], t: t + 0.3 + i * 0.07, r: 14, water: 0.3, pig: { ai: 0.5, enji: 0.45 }, seed: 1170 + i, rough: 1.2 }));
  Lr.dry(t + 1.8, 1.5, 12);
}

export default {
  dur: DUR,
  async init(film) {
    PEN = drawing();
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 61,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.4, ...simOverrides() } });
    color(L);
  },
  scenes: [{
    id: 'xpen', t0: 0, paperSeed: 61,
    camera: cameraPath([[0, 960, 540, 1.0], [DUR, 960, 560, 1.04]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      // the pen: every line drawn so far, and the one it is drawing now up to where the tip is
      const strokes = [];
      PEN.forEach((e, i) => {
        if (t <= e.t0) return;
        const u = clamp01((t - e.t0) / e.dur);
        let pts = e.pts;
        if (u < 1) { const x = u * e.len; let k = 1; while (k < e.Ls.length - 1 && e.Ls[k] < x) k++; const f = (x - e.Ls[k - 1]) / Math.max(1e-6, e.Ls[k] - e.Ls[k - 1]);
          pts = [...e.pts.slice(0, k), [lerp(e.pts[k - 1][0], e.pts[k][0], f), lerp(e.pts[k - 1][1], e.pts[k][1], f)]]; }
        if (pts.length > 1) strokes.push({ pts, w: 2.4, seed: 500 + i, start: 'blunt', end: 'blunt', dry: 0, load: 1, wobble: 0 });
      });
      if (strokes.length) S.ink(strokes, { mix: { sumi: 1, ai: 0.12 }, dens: 1.15, bleed: 0.06, bleedW: 0.7, rough: 0.04, bristles: 1, kasure: 0, core: 0.9, striate: 0, pool: 0.08, seed: 501 });
    },
  }],
};
