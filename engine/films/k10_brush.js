// Concept E — Brushstrokes. The two rocks are the brushes. The page is only a pale sky and a soft ground when she tumbles in from
// the right, trailing pink paint, and hops (a flower blooms where she lands); he rolls in from the left and his trail becomes a blue
// stream. On "who loved each other very much" they leap up together, part, and trace the two halves of a circle, meeting at the
// top on "much": the circle they drew fills with color and becomes the sun.
import { SimLayer } from '../brush.js';
import { layerInv } from '../composite.js';
import { rng, lerp, clamp01, chaikin, ellipse } from '../shapes.js';
import { between, ease, loadWords, simOverrides, cameraPath, rockShape, ROCK_GIRL, ROCK_BOY, fill, fillV, ridgePoly, blush, drawFace, posed, posePoint, posedRock } from './lib2.js';

const DUR = 12.5, LINES = { N01: 2.6 };
let W = null, L = null, GL = null, BL = null;
const MO = { x: 1100, y: 880, w: 214, h: 146 }, FA = { x: 830, y: 894, w: 256, h: 172 };
const SUN = { x: 965, y: 380, r: 150 };
const PIGS = ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'];
const ridge = pts => chaikin(pts, 1, false);
const linear = u => clamp01(u);
const T = { moRoll: [4.35, 5.3], moHop1: [5.3, 5.68], moHop2: [5.68, 6.05], faRoll: [6.3, 7.3], faHop: [7.3, 7.75], leap: [8.35, 8.8], arc: [8.8, 9.8], back: [9.9, 10.5] };

// where each rock is at time t: its base centre offset from its home, and how it tilts and squashes
function motion(who, t) {
  const home = who === 'mo' ? MO : FA, side = who === 'mo' ? 1 : -1;
  const hop = (a, b, x0, x1, h, u) => ({ x: lerp(x0, x1, u), y: home.y - h * 4 * u * (1 - u) });
  let x = home.x, y = home.y, rot = 0, sx = 1, sy = 1, vis = true;
  const u = (a, b) => clamp01((t - a) / (b - a));
  if (who === 'mo') {
    if (t < T.moRoll[0]) vis = false;
    else if (t < T.moRoll[1]) { x = lerp(2150, 1330, u(...T.moRoll)); const ph = (2150 - x) / 42; rot = -0.32 * Math.sin(ph); y = home.y - 14 * Math.abs(Math.sin(ph)); }
    else if (t < T.moHop1[1]) ({ x, y } = hop(0, 0, 1330, 1210, 70, u(...T.moHop1)));
    else if (t < T.moHop2[1]) ({ x, y } = hop(0, 0, 1210, 1100, 48, u(...T.moHop2)));
  } else {
    if (t < T.faRoll[0]) vis = false;
    else if (t < T.faRoll[1]) { x = lerp(-250, 620, u(...T.faRoll)); const ph = (x + 250) / 46; rot = 0.3 * Math.sin(ph); y = home.y - 14 * Math.abs(Math.sin(ph)); }
    else if (t < T.faHop[1]) ({ x, y } = hop(0, 0, 620, 830, 72, u(...T.faHop)));
  }
  // the leap, the two halves of the circle, the meeting at the top, the fall home
  const bot = [SUN.x + side * 20, SUN.y + SUN.r], top = [SUN.x + side * 16, SUN.y - SUN.r];
  if (t >= T.leap[0] && t < T.leap[1]) { const k = ease(u(...T.leap)); x = lerp(home.x, bot[0], k); y = lerp(home.y, bot[1], k) - 160 * Math.sin(Math.PI * k); }
  else if (t >= T.arc[0] && t < T.arc[1]) { const k = u(...T.arc), a = Math.PI / 2 - side * Math.PI * k; x = SUN.x + Math.cos(a) * SUN.r * (who === 'mo' ? 1 : 1) * (side === 1 ? 1 : 1); y = SUN.y + Math.sin(a) * SUN.r;
    if (who === 'fa') x = SUN.x - Math.cos(Math.PI / 2 - Math.PI * k) * SUN.r;
    rot = -side * Math.PI * k * 0.15; }
  else if (t >= T.arc[1] && t < T.back[0]) { x = top[0]; y = top[1]; rot = -side * 0.12; }
  else if (t >= T.back[0] && t < T.back[1]) { const k = u(...T.back); x = lerp(top[0], home.x, k); y = lerp(top[1], home.y, k * k) - 60 * Math.sin(Math.PI * k); rot = -side * 0.12 * (1 - k); }
  // landings squash
  for (const land of (who === 'mo' ? [T.moHop1[1], T.moHop2[1], T.back[1]] : [T.faHop[1], T.back[1]])) {
    const l = t - land; if (l >= 0 && l < 0.35) { const e = Math.exp(-l / 0.07); sy -= 0.16 * e; sx += 0.12 * e; } }
  const bump = t >= T.arc[1] - 0.05 && t < T.back[0] ? Math.exp(-(t - T.arc[1] + 0.05) / 0.08) : 0; sy -= 0.08 * bump; sx += 0.06 * bump;
  return vis ? { dx: x - home.x, dy: y - home.y, rot, sx, sy } : null;
}

