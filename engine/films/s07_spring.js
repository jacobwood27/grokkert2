// Scene 7 — spring at the creek: the lost boy. The creek paints itself (cherry on the far bank, yellow kerria, a clear stream);
// Grokkert, grown, sits at his usual spot. A little boy walks in along the bank, crying, lost. "How did a rock call to a
// human?": a trail of blooms opens across the ground from Grokkert to the boy; the boy hears, finds him and comes over. The iron in
// Grokkert streams out of him like filings along a magnet's lines and becomes a compass on his crown, which floats down into the boy's
// cupped hands; "Thank you, Grokkert!"; he reads the needle, runs off the way it points, and there is his mother, out looking for him:
// she kneels and he runs into her arms ("Another soul helped").
// The boy is the Kaguya-style drawn child (engine/chars/drawn.js) walked by footstep-planned gait (engine/chars/motion.js).
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse, chaikin } from '../shapes.js';
import { between, ease, loadWords, loadMouth, simOverrides, cameraPath, fill, blinkAt } from './lib2.js';
import { RockActor, GROK_KID, breathe, liftAccents, callRing, paintSky, flowerMass, paintTree, foliage, paintCreek, thickPoly, paintMeadow, bloomBank, bandPoly, archBridge, pine, iris, hydrangea, scalePig, streamGlints, teahouse, grassTufts } from './lib3.js';
import { compass, giftFlow } from '../props.js';
import { DrawnHuman, CHILD, TEEN } from '../chars/drawn.js';
import { Walker, track, lagged, smooth, smoother, armIK, armMix } from '../chars/motion.js';
import { flutter, drawPetals, falling, snow, fireflies, dragonfly } from '../chars/particles.js';

const DUR = 23.8;
const LINES = { N14: 1.2, N15: 10.0, B01: 17.6, N16: 21.0 };
let W = null, L = null, GK = null, BOY = null, MUM = null, MOUTH = null;
const GX = 700, GY = 905;
export const GROWN = { ...GROK_KID, w: 250, h: 190, poly: GROK_KID.poly.map(([x, y]) => [x * 250 / 122, y * 190 / 92]), seed: 1320,
  veins: GROK_KID.veins.map(v => ({ ...v, r: v.r * 1.8 })) };

