// Portrait, loosest version: the head in about fifteen brush strokes (Sengai's economy), all painted in the wet sim so the ink
// feathers and breaks, over big colour splashes that run straight through the figure. Placement follows portrait.js's tracing.
//   node tools/run.mjs still "engine/index.html?film=portrait_loose" 9 renders/portrait/loose_%t.png
import { SimLayer } from '../brush.js';
import { rng, ellipse, noise1 } from '../shapes.js';
import { simOverrides } from './lib2.js';
import { OX, P, poly } from './portrait.js';

const DUR = 9;
const COLS = ['turq', 'ai', 'too', 'enji', 'shu', 'kusa', 'sumi', 'taisha'];
const blob = (cx, cy, rx, ry, seed, n = 12, wob = 0.4) => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2, k = 1 + wob * noise1(i * 0.9, seed);
  return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
});

function paintColour(L) {
  const R = rng('loose');
  // splashes: a wet sweep of clear water, colour charged into it, neighbours touching so they bleed
  const splash = (pts, r, pig0, t, seed, water = 0.5) => {
    const pig = Object.fromEntries(Object.entries(pig0).map(([k, v]) => [k, v * 2.0]));
    L.stroke({ pts: poly(pts), t0: t, dur: 0.35, r: r * 1.15, water: 0.45, pig: {}, seed, taper: [0.2, 0.3], bristle: 0.5, rough: 2 });
    L.stroke({ pts: poly(pts), t0: t + 0.3, dur: 0.35, r, water, pig, seed: seed + 1, taper: [0.25, 0.4], bristle: 0.6, rough: 2 });
  };
  splash([[120, 300], [260, 180], [420, 120], [540, 150]], 95, { turq: 1.2, ai: 0.2 }, 0.1, 10);
  splash([[620, 70], [780, 140], [900, 260]], 85, { too: 1.5, shu: 0.15 }, 0.25, 20);
  splash([[960, 380], [880, 560], [760, 700]], 90, { shu: 0.9, enji: 0.5 }, 0.4, 30);
  splash([[700, 760], [820, 880], [960, 1000]], 80, { enji: 1.3, ai: 0.1 }, 0.55, 40);
  splash([[100, 620], [170, 800], [220, 980]], 70, { ai: 1.1, enji: 0.25 }, 0.7, 50);
  splash([[330, 860], [480, 920], [640, 900]], 60, { enji: 0.8, too: 0.2 }, 0.85, 60);
  splash([[640, 380], [700, 470]], 46, { turq: 0.7 }, 1.0, 70);
  splash([[300, 470], [350, 560]], 40, { shu: 0.45, too: 0.4 }, 1.05, 72);
  splash([[560, 700], [640, 640]], 34, { turq: 0.5, ai: 0.15 }, 1.1, 74);
  // deeper notes dropped in wet
  [[230, 210, 40, { ai: 1.4 }], [820, 200, 36, { shu: 1.0, too: 0.4 }], [860, 640, 44, { enji: 1.6 }], [150, 760, 34, { ai: 1.2, turq: 0.4 }], [520, 120, 30, { kusa: 0.8, too: 0.3 }]]
    .forEach(([x, y, r, pig], i) => L.drop({ at: P([x, y]), t: 1.6 + i * 0.05, r, water: 0.12, pig, seed: 80 + i }));
  // drips
  [[180, 380, 260, { turq: 0.8, ai: 0.2 }], [240, 330, 180, { turq: 0.7 }], [900, 330, 220, { too: 0.8 }], [790, 720, 300, { shu: 0.7, enji: 0.3 }],
   [880, 700, 240, { enji: 0.9 }], [150, 960, 120, { ai: 0.8 }], [560, 950, 130, { enji: 0.7 }]]
    .forEach(([x, y, len, pig], i) => L.stroke({ pts: poly([[x, y], [x + 2, y + len * 0.5], [x + 1, y + len]]), t0: 2.0 + i * 0.05, dur: 0.5, r: 3.5 + R() * 3,
      water: 0.25, pig, seed: 100 + i, taper: [0.05, 0.85], loadEnd: 0.9 }));
  L.dry(2.8, 0.5, 30);
  // splatter flicked across everything, face included
  const spray = (cx, cy, dir, spread, n, pigs, t, seed, reach = 300) => { const Rs = rng('spray', seed);
    for (let i = 0; i < n; i++) {
      const a = dir + (Rs() - 0.5) * spread, d = 20 + reach * Math.pow(Rs(), 0.7), r = (1.5 + 8 * Math.pow(Rs(), 3)) * (1.25 - d / (reach + 40));
      L.drop({ at: P([cx + Math.cos(a) * d, cy + Math.sin(a) * d]), t: t + Rs() * 0.15, r: Math.max(1.2, r), water: 0.06, pig: pigs[i % pigs.length], seed: seed + i, rough: 0.5, soft: 0.25 });
    } };
  spray(900, 200, 2.4, 1.0, 120, [{ enji: 1.6 }, { too: 1.8 }, { shu: 1.5 }], 3.4, 200, 420);
  spray(120, 900, -0.6, 1.0, 100, [{ turq: 1.6 }, { ai: 1.6 }, { enji: 1.4 }], 3.5, 300, 380);
  spray(980, 980, -2.4, 0.8, 50, [{ turq: 1.4 }, { too: 1.6 }], 3.6, 400);
  L.dry(4.0, 0.4, 30);
}

