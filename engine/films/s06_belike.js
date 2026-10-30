// Scene 6 — "Grow up and be like Grokkert." Summer: blue sky, white cloud, hydrangeas. Grown Grokkert gleams in the middle of the
// garden; a little crowd of pebble children hops in to look up at him, their mother behind them; she says her line and they
// bounce; one pebble side-eyes him. "If only all of us could be like Grokkert" as the camera drifts back.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { between, ease, loadWords, loadMouth, simOverrides, cameraPath, fill, blinkAt } from './lib2.js';
import { RockActor, GROK_KID, rockPolyPts, hop, hops, breathe, paintSky, flowerMass, foliage, thickPoly, paintMeadow, bloomBank, paintTree, hydrangea, teahouse, grassTufts } from './lib3.js';
import { flutter, drawPetals, falling, snow, fireflies, dragonfly } from '../chars/particles.js';

const DUR = 11.2;
const LINES = { P01: 1.3, N13: 6.5 };
let MOUTH = null;
let W = null, L = null, GK = null, PM = null;
const PEB = [];
const FIDGET = [2.7, 3.35, 4.0, null, 3.0];                     // when each pebble child gives its little hop while she talks
const GROUND = 905;
const GROWN = { ...GROK_KID, w: 250, h: 190, poly: GROK_KID.poly.map(([x, y]) => [x * 250 / 122, y * 190 / 92]), seed: 1320,
  veins: GROK_KID.veins.map(v => ({ ...v, r: v.r * 1.8 })) };

