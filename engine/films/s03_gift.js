// Scene 3 — the first gift. A gray neighbor rock sits alone in a colorless patch of the meadow. Grokkert (three now) hops over;
// on "gave some of his gold" a ribbon of gold streams from his vein through the air into her, and her own veins paint
// themselves in, warmth blooms through her. He talks ("I still have more to share..."), flowers bloom all around her, she smiles.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse, chaikin } from '../shapes.js';
import { between, ease, loadWords, loadMouth, simOverrides, cameraPath, fill, blinkAt } from './lib2.js';
import { RockActor, GROK_KID, rockPolyPts, hop, hops, breathe, paintSky, flowerMass, paintTree, foliage, ribbon, paintMeadow, bloomBank, bandPoly, lantern, pine, weepingCherry, grassTufts } from './lib3.js';
import { flutter, drawPetals, falling, snow, fireflies, dragonfly } from '../chars/particles.js';

const DUR = 16.8;
const LINES = { N08: 1.8, G01: 8.0, N09: 14.2 };
let MOUTH = null;
let W = null, L = null, GK = null, NB = null;
const GROUND = 905, NBX = 1170;
const GROK3 = { ...GROK_KID, w: 138, h: 104, poly: GROK_KID.poly.map(([x, y]) => [x * 138 / 122, y * 104 / 92]) };
const NEIGHBOR = { w: 150, h: 118, poly: rockPolyPts(150, 118, 777), body: { stone: 0.3, sumi: 0.05, ai: 0.03 }, shadow: { ai: 0.1, sumi: 0.05 }, seed: 777 };

