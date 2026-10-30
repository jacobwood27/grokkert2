// Concept D — Four seasons in a breath. The same lakeside turns through the year, one season per line of the story: spring as
// it is painted ("once upon a time"), summer as the girl appears, autumn as the boy appears, winter on "loved each other very much",
// spring again at the end. Each change is a wet front sweeping across the page: it lifts the old season's color and the new one
// floods in right behind it. Petals, butterflies, falling leaves and snow keep the air moving.
import { SimLayer } from '../brush.js';
import { layerInv } from '../composite.js';
import { rng, lerp, clamp01, chaikin, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, fillV, ridgePoly, blush, drawFace } from './lib2.js';

const DUR = 12.5, LINES = { N01: 2.6 };
let W = null, SKY = null, MID = null, GROUND = null, TREE = null, GL = null, BL = null;
const MO = { x: 1070, y: 900, w: 220, h: 150 }, FA = { x: 830, y: 914, w: 266, h: 178 };
const PIGS = ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'];
const SHORE = chaikin([[-160, 842], [300, 852], [700, 840], [1100, 850], [1500, 836], [1900, 846], [2080, 840]], 1, false);
const ridge = pts => chaikin(pts, 1, false);
const WAVES = [4.25, 6.15, 8.15, 10.35], WDUR = 0.9;                 // summer, autumn, winter, spring again
const SEASON = t => (t < WAVES[0] ? 0 : t < WAVES[1] ? 1 : t < WAVES[2] ? 2 : t < WAVES[3] ? 3 : 4);
const CANOPY = [[1330, 470, 150], [1560, 440, 170], [1740, 430, 150], [1830, 610, 120], [1480, 580, 110], [1640, 310, 110]];
const TRUNK = [[1760, 1170], [1722, 1000], [1742, 880], [1682, 760], [1600, 662], [1512, 592], [1432, 540]];
const BRANCHES = [[[1682, 760], [1780, 690], [1862, 640], [1930, 628]], [[1600, 662], [1640, 560], [1700, 470], [1742, 428]], [[1512, 592], [1420, 602], [1330, 582], [1262, 600]],
  [[1432, 540], [1372, 480], [1300, 450]], [[1640, 560], [1560, 500], [1500, 440]]];
const CAM = cameraPath([[0, 960, 540, 1.0], [3.0, 962, 548, 1.02], [12.5, 985, 610, 1.1]]);