// hydrangeas as a painter does them: the leafy mound, then each head on clean paper: a pale wash of its colour and, dropped into it while
// it's wet, florets of stronger colour gathered on the shaded side (light comes from the upper left); now and then a head left white,
// the paper itself with a cool shadow under it
const HEADS = [
  [{ ai: 0.26, turq: 0.2 }, [{ ai: 1.1, turq: 0.55 }, { turq: 0.95, ai: 0.35 }, { ai: 0.9, enji: 0.45 }]],          // blue
  [{ ai: 0.2, enji: 0.26 }, [{ ai: 0.85, enji: 0.85 }, { enji: 0.95, ai: 0.3 }, { ai: 0.95, turq: 0.2 }]],        // violet
  [{ enji: 0.3 }, [{ enji: 1.3 }, { enji: 0.95, ai: 0.28 }, { enji: 1.05, shu: 0.12 }]],                            // pink
  [{ turq: 0.26, ai: 0.12 }, [{ turq: 0.95, ai: 0.3 }, { ai: 1.0, turq: 0.4 }, { turq: 0.8, kusa: 0.1 }]],         // aqua
];
function hydrangeas(Lr, t0, cx, cy, w, h, { n = 8, seed = 1, size = [18, 28], dur = 0.6, whiteP = 0.14 } = {}) {
  const R = rng('hyd6', seed), pts = [];
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + seed, r = Math.sqrt((i + 0.5) / n); pts.push([cx + Math.cos(a) * r * w * 0.5, cy + Math.sin(a) * r * h * 0.5, size[0] + R() * (size[1] - size[0])]); }
  const leaf = [{ kusa: 0.8, ai: 0.34 }, { kusa: 0.72, ai: 0.48, sumi: 0.03 }, { kusa: 0.8, too: 0.22, ai: 0.14 }, { kusa: 0.62, turq: 0.14, ai: 0.28 }];
  const nl = Math.round((w * h) / (size[1] * size[1] * 0.9));
  for (let i = 0; i < nl; i++) {
    const a = i * 2.39996 + seed * 0.7, r = Math.sqrt((i + 0.5) / nl), x = cx + Math.cos(a) * r * w * 0.52, y = cy + 10 + Math.sin(a) * r * h * 0.52, s = size[1] * (0.8 + 0.5 * R()), b = R() * Math.PI;
    Lr.stroke({ pts: [[x - Math.cos(b) * s * 0.5, y - Math.sin(b) * s * 0.3], [x + Math.cos(b) * s * 0.5, y + Math.sin(b) * s * 0.3]], t0: t0 + (i / nl) * dur * 0.35, dur: 0.05,
      r: s * 0.62, water: 0.34, pig: leaf[Math.floor(R() * leaf.length)], seed: seed * 100 + i, taper: [0.25, 0.4], bristle: 0.1 });
  }
  // each head: its pale wash with a couple of florets flooding into it wet, then (once the heads have dried a little) crisper florets
  // on top, gathered on the shaded lower right
  const later = [], lights = [];
  pts.forEach(([x, y, s], i) => {
    const th = t0 + dur * 0.4 + (i / n) * dur * 0.3, yy = y - s * 0.35, white = R() < whiteP, hc = HEADS[Math.floor(R() * HEADS.length)], sd = seed * 1000 + i * 20;
    Lr.reserve(ellipse(x, yy, s * 0.82, s * 0.72, 12), -8.2, th - 0.01);
    if (white) {
      Lr.drop({ at: [x, yy], t: th, r: s * 0.85, water: 0.26, pig: { turq: 0.05, kusa: 0.025, too: 0.02 }, seed: sd + 9, rough: 1 });          // white, just tinged green
      Lr.drop({ at: [x + s * 0.18, yy + s * 0.3], t: th + 0.02, r: s * 0.52, water: 0.2, pig: { ai: 0.16, turq: 0.09 }, seed: sd, rough: 1 });
      for (let k = 0; k < 3; k++) later.push([x + (R() - 0.3) * s * 0.9, yy + (R() - 0.1) * s * 0.6, Math.max(4, s * 0.14), { turq: 0.3, kusa: 0.06 }, sd + 1 + k]);
      return;
    }
    const sc = (p, k) => Object.fromEntries(Object.entries(p).map(([n, v]) => [n, v * k]));
    Lr.drop({ at: [x, yy], t: th, r: s * 0.92, water: 0.3, pig: sc(hc[0], 1.5), seed: sd, rough: 1 });
    for (let k = 0; k < 3; k++) { const a = 0.4 + (R() - 0.5) * 2.8, d = s * (0.15 + 0.35 * R());
      Lr.drop({ at: [x + Math.cos(a) * d, yy + Math.sin(a) * d * 0.85], t: th + 0.03 + k * 0.012, r: Math.max(5, s * 0.4), water: 0.28, pig: sc(hc[1][k], 0.7), seed: sd + 2 + k, rough: 1 }); }
    const nf = 3 + Math.floor(R() * 3);
    for (let k = 0; k < nf; k++) { const a = 0.5 + (R() - 0.5) * 2.2, d = s * (0.25 + 0.45 * R());
      later.push([x + Math.cos(a) * d, yy + Math.sin(a) * d * 0.85, Math.max(6, s * (0.17 + 0.07 * R())), sc(hc[1][Math.floor(R() * hc[1].length)], 0.5), sd + 6 + k]); }
    lights.push([x - s * 0.3, yy - s * 0.28, s]);
  });
  const tl = t0 + dur * 0.78;
  Lr.dry(tl, 0.1, 30);
  later.forEach(([x, y, r, pig, sd], i) => { Lr.drop({ at: [x, y], t: tl + 0.12 + (i / later.length) * 0.12, r, water: 0.14, pig, seed: sd, rough: 1 }); });
  // florets caught in the light: little spots lifted on the upper left of each head
  lights.forEach(([x, y, s]) => Lr.lift({ poly: ellipse(x, y, Math.max(6, s * 0.2), Math.max(5, s * 0.17), 12), t: tl + 0.3, dur: 0.1, amt: 0.5, soft: 2.5 }));
  return t0 + dur;
}

// meadow flowers in clear colours, and white ones (the paper blotted clean, a yellow heart)
const WILD = [[{ enji: 1.35 }, { too: 1.2 }, { ai: 0.55, enji: 0.45 }], [{ shu: 0.7, enji: 0.4 }, { too: 1.1 }, { enji: 1.0, ai: 0.2 }],
  [{ ai: 0.85, turq: 0.4 }, { enji: 1.3 }, { too: 1.05, shu: 0.16 }], [{ enji: 1.15, shu: 0.2 }, { ai: 0.55, enji: 0.4 }, { too: 1.25 }]];