// the path Grokkert comes along, and her patch: bare paper, the one colorless place in the meadow
const PATH = [[-160, 1062], [150, 1032], [450, 992], [720, 958], [960, 934], [1080, 926]];
const PATCH = ellipse(1185, 935, 250, 62, 28);
let TREE = null;
export function paintGiftWorld(Lr) {
  paintSky(Lr, -8.0, { top: { ai: 0.3, turq: 0.12 }, cloud: { enji: 0.2, too: 0.08 }, low: { too: 0.26, enji: 0.06 }, horizon: 520, seed: 3100 });
  const far = [[-160, 530], [260, 480], [600, 505], [980, 460], [1340, 500], [1700, 455], [2080, 490]];
  fill(Lr, [...far, [2080, 660], [-160, 660]], { t0: -6.1, dur: 0.45, r: 28, gap: 0.8, water: 0.4, waterLast: 0.5, pig: { ai: 0.1, enji: 0.07, turq: 0.02 }, pigLast: { ai: 0.01 }, seed: 3200 });
  const near = [[-160, 590], [140, 560], [420, 585], [700, 572], [900, 600]];
  fill(Lr, [...near, [900, 670], [-160, 670]], { t0: -5.8, dur: 0.3, r: 22, gap: 0.8, water: 0.38, pig: { ai: 0.1, kusa: 0.05, turq: 0.02 }, pigLast: { ai: 0.02 }, seed: 3220 });
  Lr.dry(-5.4, 0.3, 40);
  // the far groves in flower along the foot of the hills
  bloomBank(Lr, -5.1, [[-160, 650], [300, 642], [700, 655], [1100, 640], [1500, 650], [2080, 642]], { depth: 50, n: 130, dur: 1.0, seed: 3230, size: [12, 24], strength: 0.85, pGreen: 0.36 });
  Lr.dry(-4.0, 0.3, 40);
  // the meadow: pale, broken greens, her patch and the path left as paper
  paintMeadow(Lr, -3.7, { top: 668, seed: 3240, dur: 0.9, near: { kusa: 0.16, too: 0.08, ai: 0.02 } });
  // flowering shrubs in the middle distance, behind the pine and behind the lantern
  bloomBank(Lr, -2.7, [[-160, 700], [120, 690], [380, 705]], { depth: 60, n: 40, dur: 0.4, seed: 3235, size: [16, 30], reserveFrom: -8.2, strength: 1.1 });
  bloomBank(Lr, -2.65, [[1380, 740], [1600, 725], [1850, 745], [2080, 735]], { depth: 70, n: 50, dur: 0.45, seed: 3236, size: [16, 32], reserveFrom: -8.2, strength: 1.1 });
  Lr.dry(-2.2, 0.35, 40);
  // the path and her patch blotted back toward paper with a damp brush, so their edges stay soft; the path gets a pale warm wash
  Lr.lift({ poly: bandPoly(PATH, 118, 62), t: -1.8, dur: 0.2, amt: 0.72, soft: 14 });
  Lr.lift({ poly: PATCH, t: -1.8, dur: 0.2, amt: 0.9, soft: 18 });
  Lr.stroke({ pts: PATH, t0: -1.55, dur: 0.35, r: 40, water: 0.34, pig: { too: 0.09, stone: 0.05, enji: 0.02 }, seed: 3250, taper: [0.0, 0.55], bristle: 0.5 });
  Lr.drop({ at: [1185, 935], t: -1.55, r: 150, water: 0.2, pig: { stone: 0.04, sumi: 0.005 }, seed: 3251 });
  Lr.dry(-1.15, 0.3, 40);
  // her patch: bare, a few withered gray stalks
  for (let i = 0; i < 9; i++) {
    const x = 1000 + i * 45, h = 26 + (i % 3) * 12;
    Lr.stroke({ pts: [[x, 975], [x + 5, 975 - h * 0.6], [x + 12, 975 - h]], t0: -0.55 + i * 0.03, dur: 0.06, r: 1.5, water: 0.1, pig: { sumi: 0.4, stone: 0.3 }, seed: 3360 + i, taper: [0.1, 0.9] });
  }
  // a garden pine at the left, leaning into the picture
  pine(Lr, -1.3, [[40, 1170], [70, 1000], [120, 860], [150, 700], [205, 575]], [[[110, 880], [220, 850], [320, 868]], [[135, 760], [240, 730], [330, 742]], [[165, 640], [260, 612], [300, 620]]],
    [[300, 845, 210], [320, 720, 190], [270, 600, 170], [180, 555, 120]], { seed: 3370 });
  // the stone lantern with azaleas at its foot
  lantern(Lr, -0.85, 1560, 905, 1.25, { seed: 3390 });
  flowerMass(Lr, 1510, 915, 190, 60, -0.45, { n: 18, seed: 66, reserveFrom: -8.2, lateAfter: 10, colors: [{ enji: 0.7, ai: 0.05 }, { enji: 0.45 }, { enji: 0.3, shu: 0.05 }] });
  flowerMass(Lr, 1640, 925, 150, 50, -0.4, { n: 14, seed: 67, reserveFrom: -8.2, lateAfter: 10, colors: [{ enji: 0.6 }, { ai: 0.3, enji: 0.3 }] });
  // her little maple, bare and thin (it leafs out when she smiles)
  paintTree(Lr, -0.75, [[1290, 915], [1300, 820], [1285, 720], [1300, 640]], [[[1295, 760], [1360, 700], [1400, 690]], [[1288, 700], [1230, 650], [1200, 640]], [[1300, 650], [1330, 600]]], { r: 7, seed: 3300 });
  // a weeping cherry at the right, its strands hanging over the lantern
  TREE = weepingCherry(Lr, -1.1, { trunk: [[1905, 1170], [1880, 900], [1840, 660], [1800, 470], [1760, 380]],
    limbs: [[[1800, 470], [1700, 380], [1580, 360], [1470, 400]], [[1790, 420], [1690, 300], [1560, 280], [1430, 330]], [[1780, 400], [1830, 300], [1940, 290], [2040, 340]], [[1830, 640], [1740, 560], [1640, 560]]],
    crown: [[1700, 350, 80], [1570, 300, 70], [1860, 300, 70], [1470, 370, 55], [1740, 540, 45], [1640, 420, 60], [1520, 450, 45]], strands: 40, seed: 3420, len: [150, 400], sway: 13 });
  // flowers: a big mass in the near left corner, smaller ones along the path
  flowerMass(Lr, 250, 1100, 620, 150, -0.75, { n: 64, seed: 61, reserveFrom: -8.2, lateAfter: 10 });
  flowerMass(Lr, 600, 880, 240, 70, -0.6, { n: 20, seed: 62, reserveFrom: -8.2, lateAfter: 10, colors: [{ too: 0.7, shu: 0.05 }, { enji: 0.55 }, { ai: 0.35, enji: 0.3 }] });
  flowerMass(Lr, 820, 1060, 260, 70, -0.5, { n: 20, seed: 63, reserveFrom: -8.2, lateAfter: 10, colors: [{ ai: 0.4, enji: 0.15 }, { enji: 0.3 }, { ai: 0.25, turq: 0.08 }] });
  return TREE;
}
function paint(Lr) {
  paintGiftWorld(Lr);
  // when she smiles, her patch flowers and her little tree leafs out
  const tb = W.G01.haveless;
  flowerMass(Lr, 1060, 950, 220, 60, tb + 0.1, { n: 18, seed: 64, dur: 0.6, greenFirst: true, colors: [{ enji: 0.7 }, { too: 0.7 }, { enji: 0.35, shu: 0.1 }] });
  flowerMass(Lr, 1310, 950, 220, 60, tb + 0.35, { n: 18, seed: 65, dur: 0.6, greenFirst: true, colors: [{ ai: 0.35, enji: 0.3 }, { enji: 0.6 }, { too: 0.6 }] });
  flowerMass(Lr, 1180, 1000, 300, 60, tb + 0.55, { n: 22, seed: 68, dur: 0.7, greenFirst: false, colors: [{ enji: 0.75 }, { too: 0.7 }, { shu: 0.35, too: 0.3 }, { ai: 0.4, enji: 0.25 }] });
  flowerMass(Lr, 1190, 905, 260, 40, tb + 0.75, { n: 16, seed: 69, dur: 0.6, greenFirst: false, colors: [{ enji: 0.6 }, { turq: 0.35, ai: 0.2 }, { too: 0.6 }] });
  foliage(Lr, [[1360, 690, 50], [1225, 640, 45], [1320, 600, 40]], tb + 0.5, { colors: [{ shu: 0.3, enji: 0.3, too: 0.1 }, { too: 0.4, shu: 0.1 }, { kusa: 0.3, too: 0.1 }], seed: 3400, size: [8, 14] });
  // blooms arriving here and there while they talk
  [[1720, 1080, 480, 150], [1180, 1110, 300, 70], [420, 960, 200, 50], [900, 1120, 240, 60], [1900, 930, 180, 60], [120, 880, 200, 60]].forEach(([x, y, w, h], i) =>
    flowerMass(Lr, x, y, w, h, 5.5 + i * 1.9, { n: i === 0 ? 46 : 18, seed: 70 + i, dur: 0.7 }));
}

