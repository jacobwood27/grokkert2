// Concept 5 — Moonlight. Masking fluid dabbed on for the moon, its path on the water and the stars; a deep night washed around
// them; when it has dried the fluid is rubbed away and the white of the paper becomes the light. Fireflies gather at the pair.
import { SimLayer } from '../brush.js';
import { lerp, clamp01, chaikin, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, fillV, ridgePoly, blush, drawFace, n01Faces } from './lib2.js';

const DUR = 12, LINES = { N01: 2.6 };
let L = null, W = null;
const MOON = { x: 1390, y: 250, r: 78 };
const HORIZON = 640, SHORE = 868;
const MO = { x: 1070, y: 918, w: 190, h: 128 }, FA = { x: 842, y: 932, w: 232, h: 156 };
const circle = (cx, cy, r, n = 40) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cy + r * Math.sin(i / n * 2 * Math.PI)]);
const ridge = pts => chaikin(pts, 1, false);

// masking fluid: the moon, a scatter of stars placed by hand, and the moon's path on the water
const STARS = [[180, 120, 3.2], [330, 250, 2.4], [520, 90, 2.8], [640, 330, 2.2], [770, 170, 3.4], [930, 60, 2.4], [1010, 300, 2.6], [1140, 140, 2.2],
  [1600, 110, 3.0], [1720, 330, 2.4], [1830, 190, 2.8], [260, 420, 2.2], [880, 440, 2.4], [1210, 410, 2.2], [1560, 460, 2.0], [420, 170, 2.0], [1860, 440, 2.2]];
const PATH = [[0, 16, 46], [-8, 38, 30], [10, 58, 38], [-4, 84, 22], [6, 112, 28], [-6, 146, 16], [4, 182, 12]].map(([dx, dy, w]) => {
  const x = MOON.x + dx, y = HORIZON + dy, h = 2.6;
  return [[x - w, y], [x - w * 0.3, y - h], [x + w * 0.4, y - h * 0.8], [x + w, y], [x + w * 0.3, y + h], [x - w * 0.4, y + h * 0.8]];
});
const MASKS = [{ poly: circle(MOON.x, MOON.y, MOON.r), t: 0.15 }, ...STARS.map(([x, y, r], i) => ({ poly: circle(x, y, r, 10), t: 0.3 + i * 0.022 })),
  ...PATH.map((p, i) => ({ poly: p, t: 0.72 + i * 0.03 }))];
const RUB = { t: 3.25, dur: 0.5 };            // the fluid is rubbed off left to right