function whites(Lr, x, y, w, h, t, n, seed) {
  const R = rng('white06', seed);
  for (let k = 0; k < n; k++) {
    const px = x + (R() - 0.5) * w, py = y + (R() - 0.5) * h, r = 6 + R() * 4, tt = t + R() * 0.3;
    Lr.lift({ poly: ellipse(px, py, r, r * 0.8, 12), t: tt, dur: 0.12, amt: 0.9, soft: 2.5 });
    Lr.drop({ at: [px, py], t: tt + 0.14, r: Math.max(2.5, r * 0.3), water: 0.06, pig: { too: 1.0, shu: 0.15 }, seed: seed * 10 + k });
  }
}

function paint(Lr) {
  paintSky(Lr, -8.0, { top: { ai: 0.36, turq: 0.18 }, cloud: { ai: 0.05, enji: 0.06 }, low: { enji: 0.05, too: 0.07 }, horizon: 540, seed: 6100 });
  const far = [[-160, 540], [300, 485], [700, 520], [1100, 470], [1500, 500], [2080, 470]];
  fill(Lr, [...far, [2080, 670], [-160, 670]], { t0: -6.0, dur: 0.4, r: 28, gap: 0.8, water: 0.4, pig: { kusa: 0.1, ai: 0.09, turq: 0.03 }, pigLast: { kusa: 0.06, too: 0.04 }, seed: 6200 });
  Lr.dry(-5.5, 0.3, 40);
  // summer woods along the foot of the hills
  bloomBank(Lr, -5.2, [[-160, 660], [400, 650], [900, 664], [1400, 648], [2080, 660]], { depth: 50, n: 120, dur: 0.9, seed: 6210, size: [14, 28], strength: 0.8, pGreen: 0.8, pBlue: 0.08,
    greens: [{ kusa: 0.35, ai: 0.12 }, { kusa: 0.3, too: 0.1 }, { kusa: 0.25, turq: 0.08 }, { kusa: 0.4, ai: 0.2 }], colors: [{ enji: 0.2 }, { too: 0.3 }] });
  Lr.dry(-4.2, 0.3, 40);
  // a leafy tree behind the teahouse, and the teahouse
  paintTree(Lr, -3.9, [[520, 700], [530, 560], [505, 420], [520, 330]], [[[525, 520], [610, 440], [680, 420]], [[512, 450], [430, 380], [380, 360]]], { r: 12, seed: 6220 });
  foliage(Lr, [[520, 380, 110], [640, 430, 85], [400, 400, 80], [560, 300, 70]], -3.6, { colors: [{ kusa: 0.4, ai: 0.15 }, { kusa: 0.35, too: 0.12 }, { kusa: 0.5, ai: 0.25 }], seed: 6225, size: [12, 22], dur: 0.4 });
  Lr.dry(-3.0, 0.3, 40);
  teahouse(Lr, -2.95, 440, 706, 0.95, { seed: 6230 });
  // a young maple at the back right
  paintTree(Lr, -2.6, [[1620, 700], [1600, 560], [1630, 420], [1600, 330]], [[[1612, 520], [1520, 450], [1470, 440]], [[1625, 450], [1720, 380], [1760, 370]]], { r: 10, seed: 6240 });
  foliage(Lr, [[1500, 440, 70], [1740, 380, 70], [1610, 350, 75], [1650, 470, 55]], -2.3, { colors: [{ kusa: 0.45, too: 0.2 }, { kusa: 0.4, ai: 0.1 }, { shu: 0.25, enji: 0.15, too: 0.1 }], seed: 6245, size: [10, 18], dur: 0.35 });
  // the garden floor: pale moss greens
  paintMeadow(Lr, -1.9, { top: 712, seed: 6260, dur: 0.7, rows: 7, far: { kusa: 0.09, ai: 0.04, turq: 0.02 }, near: { kusa: 0.16, too: 0.08, ai: 0.02 }, light: {} });
  Lr.dry(-1.2, 0.3, 40);
  // stepping stones up to the teahouse
  [[650, 1085, 46], [575, 992, 40], [515, 912, 34], [470, 846, 29], [448, 792, 25], [440, 748, 21]].forEach(([x, y, r], i) =>
    Lr.stroke({ pts: [[x - r * 0.55, y], [x + r * 0.55, y + 2]], t0: -0.95 + i * 0.03, dur: 0.05, r: r * 0.52, water: 0.16, pig: { stone: 0.17, ai: 0.03, sumi: 0.015 }, seed: 6270 + i, taper: [0.3, 0.3], rough: 0.6 }));
  // hydrangeas all around: blue, violet, pink, in big round heads
  hydrangeas(Lr, -0.9, 200, 1080, 540, 180, { n: 34, seed: 101, size: [24, 36] });
  hydrangeas(Lr, -0.8, 1740, 1080, 560, 180, { n: 35, seed: 102, size: [24, 36] });
  hydrangeas(Lr, -0.7, 150, 820, 320, 120, { n: 17, seed: 103, size: [18, 28] });
  hydrangeas(Lr, -0.65, 1780, 800, 340, 120, { n: 18, seed: 104, size: [18, 28] });
  hydrangeas(Lr, -0.6, 1260, 714, 400, 56, { n: 13, seed: 105, size: [14, 20], whiteP: 0.2 });
  hydrangeas(Lr, -0.55, 760, 720, 280, 50, { n: 9, seed: 106, size: [14, 19], whiteP: 0.2 });
  // wildflowers in every gap of the garden floor
  [[300, 942, 200, 50], [335, 742, 150, 24], [1480, 950, 220, 50], [1540, 748, 150, 26], [780, 1044, 190, 40], [1255, 1046, 230, 44], [990, 722, 150, 22]].forEach(([x, y, w, h], i) => {
    flowerMass(Lr, x, y, w, h, -0.5 + i * 0.04, { n: Math.round(w / 10), seed: 6500 + i, dur: 0.35, colors: WILD[i % WILD.length], greenFirst: false, reserveFrom: -8.2, lateAfter: 10 });
    whites(Lr, x, y, w * 0.9, h * 0.8, -0.3 + i * 0.03, Math.max(3, Math.round(w / 45)), 6600 + i);
  });
  // blooms keep arriving
  const hyd = [{ ai: 1.05, turq: 0.45 }, { ai: 0.85, enji: 0.8 }, { enji: 1.25, ai: 0.15 }, { turq: 0.9, ai: 0.35 }];
  [[560, 740, 160, 50], [1400, 745, 160, 50], [980, 1120, 260, 60]].forEach(([x, y, w, h], i) => flowerMass(Lr, x, y, w, h, 4.5 + i * 2.2, { n: 14, seed: 110 + i, dur: 0.6, colors: hyd, greenFirst: false }));
}