// a season change: the front sweeps left to right, lifting the old color in bands; new color is laid right behind it
function sweep(L, t0, region, amt = 0.93) {
  const [x0, y0, x1, y1] = region, n = 12;
  for (let i = 0; i < n; i++) {
    const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n);
    L.lift({ poly: [[a - 40, y0], [b + 40, y0], [b - 20, y1], [a - 100, y1]], t: t0 + WDUR * i / n, dur: WDUR / n * 1.3, amt, soft: 60 });
  }
}
const linear = u => clamp01(u);
function band(L, y, r, pig, t0, seed, x0 = -200, x1 = 2120, water = 0.45) {
  L.stroke({ pts: [[x0, y], [960, y + 10 * Math.sin(seed)], [x1, y]], t0: t0 + 0.07 + (y + 120) / 1300 * 0.08, dur: WDUR, r: r * 1.25, water, pig, seed, taper: [0.02, 0.02], ease: linear, rough: 0.3 });
}
const SKIES = [
  [[40, { ai: 0.2, turq: 0.05 }, 95], [200, { ai: 0.1, enji: 0.08 }, 80], [340, { enji: 0.16, too: 0.05 }, 80], [470, { too: 0.14, enji: 0.04 }, 80], [575, { too: 0.07, enji: 0.03 }, 70]],     // spring
  [[40, { ai: 0.34, turq: 0.12 }, 95], [200, { ai: 0.22, turq: 0.08 }, 80], [340, { ai: 0.1, turq: 0.06 }, 80], [470, { turq: 0.05, too: 0.04 }, 80], [575, { turq: 0.04, too: 0.03 }, 70]],     // summer
  [[40, { ai: 0.12, enji: 0.1 }, 95], [200, { too: 0.2, enji: 0.12 }, 80], [340, { too: 0.34, shu: 0.05 }, 80], [470, { too: 0.3, enji: 0.08 }, 80], [575, { too: 0.22, enji: 0.05 }, 70]],     // autumn
  [[40, { ai: 0.12, sumi: 0.04, enji: 0.03 }, 95], [200, { ai: 0.07, enji: 0.04 }, 80], [340, { ai: 0.04, enji: 0.03 }, 80], [470, { enji: 0.03 }, 80], [575, { enji: 0.02, ai: 0.02 }, 70]], // winter
  [[40, { ai: 0.2, turq: 0.05 }, 95], [200, { ai: 0.1, enji: 0.08 }, 80], [340, { enji: 0.16, too: 0.05 }, 80], [470, { too: 0.14, enji: 0.04 }, 80], [575, { too: 0.07, enji: 0.03 }, 70]],     // spring
];
const GROUNDS = [
  [[880, { kusa: 0.13, too: 0.2 }], [990, { kusa: 0.2, too: 0.12 }], [1100, { kusa: 0.22, too: 0.08, ai: 0.04 }]],
  [[880, { kusa: 0.3, turq: 0.06 }], [990, { kusa: 0.36, ai: 0.05 }], [1100, { kusa: 0.36, ai: 0.08 }]],
  [[880, { too: 0.3, shu: 0.08 }], [990, { too: 0.26, enji: 0.1, kusa: 0.05 }], [1100, { taisha: 0, enji: 0.12, too: 0.2, sumi: 0.02 }]],
  [[880, { ai: 0.03 }], [990, { ai: 0.05, enji: 0.02 }], [1100, { ai: 0.06, enji: 0.03 }]],
  [[880, { kusa: 0.13, too: 0.2 }], [990, { kusa: 0.2, too: 0.12 }], [1100, { kusa: 0.22, too: 0.08, ai: 0.04 }]],
];
const FOLIAGE = [{ enji: 0.45, too: 0.04 }, { kusa: 0.45, turq: 0.08, too: 0.06 }, { shu: 0.3, too: 0.3, enji: 0.12 }, null, { enji: 0.5, too: 0.05 }];

