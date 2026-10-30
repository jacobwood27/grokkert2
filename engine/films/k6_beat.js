// Concept A — Beat. A music video: a 120 BPM koto-and-taiko groove with the narration riding on it, and every beat lands as paint.
// Bar 0 paints the world in four strokes, bar 1 throws blossoms onto the tree on the eighths, bar 2 drops the girl rock out of the sky
// (painted in mid-air), bar 3 drops the boy, bar 4 they bounce together as the paint blooms around them, bar 5 the last hit.
import { SimLayer } from '../brush.js';
import { layerInv } from '../composite.js';
import { rng, lerp, clamp01, chaikin, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, fillV, ridgePoly, blush, drawFace, posed, posePoint, posedRock } from './lib2.js';

const DUR = 12, LINES = { N01: 2.0 }, BEAT = 0.5;
let L = null, GL = null, BL = null, W = null;
const MO = { x: 1100, y: 842, w: 230, h: 158 }, FA = { x: 830, y: 858, w: 280, h: 190 };
const SUN = [600, 336];
const SHORE = [[-160, 835], [200, 846], [500, 838], [800, 850], [1100, 842], [1400, 826], [1650, 805], [1850, 790], [2080, 782]];
const T_IN = { mo: 4.0, fa: 6.0 };
const ridge = pts => chaikin(pts, 1, false);
const WORLD_PIG = ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'];
const ROCK_PIG = ['stone', 'enji', 'too', 'ai', 'turq', 'sumi', 'kusa', 'shu'];

