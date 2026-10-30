// Scene 10 — autumn at the creek: the man. Maples in flame, leaves falling. "The boy was a man now": he walks in slowly, tired, head
// down, and goes down on one knee to plead, his hands doing the talking. Gold and silver stream out of Grokkert and set into two ingots
// on his crown, which float down into the man's cupped hands; he rises, overjoyed ("Thank you, Grokkert! You're the best..."), lifts
// them high, and backs away bowing on every "thank you", out of frame. "And Grokkert smiled." The man is the Kaguya-style drawn
// character (engine/chars/drawn.js) walked by footstep-planned gait (engine/chars/motion.js).
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01 } from '../shapes.js';
import { between, loadWords, loadMouth, simOverrides, cameraPath, blinkAt } from './lib2.js';
import { RockActor, breathe, flowerMass, streamGlints, grassTufts } from './lib3.js';
import { ingots, giftFlow } from '../props.js';
import { GROWN, paintCreekScene, CREEK } from './s07_spring.js';
import { falling } from '../chars/particles.js';
import { DrawnHuman, MAN } from '../chars/drawn.js';
import { Walker, track, lagged, smooth, smoother, armIK, armMix } from '../chars/motion.js';

const DUR = 29.0;
const LINES = { N20: 1.2, M01: 7.0, M02: 16.2, N21: 26.0 };
let W = null, L = null, GK = null, MANC = null, MOUTH = null;
const GX = 700, GY = 905;
const FADED = { ...GROWN, t0: -1.8, start: -2.2, accents: GROWN.accents.map(a => (a[3].taisha ? [a[0], a[1], a[2], { taisha: a[3].taisha * 0.25, stone: 0.05 }]
  : a[3].turq ? [a[0], a[1], a[2], { turq: a[3].turq * 0.3, stone: 0.05 }] : a)) };

// ---- the man, acted against the words:
//  "saw him again … The boy was a man now" (3.15–5.8): he walks in slowly, tired, head down, shoulders low
//  "Can you help me, Grokkert?" (6.91–7.87): he goes down on one knee, open hands
//  "I work," (8.8–9.0): a hand to his chest; "but there's never enough." (9.57–10.31): hands open, a shrug, his head shakes
//  "Is there anything you can do?" (11.43–12.45): hands pressed together, looking up at Grokkert
//  the gift (12.75–15.9): gold and silver stream out of Grokkert; he watches, awed; they set into ingots on his crown, which float
//    down into the man's cupped hands
//  "Thank you, Grokkert!" (16.08–17.0): he rises; "the most amazing" (19.04): lifts them high; "rock that ever existed" (21.2): a bow
//  "Thank you, thank you, thank you!" (23.08–24.44): he backs away bowing on each one, out of frame
const MH = MAN.H, MG = 1015, MX = 1100;
const MT = { walk: 0.6, stop: 6.6, kneel0: 6.62, kneel1: 7.3, gift: 12.75, cup: 15.25, float0: 15.4, catch: 15.92, rise0: 16.05, rise1: 16.75, lift0: 18.9, lift1: 19.95,
  bow: 21.35, back: 22.3 };
const manWalker = x => new Walker({ H: MH, thigh: MAN.thigh * MH, shin: MAN.shin * MH, f: -1, x, ground: MG, foot: MAN.foot });
const MA = manWalker(2350), MB = manWalker(MX);
MA.walk(MT.walk, MT.stop, MX, { ln: 0.26, vn: 260, ta: 0.9, td: 1.2, lift: 0.035 });          // tired: short steps, feet barely lifting
MB.walk(MT.back, MT.back + 4.5, 1750, { ln: 0.26, vn: 260, ta: 0.7, td: 0.9, lift: 0.035 });   // backing slowly away (he faces Grokkert all the while)
const K = (t, v) => [t, v];
const lookYaw = track([K(0, -1.25), K(6.4, -1.25), K(6.9, -0.8), K(12.6, -0.8), K(13.0, -1.0), K(15.2, -1.0), K(15.5, -0.8), K(22.2, -0.8), K(22.6, -1.0)]);
const lookPitch = track([K(0, 0.35), K(6.3, 0.3), K(6.9, 0.3), K(8.8, 0.3), K(9.0, 0.45), K(9.4, 0.3), K(10.3, 0.5), K(11.3, 0.45), K(11.6, 0.18), K(12.6, 0.18),
  K(13.2, 0.05), K(14.6, -0.08), K(15.35, -0.08), K(15.9, 0.5), K(16.2, 0.2), K(18.8, 0.15), K(19.2, -0.4), K(19.95, -0.4), K(20.3, 0.2), K(22.2, 0.25)]);