function canopy(L, t0, pig, seedBase, spread = 0.6) {
  CANOPY.forEach(([cx, cy, sz], ci) => {
    const R = rng('can', seedBase + ci), n = Math.round(sz / 5);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + ci, r = sz * Math.sqrt((i + 0.5) / n);
      const x = cx + Math.cos(a) * r * 1.2, y = cy + Math.sin(a) * r * 0.72;
      L.stroke({ pts: [[x - 8, y], [x + 8, y + 3]], t0: t0 + (x - 1150) / 900 * WDUR * spread + R() * 0.1, dur: 0.07, r: 12 + R() * 12, water: 0.6,
        pig: Object.fromEntries(Object.entries(pig).map(([k, v]) => [k, v * (0.7 + 0.6 * R())])), seed: seedBase * 100 + ci * 50 + i, taper: [0.2, 0.2] });
    }
  });
}
function paint() {
  // spring, painted: sky, the far range and lake (these stay all year), the meadow, the tree
  for (let i = 0; i < 5; i++) { const y = -20 + i * 140, pts = [[-200, y], [960, y + 8], [2120, y]];
    SKY.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.15 + i * 0.08, dur: 0.4, r: 92, water: 0.65, pig: {}, seed: 100 + i, taper: [0.02, 0.02] }); }
  SKIES[0].forEach(([y, pig, r], i) => SKY.stroke({ pts: [[-200, y], [960, y + 12], [2120, y]], t0: 0.6 + i * 0.12, dur: 0.5, r, water: 0.3, pig, seed: 120 + i, taper: [0.02, 0.02] }));
  SKY.dry(1.5, 0.3, 40);
  const far = ridge([[-160, 540], [40, 500], [180, 462], [300, 478], [430, 432], [560, 462], [700, 492], [850, 470], [1000, 505], [1150, 530], [1300, 480], [1500, 440], [1700, 460], [2080, 450]]);
  fill(MID, ridgePoly(far, 1150), { yTo: 620, t0: 1.1, dur: 0.5, r: 24, water: 0.4, pig: { ai: 0.12, enji: 0.06, turq: 0.02 }, pigLast: {}, fadeFrom: 0.5, seed: 300, gap: 0.62, rowDur: 0.4 });
  MID.dry(1.65, 0.25, 40);
  const lake = [[-160, 622], [2080, 622], ...SHORE.slice().reverse()];
  fill(MID, lake, { t0: 1.85, dur: 0.4, r: 26, water: 0.42, pig: { enji: 0.03, ai: 0.03 }, pigLast: { ai: 0.1, turq: 0.04 }, seed: 400, gap: 0.7, rowDur: 0.3 });
  MID.freezeAt = 3.0;
  const meadow = [...SHORE, [2080, 1170], [-160, 1170]];
  GROUNDS[0].forEach(([y, pig], i) => GROUND.stroke({ pts: [[-200, y], [960, y + 6], [2120, y]], t0: 2.2 + i * 0.1, dur: 0.4, r: 70, water: 0.45, pig, seed: 500 + i, mask: meadow }));
  GROUND.dry(2.8, 0.25, 40);
  canopy(TREE, 2.9, FOLIAGE[0], 1, 0.5);
  // the turns of the year
  for (let s = 1; s <= 4; s++) {
    const t0 = WAVES[s - 1];
    sweep(SKY, t0, [-200, -120, 2120, 640]);
    SKIES[s].forEach(([y, pig, r], i) => band(SKY, y, r, pig, t0 + i * 0.02, 130 + s * 10 + i, -200, 2120, 0.4));
    SKY.dry(t0 + WDUR + 0.45, 0.3, 40);
    sweep(GROUND, t0 + 0.05, [-200, 820, 2120, 1200], s === 3 ? 0.97 : 0.93);
    GROUNDS[s].forEach(([y, pig], i) => band(GROUND, y, 70, pig, t0 + 0.05 + i * 0.03, 520 + s * 10 + i, -200, 2120, 0.45));
    GROUND.dry(t0 + WDUR + 0.5, 0.3, 40);
    sweep(TREE, t0 + 0.1, [1100, 180, 2080, 800], 0.95);
    if (FOLIAGE[s]) canopy(TREE, t0 + 0.25, FOLIAGE[s], 10 + s);
    TREE.dry(t0 + WDUR + 0.55, 0.3, 40);
  }
}
function paintRock(L, rk, ctrl, t0, seed, light, shade) {
  const poly = rockShape(rk, ctrl);
  fillV(L, poly, { t0, dur: 0.45, r: rk.w * 0.12, water: 0.42, pig: light, pigLast: shade, seed });
  L.drop({ at: [rk.x - rk.w * 0.18, rk.y - rk.h * 0.7], t: t0 + 0.4, r: rk.w * 0.2, water: 0.05, pig: { too: 0.07, enji: 0.05 }, seed: seed + 5, mask: poly });
  L.dry(t0 + 0.7, 0.3, 40);
}

