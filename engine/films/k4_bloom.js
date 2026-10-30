// Concept 4 — Bloom. The page is wetted in a soft oval and color is dropped into it, one deliberate bloom at a time: rose, gold,
// aqua, lavender, a green ground. The two rocks were masked out before the first drop, so the blooms flow around them and their
// white shapes appear on their own; each is then bloomed full of its own color as it is named.
import { SimLayer } from '../brush.js';
import { lerp, clamp01, ellipse } from '../shapes.js';
import { between, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, blush, drawFace, n01Faces } from './lib2.js';

const DUR = 12, LINES = { N01: 2.6 };
let L = null, W = null;
const MO = { x: 1122, y: 870, w: 280, h: 188 }, FA = { x: 800, y: 888, w: 336, h: 224 };
const PAGE = [[-200, -150], [2120, -150], [2120, 1230], [-200, 1230]];

function paint(Lr) {
  const polyMo = rockShape(MO, ROCK_GIRL), polyFa = rockShape(FA, ROCK_BOY);
  Lr.reserve(polyMo, 0.05, W.N01.girl - 0.12);
  Lr.reserve(polyFa, 0.05, W.N01.boy - 0.12);
  // wet the page inside a soft oval
  for (let i = 0; i < 6; i++) {
    const y = -20 + i * 200, pts = [[-200, y], [960, y + 10], [2120, y]];
    Lr.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.15 + i * 0.07, dur: 0.38, r: 110, water: 0.6, pig: {}, seed: 10 + i, taper: [0.02, 0.02] });
  }
  // the blooms, placed as a composition: warm light high and left, cool on the right, a green ground for them to sit on
  const drops = [
    [0.72, 600, 250, 190, { enji: 0.5, too: 0.05 }],
    [0.92, 960, 210, 200, { too: 0.62, shu: 0.04 }],
    [1.12, 1330, 260, 190, { turq: 0.42, ai: 0.1 }],
    [1.32, 420, 470, 170, { ai: 0.26, enji: 0.2 }],
    [1.5, 1530, 480, 170, { ai: 0.2, enji: 0.1, turq: 0.1 }],
    [1.66, 790, 440, 150, { enji: 0.32, too: 0.14 }],
    [1.8, 1150, 430, 150, { too: 0.36, enji: 0.1 }],
    [1.92, 960, 560, 140, { enji: 0.18, too: 0.18 }],
  ];
  drops.forEach(([t, x, y, r, pig], i) => Lr.drop({ at: [x, y], t, r, water: 0.3, pig, seed: 30 + i, rough: 0.15, soft: 0.6 }));
  // green ground, laid in two soft bands and let to bleed up into the colors above
  [[800, 0.3], [900, 0.4], [990, 0.3]].forEach(([y, k], i) => Lr.stroke({ pts: [[180, y + 10], [960, y - 6], [1740, y + 8]], t0: 2.1 + i * 0.1, dur: 0.45, r: 70, water: 0.34,
    pig: { kusa: k * 0.8, too: k * 0.5 }, seed: 50 + i, taper: [0.3, 0.3] }));
  Lr.dry(2.9, 0.45, 40);
  // the rocks, each bloomed full of color when named: clear water inside the shape, then two colors touched in
  bloomRock(Lr, MO, polyMo, W.N01.girl - 0.1, 300, [[{ too: 0.28, enji: 0.1 }, [-0.18, -0.62], 0.34], [{ enji: 0.26, ai: 0.03 }, [0.2, -0.28], 0.3]]);
  bloomRock(Lr, FA, polyFa, W.N01.boy - 0.1, 400, [[{ ai: 0.24, enji: 0.12 }, [0.12, -0.6], 0.36], [{ turq: 0.18, ai: 0.06 }, [-0.22, -0.3], 0.3]]);
  blush(Lr, MO, W.N01.loved + 0.4, 0.4, 500);
  blush(Lr, FA, W.N01.loved + 0.3, 0.35, 510);
}
function bloomRock(Lr, rk, poly, t0, seed, drops) {
  fill(Lr, poly, { t0, dur: 0.3, r: rk.h * 0.2, water: 0.45, pig: {}, seed, gap: 0.8, rowDur: 0.2 });
  drops.forEach(([pig, [u, v], rr], i) => Lr.drop({ at: [rk.x + u * rk.w, rk.y + v * rk.h], t: t0 + 0.28 + i * 0.12, r: rk.w * rr, water: 0.12, pig, seed: seed + 10 + i,
    rough: 0.15, soft: 0.6, mask: poly }));
  Lr.dry(t0 + 0.9, 0.35, 40);
}

const CAM = cameraPath([[0, 960, 540, 1.0], [3.0, 960, 548, 1.012], [12, 972, 610, 1.09]]);

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    L = new SimLayer(film, { region: [-100, -60, 2020, 1140], density: 1, paperSeed: 17, pigments: ['enji', 'too', 'ai', 'turq', 'kusa', 'stone', 'shu', 'sumi'],
      params: { swirl: 0.55, pin: 0.9, maskRough: 0.15, rim: 0.7, level: 0.7, relax: 0.6, ...simOverrides() }, defaults: { rough: 0.2, bristle: 0 } });
    paint(L);
  },
  scenes: [{
    id: 'k4', t0: 0, paperSeed: 17,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.04 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      const f = n01Faces(t, W, { moWake: W.N01.girl + 1.15, faWake: W.N01.boy + 1.15, moBlinks: [9.0], faBlinks: [10.9] });
      drawFace(S, MO, f.mo, { ey: 0.56, dx: 0.13, er: 0.036 }, 900);
      drawFace(S, FA, f.fa, { ey: 0.56, dx: 0.13, er: 0.034 }, 910);
    },
  }],
};