// hair: loaded wet strokes that pool and feather, then flicks out past the edge: [pts, radius, pigment amount, water, taper, bristle]
const HAIR_INK = [
  [[[490, 150], [410, 180], [340, 250], [302, 360]], 24, 2.6, 0.3, [0.1, 0.6], 0.85],
  [[[500, 150], [590, 178], [650, 255], [676, 385]], 23, 2.4, 0.3, [0.1, 0.6], 0.85],
  [[[450, 172], [405, 240]], 18, 2.2, 0.3, [0.1, 0.7], 0.85],
  [[[540, 175], [585, 245]], 17, 2.2, 0.3, [0.1, 0.7], 0.85],
  [[[495, 160], [492, 225]], 14, 1.6, 0.3, [0.1, 0.7], 0.85],
  [[[330, 280], [306, 330], [300, 420]], 9, 2.6, 0.1, [0.1, 0.8], 0.9],
];
const FLICKS = [];
// lines: [pts, width, start, end, dry]
const LINES = [
  [[[322, 424], [365, 411], [408, 421]], 8, 'press', 'taper', 0.5],
  [[[488, 401], [540, 387], [606, 408]], 9, 'press', 'taper', 0.5],
  [[[358, 462], [378, 460]], 6, 'press', 'blunt', 0.1],
  [[[526, 434], [546, 432]], 6, 'press', 'blunt', 0.1],
  [[[506, 470], [516, 530], [508, 562], [482, 572], [458, 566]], 4, 'taper', 'taper', 0.5],
  [[[426, 620], [490, 606], [548, 595], [572, 578]], 5, 'press', 'taper', 0.4],
  [[[306, 470], [318, 580], [370, 680], [440, 742], [500, 752]], 5.5, 'press', 'taper', 0.35],
  [[[580, 722], [640, 650], [664, 560]], 5, 'taper', 'taper', 0.4],
  [[[664, 428], [698, 430], [700, 500], [672, 545]], 5, 'press', 'taper', 0.6],
  [[[340, 618], [230, 650], [160, 760], [125, 900], [112, 1060]], 16, 'press', 'taper', 0.75],
  [[[680, 550], [820, 580], [930, 650], [990, 780], [1030, 1000]], 16, 'press', 'taper', 0.75],
  [[[410, 760], [500, 830], [600, 836], [650, 790]], 7, 'press', 'taper', 0.5],
];

