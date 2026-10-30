// Scene 4 — lucky, and guilty. A path along the lakeshore lined with plain gray rocks, some cracked. Grokkert hops along it; on
// "lucky" he glints and looks at himself, then at them; on "guilty" he sinks, droops and dims. On "So he decided..." he perks
// up, determined, and bounds off along the path: each gray rock he passes gets a flower beside it, and a smile.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse, chaikin } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, fill, blinkAt } from './lib2.js';
import { RockActor, GROK_KID, rockPolyPts, hop, hops, breathe, paintSky, flowerMass, thickPoly, paintMeadow, bloomBank, bandPoly, foliage, paintTree, weepingCherry, WISTERIA, torii, iris, grassTufts } from './lib3.js';

const DUR = 14.2;
const LINES = { N10: 0.9, N11: 7.4 };
let W = null, L = null, GK = null;
const GRAYS = [];                                                // the plain rocks along the path
const GROUND = 948;
const GROK3 = { ...GROK_KID, w: 140, h: 106, poly: GROK_KID.poly.map(([x, y]) => [x * 140 / 122, y * 106 / 92]) };
const SPOTS = [[330, 898, 110, 86], [620, 892, 150, 112], [1270, 890, 124, 96], [1560, 895, 170, 120], [1840, 892, 120, 90]];