// the stream's centre line and banks (shared by every creek scene)
export const CREEK = [[-160, 800], [500, 750], [1000, 700], [1500, 650], [2080, 610]];
const creekY = x => { for (let i = 1; i < CREEK.length; i++) if (x <= CREEK[i][0]) { const [a, b] = [CREEK[i - 1], CREEK[i]], u = (x - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], u); } return CREEK[CREEK.length - 1][1]; };
// the young tree beside his spot: a sapling when the boy first comes; it grows with every visit (age 0..3)
function sapling(Lr, t0, x, y, age, season, seed) {
  const H = [58, 150, 250, 320][Math.min(3, Math.floor(age))] + (age % 1) * 60, r = 2.2 + age * 2.4, lean = 10 + age * 4;
  const top = [x + lean, y - H], mid = [x + lean * 0.35, y - H * 0.55];
  Lr.stroke({ pts: [[x, y], mid, top], t0, dur: 0.2, r, water: 0.2, pig: { sumi: 1.1, taisha: 0.15 }, seed, taper: [0.03, 0.75], bristle: 0.6 });
  const limbs = age < 0.5 ? [] : [[[x + lean * 0.3, y - H * 0.45], [x - H * 0.28, y - H * 0.72]], [[x + lean * 0.5, y - H * 0.62], [x + H * 0.32, y - H * 0.86]], [[x + lean * 0.7, y - H * 0.78], [x - H * 0.12, y - H * 1.02]]];
  limbs.forEach((l, i) => Lr.stroke({ pts: [l[0], [lerp(l[0][0], l[1][0], 0.5), lerp(l[0][1], l[1][1], 0.5) - 6], l[1]], t0: t0 + 0.15 + i * 0.04, dur: 0.12, r: r * 0.45, water: 0.2, pig: { sumi: 1.0, taisha: 0.12 }, seed: seed + 1 + i, taper: [0.05, 0.85], bristle: 0.5 }));
  const crown = age < 0.5 ? [[top[0], top[1] + 4, 16], [top[0] - 10, top[1] + 18, 12]] : [[top[0], top[1] + H * 0.12, H * 0.2], [x - H * 0.22, y - H * 0.7, H * 0.16], [x + H * 0.26, y - H * 0.8, H * 0.17], [x, y - H * 0.6, H * 0.15]];
  if (season !== 'winter') foliage(Lr, crown, t0 + 0.3, { seed: seed + 10, size: [6 + age * 2, 11 + age * 4], dur: 0.35, colors: {
    spring: [{ kusa: 0.3, too: 0.1 }, { enji: 0.35 }, { kusa: 0.25, too: 0.15 }], summer: [{ kusa: 0.45, ai: 0.12 }, { kusa: 0.35, too: 0.12 }, { kusa: 0.5, ai: 0.2 }],
    autumn: [{ shu: 0.5, enji: 0.2 }, { too: 0.55, shu: 0.15 }, { enji: 0.55, shu: 0.1 }] }[season] });
  else {
    // winter: bare, a few fine twigs off the ends of the limbs, and a thin line of snow along the tops of the limbs
    limbs.forEach((l, i) => {
      const [a, b] = l, d = [b[0] - a[0], b[1] - a[1]];
      [[0.62, 0.5, -1], [0.82, 0.42, 1]].forEach(([u, k, sd], j) => { const p0 = [a[0] + d[0] * u, a[1] + d[1] * u];
        Lr.stroke({ pts: [p0, [p0[0] + d[0] * k * 0.5 - sd * d[1] * 0.25, p0[1] + d[1] * k * 0.5 + sd * d[0] * 0.25]], t0: t0 + 0.3 + i * 0.03 + j * 0.02, dur: 0.06, r: r * 0.22,
          water: 0.16, pig: { sumi: 0.9, taisha: 0.1 }, seed: seed + 20 + i * 3 + j, taper: [0.1, 0.9] }); });
      Lr.lift({ poly: bandPoly([[a[0], a[1] - r * 0.4], [b[0], b[1] - r * 0.3]], 2.6, 1.2), t: t0 + 1.4 + i * 0.02, dur: 0.1, amt: 0.75, soft: 1.2 });
    });
  }
}
export function paintCreekScene(Lr, season, t0 = -8.0, seed = 7000, age = 0) {
  const S = {
    spring: { top: { ai: 0.3, turq: 0.14 }, cloud: { enji: 0.2, too: 0.05 }, low: { too: 0.18, enji: 0.06 }, trees: [{ enji: 0.42 }, { enji: 0.25, too: 0.03 }, { enji: 0.55, ai: 0.04 }],
      bank: { kusa: 0.13, too: 0.18 }, bank2: { kusa: 0.2, too: 0.1, ai: 0.04 }, near: { far: { kusa: 0.08, ai: 0.04, turq: 0.015 }, near: { kusa: 0.15, too: 0.08, ai: 0.015 } },
      frame: [{ enji: 0.4 }, { enji: 0.25, too: 0.02 }, { enji: 0.55, ai: 0.05 }, { enji: 0.16 }], flowers: [{ too: 1.15, shu: 0.08 }, { enji: 1.1 }, { enji: 0.6, shu: 0.2 }, { too: 0.9 }, { ai: 0.55, enji: 0.5 }, { enji: 0.8, too: 0.1 }] },
    summer: { top: { ai: 0.4, turq: 0.2 }, cloud: { ai: 0.05, enji: 0.05 }, low: { enji: 0.05, too: 0.07 }, trees: [{ kusa: 0.45, ai: 0.12 }, { kusa: 0.35, too: 0.1 }, { kusa: 0.5, ai: 0.2 }],
      bank: { kusa: 0.2, too: 0.12 }, bank2: { kusa: 0.28, ai: 0.08 }, near: { far: { kusa: 0.1, ai: 0.05, turq: 0.02 }, near: { kusa: 0.18, too: 0.07, ai: 0.03 } },
      frame: [{ kusa: 0.45, too: 0.15 }, { kusa: 0.5, ai: 0.12 }, { kusa: 0.35, too: 0.22 }], flowers: [{ ai: 0.85, turq: 0.25 }, { enji: 1.1, shu: 0.15 }, { too: 1.1 }, { ai: 0.6, enji: 0.55 }, { enji: 0.85 }, { ai: 0.7, turq: 0.35 }] },
    autumn: { top: { ai: 0.24, turq: 0.08 }, cloud: { too: 0.12, enji: 0.12 }, low: { too: 0.3, shu: 0.05 }, trees: [{ shu: 0.45, enji: 0.25 }, { too: 0.5, shu: 0.15 }, { enji: 0.5, shu: 0.1 }],
      bank: { too: 0.2, kusa: 0.08, shu: 0.03 }, bank2: { too: 0.14, kusa: 0.12, enji: 0.03 }, near: { far: { too: 0.08, kusa: 0.05, enji: 0.02 }, near: { too: 0.13, kusa: 0.07, shu: 0.02 } },
      frame: [{ shu: 0.55, enji: 0.3 }, { too: 0.55, shu: 0.2 }, { enji: 0.6, shu: 0.12 }, { shu: 0.4, too: 0.3 }], flowers: [{ enji: 1.0, shu: 0.15 }, { too: 1.1, shu: 0.1 }, { shu: 0.75, too: 0.3 }, { ai: 0.55, enji: 0.6 }, { enji: 0.7, ai: 0.1 }] },
    winter: { top: { ai: 0.2, sumi: 0.03 }, cloud: { ai: 0.06, enji: 0.04 }, low: { enji: 0.06, too: 0.04 }, trees: [{ ai: 0.1, sumi: 0.05 }, { stone: 0.12 }, { ai: 0.08 }],
      bank: { ai: 0.05, stone: 0.05 }, bank2: { ai: 0.08, stone: 0.06 }, near: { far: { ai: 0.035, stone: 0.02 }, near: { ai: 0.05, stone: 0.03, enji: 0.01 } },
      frame: [{ kusa: 0.5, ai: 0.35, sumi: 0.05 }, { kusa: 0.4, ai: 0.4 }], flowers: [{ enji: 1.1, shu: 0.25 }, { enji: 1.2 }] },
  }[season];
  const R = rng('creek', seed), res0 = t0 - 0.2;
  paintSky(Lr, t0 + 0.05, { top: S.top, cloud: S.cloud, low: S.low, horizon: 440, seed: seed + 100 });
  const far = [[-160, 470], [300, 420], [700, 450], [1100, 400], [1500, 440], [2080, 410]];
  fill(Lr, [...far, [2080, 560], [-160, 560]], { t0: t0 + 1.9, dur: 0.4, r: 28, gap: 0.8, water: 0.4, pig: season === 'winter' ? { ai: 0.1, sumi: 0.03 } : { ai: 0.14, enji: 0.04, turq: 0.02 }, pigLast: { ai: 0.02 }, seed: seed + 200 });
  fill(Lr, [[-160, 520], [2080, 480], [2080, 530], [1500, 572], [1000, 622], [500, 672], [-160, 722]], { t0: t0 + 2.2, dur: 0.3, r: 34, gap: 0.8, water: 0.42, pig: S.bank, pigLast: S.bank2, seed: seed + 210 });
  Lr.dry(t0 + 2.55, 0.25, 40);
  // the far bank's trees
  const trunks = [[180, 560], [520, 540], [1250, 520], [1620, 530], [1920, 545]];
  trunks.forEach(([x, y], i) => Lr.stroke({ pts: [[x, y + 60], [x + 5, y + 20], [x - 3, y - 20]], t0: t0 + 2.6 + i * 0.03, dur: 0.12, r: 3.4, water: 0.2, pig: { sumi: 0.5, enji: 0.08 }, seed: seed + 300 + i, taper: [0.1, 0.7] }));
  const grow = 1 + 0.11 * age;
  foliage(Lr, trunks.flatMap(([x, y], i) => [[x, y - 55 * grow, (78 + (i % 2) * 22) * grow], [x + 55 * grow, y - 25, 50 * grow], [x - 50 * grow, y - 20, 46 * grow]]), t0 + 2.75, { colors: S.trees, seed: seed + 320, size: [11, 20], dur: 0.4 });
  // across the water, the years: a hut, then a few houses, then a little village (lit windows in the winter dusk)
  [[1010, 552, 0.21, 1], [862, 556, 0.17, 2], [1128, 548, 0.18, 2], [758, 560, 0.15, 2.9], [1206, 554, 0.16, 2.9], [930, 548, 0.13, 2.9]].filter(h => h[3] <= age + 0.01).forEach(([x, y, sc], i) => {
    const snowy = season === 'winter';
    teahouse(Lr, t0 + 2.9 + i * 0.04, x, y, sc, { seed: seed + 750 + i, thatch: snowy ? { stone: 0.07, ai: 0.05 } : { too: 0.3, enji: 0.08, sumi: 0.12 }, wall: { stone: 0.06, too: 0.04 } });
    if (snowy) Lr.drop({ at: [x - 78 * sc, y - 62 * sc], t: t0 + 4.4 + i * 0.03, r: 4, water: 0.08, pig: { too: 0.9, shu: 0.3 }, seed: seed + 770 + i });
  });
  // the stream, and while it is wet, the far trees' reflections dropped into it (they run soft, the way reflections do)
  paintCreek(Lr, t0 + 3.2, CREEK, 170, { seed: seed + 400, pig: season === 'autumn' ? { ai: 0.1, turq: 0.04, too: 0.03 } : { ai: 0.1, turq: 0.05 }, deep: { ai: 0.2, turq: 0.07 } });
  trunks.forEach(([x], i) => { const y = creekY(x) - 70; Lr.stroke({ pts: [[x, y], [x + 2, y + 70]], t0: t0 + 3.55 + i * 0.03, dur: 0.1, r: 26, water: 0.3, pig: scalePig(S.trees[i % S.trees.length], 0.5), seed: seed + 420 + i, taper: [0.1, 0.5], bristle: 0.6 }); });
  Lr.dry(t0 + 4.1, 0.3, 40);
  // light on the water
  for (let k = 0; k < 16; k++) { const x = -100 + R() * 2100, y = creekY(x) - 60 + R() * 120, l = 60 + R() * 220, th = 2 + R() * 2, dy = (creekY(x + l) - creekY(x));
    Lr.lift({ poly: [[x, y], [x + l * 0.5, y + dy * 0.5 - th * 0.5], [x + l, y + dy], [x + l * 0.5, y + dy * 0.5 + th]], t: t0 + 4.45 + k * 0.01, dur: 0.1, amt: 0.55, soft: 2.5 }); }
  // the near bank: pale, broken washes that stop at the water
  const bank = [[-160, 870], [500, 820], [1000, 770], [1500, 720], [2080, 690], [2080, 1170], [-160, 1170]];
  paintMeadow(Lr, t0 + 4.6, { top: 690, seed: seed + 500, dur: 0.7, rows: 8, far: S.near.far, near: S.near.near, light: season === 'winter' ? {} : { too: 0.06 }, mask: bank });
  Lr.dry(t0 + 5.45, 0.3, 40);
  // stepping stones in the stream beside his spot, and pebbles along the water's edge
  [[520, 800, 34], [610, 772, 30], [700, 748, 26], [790, 726, 22]].forEach(([x, y, r], i) => {
    Lr.stroke({ pts: [[x - r * 0.6, y], [x + r * 0.6, y - 2]], t0: t0 + 5.8 + i * 0.03, dur: 0.05, r: r * 0.5, water: 0.15, pig: { stone: 0.3, ai: 0.05, sumi: 0.03 }, seed: seed + 600 + i, taper: [0.3, 0.3], rough: 0.6 });
    Lr.stroke({ pts: [[x - r * 0.7, y + r * 0.42], [x + r * 0.7, y + r * 0.38]], t0: t0 + 5.9 + i * 0.03, dur: 0.05, r: 2.2, water: 0.12, pig: { ai: 0.3, sumi: 0.15 }, seed: seed + 610 + i, taper: [0.3, 0.3] });
  });
  for (let k = 0; k < 14; k++) { const x = -100 + k * 160 + R() * 60, y = creekY(x) + 92 + R() * 12;
    Lr.drop({ at: [x, y], t: t0 + 5.95 + k * 0.01, r: 6 + R() * 6, water: 0.12, pig: { stone: 0.25, ai: 0.04 }, seed: seed + 620 + k, rough: 0.5 }); }
  // a vermilion bridge far up the stream
  // a brook comes down from the hills into the creek across the water, and the far bank's path crosses it by a bridge seen side-on:
  // a plank bridge in the early years, a vermilion arch later
  { const bx = 1452, top = 532, bot = creekY(bx) - 80;
    // it comes out from under a bush on the far bank and runs down under the bridge into the creek, wider as it comes nearer: the
    // grass is blotted off its bed first so its blue stays clear, it's laid in soft and pale, and light runs down its middle
    const BK = [[bx + 20, 512], [bx + 6, 528], [bx - 5, 544], [bx + 4, 560], [bx, bot + 10]];
    Lr.lift({ poly: bandPoly(BK, 8, 30), t: t0 + 2.95, dur: 0.08, amt: 0.7, soft: 5 });
    Lr.stroke({ pts: BK, t0: t0 + 3.05, dur: 0.16, r: 10, water: 0.44, pig: season === 'winter' ? { ai: 0.2, stone: 0.06 } : { ai: 0.3, turq: 0.13 }, seed: seed + 630, taper: [0.8, 0.05], bristle: 0.5 });
    Lr.lift({ poly: bandPoly(BK.slice(1).map(([x, y]) => [x + 2, y]), 1.5, 4), t: t0 + 3.4, dur: 0.1, amt: 0.4, soft: 1.5 });
    foliage(Lr, [[bx + 30, 502, 34], [bx + 4, 508, 22]], t0 + 3.5, { colors: S.trees, seed: seed + 636, size: [9, 15], dur: 0.2 });
    // the far bank's path, worn pale, up to the bridge from either side
    if (season !== 'winter') [[[bx - 170, 566], [bx - 100, 558], [bx - 50, 553]], [[bx + 50, 551], [bx + 110, 545], [bx + 190, 541]]].forEach((P, k) => {
      Lr.lift({ poly: bandPoly(P, 7, 9), t: t0 + 3.25 + k * 0.03, dur: 0.06, amt: 0.5, soft: 3 });
      Lr.stroke({ pts: P, t0: t0 + 3.3 + k * 0.03, dur: 0.1, r: 4, water: 0.2, pig: { too: 0.1, stone: 0.06 }, seed: seed + 634 + k, taper: [0.5, 0.1], bristle: 0.5 }); });
    const by = lerp(top, bot, 0.42);
    if (age < 1) { Lr.stroke({ pts: [[bx - 40, by + 2], [bx + 42, by]], t0: t0 + 5.8, dur: 0.1, r: 3.4, water: 0.16, pig: { taisha: 0.3, sumi: 0.4 }, seed: seed + 640, taper: [0.05, 0.05], bristle: 0.7 });
      Lr.stroke({ pts: [[bx - 36, by - 14], [bx + 38, by - 15]], t0: t0 + 5.9, dur: 0.1, r: 0.9, water: 0.1, pig: { sumi: 0.5, too: 0.1 }, seed: seed + 641 });
      [-34, 0, 36].forEach((dx, k) => Lr.stroke({ pts: [[bx + dx, by + 1], [bx + dx, by - 15]], t0: t0 + 5.95 + k * 0.02, dur: 0.04, r: 1.2, water: 0.1, pig: { sumi: 0.6, taisha: 0.2 }, seed: seed + 642 + k })); }
    else archBridge(Lr, t0 + 5.8, bx - 48, bx + 48, by + 4, 20, { seed: seed + 640, red: season === 'winter' ? { shu: 0.45, enji: 0.12 } : { shu: 0.6, enji: 0.14 }, reflect: 0 }); }
  // the young tree beside his spot, older each time
  sapling(Lr, t0 + 6.1, 452, 928, age, season, seed + 780);
  // a path worn through the grass to his spot by everyone who comes to him
  if (age >= 1 && season !== 'winter') { const P = [[2090, 1016], [1650, 990], [1250, 962], [930, 938]], k = Math.min(1, age / 2.5);
    Lr.lift({ poly: bandPoly(P, 24, 18), t: t0 + 5.55, dur: 0.15, amt: 0.35 * k, soft: 10 });
    Lr.stroke({ pts: P, t0: t0 + 5.62, dur: 0.3, r: 16, water: 0.3, pig: { too: 0.05 * k, stone: 0.05 * k, taisha: 0.012 * k }, seed: seed + 790, taper: [0.02, 0.6], bristle: 0.6 }); }
  // a tree leaning in from the left edge: blossom, leaves, flame or snow by season
  const limbs = [[[60, 470], [220, 380], [380, 340], [520, 330]], [[70, 380], [180, 270], [330, 220], [460, 215]], [[55, 610], [170, 570], [290, 575]]];
  paintTree(Lr, t0 + 6.0, [[-40, 1170], [0, 900], [40, 640], [70, 420], [60, 250]], limbs, { r: 22, seed: seed + 660 });
  if (season !== 'winter') foliage(Lr, [[400, 340, 90], [520, 330, 70], [300, 230, 80], [450, 215, 70], [180, 300, 70], [280, 570, 55], [120, 520, 50], [80, 330, 60]], t0 + 6.35,
    { colors: S.frame, seed: seed + 670, size: [11, 20], dur: 0.45 });
  else {
    pine(Lr, t0 + 6.35, [[1980, 1170], [1960, 900], [1990, 640], [1960, 420]], [[[1965, 700], [1860, 660], [1790, 670]], [[1985, 560], [1880, 510], [1830, 515]]],
      [[1830, 650, 170], [1860, 505, 150], [1950, 410, 130]], { seed: seed + 680 });
    [[1830, 650, 170], [1860, 505, 150], [1950, 410, 130]].forEach(([x, y, w], k) => Lr.lift({ poly: ellipse(x, y - w * 0.12, w * 0.46, w * 0.08, 16), t: t0 + 7.7, dur: 0.15, amt: 0.9, soft: 3 }));
    limbs.forEach((l, k) => Lr.lift({ poly: bandPoly(l.map(([x, y]) => [x, y - 7]), 6, 3), t: t0 + 7.7, dur: 0.15, amt: 0.85, soft: 2 }));
  }
  // flowers, on clean paper
  const fm = (x, y, w, h, t, n, k) => flowerMass(Lr, x, y, w, h, t0 + t, { n, seed: seed + k, colors: S.flowers, reserveFrom: res0, lateAfter: 12 });
  fm(200, 1090, 560, 160, 6.5, 56, 11); fm(1700, 1080, 560, 170, 6.6, 56, 12); fm(1500, 740, 300, 60, 6.7, 20, 13); fm(260, 890, 260, 60, 6.8, 18, 14);
  // drifts of wildflowers across the meadow too, in the season's colours (more of them as the years go on: people plant them)
  if (season !== 'winter') [[1150, 1125, 380, 80, 30], [600, 1135, 260, 60, 20], [1010, 842, 260, 46, 18], [1790, 935, 240, 64, 20], [110, 1000, 190, 64, 16],
    [1420, 1040, 220, 50, 14], [850, 1070, 160, 40, 10]].slice(0, 5 + Math.round(age)).forEach(([x, y, w, h, n], i) => fm(x, y, w, h, 6.55 + i * 0.05, n, 20 + i));
  if (season === 'spring') { bloomBank(Lr, t0 + 6.9, [[1100, 790], [1300, 775], [1450, 760]], { depth: 40, n: 30, dur: 0.3, seed: seed + 690, colors: [{ too: 0.7 }, { too: 0.5, shu: 0.05 }, { enji: 0.5 }], size: [10, 18], reserveFrom: res0 }); }
  if (season === 'summer') [[1040, 792], [1220, 772], [1880, 712]].forEach(([x, y], i) => iris(Lr, t0 + 6.9 + i * 0.05, x, y, { seed: seed + 700 + i, n: 7 }));
  if (season === 'autumn') for (let k = 0; k < 9; k++) { const x = 1040 + k * 45 + R() * 20, y = creekY(x) + 100, h = 90 + R() * 60, lean = 30 + R() * 30;
    Lr.stroke({ pts: [[x, y], [x + lean * 0.4, y - h * 0.6], [x + lean, y - h]], t0: t0 + 6.9 + k * 0.02, dur: 0.08, r: 1.8, water: 0.15, pig: { too: 0.4, kusa: 0.15 }, seed: seed + 710 + k, taper: [0.2, 0.9] });
    Lr.stroke({ pts: [[x + lean * 0.8, y - h * 0.9], [x + lean * 1.25, y - h * 1.05]], t0: t0 + 7.1 + k * 0.02, dur: 0.06, r: 5, water: 0.25, pig: { too: 0.15, enji: 0.05 }, seed: seed + 730 + k, taper: [0.3, 0.8] }); }
  if (season === 'winter') hydrangea(Lr, t0 + 6.9, 1560, 790, 220, 70, { n: 7, seed: seed + 740, heads: [[{ enji: 0.9, shu: 0.2 }, { enji: 0.7 }], [{ shu: 0.6, enji: 0.5 }, { enji: 0.6, shu: 0.2 }]], size: [9, 13], reserveFrom: res0 });
}