let C = null, K = null, LN = null;
export default {
  dur: DUR,
  async init(film) {
    const region = [OX - 40, -40, OX + 1120, 1120];
    C = new SimLayer(film, { region, density: 1, paperSeed: 31, pigments: COLS, params: { swirl: 0.7, pin: 0.7, maskRough: 1.5, ...simOverrides() } });
    K = new SimLayer(film, { region, density: 1, paperSeed: 31, pigments: ['sumi', 'ai', 'enji', 'turq', 'too', 'shu', 'kusa', 'taisha'], params: { swirl: 0.4, pin: 0.85, ...simOverrides() } });
    paintColour(C);
    HAIR_INK.forEach(([pts, r, amt, water, taper, bristle], i) =>
      K.stroke({ pts: poly(pts), t0: 4.5 + i * 0.15, dur: 0.3, r, water, pig: { sumi: amt, ai: amt * 0.08 }, seed: 600 + i, taper, bristle, rough: 2.6, loadEnd: 0.3 }));
    FLICKS.forEach((pts, i) => K.stroke({ pts: poly(pts), t0: 5.3 + i * 0.03, dur: 0.08, r: 6, water: 0.05, pig: { sumi: 2.4 }, seed: 650 + i, taper: [0.05, 0.95], bristle: 0.95, rough: 2.5 }));
    // a little colour dropped into the wet hair so it blooms blue
    [[330, 260, { turq: 0.8 }], [620, 240, { ai: 0.8 }], [460, 205, { turq: 0.5, ai: 0.4 }]].forEach(([x, y, pig], i) => K.drop({ at: P([x, y]), t: 4.95 + i * 0.03, r: 18, water: 0.1, pig, seed: 700 + i }));
    // the smirk gets a lick of vermilion, the eyes turquoise
    K.stroke({ pts: poly([[440, 626], [500, 616], [555, 604]]), t0: 7.0, dur: 0.15, r: 6, water: 0.1, pig: { shu: 0.9, enji: 0.3 }, seed: 720, taper: [0.3, 0.4] });
    [[368, 452], [536, 424]].forEach(([x, y], i) => K.drop({ at: P([x, y]), t: 7.1, r: 7, water: 0.05, pig: { turq: 0.9 }, seed: 730 + i }));
    K.dry(7.3, 0.6, 30);
    LN = LINES.map(([pts, w, start, end, dry], i) => ({ pts: poly(pts), w, start, end, dry, seed: 800 + i }));
  },
  scenes: [{
    id: 'loose', t0: 0, paperSeed: 31,
    look: () => ({ lightFall: 0.03 }),
    draw(ctx) {
      const { S, t } = ctx;
      C.advanceTo(t); K.advanceTo(t);
      C.renderInto(S, ctx.comp);
      K.renderInto(S, ctx.comp);
      const k = Math.min(1, Math.max(0, (t - 8.0) / 0.4));
      if (k <= 0) return;
      S.ink(LN, { mix: { sumi: 1, ai: 0.1 }, dens: 1.2 * k, bleed: 0.7, bleedW: 2.4, rough: 0.45, bristles: 11, kasure: 1.2, striate: 0.9, pool: 0.4, seed: 801 });
      // gold leaf and the seal
      const FL = [[160, 160, 20], [900, 110, 14], [980, 470, 22], [80, 600, 16], [880, 800, 12], [620, 60, 10], [240, 980, 12], [740, 300, 8]];
      S.metal({ polys: FL.map(([x, y, r], i) => poly(blob(x, y, r, r * 0.8, 70 + i))) }, { gold: k, seed: 77 });
      const sx = 950, sy = 1000, sz = 30;
      S.wash({ polys: [poly([[sx - sz, sy - sz], [sx + sz, sy - sz + 2], [sx + sz - 1, sy + sz], [sx - sz + 2, sy + sz - 1]])] },
        { mix: { shu: 1 }, dens: 0.9 * k, soft: 0.8, rim: 0.3, gran: 0.6, mottle: 0.5, edge: [1.5, 0.6, 0.3], edgeScale: [20, 6, 2], seed: 90 });
      S.knockout([poly(blob(sx, sy + 5, 14, 10, 91, 14, 0.25)), poly([[sx - 19, sy - 18], [sx + 19, sy - 17], [sx + 19, sy - 12], [sx - 19, sy - 13]])],
        { soft: 0.6, thr: 0.4, amt: 0.95 * k, edge: [0.8, 0.3, 0.1], edgeScale: [10, 4, 2], seed: 92 });
    },
  }],
};
