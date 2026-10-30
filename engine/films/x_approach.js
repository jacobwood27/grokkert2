// Experiment: the lost boy comes to Grokkert — movement study. Footstep-planned walking (engine/chars/motion.js) and the Kaguya-style
// drawn boy (engine/chars/drawn.js) with a turning head. Beats: he walks in, lost, wiping his eyes; stops; looks around and back over his
// shoulder; sniffles; Grokkert's call rings out; his eyes find the rock, his head follows, he rises onto his toes; he walks over, curious;
// settles; squats down and reaches toward the rock. ?held=12 holds each drawing (hand-drawn timing) instead of moving every frame.
import { SimLayer } from '../brush.js';
import { lerp, clamp01, ellipse } from '../shapes.js';
import { simOverrides, blinkAt } from './lib2.js';
import { RockActor, breathe, streamGlints } from './lib3.js';
import { GROWN, paintCreekScene, CREEK } from './s07_spring.js';
import { DrawnHuman, CHILD } from '../chars/drawn.js';
import { Walker, track, lagged, smooth, smoother } from '../chars/motion.js';

const DUR = 14.8, GX = 700, GY = 905, BY = 1010, H = CHILD.H, F = -1;
const QP = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new Map();
const HELD = +(QP.get('held') || 0);
let L = null, GK = null, BOY = null;

// ---- the walks
const WK = new Walker({ H, thigh: CHILD.thigh * H, shin: CHILD.shin * H, f: F, x: 2230, ground: BY });
WK.walk(-1.3, 5.2, 1250, { ln: 0.25, vn: 120, ta: 0.9, td: 1.3, lift: 0.042 });          // lost: short, heavy steps; already walking as we see him
WK.walk(8.35, 11.8, 955, { ln: 0.25, vn: 125, ta: 1.3, td: 1.3, lift: 0.05 });          // drawn to the rock: careful first steps, then steadier

// ---- where he looks: a target the eyes jump to, the head follows a beat behind (yaw: −π/2 faces left, 0 faces us; pitch: down > 0)
const K = (t, v) => [t, v];
const lookYaw = track([K(0, -1.2), K(5.3, -1.2), K(5.75, -0.3), K(6.25, -0.3), K(6.65, 0.45), K(7.2, 0.45), K(7.45, -0.95), K(7.7, -1.35), K(11.8, -1.3),
  K(12.2, -1.25)]);
const lookPitch = track([K(0, 0.17), K(1.6, 0.2), K(3.2, 0.14), K(5.2, 0.18), K(5.65, 0.02), K(6.85, 0.02), K(7.0, 0.3), K(7.25, 0.05), K(7.7, 0.2), K(8.3, 0.22),
  K(11.8, 0.3), K(12.4, 0.36), K(13.3, 0.12)]);
const blinks = [0.9, 3.3, 5.65, 6.6, 7.68, 9.3, 11.8, 13.4];
// the tears wiped with his sleeve while he walks; a sniffle when he's stopped; up on his toes when he hears; the squat
const wipe = t => smooth((t - 1.55) / 0.35) * (1 - smooth((t - 2.75) / 0.35));
const sniff = t => { const u = (t - 6.88) / 0.4; return u > 0 && u < 1 ? Math.sin(Math.PI * u) * (1 - u) * 2.6 : 0; };
const toes = t => smooth((t - 7.7) / 0.22) * (1 - smooth((t - 8.15) / 0.3));
const sadness = t => 1 - smoother((t - 7.45) / 0.7);                                   // his shoulders lift as he notices
const wipe2 = t => smooth((t - 5.95) / 0.3) * (1 - smooth((t - 6.45) / 0.35));            // standing, one more swipe at his eyes
const weight = t => (smooth((t - 5.6) / 0.6) - smooth((t - 6.9) / 0.7) * 1.6 + smooth((t - 7.7) / 0.4) * 0.6) * (1 - smooth((t - 8.2) / 0.3));
const startle = t => { const u = (t - 7.62) / 0.5; return u > 0 && u < 1 ? Math.sin(Math.PI * u) * (1 - u) * 2.2 : 0; };
const crouch = t => smoother((t - 12.3) / 0.95);
const reach = t => smoother((t - 13.6) / 0.6);