const PATH = [[-160, 972], [300, 950], [760, 946], [1250, 936], [1700, 944], [2080, 938]];
let WIST = null;
function paint(Lr) {
  // late afternoon: a paler, cooler sky
  paintSky(Lr, -8.0, { top: { ai: 0.26, turq: 0.1 }, cloud: { enji: 0.14, ai: 0.06 }, low: { too: 0.16, enji: 0.05 }, horizon: 500, seed: 4100 });
  const far = [[-160, 520], [300, 470], [700, 500], [1100, 450], [1500, 490], [2080, 460]];
  fill(Lr, [...far, [2080, 612], [-160, 612]], { t0: -6.1, dur: 0.4, r: 28, gap: 0.8, water: 0.4, waterLast: 0.5, pig: { ai: 0.12, enji: 0.06 }, pigLast: { ai: 0.01 }, seed: 4200 });
  Lr.dry(-5.6, 0.3, 40);
  // the far shore in flower
  bloomBank(Lr, -5.3, [[-160, 612], [400, 606], [900, 614], [1400, 604], [2080, 610]], { depth: 30, n: 110, dur: 0.9, seed: 4210, size: [10, 20], strength: 0.75, pGreen: 0.4 });
  Lr.dry(-4.3, 0.3, 40);
  // the lake: the hills' reflection darker under the far shore, paler toward us, streaks of light across it
  const lake = [[-160, 622], [2080, 622], [2080, 790], [-160, 790]];
  fill(Lr, lake, { t0: -4.0, dur: 0.4, r: 22, water: 0.42, pig: { ai: 0.08, enji: 0.045 }, pigLast: { ai: 0.05, turq: 0.035 }, seed: 4250, bristle: 0.65, wobble: 3, rowDur: 0.25 });
  Lr.dry(-3.5, 0.3, 40);
  { const R = rng('glints04'); for (let k = 0; k < 14; k++) { const y = 636 + R() * 140, x = -100 + R() * 2100, l = 120 + R() * 420, th = 2 + R() * 2.5;
    Lr.lift({ poly: [[x, y], [x + l * 0.5, y - th * 0.5], [x + l, y], [x + l * 0.5, y + th]], t: -3.1 + k * 0.02, dur: 0.1, amt: 0.5, soft: 2.5 }); } }
  // the torii standing in the water, and its reflection
  torii(Lr, -3.0, 1260, 712, 150, { seed: 4230, reflect: 0.42, rippleT: -2.0 });
  // the near shore: a pale meadow, with the path
  paintMeadow(Lr, -2.9, { top: 800, seed: 4240, dur: 0.7, rows: 7 });
  Lr.dry(-2.0, 0.3, 40);
  Lr.lift({ poly: bandPoly(PATH, 96, 84), t: -1.7, dur: 0.2, amt: 0.6, soft: 16 });
  Lr.stroke({ pts: PATH, t0: -1.45, dur: 0.35, r: 34, water: 0.34, pig: { too: 0.045, stone: 0.045, enji: 0.012 }, seed: 4270, taper: [0.02, 0.02], bristle: 0.6 });
  Lr.dry(-1.0, 0.3, 40);
  bloomBank(Lr, -0.95, [[-160, 842], [200, 835], [480, 846]], { depth: 44, n: 34, dur: 0.3, seed: 4285, size: [13, 24], reserveFrom: -8.2, strength: 1.15 });
  bloomBank(Lr, -0.9, [[1400, 838], [1700, 832], [2080, 842]], { depth: 44, n: 36, dur: 0.3, seed: 4286, size: [13, 24], reserveFrom: -8.2, strength: 1.15 });
  bloomBank(Lr, -0.8, [[-160, 1130], [400, 1120], [800, 1140], [1200, 1125], [1600, 1135], [2080, 1122]], { depth: 70, n: 120, dur: 0.6, seed: 4287, size: [16, 30], reserveFrom: -8.2, strength: 1.15 });
  // irises along the water's edge
  [[80, 812], [470, 806], [980, 810], [1560, 806], [1990, 812]].forEach(([x, y], i) => iris(Lr, -0.85 + i * 0.06, x, y, { seed: 4280 + i, n: 6 + (i % 3) }));
  // a young maple framing the right side
  paintTree(Lr, -0.9, [[2010, 1170], [1990, 900], [2010, 640], [1980, 420]], [[[1995, 700], [1880, 600], [1800, 590]], [[2000, 560], [1900, 450], [1850, 400]], [[1990, 480], [2060, 380]]], { r: 16, seed: 4300 });
  foliage(Lr, [[1830, 580, 80], [1880, 440, 75], [1990, 400, 70], [1780, 500, 55], [2040, 540, 60]], -0.6, { colors: [{ kusa: 0.55, too: 0.22 }, { kusa: 0.55, ai: 0.12 }, { kusa: 0.35, too: 0.3 }, { shu: 0.35, enji: 0.25 }], seed: 4310, size: [9, 17], dur: 0.35, water: 0.5 });
  // wisteria from the top left: a gnarled vine along the top, leaves, hanging violet racemes (they sway)
  Lr.stroke({ pts: [[-160, 128], [20, 112], [150, 134], [300, 122], [460, 138], [640, 124]], t0: -1.2, dur: 0.35, r: 8, water: 0.22, pig: { sumi: 0.8, enji: 0.08, kusa: 0.1 }, seed: 4320, taper: [0.02, 0.8], bristle: 0.85 });
  foliage(Lr, [[-60, 132, 75], [120, 124, 75], [300, 138, 70], [470, 126, 60], [600, 132, 45]], -0.95, { colors: [{ kusa: 0.45, too: 0.12 }, { kusa: 0.4, ai: 0.1 }, { kusa: 0.3, too: 0.16 }], seed: 4330, size: [9, 15], dur: 0.35 });
  WIST = weepingCherry(Lr, -0.9, { limbs: [[[-160, 150], [100, 155], [350, 160], [620, 150]]], noStatic: true, strands: 30, seed: 4340, len: [80, 190], sway: 7, pinks: WISTERIA,
    dens: 0.12, bloomsPer: 22, raceme: true, strandInk: 0 });
  // flowers in the near corners
  flowerMass(Lr, 140, 1100, 420, 130, -0.7, { n: 40, seed: 81, reserveFrom: -8.2, lateAfter: 10 });
  flowerMass(Lr, 1880, 1100, 420, 130, -0.6, { n: 40, seed: 82, reserveFrom: -8.2, lateAfter: 10, colors: [{ ai: 0.35, enji: 0.3 }, { enji: 0.6 }, { too: 0.6 }] });
  // more flowers everywhere: drifts of them between the water and the path, in colours the gray rocks will soon share
  [[150, 858, 260, 40, [{ enji: 0.7 }, { too: 0.6 }, { enji: 0.4, ai: 0.1 }]], [470, 852, 180, 36, [{ ai: 0.4, enji: 0.3 }, { enji: 0.6 }]], [990, 848, 300, 40, [{ too: 0.7 }, { shu: 0.4, too: 0.3 }, { enji: 0.55 }]],
   [1420, 846, 220, 38, [{ enji: 0.75 }, { ai: 0.35, turq: 0.15 }, { too: 0.55 }]], [1720, 850, 200, 40, [{ shu: 0.45, enji: 0.3 }, { enji: 0.6 }, { too: 0.6 }]]].forEach(([x, y, w, h, c], i) =>
    flowerMass(Lr, x, y, w, h, -0.75 + i * 0.04, { n: Math.round(w / 9), seed: 4400 + i, dur: 0.4, colors: c, reserveFrom: -8.2, lateAfter: 10 }));
  // "whenever he could": as he bounds past each gray rock, flowers open all round its foot, one after another from the side he came
  // from, in colours of its own. Each is a small separate drop of one clear colour on a spot blotted clean, with a darker eye; they
  // never touch, so they stay clean (wet drops that run together pool and mix to maroon); the white ones are the paper itself,
  // blotted clean, with a yellow heart
  const pal = [null, [{ enji: 0.95 }, { too: 0.95, shu: 0.1 }, { enji: 0.55 }], [{ enji: 0.9, shu: 0.12 }, { ai: 0.6, turq: 0.2 }, { too: 0.9 }],
    [{ ai: 0.55, enji: 0.45 }, { enji: 0.85 }, { too: 1.0 }], [{ shu: 0.6, enji: 0.3 }, { ai: 0.6, turq: 0.25 }, { enji: 1.0 }], [{ enji: 0.9 }, { ai: 0.6, turq: 0.2 }, { too: 0.95, shu: 0.1 }]];
  const eye = c => (c.ai ? { enji: 0.5, ai: 0.2 } : c.too && !c.enji ? { shu: 0.7, enji: 0.2 } : { enji: 0.5, sumi: 0.12 });
  const burst = (x, y, w, h, t, cols, n, seed) => {
    const R = rng('burst04', seed), pts = [];
    for (let k = 0; k < n * 8 && pts.length < n; k++) {
      const a = R() * 6.2832, rr = Math.sqrt(R()), px = x + Math.cos(a) * rr * w * 0.5, py = y + Math.sin(a) * rr * h * 0.5;
      if (pts.every(([qx, qy]) => Math.hypot(qx - px, (qy - py) * 1.4) > 20)) pts.push([px, py]);
    }
    const x0 = x - w / 2;
    pts.forEach(([px, py], k) => {
      const c = cols[k % cols.length], tt = t + ((px - x0) / w) * 0.35 + R() * 0.08, r = 7 + R() * 4;
      Lr.lift({ poly: ellipse(px, py, r * 0.95, r * 0.85, 10), t: tt - 0.14, dur: 0.1, amt: 0.85, soft: 2.5 });
      Lr.drop({ at: [px, py], t: tt, r, water: 0.16, pig: c, seed: seed * 100 + k, rough: 1 });
      Lr.drop({ at: [px + (R() - 0.5) * 2, py + (R() - 0.5) * 2], t: tt + 0.12, r: 3.2, water: 0.06, pig: eye(c), seed: seed * 100 + 50 + k });
    });
  };
  const whites = (x, y, w, h, t, n, seed) => { const R = rng('white04', seed); for (let k = 0; k < n; k++) {
    const px = x + (R() - 0.5) * w, py = y + (R() - 0.5) * h, r = 7 + R() * 5, tt = t + R() * 0.35;
    Lr.lift({ poly: ellipse(px, py, r, r * 0.8, 12), t: tt, dur: 0.12, amt: 0.9, soft: 2.5 });
    Lr.drop({ at: [px, py], t: tt + 0.14, r: r * 0.28, water: 0.06, pig: { too: 1.0, shu: 0.15 }, seed: seed * 10 + k }); } };
  SPOTS.forEach(([x, y, w], i) => { if (i === 0) return; const tp = passT(x);
    burst(x - w * 0.62, y + 12, w * 0.8, 40, tp - 0.05, pal[i], 7, 90 + i * 3);
    burst(x + w * 0.62, y + 12, w * 0.8, 40, tp + 0.05, pal[i], 7, 91 + i * 3);
    burst(x, y + 36, w * 1.4, 30, tp + 0.12, pal[i], 8, 92 + i * 3);
    whites(x, y + 26, w * 1.7, 44, tp, 9, 300 + i); });
  // and where he lands, the grass flowers under him
  for (let i = 1; i <= 4; i++) { const x = 760 + i * 360; burst(x, GROUND + 16, 100, 26, passT(x) + 0.02, pal[(i % 5) + 1], 6, 150 + i);
    whites(x, GROUND + 18, 90, 22, passT(x), 4, 320 + i); }
}

