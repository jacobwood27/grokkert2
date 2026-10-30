// Concept B — Swirl. Drops of pure color land on a wet page and are stirred like suminagashi (marbled ink); then the color itself
// tells the story: the warm pigments rise into a sky and gather into a sun, the cool ones sink into water and meadow; as each
// rock is named, warm color flows together into its shape and the cool color parts around it; on "loved" a whirl between them
// braids their colors together. The page dries only at the very end.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, drawFace, blush } from './lib2.js';

const DUR = 12.5, LINES = { N01: 2.6 };
let L = null, W = null;
const MO = { x: 1120, y: 860, w: 250, h: 170 }, FA = { x: 820, y: 874, w: 300, h: 200 };
const SUN = [640, 300];
// P1 (warm bank) = enji, too, shu, stone; P2 (cool bank) = ai, turq, kusa, sumi
const PIG = ['enji', 'too', 'shu', 'stone', 'ai', 'turq', 'kusa', 'sumi'];
const circle = (cx, cy, r, n = 36) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cy + r * Math.sin(i / n * 2 * Math.PI)]);
const SKY = [[-140, -100], [2060, -100], [2060, 560], [-140, 560]], LOW = [[-140, 640], [2060, 640], [2060, 1180], [-140, 1180]];
const DROPS = [[0.35, 760, 330, 105, { enji: 3.0 }], [0.5, 1160, 290, 105, { too: 3.2 }], [0.65, 960, 520, 105, { ai: 2.6 }], [0.8, 600, 500, 95, { turq: 2.6 }],
  [0.95, 1320, 500, 90, { shu: 1.0, enji: 1.2 }], [1.05, 1060, 400, 85, { ai: 1.3, enji: 1.4 }], [1.15, 420, 280, 85, { enji: 2.2 }], [1.25, 1500, 320, 85, { too: 1.6, enji: 0.8 }],
  [1.35, 1560, 540, 90, { ai: 1.5, sumi: 0.3 }], [1.45, 600, 170, 75, { too: 2.6 }], [1.55, 300, 500, 90, { turq: 1.6, ai: 0.6 }], [1.65, 1300, 140, 80, { enji: 1.8, ai: 0.4 }]];

function onStep(sim, t) {
  const P = sim.params;
  // the stir: a great whirl over the sky, three smaller ones against it; then a whirl inside each rock as its colors go in;
  // on "loved" both whirl again, turning toward each other
  const stir = between(t, 1.0, 1.6) * (1 - between(t, 2.9, 3.5));
  const wl = W.N01.lovely, ww = W.N01.wonderful, lv = W.N01.loved;
  const her = between(t, wl + 0.2, wl + 0.45) * (1 - between(t, wl + 1.2, wl + 1.5));
  const him = between(t, ww + 0.2, ww + 0.45) * (1 - between(t, ww + 1.2, ww + 1.5));
  const love = between(t, lv + 0.15, lv + 0.45) * (1 - between(t, W.N01.much + 0.3, W.N01.much + 0.9));
  P.vortices = [
    [960, 400, 16 * stir, 330], [520, 330, -11 * stir, 160], [1400, 360, -11 * stir, 160], [980, 560, -8 * stir, 150],
    [MO.x, MO.y - MO.h * 0.45, 4.5 * (her + love), 60], [FA.x, FA.y - FA.h * 0.45, -4.5 * (him + love), 70],
  ];
}