export function boyPose(t) {
  const P = WK.pose(t, { crouch: crouch(t), toes: toes(t), sad: sadness(t), weight: weight(t) });
  P.gaze = [0, 0];
  const yT = lookYaw, pT = lookPitch, yaw = lagged(yT, t, 0.11), pitch = lagged(pT, t, 0.13);
  P.headYaw = yaw; P.headPitch = pitch; P.gaze = [yT(t) - yaw, pT(t) - pitch];
  // the head counters the body's pitch in the walk and the squat, so his gaze stays where it's looking
  P.head = -0.5 * (P.lean - 0.05) + 0.06 * sniff(t);
  // arms: the wipe (the near sleeve up to his eyes, rubbing), the sniffle (shoulders up), the squat (forearms on knees), the reach
  const w = wipe(t), rub = Math.sin(t * 10.5);
  P.nearArm = [lerp(P.nearArm[0], 2.3 + 0.07 * rub, w), lerp(P.nearArm[1], 1.72 + 0.14 * Math.sin(t * 10.5 + 1.2), w)];
  P.farArm = [lerp(P.farArm[0], P.farArm[0] * 0.5 + 0.03, w), P.farArm[1]];
  // standing lost: one more quick swipe at his eyes with the back of his hand
  const w2 = wipe2(t);
  P.nearArm = [lerp(P.nearArm[0], 2.25 + 0.06 * Math.sin(t * 12), w2), lerp(P.nearArm[1], 1.78 + 0.12 * Math.sin(t * 12 + 1), w2)];
  const sn = sniff(t); P.nearArm[0] += 0.07 * sn; P.farArm[0] += 0.07 * sn; P.headPitch -= 0.12 * sn;
  const st = startle(t); P.nearArm[0] += 0.18 * st; P.farArm[0] += 0.14 * st; P.nearArm[1] += 0.2 * st;
  // the squat: hands hang loose over his knees; then one reaches out toward the rock
  const c = crouch(t), r = reach(t);
  P.nearArm = [lerp(P.nearArm[0], lerp(0.62, 1.28, r), c), lerp(P.nearArm[1], lerp(0.38, 0.1, r), c)];
  P.farArm = [lerp(P.farArm[0], 0.55, c), lerp(P.farArm[1], 0.45, c)];
  P.open = blinkAt(t, blinks);
  return P;
}
// Grokkert's call: rings of color that ripple out from him
function rings(S, t) {
  for (const t0 of [6.75, 7.1, 7.45]) {
    const u = (t - t0) / 1.4; if (u <= 0 || u >= 1) continue;
    const r = 60 + 760 * Math.pow(u, 0.8), a = Math.pow(1 - u, 1.3) * smooth(u / 0.08), ring = ellipse(GX, GY - 80, r, r * 0.42, 90);
    S.ink([{ pts: [...ring, ring[0]], w: 2 + 4 * (1 - u), seed: 7500 + t0 * 10, start: 'blunt', end: 'blunt', dry: 0.4 }], { mix: { taisha: 0.7, enji: 0.4 }, dens: 0.5 * a, bleed: 0.8, bleedW: 3, rough: 0.2, kasure: 0.5, seed: 7500 });
  }
}

export default {
  dur: DUR,
  async init(film) {
    L = new SimLayer(film, { start: -8.4, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 29,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintCreekScene(L, 'spring', -8.2, 7000);
    GK = new RockActor(film, { ...GROWN, t0: -1.8, start: -2.2 });
    BOY = new DrawnHuman(film, CHILD, 74);
    window.BOY_POSE = boyPose; window.WALKER = WK;                     // for inspection
  },
  scenes: [{
    id: 'x_approach', t0: 0, paperSeed: 29,
    // the camera leads him along, then settles on the two of them
    camera: (u, t) => {
      const target = tt => { const px = WK.pelvisX(tt) + F * 110; return lerp(px, 850, smoother((tt - 11.0) / 1.5)); };
      return { x: Math.max(420, Math.min(1500, lagged(target, t, 0.45, 18))), y: 856, zoom: 1.8 };
    },
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      streamGlints(S, t, CREEK, 170, { seed: 7800 });
      rings(S, t);
      const gp = { x: GX, y: GY, ...breathe(t, 0.4, 0.01), rot: 0 };
      GK.render(S, ctx.comp, t, gp);
      const bx = WK.pelvisX(t), lookBoy = Math.max(-0.2, Math.min(0.9, (bx - GX) / 500));
      GK.face(S, gp, { alpha: 1, open: blinkAt(t, [2.4, 8.5, 12.6]), lookX: lookBoy, lookY: 0.05, happy: t > 14.0 }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      const d = Math.floor(t * 12 + 1e-6), td = HELD ? Math.floor(t * HELD + 1e-6) / HELD : t;
      BOY.draw(S, boyPose, td, d, { brow: 0.1 + 0.7 * sadness(t), boil: 0.6 + 0.4 * sadness(t), happy: t > 14.2 });
    },
  }],
};