function paint(Lr) {
  // a pale sky and a soft ground: the page they will paint on
  for (let i = 0; i < 5; i++) { const y = -20 + i * 130, pts = [[-160, y], [960, y + 8], [2080, y]];
    Lr.stroke({ pts: i % 2 ? pts.reverse() : pts, t0: 0.2 + i * 0.08, dur: 0.42, r: 90, water: 0.6, pig: {}, seed: 100 + i, taper: [0.02, 0.02] }); }
  [[40, { ai: 0.14, turq: 0.04 }, 90], [220, { ai: 0.06, enji: 0.05 }, 80], [380, { enji: 0.07, too: 0.04 }, 80], [520, { too: 0.08, enji: 0.03 }, 70]]
    .forEach(([y, pig, r], i) => Lr.stroke({ pts: [[-160, y], [960, y + 12], [2080, y]], t0: 0.7 + i * 0.12, dur: 0.5, r, water: 0.3, pig, seed: 200 + i, taper: [0.02, 0.02] }));
  Lr.dry(1.6, 0.3, 40);
  const hills = ridge([[-160, 640], [120, 600], [360, 616], [600, 580], [860, 612], [1120, 590], [1380, 606], [1640, 574], [1900, 600], [2080, 590]]);
  fill(Lr, ridgePoly(hills, 1150), { yTo: 690, t0: 1.9, dur: 0.4, r: 22, water: 0.4, pig: { ai: 0.12, enji: 0.07 }, pigLast: {}, fadeFrom: 0.5, seed: 300, gap: 0.62, rowDur: 0.3 });
  Lr.dry(2.35, 0.2, 40);
  [[760, { kusa: 0.1, too: 0.12 }], [880, { kusa: 0.15, too: 0.09 }], [1000, { kusa: 0.18, ai: 0.03 }], [1110, { kusa: 0.18, ai: 0.04 }]].forEach(([y, pig], i) =>
    Lr.stroke({ pts: [[-160, y], [960, y - 6], [2080, y]], t0: 2.45 + i * 0.1, dur: 0.45, r: 72, water: 0.45, pig, seed: 400 + i, taper: [0.02, 0.02] }));
  Lr.dry(3.1, 0.3, 40);
  // her trail: a pink path laid as she tumbles, flowers where she lands
  Lr.stroke({ pts: [[2150, MO.y - 6], [1740, MO.y + 4], [1330, MO.y - 2]], t0: T.moRoll[0], dur: T.moRoll[1] - T.moRoll[0], r: 30, water: 0.4, pig: { enji: 0.3, too: 0.08 },
    seed: 500, taper: [0.02, 0.1], ease: linear, bristle: 0.35 });
  [[1330, T.moRoll[1]], [1210, T.moHop1[1]], [1100, T.moHop2[1]]].forEach(([x, t], i) => { const R = rng('fl', i);
    for (let k = 0; k < 5; k++) Lr.drop({ at: [x + (R() - 0.5) * 120, MO.y + 10 + (R() - 0.3) * 30], t: t + k * 0.03, r: 12 + R() * 10, water: 0.2, pig: { enji: 0.5 + 0.3 * R(), too: 0.1 * R() }, seed: 510 + i * 10 + k }); });
  // his trail: a stream
  Lr.stroke({ pts: [[-250, FA.y + 50], [100, FA.y + 34], [400, FA.y + 56], [620, FA.y + 40]], t0: T.faRoll[0], dur: T.faRoll[1] - T.faRoll[0], r: 40, water: 0.5,
    pig: { ai: 0.18, turq: 0.14 }, seed: 600, taper: [0.02, 0.2], ease: linear, bristle: 0.3 });
  Lr.drop({ at: [680, FA.y + 40], t: T.faHop[1], r: 50, water: 0.3, pig: { turq: 0.2, ai: 0.1 }, seed: 610 });
  Lr.dry(8.1, 0.2, 40);
  // the sun: their two paths, then color flooding the circle they closed
  // the right half from the bottom up (hers); his is its mirror
  const arcPts = side => Array.from({ length: 13 }, (_, i) => { const a = Math.PI / 2 - Math.PI * i / 12; return [SUN.x + side * Math.cos(a) * SUN.r, SUN.y + Math.sin(a) * SUN.r]; });
  Lr.stroke({ pts: arcPts(1), t0: T.arc[0], dur: T.arc[1] - T.arc[0], r: 24, water: 0.4, pig: { enji: 0.45, too: 0.25 }, seed: 700, taper: [0.02, 0.02], ease: linear });
  Lr.stroke({ pts: arcPts(-1), t0: T.arc[0], dur: T.arc[1] - T.arc[0], r: 24, water: 0.4, pig: { shu: 0.18, too: 0.35, enji: 0.18 }, seed: 701, taper: [0.02, 0.02], ease: linear });
  const disc = Array.from({ length: 36 }, (_, i) => [SUN.x + Math.cos(i / 36 * Math.PI * 2) * (SUN.r + 14), SUN.y + Math.sin(i / 36 * Math.PI * 2) * (SUN.r + 14)]);
  fill(Lr, disc, { t0: T.arc[1] + 0.05, dur: 0.35, r: 44, water: 0.5, pig: { too: 0.3, enji: 0.14 }, pigLast: { enji: 0.2, too: 0.2 }, seed: 720, gap: 0.8, rowDur: 0.25 });
  [[-50, -40], [40, 30], [0, 70]].forEach(([dx, dy], i) => Lr.drop({ at: [SUN.x + dx, SUN.y + dy], t: T.arc[1] + 0.35 + i * 0.08, r: 50, water: 0.1, pig: { enji: 0.4, shu: 0.1 }, seed: 730 + i, mask: disc }));
  Lr.dry(11.2, 0.6, 40);
}
function paintRock(Rl, rk, ctrl, t0, seed, light, shade) {
  const poly = rockShape(rk, ctrl);
  fillV(Rl, poly, { t0, dur: 0.3, r: rk.w * 0.13, water: 0.42, pig: light, pigLast: shade, seed, rowDur: 0.2 });
  Rl.drop({ at: [rk.x - rk.w * 0.18, rk.y - rk.h * 0.7], t: t0 + 0.28, r: rk.w * 0.2, water: 0.05, pig: { too: 0.07, enji: 0.05 }, seed: seed + 5, mask: poly });
  Rl.dry(t0 + 0.6, 0.3, 40);
}