let FILM = null;
export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    W = await loadWords(LINES);
    MOUTH = await loadMouth(LINES);
    L = new SimLayer(film, { start: -8.2, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 23,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.4, ...simOverrides() } });
    paint(L);
    GK = new RockActor(film, { ...GROWN, t0: -1.8, start: -2.2 });
    PM = new RockActor(film, { w: 190, h: 150, poly: rockPolyPts(190, 150, 606), body: { stone: 0.22, enji: 0.07, too: 0.04 }, light: { too: 0.06 }, shadow: { ai: 0.1, enji: 0.05 }, seed: 606, t0: -1.6, start: -2.0 });
    const cols = [{ stone: 0.2, too: 0.06 }, { stone: 0.18, ai: 0.06 }, { stone: 0.2, enji: 0.07 }, { stone: 0.24, kusa: 0.03 }, { stone: 0.3, sumi: 0.04 }];
    const xs = [700, 800, 1110, 1215, 1320];
    cols.forEach((c, i) => PEB.push({ A: new RockActor(film, { w: 66 + (i % 3) * 8, h: 50 + (i % 2) * 8, poly: rockPolyPts(66 + (i % 3) * 8, 50 + (i % 2) * 8, 620 + i), body: c, seed: 620 + i, t0: -1.4 + i * 0.05, start: -1.8, dur: 0.4 }),
      x: xs[i], i }));
  },
  scenes: [{
    id: 's06', t0: 0, paperSeed: 23,
    camera: cameraPath([[0, 960, 600, 1.08], [5.5, 965, 640, 1.2], [8.0, 960, 610, 1.1], [DUR, 960, 590, 1.05]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      const gp = { x: 960, y: GROUND, ...breathe(t, 0.2, 0.01), rot: 0 };
      GK.render(S, ctx.comp, t, gp);
      // his gold glints now and then
      [[1.0, [-0.33, -0.3]], [3.2, [0.33, -0.45]], [5.4, [-0.05, -0.9]], [7.6, [-0.3, -0.2]], [9.6, [0.3, -0.3]]].forEach(([tt, [u, v]]) => {
        const k = 1 - Math.abs(t - tt) / 0.35; if (k <= 0) return;
        const [gx, gy] = GK.toWorld(gp, [u * GK.w, v * GK.h]), s = 4 + 12 * k;
        S.knockout([ellipse(gx, gy, 2 + 0.45 * s, 2 + 0.45 * s, 14)], { soft: 1.4, thr: 0.4, amt: 0.85 * k, edge: [0.8, 0.4, 0.2], seed: 4505 });          // a glint: the paper's light, lifted soft
      });
      // the pebbles hop in and gather; they bounce on "long and happy life"
      const happy = w.P01.happy;
      for (const p of PEB) {
        const side = p.x < 960 ? -1 : 1, t0 = 0.3 + p.i * 0.18;
        let pose = hops(t, [[t0, 960 + side * 1300, GROUND + 22], [t0 + 0.55, 960 + side * 800, GROUND + 22], [t0 + 1.1, p.x, GROUND + 22]], 40);
        // children fidget while she talks: each gives a small excited hop of its own (not the side-eyed one), and breathes
        const fid = FIDGET[p.i];
        if (fid && t > fid - 0.15 && t < fid + 0.5) pose = { ...pose, ...hop(t, fid - 0.12, fid + 0.2, [p.x, GROUND + 22], [p.x, GROUND + 22], 14, 0) };
        if (t > t0 + 1.1) { const b = breathe(t, p.i * 1.7, 0.02); pose.sx = (pose.sx ?? 1) * b.sx; pose.sy = (pose.sy ?? 1) * b.sy; }
        if (t > happy - 0.1 && t < happy + 0.7 && p.i !== 3) pose = { ...pose, ...hop(t, happy - 0.1 + p.i * 0.04, happy + 0.4 + p.i * 0.04, [p.x, GROUND + 22], [p.x, GROUND + 22], 30, 0) };
        p.A.render(S, ctx.comp, t, pose);
        const side_eye = p.i === 3 && t > w.P01.grokkert;
        p.A.face(S, pose, { alpha: 1, open: blinkAt(t, [4.1 + p.i * 0.7]), lookX: side_eye ? 0.9 : side * -0.7, lookY: side_eye ? 0.1 : -0.7, happy: t > happy && p.i !== 3 && t < happy + 1.8,
          sad: side_eye }, 1100 + p.i * 7, { ey: 0.6, dx: 0.16, er: 0.05 });
      }
      // their mother behind them, talking
      const mp = hops(t, [[0.2, 2300, GROUND - 40], [0.9, 1800, GROUND - 40], [1.25, 1560, GROUND - 40]], 40);
      if (t > 1.6) { const k = between(t, 1.6, 2.0) * (1 - between(t, LINES.P01 + 4.2, LINES.P01 + 4.6)); mp.rot = (mp.rot || 0) + k * (0.018 * Math.sin(t * 3.1) + 0.01 * Math.sin(t * 5.3)); }
      PM.render(S, ctx.comp, t, mp);
      const talking = t > w.P01.grow && t < LINES.P01 + 4.3;
      PM.face(S, mp, { alpha: 1, open: blinkAt(t, [8.3]), lookX: -0.8, lookY: 0.2, mouth: 0.7 * MOUTH('P01', t), happy: t > LINES.P01 + 4.4 }, 1150);
      GK.face(S, gp, { alpha: 1, open: blinkAt(t, [2.4, 6.0, 9.2]), lookX: 0.3 * Math.sin(t * 0.8), lookY: 0.3, happy: t > w.N13.like }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // dragonflies
      dragonfly(S, FILM, t, { points: [[330, 540], [520, 500], [420, 590], [610, 560], [470, 480]], hover: 1.3, dart: 0.3, size: 1.15, seed: 6300 });
      dragonfly(S, FILM, t, { points: [[1560, 580], [1380, 530], [1640, 520], [1470, 610]], hover: 1.6, dart: 0.34, size: 1.05, phase: 0.9, seed: 6301 });
      grassTufts(S, t, { seed: 6400, mix: { kusa: 0.9, ai: 0.2 }, dens: 0.9 });
    },
  }],
};