// ---- the boy, acted against the narration:
//  "Grokkert saw a human" (5.2): he walks in along the bank, head down, crying; wipes his eyes with his sleeve as he goes
//  "had lost his way" (8.0–8.5): he stops; looks along the path, then back over his shoulder; one more wipe; a sniffle
//  "call" (10.95): Grokkert's rings go out; on the second he startles, looks round, finds the rock, rises onto his toes
//  "I have no idea, but the boy heard" (12.9–15.35): he walks over, curious, and stops before Grokkert, looking up at him
//  the gift (15.55–17.4): the red leaves Grokkert and becomes a compass on his crown; the boy's eyes follow it up; he lifts his cupped
//    hands and it floats down into them
//  "Thank you, Grokkert!" (17.5–18.5): he beams and hugs it, up on his toes; a little bow
//  then he looks down at it: the needle swings round and settles; he turns, and runs off the way it points
const BY = 1010, BH = CHILD.H;
const BT = { walkA: 1.9, stop: 8.35, startle: 11.38, go: 12.1, arrive: 15.1, cup: 16.45, float0: 16.9, catch: 17.42, bow: 18.6, look: 19.0, turn: 19.4, run: 19.62 };
// (after he turns round, his feet are where they were: the near foot is now the one behind)
const boyWalker = (f, x, stance) => new Walker({ H: BH, thigh: CHILD.thigh * BH, shin: CHILD.shin * BH, f, x, ground: BY, foot: CHILD.foot, ...(stance ? { stance } : {}) });
const WA = boyWalker(-1, 2250), WB = boyWalker(1, 1000, [-0.03, 0.025]);
WA.walk(BT.walkA, BT.stop, 1300, { ln: 0.25, vn: 120, ta: 0.9, td: 1.3, lift: 0.042 });           // lost: short, heavy steps
WA.walk(BT.go, BT.arrive, 1000, { ln: 0.25, vn: 125, ta: 1.25, td: 1.25, lift: 0.05 });            // drawn to the rock: careful, then steadier
WB.walk(BT.run, BT.run + 1.55, 1565, { ln: 0.45, vn: 420, ta: 0.6, td: 0.55, run: 1, lift: 0.06 });   // off the way the needle points: to his mother
// ---- his mother: she has been out looking for him. She comes along the bank from the right, looking about her; she sees him running
// to her, goes down on one knee and opens her arms, and he runs into them
const MH = 470, MUMX = 1660, MT = { in0: 19.15, in1: 20.45, kneel0: 20.45, kneel1: 20.95, hug: 21.2 };
export const MOTHER = { ...TEEN, H: MH, hairStyle: 'tied', hair: { sumi: 1, ai: 0.08 }, cloth: { enji: 0.34, ai: 0.28, sumi: 0.04 }, clothDens: 0.2, motif: { enji: 0.6, sumi: 0.2 },
  obi: { too: 0.75, taisha: 0.25 }, obiDens: 0.22, hem: 1.05, sleeveLen: 0.8 };