function paint(Lr) {
  for (const m of MASKS) Lr.reserve(m.poly, m.t, RUB.t + 0.02);
  // the night: wet the sky, then indigo high, violet, and a teal glow at the horizon
  for (let i = 0; i < 6; i++) {
    const y = -10 + i * 120, pts = [[-120, y], [960, y + 6], [2040, y]];
    Lr.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.5 + i * 0.06, dur: 0.36, r: 88, water: 0.62, pig: {}, seed: 10 + i, taper: [0.02, 0.02] });
  }
  const band = (y, pig, t0, r, seed, dir) => {
    const pts = [[-120, y], [960, y + 8], [2040, y]];
    Lr.stroke({ pts: dir < 0 ? pts.reverse() : pts, t0, dur: 0.45, r, water: 0.3, pig, seed, taper: [0.02, 0.02] });
  };
  band(40, { ai: 0.72, enji: 0.08, sumi: 0.02 }, 0.95, 100, 20, 1);
  band(210, { ai: 0.42, enji: 0.2 }, 1.07, 84, 21, -1);
  band(370, { ai: 0.2, enji: 0.17 }, 1.19, 78, 22, 1);
  band(520, { ai: 0.08, turq: 0.1, enji: 0.05 }, 1.31, 72, 23, -1);
  band(610, { turq: 0.06, ai: 0.03, too: 0.03 }, 1.43, 50, 24, 1);
  Lr.dry(1.95, 0.4, 40);
  // far hills, dark against the sky, sitting on the water
  const hills = ridge([[-120, 606], [140, 570], [330, 588], [520, 548], [700, 580], [900, 598], [1080, 572], [1260, 596], [1500, 560], [1700, 590], [2040, 575]]);
  fill(Lr, ridgePoly(hills, HORIZON + 4), { t0: 2.3, dur: 0.35, r: 16, water: 0.36, pig: { ai: 0.52, sumi: 0.12, enji: 0.1 }, seed: 40, gap: 0.7, rowDur: 0.25 });
  // the lake: dark and still, lighter toward the near shore
  const lake = [[-120, HORIZON], [2040, HORIZON], [2040, SHORE + 40], [-120, SHORE + 40]];
  fill(Lr, lake, { t0: 2.35, dur: 0.45, r: 30, water: 0.44, pig: { turq: 0.06, ai: 0.07, enji: 0.04 }, pigLast: { ai: 0.3, enji: 0.14 }, seed: 50, gap: 0.62, rowDur: 0.3 });
  // the near bank
  const bank = [...ridge([[-120, SHORE + 6], [300, SHORE - 4], [700, SHORE + 8], [1100, SHORE - 6], [1500, SHORE + 4], [2040, SHORE - 8]]), [2040, 1150], [-120, 1150]];
  fill(Lr, bank, { t0: 2.6, dur: 0.4, r: 40, water: 0.42, pig: { ai: 0.36, enji: 0.14, sumi: 0.05, kusa: 0.04 }, pigLast: { ai: 0.46, enji: 0.16, sumi: 0.1 }, seed: 60, gap: 0.62, rowDur: 0.3 });
  Lr.dry(3.02, 0.25, 40);
  // the glow around the moon: lifted out of the sky with a damp brush
  Lr.lift({ poly: circle(MOON.x, MOON.y, 150), t: 3.85, dur: 0.5, amt: 0.32, soft: 70 });
  Lr.lift({ poly: circle(MOON.x, MOON.y, 105), t: 3.9, dur: 0.45, amt: 0.25, soft: 30 });
  // the rocks: violet shade on the far side, moonlight on the near (right) side, a lifted rim where the light catches
  moonRock(Lr, MO, rockShape(MO, ROCK_GIRL), W.N01.girl - 0.1, 300, { ai: 0.04, enji: 0.05, stone: 0.05 });
  moonRock(Lr, FA, rockShape(FA, ROCK_BOY), W.N01.boy - 0.1, 400, { ai: 0.06, enji: 0.04, stone: 0.07 });
  blush(Lr, MO, W.N01.loved + 0.4, 0.4, 500);
  blush(Lr, FA, W.N01.loved + 0.3, 0.36, 510);
}
function moonRock(Lr, rk, poly, t0, seed, lit) {
  // in shadow first: a silhouette only a little darker than the bank, laid with the bank
  fill(Lr, poly, { t0: 2.72, dur: 0.25, r: rk.h * 0.2, water: 0.4, pig: { ai: 0.2, enji: 0.07, sumi: 0.05 }, seed: seed - 50, gap: 0.8, rowDur: 0.2 });
  // named: the moonlight finds it
  Lr.lift({ poly, t: t0 - 0.05, dur: 0.55, amt: 0.93, soft: 3 });
  const shade = { ai: lit.ai * 3.2, enji: lit.enji * 2.0, sumi: 0.02, stone: lit.stone * 1.3 };
  fillV(Lr, poly, { t0: t0 + 0.4, dur: 0.45, r: rk.w * 0.12, water: 0.42, pig: shade, pigLast: lit, seed });
  Lr.dry(t0 + 0.9, 0.3, 40);
  // the rim of moonlight along the upper right of the crown
  const top = poly.filter(([x]) => x > rk.x - rk.w * 0.05);
  const inner = top.map(([x, y]) => [lerp(x, rk.x, 0.1), lerp(y, rk.y - rk.h * 0.35, 0.1)]).reverse();
  Lr.lift({ poly: [...top, ...inner], t: t0 + 1.05, dur: 0.3, amt: 0.6, soft: 4 });
}