const blinks = [2.4, 5.3, 8.0, 10.9, 12.55, 16.1, 18.5, 22.1, 25.0];
const pulse = (t, t0, dur, k) => { const u = (t - t0) / dur; return u > 0 && u < 1 ? Math.sin(Math.PI * u) * (1 - u) * k : 0; };
const bowAt = (t, tb, d = 0.55) => { const u = (t - tb + d * 0.4) / d; if (u <= 0 || u >= 1) return 0; return Math.sin(Math.PI * (u < 0.4 ? 0.5 * smooth(u / 0.4) : 0.5 + 0.5 * smooth((u - 0.4) / 0.6))); };
let THANKS = [23.2, 23.7, 24.38];
const kneelK = t => smoother((t - MT.kneel0) / (MT.kneel1 - MT.kneel0)) * (1 - smoother((t - MT.rise0) / (MT.rise1 - MT.rise0)));
// down on one knee: the near knee on the ground (its shin back along the ground, on its toes), the far foot planted in front
function kneelPose(t) {
  const f = -1, th = MAN.thigh * MH, sh = MAN.shin * MH, ah = MAN.foot.ah * MH;
  const Kn = [MX + f * 0.03 * MH, MG - 0.02 * MH];
  const An = [Kn[0] - f * sh * Math.cos(0.12), Kn[1] - sh * Math.sin(0.12)];
  const Hp = [Kn[0] - f * 0.02 * MH, Kn[1] - Math.sqrt(th * th - (0.02 * MH) ** 2)];
  return { x: Hp[0], y: MG, f, hipH: MG - Hp[1] + 2 * Math.sin(t * 2.1), lean: 0.1, head: 0, nearAnkle: An, farAnkle: [MX + f * 0.27 * MH, MG - ah], nearPitch: -1.25, farPitch: 0,
    nearArm: [0.3, 0.5], farArm: [0.3, 0.5] };
}
const lerpP = (A, B, k) => { const m = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  return { ...B, x: lerp(A.x, B.x, k), hipH: lerp(A.hipH, B.hipH, k), lean: lerp(A.lean, B.lean, k), head: lerp(A.head || 0, B.head || 0, k), nearAnkle: m(A.nearAnkle, B.nearAnkle),
    farAnkle: m(A.farAnkle, B.farAnkle), nearPitch: lerp(A.nearPitch, B.nearPitch, k), farPitch: lerp(A.farPitch, B.farPitch, k), nearArm: m(A.nearArm, B.nearArm), farArm: m(A.farArm, B.farArm) }; };
const joyToes = t => smooth((t - 16.9) / 0.2) * (1 - smooth((t - 21.9) / 0.3)) * (0.35 + 0.35 * Math.abs(Math.sin((t - 16.9) * 5.2)));
function bodyPose(t) {
  const walking = t < MT.back ? MA : MB, A = walking.pose(t, { sad: 1 - smooth((t - 12.8) / 1.2), toes: joyToes(t) }), k = kneelK(t);
  if (k <= 0) return A;
  const B = kneelPose(t), P = lerpP(A, B, k);
  // going down: the near foot steps back and the knee lowers; the hips dip forward on the way (and the same, reversed, rising)
  const down = t < MT.rise0, e = down ? k : 1 - k, arc = Math.sin(Math.PI * clamp01(e * 1.4));
  P.nearAnkle = [P.nearAnkle[0], P.nearAnkle[1] - 0.05 * MH * arc]; P.lean += 0.18 * Math.sin(Math.PI * e);
  return P;
}
// his hands (targets from the shoulder, ×H, facing-relative): open hands; a hand to his chest; the shrug; hands pressed together;
// resting on his knee; cupped to receive; holding the ingots; lifting them high
const nX = track([K(6.7, 0.1), K(7.0, 0.2), K(8.75, 0.2), K(8.95, 0.07), K(9.5, 0.07), K(9.75, 0.24), K(10.5, 0.24), K(11.35, 0.2), K(11.6, 0.13), K(12.6, 0.13),
  K(13.0, 0.16), K(15.1, 0.16), K(15.35, 0.21), K(MT.catch, 0.2), K(16.3, 0.12), K(MT.lift0, 0.12), K(19.3, 0.1), K(MT.lift1, 0.1), K(20.55, 0.12)]);
const nY = track([K(6.7, 0.25), K(7.0, 0.12), K(8.75, 0.12), K(8.95, 0.1), K(9.5, 0.1), K(9.75, 0.0), K(10.5, 0.02), K(11.35, 0.08), K(11.6, 0.06), K(12.6, 0.06),
  K(13.0, 0.3), K(15.1, 0.3), K(15.35, 0.08), K(MT.catch, 0.1), K(16.3, 0.11), K(MT.lift0, 0.11), K(19.3, -0.3), K(MT.lift1, -0.3), K(20.55, 0.11)]);