function paintWorld(Lr) {
  // beat 0: the sky, wet and colored in one sweep
  for (let i = 0; i < 6; i++) {
    const y = 5 + i * 118, pts = [[-160, y], [960, y + 8], [2080, y]];
    Lr.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.02 + i * 0.03, dur: 0.26, r: 90, water: 0.7, pig: {}, seed: 100 + i, taper: [0.02, 0.02] });
  }
  [[40, { ai: 0.26, turq: 0.06 }, 95], [175, { ai: 0.12, enji: 0.08 }, 70], [300, { enji: 0.2, too: 0.04 }, 75], [420, { too: 0.28, enji: 0.08 }, 80], [560, { too: 0.08, enji: 0.04 }, 70]]
    .forEach(([y, pig, r], i) => { const pts = [[-160, y], [960, y + 12 * Math.sin(i)], [2080, y]];
      Lr.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.12 + i * 0.04, dur: 0.3, r, water: 0.3, pig, seed: 200 + i, taper: [0.03, 0.03] }); });
  Lr.dry(0.4, 0.14, 40);
  // beat 1: the sun, stamped
  const sun = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI * 2.15 - 1.3; sun.push([SUN[0] + Math.cos(a) * 24, SUN[1] + Math.sin(a) * 24]); }
  Lr.stroke({ pts: sun, t0: 0.55, dur: 0.24, r: 36, water: 0.24, pig: { enji: 0.6, too: 0.26, shu: 0.14 }, seed: 210, taper: [0.02, 0.02], rough: 0.25, loadEnd: 1 });
  // beat 2: the mountains
  const far = ridge([[-160, 540], [40, 500], [180, 462], [300, 478], [430, 432], [560, 462], [700, 492], [850, 470], [1000, 505], [1150, 530], [1260, 560], [1400, 470], [1600, 422], [1760, 455], [2080, 470]]);
  fill(Lr, ridgePoly(far, 1150), { yTo: 610, t0: 0.95, dur: 0.36, r: 24, water: 0.4, pig: { ai: 0.11, enji: 0.07, turq: 0.015 }, pigLast: {}, fadeFrom: 0.5, seed: 300, gap: 0.62, rowDur: 0.3 });
  Lr.dry(1.32, 0.14, 40);
  const near = ridge([[-160, 580], [20, 545], [150, 520], [280, 540], [420, 510], [560, 550], [700, 590], [900, 612], [1100, 590], [1330, 548], [1500, 560], [1740, 556], [2080, 560]]);
  fill(Lr, ridgePoly(near, 1150), { yTo: 624, t0: 1.45, dur: 0.33, r: 20, water: 0.38, pig: { ai: 0.28, enji: 0.12, sumi: 0.02 }, pigLast: { ai: 0.02 }, fadeFrom: 0.55, seed: 340, gap: 0.62, rowDur: 0.28 });
  Lr.dry(1.8, 0.14, 40);
  // beat 3: the lake and the bank
  const lake = [[-160, 604], [2080, 604], ...SHORE.slice().reverse()];
  fill(Lr, lake, { t0: 2.0, dur: 0.24, r: 26, water: 0.42, pig: { enji: 0.03, ai: 0.03 }, pigLast: { ai: 0.11, turq: 0.045 }, seed: 400, bristle: 0.5, rowDur: 0.2, gap: 0.7 });
  const bank = [...SHORE, [2080, 1170], [-160, 1170]];
  fill(Lr, bank, { t0: 2.1, dur: 0.26, r: 54, water: 0.5, pig: { kusa: 0.13, too: 0.2 }, pigLast: { kusa: 0.2, too: 0.1, ai: 0.05, enji: 0.03 }, seed: 500, rowDur: 0.2, gap: 0.8 });
  Lr.dry(2.4, 0.14, 40);
  // bar 1: the tree in one slash, branches, then a cluster of blossom on every eighth
  const trunk = [[1760, 1170], [1722, 1000], [1742, 880], [1682, 760], [1600, 662], [1512, 592], [1432, 540]];
  Lr.stroke({ pts: trunk, t0: 2.5, dur: 0.22, r: 25, water: 0.26, pig: { sumi: 1.3, enji: 0.14 }, seed: 700, taper: [0.02, 0.4], loadEnd: 0.7, bristle: 0.5 });
  [[[1682, 760], [1780, 690], [1862, 640], [1930, 628]], [[1600, 662], [1640, 560], [1700, 470], [1742, 428]], [[1512, 592], [1420, 602], [1330, 582], [1262, 600]],
    [[1432, 540], [1372, 480], [1300, 450]]].forEach((b, i) => Lr.stroke({ pts: b, t0: 2.72 + i * 0.04, dur: 0.14, r: i < 3 ? 10 : 7, water: 0.22, pig: { sumi: 1.4, enji: 0.1 }, seed: 710 + i, taper: [0.04, 0.75] }));
  const masses = [[1330, 500, 150], [1560, 470, 170], [1740, 450, 150], [1830, 640, 125], [1480, 600, 105], [1640, 330, 110]];
  Lr.dry(2.9, 0.1, 40);
  masses.forEach(([cx, cy, sz], ci) => {
    const R = rng('bloom', ci), n = Math.round(sz / 5), t0 = 3.0 + ci * 0.125;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + ci, r = sz * Math.sqrt((i + 0.5) / n);
      const x = cx + Math.cos(a) * r * 1.2, y = cy + Math.sin(a) * r * 0.72;
      Lr.stroke({ pts: [[x - 8, y], [x + 8, y + 3]], t0: t0 + (i / n) * 0.12, dur: 0.05, r: 12 + R() * 12, water: 0.65, pig: { enji: 0.38 + 0.3 * R(), too: R() > 0.7 ? 0.06 : 0 },
        seed: 800 + ci * 50 + i, taper: [0.2, 0.2] });
    }
    Lr.drop({ at: [cx + 8, cy - 4], t: t0 + 0.15, r: 16, water: 0.06, pig: { enji: 1.0, ai: 0.12 }, seed: 890 + ci });
  });
  // splashes that bloom where the two land, and on the big beats
  const splash = (t, x, y, pig, n, seed) => { const R = rng('spl', seed); for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = 40 + R() * 150; Lr.drop({ at: [x + Math.cos(a) * d * 1.6, y + Math.sin(a) * d * 0.35 + 12], t: t + R() * 0.08, r: 10 + R() * 22, water: 0.2, pig, seed: seed + i }); } };
  splash(T_IN.mo, MO.x, MO.y, { enji: 0.45, too: 0.05 }, 7, 1000);
  splash(T_IN.fa, FA.x, FA.y, { ai: 0.35, turq: 0.12 }, 7, 1100);
  splash(8.0, 965, 860, { too: 0.5, enji: 0.1 }, 8, 1200);
  splash(10.0, 965, 870, { enji: 0.4, too: 0.2 }, 12, 1300);
}
function paintRock(Rl, rk, ctrl, t0, seed, light, shade) {
  const poly = rockShape(rk, ctrl);
  fillV(Rl, poly, { t0, dur: 0.26, r: rk.w * 0.13, water: 0.42, pig: light, pigLast: shade, seed, rowDur: 0.18 });
  Rl.drop({ at: [rk.x - rk.w * 0.18, rk.y - rk.h * 0.7], t: t0 + 0.22, r: rk.w * 0.2, water: 0.05, pig: { too: 0.06, enji: 0.05 }, seed: seed + 5, mask: poly });
  Rl.dry(t0 + 0.5, 0.3, 40);
}

