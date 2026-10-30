// Portrait, loud version: the same traced head (see portrait.js) floating in a wet bloom of bright pigment, with splatter, drips,
// gold leaf and a vermilion seal. The face is mostly bare paper held by a few bold sumi lines; the shirt is two loose sweeps.
//   node tools/run.mjs still "engine/index.html?film=portrait_splash" 10 renders/portrait/splash_%t.png
import { SimLayer } from '../brush.js';
import { rng, chaikin, ellipse, noise1 } from '../shapes.js';
import { fill, simOverrides } from './lib2.js';
import { OX, P, poly, HEAD, HAIR, FACE, NECK, SHIRT, L_FACE, L_HAIR, L_FEATURES, L_BODY } from './portrait.js';

const DUR = 10;
const PIGS = ['turq', 'ai', 'too', 'enji', 'shu', 'sumi', 'kusa', 'taisha'];

// an irregular blob (local coords)
const blob = (cx, cy, rx, ry, seed, n = 36, wob = 0.22) => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2, k = 1 + wob * noise1(i * 0.7, seed) + 0.5 * wob * noise1(i * 2.3, seed + 9);
  return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
});
const HALO = blob(480, 430, 430, 400, 3, 36, 0.28);

function paintBloom(L) {
  const R = rng('bloom');
  // soak a big irregular halo with clear water, then charge it with colour and let the colours find each other
  fill(L, poly(HALO), { t0: 0.1, dur: 0.6, r: 60, water: 0.7, pig: {}, seed: 10, gap: 0.9 });
  [[230, 230, 120, { turq: 1.1, ai: 0.15 }], [150, 470, 90, { ai: 1.0, turq: 0.2 }], [380, 110, 80, { turq: 0.8, kusa: 0.15 }],
   [700, 140, 100, { too: 1.4 }], [820, 330, 110, { too: 0.9, shu: 0.35 }], [880, 520, 90, { shu: 0.8, enji: 0.3 }],
   [780, 650, 100, { enji: 1.1, ai: 0.1 }], [250, 690, 90, { enji: 0.9, ai: 0.25 }], [560, 70, 60, { too: 0.6, kusa: 0.25 }],
   [110, 300, 50, { ai: 0.7, enji: 0.25 }], [930, 200, 50, { enji: 0.6, too: 0.2 }]]
    .forEach(([x, y, r, pig], i) => L.drop({ at: P([x, y]), t: 0.9 + i * 0.07, r, water: 0.25, pig, seed: 30 + i, soft: 0.6 }));
  // a second charge of deeper notes while it is still wet
  [[200, 300, 40, { ai: 1.2 }], [760, 220, 36, { shu: 0.8, too: 0.4 }], [820, 600, 40, { enji: 1.4 }], [300, 160, 30, { turq: 1.2 }]]
    .forEach(([x, y, r, pig], i) => L.drop({ at: P([x, y]), t: 1.9 + i * 0.05, r, water: 0.12, pig, seed: 60 + i }));
  // drips running off the bottom of the bloom
  [[200, 720, 230, { enji: 0.7, ai: 0.2 }], [255, 760, 170, { enji: 0.6 }], [770, 700, 260, { enji: 0.8 }], [830, 640, 200, { shu: 0.6, enji: 0.2 }],
   [880, 560, 300, { shu: 0.5, too: 0.3 }], [130, 560, 240, { ai: 0.7 }], [150, 520, 140, { ai: 0.6, turq: 0.2 }]]
    .forEach(([x, y, len, pig], i) => L.stroke({ pts: poly([[x, y], [x + 2, y + len * 0.5], [x + 1, y + len]]), t0: 2.4 + i * 0.06, dur: 0.5, r: 4 + R() * 3, water: 0.25,
      pig, seed: 80 + i, taper: [0.05, 0.85], loadEnd: 0.9 }));
  L.dry(3.2, 0.5, 30);
  // splatter: flicked from a loaded brush, a spray of drops along a direction
  const spray = (cx, cy, dir, spread, n, pigs, t, seed) => { const Rs = rng('spray', seed);
    for (let i = 0; i < n; i++) {
      const a = dir + (Rs() - 0.5) * spread, d = 20 + 260 * Math.pow(Rs(), 0.7), r = (1.5 + 7 * Math.pow(Rs(), 3)) * (1.2 - d / 300);
      L.drop({ at: P([cx + Math.cos(a) * d, cy + Math.sin(a) * d]), t: t + Rs() * 0.15, r: Math.max(1.2, r), water: 0.06, pig: pigs[i % pigs.length], seed: seed + i, rough: 0.5, soft: 0.25 });
    } };
  spray(820, 240, -0.4, 1.4, 110, [{ enji: 1.6 }, { too: 1.8 }, { shu: 1.4 }], 3.8, 200);
  spray(170, 820, 2.6, 1.2, 90, [{ turq: 1.6 }, { ai: 1.6 }], 3.9, 300);
  spray(950, 880, 0.2, 1.6, 40, [{ enji: 1.4 }, { turq: 1.4 }], 4.0, 400);
  spray(120, 120, 3.6, 1.2, 40, [{ too: 1.6 }, { turq: 1.4 }], 4.05, 500);
  L.dry(4.4, 0.4, 30);
}