// the masking fluid itself, visible (a pale rubbery yellow) until it is rubbed away
function fluid(S, t) {
  const polys = [];
  for (const m of MASKS) {
    if (t < m.t) continue;
    const cx = m.poly.reduce((a, p) => a + p[0], 0) / m.poly.length;
    const rub = clamp01((t - RUB.t - (cx / 1920) * RUB.dur * 0.6) / 0.12);         // a sweep from left to right
    if (rub >= 1) continue;
    polys.push(m.poly);
  }
  if (polys.length) S.wash({ polys }, { mix: { too: 0.5, sumi: 0.12, stone: 0.3 }, dens: 0.22, soft: 0.5, edge: [0.2, 0.1, 0.05], edgeScale: [10, 4, 2], rim: 0.8, rimW: 0.6, seed: 90 });
}
// stars that catch the eye: a soft four-point glint, breathing
function twinkle(S, t) {
  if (t < RUB.t + 0.6) return;
  const a = clamp01((t - RUB.t - 0.6) / 0.8), polys = [];
  [0, 4, 8, 10, 13].forEach((si, k) => {
    const [x, y, r] = STARS[si], s = r * (2.4 + 1.4 * Math.sin(t * (1.3 + k * 0.23) + k * 1.7));
    polys.push([[x - s * 1.8, y], [x - r * 0.4, y - r * 0.4], [x, y - s * 1.8], [x + r * 0.4, y - r * 0.4], [x + s * 1.8, y], [x + r * 0.4, y + r * 0.4], [x, y + s * 1.8], [x - r * 0.4, y + r * 0.4]]);
  });
  S.knockout(polys, { soft: 0.6, thr: 0.4, amt: 0.7 * a, edge: [0.2, 0.1, 0.05], edgeScale: [8, 4, 2] });
}
// fireflies: they drift in, gather between the two on "loved", and rise on "much"
const FLIES = Array.from({ length: 13 }, (_, i) => ({ x: 420 + (i * 137) % 1200, y: 760 + ((i * 71) % 190), ph: i * 1.37, sp: 0.5 + (i % 5) * 0.12, t0: 4.2 + i * 0.18 }));
function fireflies(S, t) {
  const tl = W.N01.loved, tm = W.N01.much;
  const glow = [], core = [];
  FLIES.forEach((f, i) => {
    if (t < f.t0) return;
    const on = clamp01((t - f.t0) / 0.6) * (0.55 + 0.45 * Math.sin(t * 2.3 * f.sp + f.ph));
    let x = f.x + 40 * Math.sin(t * 0.5 * f.sp + f.ph), y = f.y + 26 * Math.sin(t * 0.7 * f.sp + f.ph * 2);
    const g = between(t, tl - 0.2, tl + 1.4), gx = 956 + 70 * Math.cos(i * 2.4 + t * 0.6), gy = 800 + 36 * Math.sin(i * 1.9 + t * 0.7);
    x = lerp(x, gx, g); y = lerp(y, gy, g) - 90 * between(t, tm, tm + 2.4) * (0.6 + 0.4 * Math.sin(i));
    if (on < 0.05) return;
    glow.push({ p: ellipse(x, y, 5 + 3 * on, 5 + 3 * on, 14), a: on });
    core.push(ellipse(x, y, 1.6 + 0.8 * on, 1.6 + 0.8 * on, 10));
  });
  if (glow.length) {
    S.knockout(glow.map(g => g.p), { soft: 3.0, thr: 0.2, amt: 0.4, edge: [0.1, 0.05, 0.02], edgeScale: [8, 4, 2] });
    S.knockout(core, { soft: 0.6, thr: 0.4, amt: 1.0, edge: [0.1, 0.05, 0.02], edgeScale: [6, 3, 2] });
    S.wash({ polys: core }, { mix: { too: 1 }, dens: 0.35, soft: 0.8, edge: [0.1, 0.05, 0.02], edgeScale: [6, 3, 2], seed: 95 });
  }
}

const CAM = cameraPath([[0, 960, 540, 1.0], [3.0, 962, 545, 1.01], [12, 1000, 600, 1.08]]);

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    L = new SimLayer(film, { region: [-100, -60, 2020, 1140], density: 1, paperSeed: 13, pigments: ['ai', 'sumi', 'enji', 'turq', 'too', 'kusa', 'stone', 'shu'],
      params: { swirl: 0.25, pin: 0.9, maskRough: 0.2, rim: 0.8, level: 0.8, relax: 0.7, ...simOverrides() }, defaults: { rough: 0.25, bristle: 0.03 } });
    paint(L);
  },
  scenes: [{
    id: 'k5', t0: 0, paperSeed: 13,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.03 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      fluid(S, t);
      twinkle(S, t);
      const f = n01Faces(t, W, { moWake: W.N01.girl + 1.3, faWake: W.N01.boy + 1.3, moBlinks: [9.1], faBlinks: [11.0] });
      drawFace(S, MO, f.mo, { ey: 0.56, dx: 0.13, er: 0.036 }, 900);
      drawFace(S, FA, f.fa, { ey: 0.56, dx: 0.13, er: 0.034 }, 910);
      fireflies(S, t);
    },
  }],
};