// when Grokkert passes x (after he decides): he leaves 760 at td, lands at 1120 at td + 0.4 + HOP, then every HOP seconds another
// 360 px on; the flowers open under him as he goes by
const HOP = 0.5;
function passT(x) { const td = W.N11.decided + 0.25; return x <= 760 ? td + 0.05 : td + 0.4 + HOP * (x - 760) / 360 - 0.08; }

function grokPose(t) {
  const w = W, tl = w.N10.lucky, tg = w.N10.guilty, td = w.N11.decided + 0.25;
  let p;
  if (t < tl) p = hops(t, [[0.4, -130, GROUND], [0.95, 120, GROUND], [1.45, 330 - 60, GROUND], [1.95, 520, GROUND], [2.45, 760, GROUND]], 42);
  else if (t < td) p = { x: 760, y: GROUND, rot: 0 };
  else {
    const keys = [[td, 760, GROUND]]; for (let i = 1; i <= 5; i++) keys.push([td + 0.4 + i * HOP, 760 + i * 360, GROUND]);
    p = hops(t, keys, 70);
  }
  // sinking with guilt: squashed down, tipped forward
  const sink = between(t, tg - 0.2, tg + 0.8) * (1 - between(t, td - 0.6, td));
  const b = breathe(t, 0.9);
  return { ...p, sx: (p.sx ?? 1) * b.sx * (1 + 0.08 * sink), sy: (p.sy ?? 1) * b.sy * (1 - 0.12 * sink), rot: (p.rot || 0) + 0.12 * sink };
}

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    L = new SimLayer(film, { start: -8.2, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 17,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paint(L);
    GK = new RockActor(film, { ...GROK3, t0: -1.8, start: -2.2, dur: 0.5 });
    // the gray rocks: plain, some cracked; they get a little warmth when he passes
    SPOTS.forEach(([x, y, w, h], i) => {
      const A = new RockActor(film, { w, h, poly: rockPolyPts(w, h, 880 + i), body: { stone: 0.3, sumi: 0.05, ai: 0.02 }, shadow: { ai: 0.1, sumi: 0.05 }, seed: 880 + i, t0: -1.6 + i * 0.05, start: -2.0, dur: 0.5 });
      if (i % 2 === 0) A.L.stroke({ pts: [[-w * 0.1, -h * 0.95], [0, -h * 0.7], [-w * 0.08, -h * 0.5], [w * 0.05, -h * 0.35]], t0: -0.9 + i * 0.05, dur: 0.12, r: 1.5, water: 0.1, pig: { stone: 0.4, sumi: 0.6 }, seed: 890 + i, taper: [0.2, 0.6] });
      if (i > 0) A.blush(passT(x) + 0.35, 0.22, 95 + i);                                     // and they colour, a little
      GRAYS.push({ A, x, y, i });
    });
  },
  scenes: [{
    id: 's04', t0: 0, paperSeed: 17,
    camera: (() => {
      const path = cameraPath([[0, 800, 590, 1.06], [2.5, 760, 670, 1.2], [4.0, 760, 740, 1.4], [6.8, 765, 770, 1.55], [8.0, 820, 700, 1.3], [9.6, 1060, 670, 1.2], [11.2, 1200, 650, 1.13], [14.2, 1230, 640, 1.1]]);
      return (u, t) => path(t);
    })(),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      WIST.draw(S, t);
      const gp = grokPose(t), td = w.N11.decided + 0.25;
      for (const g of GRAYS) {
        const cheer = t > passT(g.x) && g.i > 0;
        const pose = { x: g.x, y: g.y, ...breathe(t, g.i * 1.3, 0.006), rot: cheer ? 0.04 * Math.sin((t - passT(g.x)) * 6) * Math.exp(-(t - passT(g.x)) * 1.5) : 0 };
        g.A.render(S, ctx.comp, t, pose);
        g.A.face(S, pose, { alpha: 1, open: blinkAt(t, [3.1 + g.i * 1.7, 9.4 + g.i * 0.9]), lookX: clamp01((gp.x - g.x) / 300 + 0.5) * 1.6 - 0.8, lookY: cheer ? 0 : 0.5, sad: !cheer, happy: cheer && t < passT(g.x) + 2.5 }, 1000 + g.i * 7);
      }
      GK.render(S, ctx.comp, t, gp);
      const tl = w.N10.lucky, tg = w.N10.guilty;
      const f = { alpha: 1, open: blinkAt(t, [5.9, 12.1]), lookX: 0.5, lookY: 0 };
      if (t > tl - 0.2 && t < tl + 0.9) { f.lookY = 0.8; f.lookX = -0.3; }                          // he looks at his own gold
      if (t > tl + 0.9 && t < tg) { f.lookX = -0.8; f.lookY = 0.2; }                               // ...then at them
      if (t > tg - 0.1 && t < td - 0.4) { f.sad = true; f.lookY = 0.7; f.lookX = -0.4; }
      if (t > td - 0.4) { f.determined = true; f.lookX = 0.8; }
      if (t > w.N11.better) f.happy = t > w.N11.better && t < w.N11.better + 1.2;
      GK.face(S, gp, f, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // his gold glints on "lucky"
      [[tl + 0.05, [-0.33, -0.3]], [tl + 0.35, [0.33, -0.45]]].forEach(([tt, [u, v]]) => {
        const k = 1 - Math.abs(t - tt) / 0.35; if (k <= 0) return;
        const [gx, gy] = GK.toWorld(gp, [u * GK.w, v * GK.h]), s = 3 + 9 * k;
        S.knockout([ellipse(gx, gy, 2 + 0.45 * s, 2 + 0.45 * s, 14)], { soft: 1.4, thr: 0.4, amt: 0.85 * k, edge: [0.8, 0.4, 0.2], seed: 4505 });          // a glint: the paper's light, lifted soft
      });
      // grass in the foreground
      grassTufts(S, t, { seed: 4600, mix: { kusa: 0.9, ai: 0.2 }, dens: 0.9 });
    },
  }],
};