const MW = new Walker({ H: MH, thigh: MOTHER.thigh * MH, shin: MOTHER.shin * MH, f: -1, x: 2120, ground: BY, foot: MOTHER.foot });
MW.walk(MT.in0, MT.in1, MUMX, { ln: 0.3, vn: 0.62 * MH, ta: 0.45, td: 0.6, lift: 0.04 });
const mumYaw = track([[19, -1.15], [19.8, -1.2], [19.98, 0.55], [20.2, 0.55], [20.36, -1.3]]);
const mumKneel = t => smoother((t - MT.kneel0) / (MT.kneel1 - MT.kneel0));
function mumKneelPose(t) {
  const f = -1, th = MOTHER.thigh * MH, sh = MOTHER.shin * MH, ah = MOTHER.foot.ah * MH;
  const Kn = [MUMX + f * 0.03 * MH, BY - 0.02 * MH], An = [Kn[0] - f * sh * Math.cos(0.12), Kn[1] - sh * Math.sin(0.12)];
  const Hp = [Kn[0] - f * 0.02 * MH, Kn[1] - Math.sqrt(th * th - (0.02 * MH) ** 2)];
  return { x: Hp[0], y: BY, f, hipH: BY - Hp[1] + 1.5 * Math.sin(t * 2.1), lean: 0.14, head: 0, nearAnkle: An, farAnkle: [MUMX + f * 0.27 * MH, BY - ah], nearPitch: -1.25, farPitch: 0,
    nearArm: [0.4, 0.5], farArm: [0.4, 0.5] };
}
const lerpPose = (A, B, k) => { const m = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  return { ...B, x: lerp(A.x, B.x, k), hipH: lerp(A.hipH, B.hipH, k), lean: lerp(A.lean, B.lean, k), head: lerp(A.head || 0, B.head || 0, k), nearAnkle: m(A.nearAnkle, B.nearAnkle),
    farAnkle: m(A.farAnkle, B.farAnkle), nearPitch: lerp(A.nearPitch, B.nearPitch, k), farPitch: lerp(A.farPitch, B.farPitch, k), nearArm: m(A.nearArm, B.nearArm), farArm: m(A.farArm, B.farArm) }; };