function paint(Lr) {
  const girl = rockShape(MO, ROCK_GIRL), boy = rockShape(FA, ROCK_BOY);
  for (let i = 0; i < 4; i++) {
    const y = 60 + i * 180, pts = [[-160, y], [960, y + 8], [2080, y]];
    Lr.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.02 + i * 0.05, dur: 0.32, r: 130, water: 0.7, pig: {}, seed: 10 + i, taper: [0.02, 0.02] });
  }
  DROPS.forEach(([t, x, y, r, pig], i) => Lr.drop({ at: [x, y], t, r, water: 0.25, pig, seed: 30 + i, rough: 0.15, soft: 0.6 }));
  Lr.dry(3.4, 0.45, 400);                                            // the marbled sky is set
  // the ground: a light green laid wet across the lower third around the two (masked) shapes, then set
  Lr.reserve(girl, 3.8, W.N01.lovely + 0.02); Lr.reserve(boy, 3.8, W.N01.wonderful + 0.02);
  [[770, 0.8], [880, 1.0], [1000, 0.8]].forEach(([y, k], i) => Lr.stroke({ pts: [[-160, y], [960, y + 10], [2080, y]], t0: 3.9 + i * 0.08, dur: 0.4, r: 78, water: 0.6,
    pig: { kusa: 0.22 * k, too: 0.1 * k, turq: 0.05 * k }, seed: 50 + i, taper: [0.02, 0.02] }));
  Lr.dry(4.45, 0.2, 400);
  // each rock: its shape wetted on the dry page, its colors dropped in and whirled into a marbled stone, then set
  const stone = (rk, poly, t0, drops, seed) => {
    for (let i = 0; i < 3; i++) Lr.stroke({ pts: [[rk.x - rk.w * 0.6, rk.y - rk.h * (0.8 - i * 0.3)], [rk.x + rk.w * 0.6, rk.y - rk.h * (0.8 - i * 0.3)]], t0: t0 + i * 0.03,
      dur: 0.1, r: rk.h * 0.2, water: 0.5, pig: { stone: 0.22, too: 0.03 }, seed: seed + i, mask: poly });
    drops.forEach(([u, v, rr, pig], i) => Lr.drop({ at: [rk.x + u * rk.w, rk.y + v * rk.h], t: t0 + 0.12 + i * 0.07, r: rk.w * rr, water: 0.1, pig, seed: seed + 10 + i, mask: poly }));
    Lr.dry(t0 + 1.45, 0.35, 400);
  };
  stone(MO, girl, W.N01.lovely + 0.05, [[-0.2, -0.6, 0.2, { enji: 1.4 }], [0.2, -0.55, 0.18, { too: 1.2 }], [0.0, -0.25, 0.2, { enji: 0.6, too: 0.5 }], [0.25, -0.2, 0.14, { turq: 0.8 }]], 60);
  stone(FA, boy, W.N01.wonderful + 0.05, [[-0.2, -0.6, 0.2, { too: 1.4 }], [0.22, -0.55, 0.18, { ai: 1.0 }], [0.0, -0.25, 0.2, { shu: 0.6, too: 0.5 }], [-0.25, -0.2, 0.14, { turq: 0.8 }]], 70);
  // "loved": both wetted again, pink dropped into each, whirled
  const lv = W.N01.loved;
  for (const [rk, poly, seed] of [[MO, girl, 90], [FA, boy, 100]]) {
    Lr.stroke({ pts: [[rk.x - rk.w * 0.6, rk.y - rk.h * 0.5], [rk.x + rk.w * 0.6, rk.y - rk.h * 0.5]], t0: lv + 0.05, dur: 0.12, r: rk.h * 0.55, water: 0.45, pig: {}, seed, mask: poly });
    Lr.drop({ at: [rk.x, rk.y - rk.h * 0.45], t: lv + 0.2, r: rk.w * 0.16, water: 0.06, pig: { enji: 1.0 }, seed: seed + 1, mask: poly });
  }
  blush(Lr, MO, W.N01.much + 0.2, 0.5, 80); blush(Lr, FA, W.N01.much + 0.1, 0.45, 110);
  Lr.dry(10.9, 0.6, 400);
}

const CAM = cameraPath([[0, 960, 540, 1.0], [3.6, 962, 548, 1.03], [4.8, 1010, 700, 1.32], [6.4, 1000, 720, 1.38], [8.4, 975, 730, 1.44], [12.5, 975, 700, 1.36]]);

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 7, pigments: PIG,
      params: { swirl: 0.6, pin: 0.9, sigma: 3, relax: 0.1, level: 0.3, evap: 0.0002, edgeEvap: 0.0, iters: 1, gran: 0.3, ...simOverrides() }, defaults: { rough: 0.2, bristle: 0 } });
    L.onStep = onStep;
    paint(L);
  },
  scenes: [{
    id: 'k7', t0: 0, paperSeed: 7,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.04 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      const w = W.N01, happy = t > w.much + 0.15;
      const mo = t < w.girl + 1.1 ? null : { alpha: clamp01((t - w.girl - 1.1) / 0.4), open: between(t, w.girl + 1.0, w.girl + 1.2), lookX: lerp(0.1, -0.8, between(t, w.wonderful, w.wonderful + 0.6)), lookY: 0, happy, mouth: 0 };
      const fa = t < w.boy + 1.1 ? null : { alpha: clamp01((t - w.boy - 1.1) / 0.4), open: between(t, w.boy + 1.0, w.boy + 1.2), lookX: 0.8, lookY: 0, happy, mouth: 0 };
      drawFace(S, MO, mo, { ey: 0.56, dx: 0.13, er: 0.036 }, 900);
      drawFace(S, FA, fa, { ey: 0.56, dx: 0.13, er: 0.034 }, 910);
    },
  }],
};