const fX = track([K(6.7, 0.1), K(7.0, 0.17), K(9.5, 0.17), K(9.75, 0.12), K(10.5, 0.12), K(11.35, 0.18), K(11.6, 0.13), K(12.6, 0.13), K(13.0, 0.14), K(15.1, 0.14),
  K(15.35, 0.18), K(MT.catch, 0.17), K(16.3, 0.1), K(MT.lift0, 0.1), K(19.3, 0.08), K(MT.lift1, 0.08), K(20.55, 0.1)]);
const fY = track([K(6.7, 0.25), K(7.0, 0.14), K(9.5, 0.14), K(9.75, 0.16), K(10.5, 0.16), K(11.35, 0.08), K(11.6, 0.07), K(12.6, 0.07), K(13.0, 0.32), K(15.1, 0.32),
  K(15.35, 0.09), K(MT.catch, 0.11), K(16.3, 0.12), K(MT.lift0, 0.12), K(19.3, -0.28), K(MT.lift1, -0.28), K(20.55, 0.12)]);
const handsK = t => smooth((t - 6.7) / 0.35);
const dip = t => (t > MT.catch ? 0.02 * Math.exp(-(t - MT.catch) * 7) * Math.sin((t - MT.catch) * 18) : 0);
export function manPose(t) {
  const P = bodyPose(t);
  const yaw = lagged(lookYaw, t, 0.14), pitch = lagged(lookPitch, t, 0.16), shake = 0.14 * Math.sin((t - 9.6) * 16) * smooth((t - 9.6) / 0.2) * (1 - smooth((t - 10.4) / 0.3));
  P.headYaw = yaw + shake; P.headPitch = pitch; P.gaze = [lookYaw(t) - yaw, lookPitch(t) - pitch];
  P.head = -0.5 * (P.lean - 0.05);
  // the bows: from the hips, the head going a little further
  const b = bowAt(t, MT.bow, 0.8) + THANKS.reduce((a, tb) => a + bowAt(t, tb, 0.5), 0); P.lean += 0.34 * b; P.head += 0.1 * b;
  if (!MANC) return P;
  const h = handsK(t);
  if (h > 0) { const f = Math.sign(P.f), Sh = MANC.shoulder(P), up = MANC.len.upper, fo = MANC.len.fore, d = dip(t);
    P.nearArm = armMix(P.nearArm, armIK(Sh, [Sh[0] + f * nX(t) * MH, Sh[1] + (nY(t) + d) * MH], up, fo, f), h);
    P.farArm = armMix(P.farArm, armIK(Sh, [Sh[0] + f * fX(t) * MH, Sh[1] + (fY(t) + d) * MH], up, fo, f), h); }
  P.open = blinkAt(t, blinks);
  return P;
}
function manEmo(t) {
  const plead = between(t, 6.6, 7.2) * (1 - between(t, 12.6, 13.2)), awe = between(t, 12.9, 13.5) * (1 - between(t, 15.95, 16.1)), joy = between(t, 16.0, 16.2);
  const talk = MOUTH ? Math.max(MOUTH('M01', t), MOUTH('M02', t)) : 0, speaking = (t > 6.85 && t < 12.9) || (t > 16.0 && t < 25.2);
  return { brow: 0.55 * (1 - joy) + 0.45 * plead - 0.2 * joy + 0.3 * awe, boil: 0.6 + 0.3 * plead, blush: 0.4 + 0.9 * joy,
    mouth: -0.45 * (1 - joy) * (1 - awe) + 0.95 * joy, mouthOpen: Math.max(0.45 * awe, speaking ? 0.08 + 0.85 * talk : 0), happy: joy > 0.5 && (t < 19.0 || t > 20.1) };
}
export const attachMan = c => { MANC = c; };
// his footsteps, for the sound (tired, then backing away); the knee going down, and coming up
export const footsteps = () => [...MA.contacts, ...MB.contacts].map(c => [c.t, c.x, 'walk', (c.soft ? -5 : 0) + (c.x > 1950 ? -6 : 0) - 2])
  .concat([[MT.kneel0 + 0.45, MX, 'kneel', 0], [MT.rise0 + 0.1, MX, 'scuff', -4]]);                    // (for checking the motion outside the page)