// how each rock moves: it falls in (painted in mid-air), lands in a squash, then hops on the beat; both leap at the end
function pose(who, t) {
  const tin = T_IN[who], rk = who === 'mo' ? MO : FA, side = who === 'mo' ? -1 : 1;
  if (t < tin - 0.4) return null;
  if (t < tin) { const u = (t - (tin - 0.4)) / 0.4; return { dy: -560 * (1 - u * u), sx: 0.94, sy: 1.08, rot: 0 }; }
  let dy = 0, sx = 1, sy = 1, rot = 0, dx = 0;
  const beat = Math.floor((t + 1e-6) / BEAT) * BEAT, u = (t - beat) / BEAT;
  const land = Math.exp(-(t - Math.max(tin, beat)) / 0.07);
  let h = 0;
  if (t >= 10.0 && t < 10.5) { const k = (t - 10) / 0.5; dy = -120 * 4 * k * (1 - k); }                   // the leap on the last hit
  else if (t >= 10.5) { h = 0; }
  else if (t >= 8.0) h = 26;                                                                               // bar 4: together, bigger
  else if (who === 'mo' && t >= tin + 0.5 && t < 6.0) h = 16;                                             // she can't keep still
  else if (t >= 7.0) h = 14;
  if (h) { dy = -h * 4 * u * (1 - u); sy += 0.05 * Math.sin(Math.PI * u); sx -= 0.035 * Math.sin(Math.PI * u); }
  const big = t >= tin && t < tin + 0.6 ? Math.exp(-(t - tin) / 0.11) : 0;
  const fin = t >= 10.5 ? Math.exp(-(t - 10.5) / 0.12) : 0;
  sy -= 0.16 * Math.max(big, fin, h ? land * 0.6 : 0); sx += 0.13 * Math.max(big, fin, h ? land * 0.6 : 0);
  if (t >= 8.0 && t < 10) rot = side * 0.06 * Math.sin(Math.PI * (t - 8) / 1.0);                          // they rock toward each other
  const lean = between(t, 9.1, 9.35) * (1 - between(t, 9.7, 10.0));                                       // "much": they bump
  dx += -side * 22 * lean; rot += -side * 0.05 * lean;
  if (t >= 10.8) { const b = Math.sin((t - 10.8) * 5) * Math.exp(-(t - 10.8) * 2.2); sy += 0.03 * b; sx -= 0.02 * b; }  // settle, breathing
  return { dx, dy, sx, sy, rot };
}
function faceFor(who, t, W) {
  const tin = T_IN[who], w = W.N01;
  if (t < tin + 0.08) return null;
  const happy = t > w.much + 0.15 || (t > 10.0 && t < 10.6);
  const look = who === 'mo' ? (t > 5.95 ? -0.85 : 0.1) : 0.85;
  return { alpha: clamp01((t - tin - 0.08) / 0.12), open: between(t, tin + 0.1, tin + 0.22), lookX: look, lookY: 0, happy, mouth: 0 };
}

// paint droplets thrown up where each rock lands
function droplets(t) {
  const out = [];
  [[T_IN.mo, MO, { enji: 1, too: 0.1 }, 1], [T_IN.fa, FA, { ai: 0.8, turq: 0.4 }, 2], [8.0, { x: 965, y: 860 }, { too: 1, enji: 0.3 }, 3], [10.5, { x: 965, y: 862 }, { enji: 0.8, too: 0.6 }, 4]]
    .forEach(([t0, c, mix, s]) => {
      const u = t - t0;
      if (u < 0 || u > 0.9) return;
      const R = rng('drop', s), polys = [];
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI * (0.1 + 0.8 * R()), sp = 380 + R() * 520, x = c.x + Math.cos(a) * sp * u * 1.2, y = c.y - 20 + Math.sin(a) * sp * u + 0.5 * 2200 * u * u;
        if (y > c.y + 30) continue;
        const r = (3 + R() * 6) * (1 - 0.4 * u);
        polys.push(ellipse(x, y, r, r * 1.2, 10));
      }
      if (polys.length) out.push({ polys, mix });
    });
  return out;
}
// a big brush swipe across the frame on the bar lines
function swipes(t, cam) {
  const out = [];
  [[3.86, 'lr', { enji: 0.6, too: 0.1 }], [5.86, 'rl', { ai: 0.5, turq: 0.2 }], [7.86, 'lr', { too: 0.6, enji: 0.15 }]].forEach(([t0, dir, mix]) => {
    const u = (t - t0) / 0.32;
    if (u < 0 || u > 1) return;
    const vw = 1920 / cam.zoom, vh = 1080 / cam.zoom, x0 = cam.x - vw * 0.75, x1 = cam.x + vw * 0.75, head = lerp(x0 - vw * 0.3, x1 + vw * 0.9, ease(u));
    const tail = head - vw * 0.9, y = cam.y + vh * 0.05, th = vh * 0.9;
    const pts = [];
    for (let i = 0; i <= 16; i++) { const k = i / 16, x = lerp(tail, head, k); pts.push([x, y - th * 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.3)) + 20 * Math.sin(k * 7)]); }
    for (let i = 16; i >= 0; i--) { const k = i / 16, x = lerp(tail, head, k); pts.push([x, y + th * 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.3)) + 16 * Math.sin(k * 5)]); }
    const poly = dir === 'lr' ? pts : pts.map(([x, yy]) => [2 * cam.x - x, yy]);
    out.push({ poly, mix, a: Math.sin(Math.PI * u) });
  });
  return out;
}