export function mumPose(t) {
  const A = MW.pose(t, {}), k = mumKneel(t), P = k > 0 ? lerpPose(A, mumKneelPose(t), k) : A;
  const yaw = lagged(mumYaw, t, 0.12); P.headYaw = yaw; P.headPitch = 0.1 + 0.2 * k; P.gaze = [mumYaw(t) - yaw, 0.05];
  if (MUM) { const Sh = MUM.shoulder(P), f = -1, open = smooth((t - 20.55) / 0.35), wrap = smooth((t - MT.hug + 0.1) / 0.3);
    // arms open wide as she goes down, then close round him
    const bx = WB.pelvisX(t), tgtOpen = [[Sh[0] + f * 0.2 * MH, Sh[1] + 0.02 * MH], [Sh[0] + f * 0.16 * MH, Sh[1] - 0.04 * MH]];
    const tgtWrap = [[bx + 0.02 * MH, Sh[1] + 0.07 * MH], [bx - 0.02 * MH, Sh[1] + 0.05 * MH]];
    ['nearArm', 'farArm'].forEach((a, i) => { const tg = [lerp(tgtOpen[i][0], tgtWrap[i][0], wrap), lerp(tgtOpen[i][1], tgtWrap[i][1], wrap)];
      if (open > 0) P[a] = armMix(P[a], armIK(Sh, tg, MUM.len.upper, MUM.len.fore, f), open); }); }
  P.open = blinkAt(t, [19.9, 22.6]);
  return P;
}
const mumEmo = t => ({ brow: 0.5 - 0.6 * between(t, 20.3, 20.6), happy: t > 21.25, mouth: 0.3 + 0.5 * between(t, 20.3, 20.6), mouthOpen: 0.35 * between(t, 20.3, 20.5) * (1 - between(t, 20.9, 21.1)), blush: 1.2, boil: 0.6 });
const K = (t, v) => [t, v];
// where he looks (yaw: −π/2 faces left, 0 faces us, +π/2 right; pitch: down > 0); the eyes jump, the head follows a beat behind
const lookYaw = track([K(0, -1.2), K(8.4, -1.2), K(8.75, -1.42), K(9.2, -1.42), K(9.6, 0.42), K(10.05, 0.42), K(10.3, -1.0), K(11.38, -1.0), K(11.5, -0.25), K(11.72, -0.25),
  K(11.95, -1.35), K(14.6, -1.3), K(15.2, -0.85), K(17.45, -0.85), K(17.62, -0.6), K(18.95, -0.6), K(19.12, -0.85), K(19.4, 0.05), K(19.58, 1.1)]);