function paintFigure(F) {
  const R = rng('fig');
  // face: bare paper, a cool turquoise shade down the right side and a hot glow on the left cheek, flooded into clear water
  fill(F, poly(FACE), { t0: 0.3, dur: 0.4, r: 26, water: 0.4, pig: {}, seed: 300, gap: 0.9 });
  [[640, 440, 64, { turq: 0.8, ai: 0.2 }], [630, 600, 54, { ai: 0.5, turq: 0.4 }], [600, 320, 44, { turq: 0.6 }], [560, 700, 40, { ai: 0.35, enji: 0.2 }],
   [345, 545, 44, { shu: 0.5, too: 0.3 }], [330, 400, 34, { too: 0.6 }], [470, 725, 40, { enji: 0.45 }], [400, 300, 30, { too: 0.4, shu: 0.1 }]]
    .forEach(([x, y, r, pig], i) => F.drop({ at: P([x, y]), t: 0.8 + i * 0.04, r, water: 0.1, pig, seed: 310 + i, mask: poly(FACE) }));
  fill(F, poly(NECK), { t0: 0.6, dur: 0.2, r: 20, water: 0.35, pig: {}, seed: 320 });
  F.drop({ at: P([600, 760]), t: 0.9, r: 50, water: 0.1, pig: { ai: 0.3, turq: 0.15, enji: 0.1 }, seed: 325, mask: poly(NECK) });
  F.dry(1.4, 0.4, 40);
  F.stroke({ pts: poly([[420, 622], [460, 609], [500, 603], [540, 600], [560, 594]]), t0: 1.9, dur: 0.2, r: 5, water: 0.12, pig: { shu: 0.4, enji: 0.15 }, seed: 350, taper: [0.25, 0.3] });
  [[371, 461], [538, 433]].forEach(([x, y], i) => F.drop({ at: P([x, y]), t: 2.0, r: 9, water: 0.05, pig: { turq: 0.7, ai: 0.2 }, seed: 360 + i, rough: 0.3 }));
  // hair: wet sumi with indigo and turquoise dropped in, so it blooms blue at the edges; then dry-brush strokes
  fill(F, poly(HAIR), { t0: 2.4, dur: 0.4, r: 18, water: 0.5, pig: { sumi: 0.55, ai: 0.15 }, pigLast: { sumi: 0.8, ai: 0.15 }, seed: 500, gap: 0.85 });
  [[300, 300, { ai: 0.9 }], [470, 160, { turq: 0.8 }], [660, 330, { ai: 0.7, enji: 0.3 }], [380, 190, { turq: 0.6, ai: 0.3 }]]
    .forEach(([x, y, pig], i) => F.drop({ at: P([x, y]), t: 2.9 + i * 0.04, r: 26, water: 0.15, pig, seed: 510 + i, mask: poly(HAIR) }));
  F.dry(3.3, 0.3, 40);
  const crown = [470, 175];
  const inside = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  for (let i = 0, n = 0; n < 60 && i < 2000; i++) {
    const q = [270 + R() * 425, 130 + R() * 315];
    if (!inside(HAIR, q)) continue;
    let dx = q[0] - crown[0], dy = q[1] - crown[1] + 40; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const len = 26 + R() * 30;
    F.stroke({ pts: poly([q, [q[0] + dx * len * 0.5 + (R() - 0.5) * 8, q[1] + dy * len * 0.5], [q[0] + dx * len, q[1] + dy * len]]), t0: 3.7 + n * 0.012, dur: 0.1,
      r: 3.5 + R() * 3.5, water: 0.06, pig: { sumi: 1.3 + R() * 0.5, ai: 0.2 }, seed: 530 + n, taper: [0.1, 0.7], bristle: 0.9, rough: 1.5, mask: n % 3 ? poly(HAIR) : undefined });
    n++;
  }
  // shirt: a hot pink wash that dissolves into the paper toward the bottom, vermilion, gold and indigo dropped in while wet
  fill(F, poly(SHIRT), { t0: 5.0, dur: 0.7, r: 34, water: 0.55, pig: { enji: 0.6, shu: 0.2 }, pigLast: { enji: 0.3, ai: 0.1 }, fadeFrom: 0.3, seed: 600, gap: 0.95, wobble: 10 });
  [[200, 690, 60, { shu: 0.9, too: 0.2 }], [900, 660, 60, { too: 1.0, shu: 0.4 }], [560, 870, 50, { enji: 1.0 }], [140, 860, 50, { ai: 0.8, enji: 0.2 }],
   [990, 820, 50, { enji: 0.8, ai: 0.3 }], [760, 590, 40, { shu: 0.7 }], [340, 640, 34, { too: 0.7 }]]
    .forEach(([x, y, r, pig], i) => F.drop({ at: P([x, y]), t: 5.8 + i * 0.05, r, water: 0.18, pig, seed: 610 + i, mask: poly(SHIRT) }));
  // one bristly sweep across the far shoulder for energy
  F.stroke({ pts: poly([[700, 560], [820, 585], [920, 640], [985, 760]]), t0: 6.3, dur: 0.3, r: 18, water: 0.2, pig: { enji: 1.0, shu: 0.3 }, seed: 640, taper: [0.15, 0.7], bristle: 0.9, rough: 1.6 });
  F.dry(6.9, 0.6, 30);
}

