// Experiment: the boy drawn the way The Tale of the Princess Kaguya draws people (engine/chars/drawn.js). He moves in held drawings: 24 a
// second while he walks or runs, 12 while he stands, looks and crouches; each drawing is a fresh line. The world and camera move smoothly.
import { SimLayer } from '../brush.js';
import { lerp, clamp01, ellipse } from '../shapes.js';
import { simOverrides, cameraPath, blinkAt } from './lib2.js';
import { RockActor, breathe, thickPoly, streamGlints } from './lib3.js';
import { GROWN, paintCreekScene, CREEK } from './s07_spring.js';
import { walkPose, blendPose, smooth, smoother } from '../chars/puppet.js';
import { DrawnHuman, CHILD } from '../chars/drawn.js';

const DUR = 13.0, GX = 700, GY = 905, BY = 1010;
let L = null, GK = null, BOY = null;
const H = CHILD.H, PP = { s: { H } };

function stand(x, f, t, o = {}) {
  const br = Math.sin(t * 1.9) * 0.012;
  return { x, y: BY, f, hipDrop: br * H * 0.1, lean: 0.02 + br, head: o.head ?? 0, footF: [x + f * 0.04 * H, BY], footB: [x - f * 0.03 * H, BY],
    armF: [0.06 + 0.03 * Math.sin(t * 1.3), 0.18], armB: [0.02 + 0.03 * Math.sin(t * 1.3 + 1), 0.22] };
}
function crouch(x, f, t, d) {
  return { x, y: BY, f, hipDrop: d * 0.24 * H, lean: 0.02 + 0.42 * d, head: -0.2 * d, footF: [x + f * (0.04 + 0.06 * d) * H, BY], footB: [x - f * (0.03 + 0.07 * d) * H, BY],
    armF: [0.06 + 1.1 * d + 0.08 * d * Math.sin(t * 2.2), 0.18 + 0.1 * d], armB: [0.02 + 0.7 * d, 0.22 + 0.5 * d] };
}
// the walk in: a position over time, eased; the gait follows the distance (so feet never slide) and shrinks as he slows
function walking(t, t0, t1, x0, x1, f, easeFn, gait = {}) {
  const u = clamp01((t - t0) / (t1 - t0)), e = easeFn(u), x = lerp(x0, x1, e);
  const du = 1e-3, v = Math.abs(lerp(x0, x1, easeFn(clamp01(u + du))) - lerp(x0, x1, easeFn(clamp01(u - du)))) / (2 * du * (t1 - t0));
  const vmax = gait.vmax ?? 260, k = Math.min(1, v / vmax);
  return walkPose(PP, x, BY, f, Math.abs(x - x0), k, gait);
}
const easeOut = u => 1 - (1 - u) * (1 - u), easeInOut = u => smooth(u), easeIn = u => u * u;
const SEG = [
  [0.0, t => walking(t, 0, 4.2, 2150, 1250, -1, easeOut)],
  [4.2, t => stand(1250, -1, t, { head: 0.12 * Math.sin((t - 4.2) * 3.2) * smooth((t - 4.2) / 0.3) })],
  [5.4, t => walking(t, 5.4, 7.0, 1250, 930, -1, easeInOut, { vmax: 200 })],
  [7.0, t => crouch(930, -1, t, smoother((t - 7.0) / 0.8))],
  [9.2, t => crouch(930, -1, t, 1 - smoother((t - 9.2) / 0.8))],
  [10.0, t => { const p = stand(930, -1, t); const w = smooth((t - 10.0) / 0.25) * (1 - smooth((t - 10.8) / 0.25)); p.armF = [lerp(p.armF[0], 2.6, w), lerp(p.armF[1], 0.5 + 0.45 * Math.sin((t - 10) * 11), w)]; p.head = -0.1 * w; return p; }],
  [11.0, t => { const p = stand(930, -1, t), k = smooth((t - 11.0) / 0.3); p.f = lerp(-1, 1, k); p.footF = [930 + p.f * 0.04 * H, BY]; p.footB = [930 - p.f * 0.03 * H, BY]; return p; }],
  [11.3, t => walking(t, 11.3, 13.2, 930, 2350, 1, easeIn, { stride: 0.72, lift: 0.12, swing: 0.9, lean: 0.22, bob: 0.03, vmax: 700 })],
];
// the drawing clock: when did the drawing on screen at t start, and which drawing is it
const RATE = [24, 12, 24, 12, 12, 12, 12, 24];
function drawingAt(t) {
  let i = 0; while (i < SEG.length - 1 && t >= SEG[i + 1][0]) i++;
  let n = 0; for (let k = 0; k < i; k++) n += Math.ceil((SEG[k + 1][0] - SEG[k][0]) * RATE[k] - 1e-9);
  const t0 = SEG[i][0], r = RATE[i], j = Math.floor((t - t0) * r + 1e-6);
  return { td: t0 + j / r, d: n + j };
}
function boyPose(t) {
  let i = 0; while (i < SEG.length - 1 && t >= SEG[i + 1][0]) i++;
  const p = SEG[i][1](t), B = 0.3;
  if (i > 0 && t < SEG[i][0] + B) return blendPose(SEG[i - 1][1](t), p, smooth((t - SEG[i][0]) / B));
  return p;
}

export default {
  dur: DUR,
  async init(film) {
    L = new SimLayer(film, { start: -8.4, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 29,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintCreekScene(L, 'spring', -8.2, 7000);
    GK = new RockActor(film, { ...GROWN, t0: -1.8, start: -2.2 });
    BOY = new DrawnHuman(film, CHILD, 74);
  },
  scenes: [{
    id: 'x_drawn', t0: 0, paperSeed: 29,
    camera: cameraPath([[0, 1080, 660, 1.12], [4.5, 1060, 690, 1.2], [9.5, 900, 720, 1.32], [DUR, 1020, 670, 1.15]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      streamGlints(S, t, CREEK, 170, { seed: 7800 });
      const gp = { x: GX, y: GY, ...breathe(t, 0.4, 0.01), rot: 0 };
      GK.render(S, ctx.comp, t, gp);
      GK.face(S, gp, { alpha: 1, open: blinkAt(t, [3.1, 8.6]), lookX: 0.7, lookY: t > 7 && t < 10 ? 0.2 : 0, happy: t > 9.6 && t < 11.5 }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      const { td, d } = drawingAt(t);
      const crouching = td > 7.0 && td < 10.0, waving = td > 10.0 && td < 11.0, lost = td < 5.4;
      BOY.draw(S, boyPose, td, d, { open: blinkAt(td, [2.2, 6.3, 9.9]), lookX: 0.5, happy: waving || (td > 8.4 && td < 9.6), brow: lost || crouching ? 0.7 : 0,
        mouth: waving ? 0.6 : 0, boil: lost ? 1.3 : td > 11.3 ? 1.0 : 0.6 });
    },
  }],
};