const lookPitch = track([K(0, 0.2), K(3, 0.24), K(6, 0.18), K(8.4, 0.15), K(8.75, 0.02), K(9.6, 0.05), K(10.05, 0.08), K(10.3, 0.3), K(11.38, 0.32), K(11.5, 0.02),
  K(11.95, 0.12), K(14.5, 0.24), K(15.3, 0.22), K(15.8, 0.08), K(16.5, -0.18), K(16.9, -0.18), K(17.4, 0.45), K(17.62, -0.04), K(18.4, -0.04), K(18.75, 0.42),
  K(19.2, 0.42), K(19.62, 0.25)]);
const blinks = [3.1, 5.9, 8.75, 9.6, 10.3, 11.5, 11.95, 13.7, 15.62, 19.3, 21.0];
const wipe = t => smooth((t - 5.95) / 0.35) * (1 - smooth((t - 7.1) / 0.35));             // walking: the sleeve up to his eyes, rubbing
const wipe2 = t => smooth((t - 9.95) / 0.3) * (1 - smooth((t - 10.45) / 0.35));            // standing: once more, with the back of his hand
const pulse = (t, t0, dur, k) => { const u = (t - t0) / dur; return u > 0 && u < 1 ? Math.sin(Math.PI * u) * (1 - u) * k : 0; };
const sniff = t => pulse(t, 10.6, 0.4, 2.6), startle = t => pulse(t, BT.startle, 0.5, 2.2);
const toes = t => smooth((t - 11.8) / 0.22) * (1 - smooth((t - 12.15) / 0.3)) + 0.8 * smooth((t - 17.55) / 0.14) * (1 - smooth((t - 17.95) / 0.25));
const sadness = t => 1 - smoother((t - BT.startle) / 0.7);
const weight = t => (smooth((t - 8.7) / 0.6) - smooth((t - 10.0) / 0.7) * 1.6 + smooth((t - 11.3) / 0.4) * 0.6) * (1 - smooth((t - 11.9) / 0.3));
const bowK = t => { const u = (t - BT.bow + 0.2) / 0.75; if (u <= 0 || u >= 1) return 0; return Math.sin(Math.PI * (u < 0.4 ? 0.5 * smooth(u / 0.4) : 0.5 + 0.5 * smooth((u - 0.4) / 0.6))); };
// his hands: up and cupped to receive; the catch; hugging it to his chest; out a little to read it; held out ahead as he runs
const hold = t => smooth((t - BT.cup) / 0.42);
// (turning round, he draws it in to his chest, so it comes round with him)
const holdX = track([K(BT.cup, 0.2), K(BT.catch, 0.19), K(17.62, 0.19), K(17.86, 0.09), K(18.95, 0.09), K(19.2, 0.15), K(19.38, 0.05), K(19.6, 0.05), K(19.85, 0.17)]);
const holdY = track([K(BT.cup, -0.01), K(BT.catch, 0.02), K(17.62, 0.02), K(17.86, 0.11), K(18.95, 0.11), K(19.2, 0.07), K(19.38, 0.1), K(19.6, 0.1), K(19.85, 0.06)]);
const dip = t => (t > BT.catch ? 0.022 * Math.exp(-(t - BT.catch) * 8) * Math.sin((t - BT.catch) * 20) : 0);
// the turn: the body narrows to an edge facing one way and opens facing the other, the head leading
const TURN = 0.3, squash = t => { const u = (t - BT.turn) / TURN; return u <= 0 || u >= 1 ? 1 : u < 0.5 ? 1 - 0.5 * smooth(u / 0.5) : 0.5 + 0.5 * smooth((u - 0.5) / 0.5); };
export function boyPose(t) {
  const flipped = t >= BT.turn + TURN / 2, WK = flipped ? WB : WA;
  const P = WK.pose(t, { toes: toes(t), sad: sadness(t), weight: weight(t) });
  const yaw = lagged(lookYaw, t, 0.11), pitch = lagged(lookPitch, t, 0.13);
  P.headYaw = yaw; P.headPitch = pitch; P.gaze = [lookYaw(t) - yaw, lookPitch(t) - pitch];
  P.head = -0.5 * (P.lean - 0.05) + 0.06 * sniff(t);
  P.squashX = squash(t);
  // the wipes, the sniffle (shoulders up), the startle
  const w = wipe(t), rub = Math.sin(t * 10.5);
  P.nearArm = [lerp(P.nearArm[0], 2.3 + 0.07 * rub, w), lerp(P.nearArm[1], 1.72 + 0.14 * Math.sin(t * 10.5 + 1.2), w)];
  P.farArm = [lerp(P.farArm[0], P.farArm[0] * 0.5 + 0.03, w), P.farArm[1]];
  const w2 = wipe2(t);
  P.nearArm = [lerp(P.nearArm[0], 2.25 + 0.06 * Math.sin(t * 12), w2), lerp(P.nearArm[1], 1.78 + 0.12 * Math.sin(t * 12 + 1), w2)];
  const sn = sniff(t); P.nearArm[0] += 0.07 * sn; P.farArm[0] += 0.07 * sn; P.headPitch -= 0.12 * sn;
  const st = startle(t); P.nearArm[0] += 0.18 * st; P.farArm[0] += 0.14 * st; P.nearArm[1] += 0.2 * st;
  // the bow: from the hips, the head a little further
  const b = bowK(t); P.lean += 0.3 * b; P.head += 0.12 * b;
  // his hands: reach for where they should be, relative to his shoulder (so they bow and bounce with him)
  const h = hold(t);
  if (h > 0 && BOY) {
    const f = Math.sign(P.f), Sh = BOY.shoulder(P), tx = holdX(t) * BH, ty = (holdY(t) + dip(t)) * BH;
    const tn = [Sh[0] + f * (tx + 0.012 * BH), Sh[1] + ty + 0.004 * BH], tf = [Sh[0] + f * (tx - 0.006 * BH), Sh[1] + ty - 0.004 * BH];
    P.nearArm = armMix(P.nearArm, armIK(Sh, tn, BOY.len.upper, BOY.len.fore, f), h);
    P.farArm = armMix(P.farArm, armIK(Sh, tf, BOY.len.upper, BOY.len.fore, f), h);
  }
  const hg = smooth((t - MT.hug + 0.15) / 0.3);
  if (hg > 0 && BOY && MUM) { const Sh = BOY.shoulder(P), f = Math.sign(P.f), M = MUM.headAt(mumPose(t));
    P.nearArm = armMix(P.nearArm, armIK(Sh, [M.C[0] - 0.4 * M.rx, M.C[1] + 1.6 * M.ry], BOY.len.upper, BOY.len.fore, f), hg);
    P.headYaw = lerp(P.headYaw, 1.3, hg); P.headPitch = lerp(P.headPitch, -0.2, hg); }
  P.open = blinkAt(t, blinks);
  return P;
}
function boyEmo(t) {
  const sad = sadness(t), thank = between(t, 17.45, 17.6) * (1 - between(t, 18.95, 19.25)), wonder = between(t, 16.0, 16.4) * (1 - between(t, 17.4, 17.55));
  const talk = MOUTH ? MOUTH('B01', t) : 0, oh = pulse(t, BT.startle, 0.6, 1.6);
  const home = between(t, 20.2, 20.5);                                                   // he sees her
  return { brow: 0.1 + 0.7 * sad + 0.3 * wonder - 0.3 * thank - 0.3 * home, boil: 0.6 + 0.4 * sad, tears: sad, blush: 1 + 0.9 * thank + 0.6 * home,
    mouth: -0.55 * sad + 0.9 * thank + 0.6 * between(t, 19.0, 19.5) + 0.8 * home, mouthOpen: Math.max(0.35 * oh, 0.4 * wonder, thank * (0.12 + 0.8 * talk), 0.3 * home * (1 - between(t, 21.0, 21.3))),
    happy: thank > 0.5 || t > 21.1 };
}
// the compass: made on his crown (its needle spinning as it sets, then slowing), floats down into the boy's hands, held
const needle = t => {
  if (t < 16.9) { const u = clamp01((t - 16.35) / 0.55); return 2.5 + 14 * (1 - Math.pow(1 - u, 2.2)); }         // spinning fast as it sets, slowing
  if (t < BT.look) return 16.5 + 0.25 * Math.sin(t * 2.3) - 0.05 * (t - 16.9);
  const a0 = 16.5 + 0.25 * Math.sin(BT.look * 2.3) - 0.05 * (BT.look - 16.9), target = 6.2832 * 3 + 0.08;
  return target + (a0 - target) * Math.exp(-(t - BT.look) * 4.2) * Math.cos((t - BT.look) * 13);
};
// the iron in him answering: iron rises out of him in six streams, three round each side, nested like the lines a magnet draws in iron
// filings, arching over his crown; each stream a line of filings lying along it and flowing, and where they arrive they gather into a
// ring, which becomes the compass (its case fades in as they go). Every filing is a short dark rust dash, painted afresh each drawing.
const FIELD = [[-0.36, -0.2, 50, 50, 60], [-0.3, -0.5, 85, 80, 95], [-0.2, -0.74, 120, 110, 130], [0.34, -0.2, 50, 50, 60], [0.3, -0.5, 85, 80, 95], [0.2, -0.74, 120, 110, 130]];
function filings(S, t, gp, C, t0, t1) {
  if (t < t0 || t > t1 + 0.3) return;
  const dash = [], rate = 16, fly = 0.62, gone = 1 - smooth((t - (t1 - 0.25)) / 0.45);
  FIELD.forEach(([u0, v0, b1, b2, up], j) => {
    const side = u0 < 0 ? -1 : 1, P0 = GK.toWorld(gp, [u0 * GROWN.w, v0 * GROWN.h]), ts = t0 + 0.07 * (j % 3), te = t1 - 0.55, M = Math.floor((te - ts) * rate);
    const P1 = [P0[0] + side * b1, P0[1] - 22], P2 = [C[0] + side * b2, C[1] - up];
    const Rj = rng('filing', 31 + j);
    for (let m = 0; m <= M; m++) {
      const jt = (Rj() - 0.5) * 0.7 / rate, jn = (Rj() - 0.5) * 7, jl = 0.75 + 0.5 * Rj(), jw = 0.8 + 0.4 * Rj();
      const u = (t - ts - m / rate - jt) / fly; if (u <= 0) continue;
      // where it will rest on the ring: this side's half, filled in order
      const ph = (side < 0 ? Math.PI : 0) + side * ((m / Math.max(1, M)) - 0.5) * 2.6 + (j % 3 - 1) * 0.12, rr = 33;
      const P3 = [C[0] + Math.cos(ph) * rr, C[1] + Math.sin(ph) * rr * 0.42];
      let x, y, tx, ty, grow = 1;
      if (u < 1) {
        const e = u * u * (1.6 - 0.6 * u), q = 1 - e;
        const B = k => q * q * q * P0[k] + 3 * q * q * e * P1[k] + 3 * q * e * e * P2[k] + e * e * e * P3[k];
        const D = k => 3 * q * q * (P1[k] - P0[k]) + 6 * q * e * (P2[k] - P1[k]) + 3 * e * e * (P3[k] - P2[k]);
        const dl = Math.hypot(D(0), D(1)) || 1; tx = D(0) / dl; ty = D(1) / dl; grow = Math.min(1, 0.35 + u / 0.12);
        const wv = jn * Math.sin(Math.PI * u); x = B(0) - ty * wv; y = B(1) + tx * wv;                   // (each wanders a little off the line)
      } else {
        if (gone <= 0) continue;
        x = P3[0]; y = P3[1]; const dl = Math.hypot(Math.sin(ph), Math.cos(ph) * 0.42) || 1; tx = -Math.sin(ph) / dl; ty = Math.cos(ph) * 0.42 / dl; grow = gone;
      }
      const h = 6 * grow * jl;
      dash.push({ pts: [[x - tx * h, y - ty * h], [x + tx * h, y + ty * h]], w: 3.2 * jw * Math.max(0.4, grow), seed: 7700 + j * 97 + m, start: 'taper', end: 'taper', wobble: 0.15 });
    }
  });
  if (dash.length) S.wash({ strokes: dash, strokeOpts: { rough: 0.5 } }, { mix: { taisha: 0.8, sumi: 0.45 }, dens: 0.75, soft: 1.1, edge: [1.6, 0.8, 0.4], edgeScale: [10, 4, 2], gran: 0.5, seed: 7720 });
}