const toInk = (list, seed, wmul = 1) => list.map(([pts, w, start, end, dry], i) => ({ pts: chaikin(pts.map(P), 1, false), w: w * wmul, start, end, dry: Math.min(1, dry + 0.15), seed: seed + i }));
// gold leaf: little torn flakes scattered through the bloom and one on the hair
const FLAKES = [[150, 180, 22], [880, 120, 16], [960, 430, 26], [700, 60, 12], [90, 640, 18], [860, 760, 14], [200, 420, 10], [640, 210, 12], [400, 70, 10], [1000, 620, 12],
  [760, 400, 8], [60, 380, 10], [990, 300, 7], [300, 40, 8]];

let BG = null, FG = null, INK = null;
export default {
  dur: DUR,
  async init(film) {
    const region = [OX - 40, -40, OX + 1120, 1120];
    BG = new SimLayer(film, { region, density: 1, paperSeed: 21, pigments: PIGS, params: { swirl: 0.6, pin: 0.75, maskRough: 1.5, ...simOverrides() } });
    FG = new SimLayer(film, { region, density: 1, paperSeed: 21, pigments: PIGS, params: { swirl: 0.4, pin: 0.9, maskRough: 1.5, ...simOverrides() } });
    paintBloom(BG); paintFigure(FG);
    // the strong marks only, the mouth redrawn as a smirk with its smile creases
    const feat = L_FEATURES.filter(([pts, w]) => w > 1.25 && pts[0][0] !== 420).concat([
      [[[418, 621], [450, 610], [485, 604], [520, 600], [548, 594], [568, 582]], 2.8, 'press', 'taper', 0.2],
      [[[568, 560], [582, 582], [584, 602]], 1.6, 'taper', 'taper', 0.4], [[[424, 588], [413, 605], [410, 622]], 1.4, 'taper', 'taper', 0.4]]);
    INK = { head: toInk([...L_FACE, ...L_HAIR.slice(0, 7)], 800, 1.25), feat: toInk(feat, 860, 1.1), body: toInk(L_BODY.slice(0, 6), 900, 1.3) };
  },
  scenes: [{
    id: 'splash', t0: 0, paperSeed: 21,
    look: () => ({ lightFall: 0.03 }),
    draw(ctx) {
      const { S, t } = ctx;
      BG.advanceTo(t); FG.advanceTo(t);
      BG.renderInto(S, ctx.comp);
      // the head is kept out of the bloom (a little of it bleeds through), the shirt sweeps go over it
      S.knockout([poly(HEAD), poly(NECK)], { soft: 4, thr: 0.4, amt: 0.88, edge: [6, 2, 0.8], edgeScale: [50, 14, 4], seed: 9 });
      FG.renderInto(S, ctx.comp);
      const k = Math.min(1, Math.max(0, (t - 8.6) / 0.6));
      if (k <= 0) return;
      S.ink(INK.head, { mix: { sumi: 1, ai: 0.15 }, dens: 1.15 * k, bleed: 0.6, bleedW: 2.2, rough: 0.3, kasure: 1.2, seed: 801 });
      S.ink(INK.feat, { mix: { sumi: 1 }, dens: 1.1 * k, bleed: 0.45, bleedW: 1.5, rough: 0.22, kasure: 0.9, seed: 803 });
      S.ink(INK.body, { mix: { sumi: 0.9, enji: 0.25 }, dens: 1.0 * k, bleed: 0.6, bleedW: 2.4, rough: 0.3, kasure: 1.4, seed: 804 });
      S.knockout([ellipse(...P([366, 457]), 2.6, 2.6, 10), ellipse(...P([533, 429]), 2.6, 2.6, 10)], { soft: 0.6, thr: 0.4, amt: 0.9, edge: [0.3, 0.1, 0.05], edgeScale: [8, 4, 2] });
      // gold leaf
      S.metal({ polys: FLAKES.map(([x, y, r], i) => poly(blob(x, y, r, r * 0.8, 70 + i, 12, 0.4))) }, { gold: k, seed: 77 });
      S.metal({ strokes: [{ pts: poly([[330, 200], [400, 160], [470, 148]]), w: 2.2, seed: 78, start: 'taper', end: 'taper', wobble: 0.4 }] }, { gold: k, seed: 78 });
      // the seal, bottom right: a vermilion square with a rock and a line cut out of it
      const sx = 940, sy = 960, sz = 34;
      S.wash({ polys: [poly([[sx - sz, sy - sz], [sx + sz, sy - sz + 2], [sx + sz - 1, sy + sz], [sx - sz + 2, sy + sz - 1]])] },
        { mix: { shu: 1 }, dens: 0.9 * k, soft: 0.8, rim: 0.3, gran: 0.6, mottle: 0.5, edge: [1.5, 0.6, 0.3], edgeScale: [20, 6, 2], seed: 90 });
      S.knockout([poly(blob(sx, sy + 6, 16, 12, 91, 14, 0.25)), poly([[sx - 22, sy - 20], [sx + 22, sy - 19], [sx + 22, sy - 14], [sx - 22, sy - 15]])],
        { soft: 0.6, thr: 0.4, amt: 0.95 * k, edge: [0.8, 0.3, 0.1], edgeScale: [10, 4, 2], seed: 92 });
    },
  }],
};