const CAM = cameraPath([[0, 960, 540, 1.0], [3.8, 960, 548, 1.02], [4.8, 1180, 640, 1.12], [5.9, 1080, 640, 1.12], [6.9, 760, 650, 1.12], [7.9, 900, 640, 1.1],
  [8.6, 965, 520, 1.02], [9.9, 965, 480, 1.02], [10.6, 965, 580, 1.06], [12.5, 965, 590, 1.08]]);

export default {
  dur: DUR,
  async init(film) {
    W = await loadWords(LINES);
    const prm = { swirl: 0.35, pin: 0.9, maskRough: 0.2, ...simOverrides() };
    L = new SimLayer(film, { region: [-120, -80, 2040, 1160], density: 1, paperSeed: 7, pigments: PIGS, params: prm });
    GL = new SimLayer(film, { region: [MO.x - 160, MO.y - 200, MO.x + 160, MO.y + 30], density: 1, paperSeed: 7, pigments: PIGS, params: prm });
    BL = new SimLayer(film, { region: [FA.x - 190, FA.y - 230, FA.x + 190, FA.y + 30], density: 1, paperSeed: 7, pigments: PIGS, params: prm });
    paint(L);
    paintRock(GL, MO, ROCK_GIRL, 0.3, 1500, { stone: 0.12, enji: 0.08, too: 0.03 }, { stone: 0.22, enji: 0.09, ai: 0.04 });
    paintRock(BL, FA, ROCK_BOY, 0.3, 1600, { stone: 0.14, ai: 0.07 }, { stone: 0.26, ai: 0.11, enji: 0.03 });
    blush(GL, MO, W.N01.much + 0.2, 0.45, 1700); blush(BL, FA, W.N01.much + 0.1, 0.4, 1710);
  },
  scenes: [{
    id: 'k10', t0: 0, paperSeed: 7,
    camera: (u, t) => CAM(t),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      for (const [who, rk, lay, ctrl] of [['fa', FA, BL, ROCK_BOY], ['mo', MO, GL, ROCK_GIRL]]) {
        lay.advanceTo(t);
        const p = motion(who, t);
        if (!p) continue;
        const shadow = clamp01(1 + p.dy / 220);
        if (p.dy > -400) S.wash({ polys: [ellipse(rk.x + p.dx, rk.y + 6, rk.w * 0.5 * (0.5 + 0.5 * shadow), 10 * (0.5 + 0.5 * shadow), 24)] },
          { mix: { ai: 0.6, enji: 0.4 }, dens: 0.2 * shadow, soft: 0.8, edge: [0.2, 0.1, 0.05], edgeScale: [10, 4, 2], seed: 30 });
        const sil = rockShape(rk, ctrl).map(q => posePoint(rk, p, q)).map(([x, y]) => [lerp(x, rk.x + p.dx, 0.012), lerp(y, rk.y + p.dy - rk.h * 0.4, 0.012)]);
        S.knockout([sil], { soft: 0.4, thr: 0.5, amt: 1, edge: [0.1, 0.05, 0.02], edgeScale: [8, 4, 2] });
        lay.renderInto(S, ctx.comp, layerInv(posed(rk, p)));
        // faces: squeezed shut while tumbling, open once home, on each other in the air, smiling after "much"
        const w = W.N01, home = who === 'mo' ? T.moHop2[1] : T.faHop[1];
        const rolling = t < home;
        const f = { alpha: 1, open: rolling ? 0 : between(t, home + 0.1, home + 0.25), lookX: who === 'mo' ? (t > w.wonderful ? -0.8 : 0) : 0.8, lookY: 0,
          happy: t > w.much + 0.15, mouth: 0, rot: p.rot };
        drawFace(S, posedRock(rk, p), f, { ey: 0.58, dx: 0.13, er: who === 'mo' ? 0.037 : 0.034 }, who === 'mo' ? 900 : 910);
      }
    },
  }],
};