export const attachBoy = c => { BOY = c; };
// his footsteps, for the sound: every heel strike the walkers planned (quieter while he's off the page)
export const footsteps = () => [...WA.contacts, ...WB.contacts, ...MW.contacts.map(c => ({ ...c, soft: 1 }))].map(c => [c.t, c.x, c.run > 0.5 ? 'run' : 'walk', (c.soft ? -5 : 0) + (c.x > 1950 ? -6 : 0)]);                    // (for checking the motion outside the page)
let FILM = null;
export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    W = await loadWords(LINES);
    MOUTH = await loadMouth(LINES);
    BOY = new DrawnHuman(film, CHILD, 74); MUM = new DrawnHuman(film, MOTHER, 75);
    L = new SimLayer(film, { start: -8.4, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 29,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintCreekScene(L, 'spring', -8.2, 7000);
    // blooms keep arriving while the story goes on
    [[900, 1110, 220, 60], [1280, 790, 170, 50], [60, 960, 140, 60], [1900, 820, 160, 60]].forEach(([x, y, w, h], i) => flowerMass(L, x, y, w, h, 7 + i * 3.5, { n: 12, seed: 7050 + i, dur: 0.6, colors: [{ enji: 1.1 }, { too: 1.15, shu: 0.08 }, { enji: 0.6, shu: 0.2 }, { ai: 0.55, enji: 0.5 }], greenFirst: false }));
    // Grokkert's call, painted: a trail of blooms opens across the ground from his foot to the boy, one after another, in three pulses
    // (rose, his coral iron red, a warm gold). Each is a touch of clear water with colour dropped into it, so it flowers out on its own,
    // feathering at its edges; the paper between stays dry, so the colours never run together into mud. They dry pale.
    { const path = [[792, 922], [900, 945], [1010, 968], [1120, 986], [1230, 1002], [1290, 1012]], R = rng('callbloom', 7);
      const at = u => { const f = u * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), k = f - i; return [lerp(path[i][0], path[i + 1][0], k), lerp(path[i][1], path[i + 1][1], k)]; };
      const c0 = W.N15.call, cols = [{ enji: 1.25, too: 0.08 }, { shu: 0.6, enji: 0.45, too: 0.15 }, { too: 1.2, shu: 0.2 }];
      cols.forEach((pig, p) => { for (let k = 0; k < 6; k++) {
        const u = (k + 0.35 * p) / 6.3, [x, y] = at(u), lane = (p - 1) * 20 + (R() - 0.5) * 16, cx = x + (R() - 0.5) * 30, cy = y + lane, t = c0 + p * 0.35 + k * 0.1, r = (33 - u * 9) * (0.7 + 0.6 * R());
        // (the green under it blotted away first, so the colour flowers on clean paper and stays clear)
        L.lift({ poly: ellipse(cx, cy, r * 0.95, r * 0.7, 14), t: t - 0.1, dur: 0.08, amt: 0.85, soft: 5 });
        L.drop({ at: [cx, cy], t, r: r * 1.15, water: 0.5, pig: {}, seed: 7520 + p * 20 + k, rough: 1.4 });
        L.drop({ at: [cx + (R() - 0.5) * 6, cy + (R() - 0.5) * 4], t: t + 0.06, r: r * 0.6, water: 0.28, pig, seed: 7560 + p * 20 + k, rough: 1.2 });
        if (R() < 0.6) L.drop({ at: [cx + (R() - 0.5) * r, cy + (R() - 0.5) * r * 0.6], t: t + 0.1, r: r * 0.28, water: 0.2, pig, seed: 7600 + p * 20 + k, rough: 1 }); } });
      L.dry(c0 + 2.2, 1.4, 20);
      L.lift({ poly: bandPoly(path, 60, 50), t: c0 + 4.8, dur: 2.5, amt: 0.45, soft: 40 }); }
    GK = new RockActor(film, { ...GROWN, t0: -1.8, start: -2.2 });
    // his iron red leaves him with the gift
    const tg = W.N15.heard + 0.25;
    liftAccents(GK, GROWN, p => p.taisha, tg, { dur: 1.6, amt: 0.7 });
  },
  scenes: [{
    id: 's07', t0: 0, paperSeed: 29,
    camera: cameraPath([[0, 960, 560, 1.0], [4.5, 990, 600, 1.05], [8.6, 1060, 690, 1.22], [12.0, 1040, 700, 1.24], [14.6, 950, 760, 1.4], [16.2, 800, 772, 2.05],
      [17.0, 810, 790, 2.0], [18.9, 850, 815, 1.9], [19.7, 900, 780, 1.6], [21.2, 1080, 680, 1.2], [DUR, 980, 640, 1.1]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      streamGlints(S, t, CREEK, 170, { seed: 7800 });
      const gp = { x: GX, y: GY, ...breathe(t, 0.4, 0.01), rot: 0 };
      // (his call is painted into the ground itself: see init)
      GK.render(S, ctx.comp, t, gp);
      const bx = (t >= BT.turn + TURN / 2 ? WB : WA).pelvisX(t), tk = w.B01.thank;
      // Grokkert watches the boy; concentrates while he gives; beams when the boy does, and smiles at the end
      const giving = t > w.N15.heard + 0.2 && t < BT.float0 + 0.1;
      GK.face(S, gp, { alpha: 1, open: giving ? 0.7 : blinkAt(t, [2.4, 6.8, 13.1, 20.2, 22.4]), lookX: Math.max(-0.2, Math.min(0.9, (bx - GX) / 500)), lookY: giving ? 0.4 : 0.05,
        happy: (t > tk && t < BT.turn) || t > w.N16.soul, determined: giving }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // the iron red leaves him and gathers into a compass on his crown
      const COMP = GK.toWorld(gp, [0, -GROWN.h - 12]);
      filings(S, t, gp, COMP, w.N15.heard - 0.1, BT.float0 - 0.35);
      // the boy (12 drawings a second: the line boils at that rate; the motion is smooth)
      if (t > MT.in0 + 0.2) MUM.draw(S, mumPose, t, Math.floor(t * 12 + 1e-6), mumEmo(t));
      if (t > BT.walkA + 1.2 && bx < 2350) BOY.draw(S, boyPose, t, Math.floor(t * 12 + 1e-6), boyEmo(t));
      // the compass: on the crown, then floating down into his hands (a slow arc, settling), then held
      const cAmt = between(t, 16.35, 16.9);
      if (cAmt > 0 && bx < 2350) {
        const hands = BOY.hands, hg = smooth((t - MT.hug + 0.15) / 0.3), hm0 = hands ? [(hands.near[0] + hands.far[0]) / 2, (hands.near[1] + hands.far[1]) / 2 - 7] : COMP;
        const hm = hands && hg > 0 ? [lerp(hm0[0], hands.far[0], hg), lerp(hm0[1], hands.far[1] - 4, hg)] : hm0;
        const e = smoother((t - BT.float0) / (BT.catch - BT.float0)), pos = t < BT.float0 ? COMP : [lerp(COMP[0], hm[0], e), lerp(COMP[1], hm[1], e) - 26 * Math.sin(Math.PI * e)];
        compass(S, pos[0], pos[1], lerp(34, 18, e), cAmt, 0, { angle: needle(t), tilt: lerp(0.42, 0.58, e) });
      }
      // petals from the far cherries, grass in front
      grassTufts(S, t, { seed: 7700, mix: { kusa: 0.9, ai: 0.2 }, dens: 0.9 });
      const P = rng('pet07'), pet = [];
      for (let i = 0; i < 40; i++) {
        const u = ((t * (0.07 + P() * 0.05) + P()) % 1), px = 100 + P() * 1900 - u * 300 + 20 * Math.sin(t * 2 + i), py = 420 + u * 700;
        const s = 5 + P() * 4, fl = flutter(t + i * 1.7, 7900 + i, { vy: 60 });
        pet.push([px + fl.dx, py + fl.dy, s, fl.rot, fl.turn, i]);
      }
      drawPetals(S, FILM, pet, 0.75);
    },
  }],
};