// the air of each season
function air(S, t) {
  const s = SEASON(t), polys = { pet: [], leaf: [], snow: [], fly: [] };
  const inSeason = (a, b) => t > a && t < b;
  // petals in spring (both springs)
  for (let i = 0; i < 40; i++) { const R = rng('pet', i), t0 = (i < 20 ? 3.0 : 11.0) + R() * 2.2, u = t - t0; if (u < 0 || (i < 20 && t > WAVES[0] + 0.6)) continue;
    const x = 1250 + R() * 700 - u * (60 + R() * 50) + 24 * Math.sin(u * 2.2 + R() * 6), y = 350 + R() * 300 + u * (55 + R() * 35); if (y > 1150) continue;
    const a = u * 3 + R() * 6, z = 7 + R() * 5; polys.pet.push(chaikin([[x - z * Math.cos(a), y - z * Math.sin(a)], [x + z * 0.5 * Math.sin(a), y - z * 0.5 * Math.cos(a)], [x + z * Math.cos(a), y + z * Math.sin(a)], [x - z * 0.5 * Math.sin(a), y + z * 0.5 * Math.cos(a)]], 2, true)); }
  // butterflies in summer
  if (inSeason(WAVES[0] + 0.4, WAVES[1] + 0.3)) for (let i = 0; i < 3; i++) {
    const u = t - WAVES[0], x = 500 + i * 380 + 120 * Math.sin(u * 1.3 + i * 2), y = 700 - i * 40 + 50 * Math.sin(u * 2.1 + i), f = Math.abs(Math.sin(u * 22 + i));
    polys.fly.push(ellipse(x - 7 * f, y, 9 * f + 2, 7, 12, 0.4), ellipse(x + 7 * f, y, 9 * f + 2, 7, 12, -0.4)); }
  // leaves in autumn, whirling down
  if (inSeason(WAVES[1] + 0.3, WAVES[2] + 0.9)) for (let i = 0; i < 44; i++) { const R = rng('leaf', i), t0 = WAVES[1] + 0.3 + R() * 1.8, u = t - t0; if (u < 0) continue;
    const x = 1150 + R() * 800 - u * (90 + R() * 80) + 40 * Math.sin(u * 3 + R() * 6), y = 300 + R() * 400 + u * (90 + R() * 60); if (y > 1150) continue;
    const a = u * 5 + R() * 6, z = 9 + R() * 6; polys.leaf.push([[x - z * Math.cos(a), y - z * Math.sin(a)], [x + z * 0.35 * Math.sin(a), y - z * 0.35 * Math.cos(a)], [x + z * Math.cos(a), y + z * Math.sin(a)], [x - z * 0.35 * Math.sin(a), y + z * 0.35 * Math.cos(a)]]); }
  // snow in winter
  if (inSeason(WAVES[2] + 0.2, WAVES[3] + 0.8)) for (let i = 0; i < 130; i++) { const R = rng('snow', i), t0 = WAVES[2] + 0.2 + R() * 1.4, u = t - t0; if (u < 0) continue;
    const y = ((R() * 1100 + u * (60 + R() * 50)) % 1150) - 40, x = R() * 2000 - 40 + 20 * Math.sin(u * 1.5 + i); const z = 2.5 + R() * 3; polys.snow.push(ellipse(x, y, z, z, 8)); }
  if (polys.pet.length) S.wash({ polys: polys.pet }, { mix: { enji: 1, too: 0.08 }, dens: 0.28, soft: 0.6, edge: [0.3, 0.1, 0.05], edgeScale: [8, 4, 2], seed: 60 });
  if (polys.fly.length) S.wash({ polys: polys.fly }, { mix: { too: 1, shu: 0.1 }, dens: 0.6, soft: 0.4, edge: [0.2, 0.1, 0.05], edgeScale: [8, 4, 2], seed: 61 });
  if (polys.leaf.length) S.wash({ polys: polys.leaf }, { mix: { shu: 0.7, too: 0.5, enji: 0.3 }, dens: 0.6, soft: 0.4, edge: [0.3, 0.1, 0.05], edgeScale: [8, 4, 2], rim: 0.5, rimW: 0.6, seed: 62 });
  if (polys.snow.length) S.knockout(polys.snow, { soft: 0.8, thr: 0.35, amt: 0.9, edge: [0.1, 0.05, 0.02], edgeScale: [6, 3, 2] });
}

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    const prm = { swirl: 0.35, pin: 0.9, maskRough: 0.2, ...simOverrides() };
    SKY = new SimLayer(film, { region: [-200, -120, 2120, 640], density: 0.6, paperSeed: 7, pigments: PIGS, params: prm, defaults: { rough: 0.3 } });
    MID = new SimLayer(film, { region: [-160, 360, 2080, 900], density: 0.8, paperSeed: 7, pigments: PIGS, params: prm });
    GROUND = new SimLayer(film, { region: [-200, 820, 2120, 1180], density: 0.7, paperSeed: 7, pigments: PIGS, params: prm });
    TREE = new SimLayer(film, { region: [1100, 160, 2080, 820], density: 0.8, paperSeed: 7, pigments: PIGS, params: prm });
    GL = new SimLayer(film, { region: [MO.x - 160, MO.y - 200, MO.x + 160, MO.y + 30], density: 1, paperSeed: 7, pigments: PIGS, params: prm });
    BL = new SimLayer(film, { region: [FA.x - 190, FA.y - 230, FA.x + 190, FA.y + 30], density: 1, paperSeed: 7, pigments: PIGS, params: prm });
    paint();
    paintRock(GL, MO, ROCK_GIRL, W.N01.girl - 0.1, 1500, { stone: 0.12, enji: 0.07, too: 0.03 }, { stone: 0.22, enji: 0.08, ai: 0.04 });
    paintRock(BL, FA, ROCK_BOY, W.N01.boy - 0.1, 1600, { stone: 0.14, ai: 0.06 }, { stone: 0.26, ai: 0.1, enji: 0.03 });
    blush(GL, MO, W.N01.loved + 0.5, 0.45, 1700); blush(BL, FA, W.N01.loved + 0.4, 0.4, 1710);
    GL.freezeAt = 10.5; BL.freezeAt = 10.5;
  },
  scenes: [{
    id: 'k9', t0: 0, paperSeed: 7,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx;
      for (const L of [SKY, MID, GROUND, TREE]) { L.advanceTo(t); L.renderInto(S, ctx.comp); }
      // the tree's bones, drawn once in spring; snow along them in winter
      const g = ease((t - 1.6) / 0.5);
      if (g > 0) {
        const trunk = { pts: TRUNK.slice(0, Math.max(2, Math.round(TRUNK.length * g))), w: 30, seed: 780, start: 'blunt', end: 'taper', dry: 0.1 };
        const br = BRANCHES.map((b, i) => ({ pts: b, w: i < 3 ? 12 : 8, seed: 790 + i, start: 'blunt', end: 'taper', dry: 0.05, reveal: ease((t - 1.9 - i * 0.05) / 0.3) })).filter(b => b.reveal > 0);
        S.ink([trunk, ...br], { mix: { sumi: 1, taisha: 0.25 }, dens: 1.25, bleed: 0.3, bleedW: 1.0, rough: 0.04, kasure: 0.15, core: 0.3, striate: 0.2, seed: 785 });
      }
      const snow = between(t, WAVES[2] + 0.5, WAVES[2] + 1.6) * (1 - between(t, WAVES[3] + 0.2, WAVES[3] + 0.9));
      if (snow > 0) S.knockout([...BRANCHES.map(b => b.map(([x, y]) => [x, y - 5])), TRUNK.slice(3).map(([x, y]) => [x - 4, y - 6])].map(line => {
        const top = line.map(([x, y]) => [x, y - 5]), bot = line.map(([x, y]) => [x, y + 1]).reverse(); return [...top, ...bot]; }), { soft: 1.2, thr: 0.4, amt: 0.9 * snow, edge: [0.3, 0.1, 0.05], edgeScale: [10, 4, 2] });
      // the pair (each cut out of what lies behind before its paint goes on); snow caps in winter
      for (const [who, rk, lay, ctrl, tw] of [['fa', FA, BL, ROCK_BOY, W.N01.boy], ['mo', MO, GL, ROCK_GIRL, W.N01.girl]]) {
        lay.advanceTo(t);
        if (t > tw - 0.1) S.knockout([rockShape(rk, ctrl)], { soft: 0.4, thr: 0.5, amt: ease((t - tw + 0.1) / 0.4), edge: [0.1, 0.05, 0.02], edgeScale: [8, 4, 2] });
        lay.renderInto(S, ctx.comp);
        if (snow > 0 && t > tw) { const top = rockShape(rk, ctrl).slice(6, -6); S.knockout([[...top.map(([x, y]) => [x, y - 3]), ...top.map(([x, y]) => [x, y + rk.h * 0.12 * Math.sin(Math.PI * (x - rk.x + rk.w / 2) / rk.w)]).reverse()]],
          { soft: 1.5, thr: 0.4, amt: 0.95 * snow, edge: [0.4, 0.15, 0.05], edgeScale: [12, 4, 2] }); }
        const w = W.N01, t1 = tw + 0.75;
        if (t < t1) continue;
        drawFace(S, rk, { alpha: clamp01((t - t1) / 0.25), open: between(t, t1 + 0.05, t1 + 0.25), lookX: who === 'mo' ? lerp(0.1, -0.85, between(t, w.wonderful, w.wonderful + 0.5)) : 0.85,
          lookY: 0, happy: t > w.much + 0.15, mouth: 0 }, { ey: 0.58, dx: 0.13, er: who === 'mo' ? 0.037 : 0.034 }, who === 'mo' ? 900 : 910);
      }
      air(S, t);
    },
  }],
};