const PETALS = Array.from({ length: 50 }, (_, i) => { const R = rng('p03', i); return { t0: R() * DUR, x0: -100 + R() * 900, y0: 200 + R() * 400, vx: 35 + R() * 45, vy: 30 + R() * 30, ph: R() * 6.3, sz: 6 + R() * 5 }; });
function petalPoly(x, y, s, a) {
  return chaikin([[x - s * Math.cos(a), y - s * Math.sin(a)], [x + s * 0.5 * Math.sin(a), y - s * 0.5 * Math.cos(a)], [x + s * Math.cos(a), y + s * Math.sin(a)],
    [x - s * 0.5 * Math.sin(a), y + s * 0.5 * Math.cos(a)]], 2, true);
}
const talk = (t, a, b, rate = 4.2) => (t > a && t < b ? clamp01(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * rate + 1.3 * Math.sin(t * 7.1))) * between(t, a, a + 0.08) * (1 - between(t, b - 0.1, b)) : 0);

export { PATH, PATCH, GROK3, NEIGHBOR, GROUND, NBX };
let FILM = null;
export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    W = await loadWords(LINES);
    MOUTH = await loadMouth(LINES);
    L = new SimLayer(film, { start: -8.2, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 13,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paint(L);
    GK = new RockActor(film, { ...GROK3, t0: -1.8, start: -2.2 });
    NB = new RockActor(film, { ...NEIGHBOR, t0: -1.4, start: -1.8 });
    // the gift arrives: gold threads into her, warmth blooms through her
    const ta = W.N08.gave + 1.55;
    NB.L.drop({ at: [-NEIGHBOR.w * 0.1, -NEIGHBOR.h * 0.55], t: ta, r: NEIGHBOR.w * 0.36, water: 0.5, pig: { enji: 0.045, too: 0.035 }, seed: 7801, mask: NB.poly });
    [[[-0.38, -0.45], [-0.25, -0.3], [-0.3, -0.12]], [[0.2, -0.75], [0.32, -0.52], [0.28, -0.3]]].forEach((pts, i) =>
      NB.L.stroke({ pts: pts.map(([u, v]) => [u * NEIGHBOR.w, v * NEIGHBOR.h]), t0: ta + 0.25 + i * 0.2, dur: 0.3, r: 2.4, water: 0.12, pig: { gold: 1.4 }, seed: 7810 + i, taper: [0.25, 0.4], mask: NB.poly }));
    NB.L.dry(ta + 1.0, 0.3, 40);
    NB.blush(W.G01.haveless + 0.2, 0.3, 7820);
  },
  scenes: [{
    id: 's03', t0: 0, paperSeed: 13,
    camera: cameraPath([[0, 880, 600, 1.08], [2.0, 975, 630, 1.14], [3.4, 1015, 670, 1.24], [5.0, 1030, 690, 1.3], [8.0, 1040, 720, 1.4], [12.5, 1045, 715, 1.38], [14.8, 1010, 620, 1.15], [16.8, 1080, 610, 1.1]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      TREE.draw(S, t);
      // Grokkert hops over to her; she stays where she has always been
      const gp = hops(t, [[1.5, -130, 1058], [2.0, 200, 1028], [2.45, 480, 988], [2.9, 720, 958], [3.3, 935, GROUND + 22]], 48);
      if (t > w.G01.share - 0.25 && t < w.G01.share + 0.35) Object.assign(gp, hop(t, w.G01.share - 0.25, w.G01.share + 0.3, [935, GROUND + 22], [935, GROUND + 22], 26, 0));
      const b = breathe(t, 0.5); gp.sx = (gp.sx ?? 1) * b.sx; gp.sy = (gp.sy ?? 1) * b.sy;
      const nb = { x: NBX, y: GROUND + 6, ...breathe(t, 2.1, 0.008), rot: -0.05 * between(t, w.G01.no, w.G01.no + 0.5) };
      NB.render(S, ctx.comp, t, nb);
      GK.render(S, ctx.comp, t, gp);
      // faces
      const tg = w.N08.gave;
      const sadNB = t < tg + 1.6;
      NB.face(S, nb, { alpha: 1, open: t < tg + 1.5 ? 0.3 : 1, lookX: sadNB ? -0.2 : -0.7, lookY: sadNB ? 0.6 : 0, sad: sadNB,
        happy: t > w.G01.haveless + 0.1, mouth: 0 }, 990);
      const gf = { alpha: 1, open: blinkAt(t, [5.6, 11.4]), lookX: t < 3.3 ? 0.6 : 0.7, lookY: 0, happy: (t > tg + 1.6 && t < tg + 2.4) || t > w.N09.bless,
        mouth: 0.6 * MOUTH('G01', t) };                                                 // his words, from his voice
      GK.face(S, gp, gf, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // the gift: a ribbon of gold from his vein, through the air, into her
      const from = GK.toWorld(gp, [-0.3 * GROK3.w, -0.33 * GROK3.h]), to = NB.toWorld(nb, [0, -NEIGHBOR.h * 0.5]);
      ribbon(S, t, { from, to, via: [[lerp(from[0], to[0], 0.35), from[1] - 150], [lerp(from[0], to[0], 0.75), to[1] - 110]], t0: tg + 0.05, dur: 1.4,
        mix: { gold: 1.0, too: 0.3 }, width: 6, tail: 0.5, seed: 3500, dens: 1.0, sparkle: 1.0 });
      // petals
      const pet = [];
      for (const p of PETALS) {
        const u = ((t - p.t0) % DUR + DUR) % DUR;
        if (u > 9) continue;
        const x = p.x0 + p.vx * u + 22 * Math.sin(u * 2 + p.ph), y = p.y0 + p.vy * u;
        if (y < 1170) { const fl = flutter(u, 3600 + Math.round(p.ph * 100), { vy: p.vy }); pet.push([x + fl.dx, y + fl.dy, p.sz, fl.rot, fl.turn, Math.round(p.ph * 10)]); }
      }
      if (pet.length) drawPetals(S, FILM, pet, 0.8);
      if (false) S.wash({ polys: pet }, { mix: { enji: 1, too: 0.1 }, dens: 0.22, soft: 0.7, edge: [0.8, 0.4, 0.2], edgeScale: [10, 4, 2], rim: 0.8, rimW: 0.8, seed: 3520 });
      grassTufts(S, t, { seed: 3600, mix: { kusa: 0.9, ai: 0.2 }, dens: 0.9 });
    },
  }],
};