let FILM = null;
export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    W = await loadWords(LINES);
    MOUTH = await loadMouth(LINES);
    { const v = (await (await fetch('/gen/voices/selected.json')).json()).M02; THANKS = v.words.filter(x => /^thank/i.test(x[0])).slice(1).map(x => LINES.M02 - v.lead + x[1] + 0.12); }
    L = new SimLayer(film, { start: -8.4, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 37,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintCreekScene(L, 'autumn', -8.2, 10000, 2);
    [[900, 1110, 220, 60], [1280, 790, 170, 50], [60, 960, 140, 60], [1900, 820, 160, 60], [520, 1120, 200, 50]].forEach(([x, y, w, h], i) =>
      flowerMass(L, x, y, w, h, 7 + i * 3.6, { n: 12, seed: 10050 + i, dur: 0.6, colors: [{ enji: 1.0, shu: 0.15 }, { too: 1.1, shu: 0.1 }, { shu: 0.75, too: 0.3 }, { ai: 0.55, enji: 0.6 }], greenFirst: false }));
    GK = new RockActor(film, FADED);
    // the gift: his gold and silver leave him (the whole of him pales a little)
    GK.L.lift({ poly: [[-0.5, 0], [0.5, 0], [0.5, -1.05], [-0.5, -1.05]].map(([u, v]) => [u * GROWN.w, v * GROWN.h]), t: MT.gift + 0.3, dur: 2.0, amt: 0.35, soft: 20 });
    MANC = new DrawnHuman(film, MAN, 57);
  },
  scenes: [{
    id: 's10', t0: 0, paperSeed: 37,
    camera: cameraPath([[0, 1000, 640, 1.12], [5.5, 990, 660, 1.15], [8.0, 900, 770, 1.55], [12.6, 880, 770, 1.6], [15.2, 860, 760, 1.55], [17.5, 900, 730, 1.45],
      [22.3, 960, 700, 1.3], [25.2, 1040, 660, 1.15], [26.6, 760, 800, 1.75], [DUR, 740, 810, 1.85]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      streamGlints(S, t, CREEK, 170, { seed: 10800 });
      const gp = { x: GX, y: GY, ...breathe(t, 0.4, 0.01), rot: 0 };
      GK.render(S, ctx.comp, t, gp);
      const mx = (t < MT.back ? MA : MB).pelvisX(t), giving = t > MT.gift && t < MT.float0;
      GK.face(S, gp, { alpha: 1, open: giving ? 0.7 : blinkAt(t, [4.1, 11.0, 20.3]), lookX: Math.max(0.2, Math.min(0.9, (mx - GX) / 500)), lookY: 0.1, determined: giving,
        happy: (t > w.M02.thank && t < 25.5) || t > w.N21.smiled - 0.1, smile: t > w.N21.smiled ? between(t, w.N21.smiled, w.N21.smiled + 0.4) : 0 }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // gold and silver leave him (rising round the outside of him, clear of his face) and set into ingots on his crown
      const ING = GK.toWorld(gp, [4, -GROWN.h - 10]), f = between(t, MT.gift, MT.gift + 2.2);
      if (f > 0 && f < 1) {
        giftFlow(S, [GK.toWorld(gp, [-0.4 * GROWN.w, -0.3 * GROWN.h]), GK.toWorld(gp, [0.4 * GROWN.w, -0.4 * GROWN.h])], ING, f, 0, { mix: { too: 0.6 }, metal: 'gold', n: 5, spread: 50, width: 7, seed: 10600 });
        giftFlow(S, [GK.toWorld(gp, [0, -0.9 * GROWN.h])], ING, f, 0, { mix: { stone: 0.3 }, metal: 'silver', n: 3, spread: 30, width: 5, seed: 10610 });
      }
      // the man
      const on = t > MT.walk + 1.4 && mx < 2450;
      if (on) MANC.draw(S, manPose, t, Math.floor(t * 12 + 1e-6), manEmo(t));
      // the ingots: on the crown, then floating down into his hands, then held
      const amt = between(t, MT.gift + 1.4, MT.gift + 2.8);
      if (amt > 0 && on) {
        const hd = MANC.hands, hm = hd ? [(hd.near[0] + hd.far[0]) / 2, (hd.near[1] + hd.far[1]) / 2 - 4] : ING;
        const e = smoother((t - MT.float0) / (MT.catch - MT.float0)), pos = t < MT.float0 ? ING : [lerp(ING[0], hm[0], e), lerp(ING[1], hm[1], e) - 30 * Math.sin(Math.PI * e)];
        ingots(S, pos[0], pos[1], lerp(40, 30, e), amt, 0);
      }
      // falling maple leaves, grass
      falling(S, FILM, t, { box: [-120, 330, 2040, 1170], n: 38, group: 'maple', seed: 10700, wind: -22, fall: 62, size: 1.05, alpha: 0.9 });
      grassTufts(S, t, { seed: 10800, mix: { too: 0.6, kusa: 0.5, shu: 0.1 }, dens: 0.9 });
    },
  }],
};