const BASE = cameraPath([[0, 960, 540, 1.0], [2.4, 960, 540, 1.0], [2.9, 960, 565, 1.07], [3.8, 990, 600, 1.12], [4.12, 1110, 700, 1.46], [5.8, 1100, 702, 1.5],
  [6.12, 830, 714, 1.44], [7.8, 850, 704, 1.42], [8.12, 965, 690, 1.3], [9.8, 965, 684, 1.34], [10.3, 960, 560, 1.03], [12, 960, 556, 1.05]]);
function camera(t) {
  const c = BASE(t);
  if (t >= 2.0) {
    const b = Math.floor(t / BEAT) * BEAT, down = Math.abs((b / 2) - Math.round(b / 2)) < 1e-6;
    c.zoom *= 1 + (down ? 0.05 : 0.018) * Math.exp(-(t - b) / 0.11);
  }
  for (const th of [4.0, 6.0, 8.0, 10.5]) { const u = t - th; if (u >= 0 && u < 0.35) { const e = Math.exp(-u / 0.08); c.x += 7 * e * Math.sin(u * 90); c.y += 9 * e * Math.sin(u * 75 + 1); } }
  return c;
}

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    const params = { swirl: 0.45, ...simOverrides() };
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 7, pigments: WORLD_PIG, params });
    GL = new SimLayer(film, { region: [MO.x - 170, MO.y - 220, MO.x + 170, MO.y + 30], density: 1, paperSeed: 7, pigments: ROCK_PIG, params: { swirl: 0.2, pin: 0.9, maskRough: 0.15 } });
    BL = new SimLayer(film, { region: [FA.x - 200, FA.y - 250, FA.x + 200, FA.y + 30], density: 1, paperSeed: 7, pigments: ROCK_PIG, params: { swirl: 0.2, pin: 0.9, maskRough: 0.15 } });
    paintWorld(L);
    paintRock(GL, MO, ROCK_GIRL, T_IN.mo - 0.34, 1500, { stone: 0.18, enji: 0.07, too: 0.03 }, { stone: 0.26, enji: 0.08, ai: 0.04 });
    paintRock(BL, FA, ROCK_BOY, T_IN.fa - 0.34, 1600, { stone: 0.2, ai: 0.06 }, { stone: 0.3, ai: 0.1, enji: 0.03 });
    blush(GL, MO, W.N01.loved + 0.15, 0.4, 1700); blush(BL, FA, W.N01.loved + 0.1, 0.34, 1710);
  },
  scenes: [{
    id: 'k6', t0: 0, paperSeed: 7,
    camera: (u, t) => camera(t),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t, cam } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      for (const d of droplets(t)) S.wash({ polys: d.polys }, { mix: d.mix, dens: 0.55, soft: 0.5, edge: [0.2, 0.1, 0.05], edgeScale: [8, 4, 2], rim: 0.6, rimW: 0.6, seed: 40 });
      // the characters, each cut out of the world before its own paint goes on
      for (const [who, rk, lay, ctrl] of [['fa', FA, BL, ROCK_BOY], ['mo', MO, GL, ROCK_GIRL]]) {
        lay.advanceTo(t);
        const p = pose(who, t);
        if (!p) continue;
        const shadowK = clamp01(1 + p.dy / 160);
        S.wash({ polys: [ellipse(rk.x + (p.dx || 0), rk.y + 6, rk.w * 0.5 * (0.6 + 0.4 * shadowK), 11 * (0.6 + 0.4 * shadowK), 24)] },
          { mix: { ai: 0.6, enji: 0.4 }, dens: 0.22 * shadowK, soft: 0.8, edge: [0.2, 0.1, 0.05], edgeScale: [10, 4, 2], seed: 30 });
        const sil = rockShape(rk, ctrl).map(q => posePoint(rk, p, q));
        const inset = sil.map(([x, y]) => [lerp(x, rk.x + (p.dx || 0), 0.012), lerp(y, rk.y + (p.dy || 0) - rk.h * 0.4, 0.012)]);
        if (t > T_IN[who] - 0.34) S.knockout([inset], { soft: 0.4, thr: 0.5, amt: clamp01((t - T_IN[who] + 0.34) / 0.12), edge: [0.1, 0.05, 0.02], edgeScale: [8, 4, 2] });
        lay.renderInto(S, ctx.comp, layerInv(posed(rk, p)));
        const f = faceFor(who, t, W);
        if (f) { f.rot = p.rot; drawFace(S, posedRock(rk, p), f, { ey: 0.58, dx: 0.13, er: who === 'mo' ? 0.037 : 0.034 }, who === 'mo' ? 900 : 910); }
      }
    },
  }],
};
