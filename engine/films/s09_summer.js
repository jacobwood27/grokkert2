// Scene 9 — summer at the creek. "After that, Grokkert found himself at the creek more often": the creek in summer (deep blue sky,
// hydrangeas, heavy green), Grokkert waiting, looking down the path; dragonflies. "And one day, the boy came back": a lanky teenager
// walks in, waves, turns and sits on Grokkert's crown, feet dangling, and talks with his hands ("there was a girl": shy, he rubs the
// back of his head, blushing). Turquoise rises out of Grokkert into his open palm and sets into a teardrop pendant; "Thank you,
// Grokkert! This is perfect!"; he hops down and runs off with it. The teen is the Kaguya-style drawn character (engine/chars/drawn.js)
// walked by footstep-planned gait (engine/chars/motion.js).
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01, ellipse } from '../shapes.js';
import { between, loadWords, loadMouth, simOverrides, cameraPath, blinkAt } from './lib2.js';
import { RockActor, breathe, flowerMass, streamGlints, liftAccents, grassTufts } from './lib3.js';
import { pendant, giftFlow } from '../props.js';
import { GROWN, paintCreekScene, CREEK } from './s07_spring.js';
import { dragonfly } from '../chars/particles.js';
import { DrawnHuman, TEEN } from '../chars/drawn.js';
import { Walker, track, lagged, smooth, smoother, armIK, armMix } from '../chars/motion.js';

const DUR = 25.5;
const LINES = { N17: 1.2, N18: 5.9, N19: 13.3, B02: 19.2 };
let W = null, L = null, GK = null, TEENC = null, MOUTH = null;
const GX = 700, GY = 905;

// ---- the teen, acted against the narration:
//  "the boy came back" (7.05–7.8): he walks in along the bank, easy and long-legged
//  "unmistakably his boy" (10.4–11.9): he sees Grokkert, smiles and waves as he comes
//  "He sat down on Grokkert" (13.44–14.2): he turns, steps back to him and sits on his crown, feet dangling; Grokkert takes the weight
//  "and he talked" (15.2–15.4): he talks with his hands, legs swinging
//  "There was a girl" (16.54–17.07): shy: he looks away and rubs the back of his head, blushing; his feet go still
//  the gift (17.35–19.0): Grokkert's turquoise rises into his open palm and sets into a teardrop pendant
//  "Thank you, Grokkert! This is perfect!" (19.18–21.12): he lifts it by its cord, beaming, holds it to his chest; hops down, runs off
const TH = TEEN.H, TG = 915, SEAT = [745, 708];
const TT = { walk: 4.8, wave: 10.55, arrive: 12.3, turn: 12.32, back0: 12.66, back1: 13.2, sit0: 13.12, sit1: 13.72, girl: 16.54, hand: 17.72, pend0: 18.15,
  lift: 19.1, hug: 20.72, up0: 21.2, up1: 21.62, run: 21.64 };
// (after he turns round, his feet are where they were: the near foot is now the one behind)
const teenWalker = (f, x, stance) => new Walker({ H: TH, thigh: TEEN.thigh * TH, shin: TEEN.shin * TH, f, x, ground: TG, foot: TEEN.foot, ...(stance ? { stance } : {}) });
const TA = teenWalker(-1, 2420), TB = teenWalker(1, 880, [-0.03, 0.025]), TC = teenWalker(1, 880);
TA.walk(TT.walk, TT.arrive, 880, { ln: 0.3, vn: 229, ta: 0.9, td: 1.3, lift: 0.045 });
TB.walk(TT.back0, TT.back1, 842, { ln: 0.18, vn: 200, ta: 0.22, td: 0.25, lift: 0.03 });              // a step back, to the rock
TC.walk(TT.run, TT.run + 3.0, 2700, { ln: 0.5, vn: 600, ta: 0.7, td: 0.6, run: 1, lift: 0.07 });   // off with it
const K = (t, v) => [t, v];
const lookYaw = track([K(0, -1.2), K(10.3, -1.2), K(10.55, -0.95), K(12.2, -1.0), K(12.32, 0.05), K(12.55, 0.95), K(13.5, 0.95), K(13.9, 0.35), K(14.45, 0.35),
  K(14.7, 0.95), K(15.1, 0.95), K(15.3, 0.4), K(15.7, 0.4), K(15.95, 1.0), K(16.3, 1.0), K(16.5, 0.45), K(16.62, 0.0), K(17.3, 0.05), K(17.62, 0.7), K(19.15, 0.7),
  K(19.3, 0.35), K(19.45, 0.8), K(20.6, 0.8), K(20.8, 0.4), K(21.15, 0.45), K(21.4, 1.1)]);
const lookPitch = track([K(0, 0.05), K(10.3, 0.05), K(10.55, 0.12), K(12.2, 0.14), K(12.55, 0.1), K(13.5, 0.2), K(13.9, 0.5), K(14.45, 0.5), K(14.7, 0.02), K(15.1, 0.02),
  K(15.3, 0.45), K(15.7, 0.45), K(15.95, -0.05), K(16.3, -0.05), K(16.5, 0.4), K(16.62, 0.32), K(17.3, 0.32), K(17.62, 0.55), K(19.15, 0.55), K(19.3, 0.45),
  K(19.45, -0.12), K(20.6, -0.12), K(20.8, 0.4), K(21.15, 0.35), K(21.4, 0.1)]);
const blinks = [2.0, 7.9, 10.4, 12.25, 13.95, 15.25, 16.45, 17.5, 20.55, 22.4];
const pulse = (t, t0, dur, k) => { const u = (t - t0) / dur; return u > 0 && u < 1 ? Math.sin(Math.PI * u) * (1 - u) * k : 0; };
const talkK = t => smooth((t - 14.3) / 0.3) * (1 - smooth((t - 16.35) / 0.25));
const shyK = t => smooth((t - 16.58) / 0.3) * (1 - smooth((t - 17.45) / 0.4));
const waveK = t => smooth((t - TT.wave) / 0.45) * (1 - smooth((t - 11.55) / 0.4));
const receiveK = t => smooth((t - TT.hand) / 0.35);
// the sit, and the hop down
const sitK = t => smoother((t - TT.sit0) / (TT.sit1 - TT.sit0)), upK = t => smoother((t - TT.up0) / (TT.up1 - TT.up0));
// Grokkert takes his weight: a little squash when he lands, and the rock's top (the seat) goes down with it
const weightK = t => clamp01(smooth((t - TT.sit1 + 0.08) / 0.12) * (1 + 0.3 * Math.exp(-Math.max(0, t - TT.sit1) * 6) * Math.sin(Math.max(0, t - TT.sit1) * 18)))
  * (1 - smooth((t - TT.up0 - 0.2) / 0.2));
const gkSy = t => breathe(t, 0.4, 0.01).sy * (1 - 0.05 * weightK(t));
const lerpP = (A, B, k) => { const m = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  return { ...B, x: lerp(A.x, B.x, k), hipH: lerp(A.hipH, B.hipH, k), lean: lerp(A.lean, B.lean, k), head: lerp(A.head || 0, B.head || 0, k), nearAnkle: m(A.nearAnkle, B.nearAnkle),
    farAnkle: m(A.farAnkle, B.farAnkle), nearPitch: lerp(A.nearPitch, B.nearPitch, k), farPitch: lerp(A.farPitch, B.farPitch, k), nearArm: m(A.nearArm, B.nearArm), farArm: m(A.farArm, B.farArm) }; };
// sitting on Grokkert's crown: thighs forward over his shoulder, shins hanging and swinging (livelier while he talks, still when he's shy)
function seatPose(t) {
  const f = 1, talk = talkK(t), shy = shyK(t), thigh = TEEN.thigh * TH, shin = TEEN.shin * TH;
  const s = t - TT.sit1, settle = s > 0 ? 4 * Math.exp(-s * 7) * Math.sin(s * 16) : 0;
  const yh = GY - (GY - SEAT[1]) * gkSy(t) + settle, x = SEAT[0];
  const amp = 0.1 + 0.14 * talk - 0.1 * shy, w = 2.7;
  const shN = 0.12 + amp * Math.sin(w * t) - 0.2 * shy, shF = 0.05 + amp * Math.sin(w * t + 2.3) - 0.28 * shy;
  const ank = (thA, shA) => { const Kn = [x + f * thigh * Math.cos(thA), yh + thigh * Math.sin(thA)]; return [Kn[0] + f * shin * Math.sin(shA), Kn[1] + shin * Math.cos(shA)]; };
  return { x, y: TG, f, hipH: TG - yh, lean: 0.1 + 0.05 * talk * Math.sin(t * 3.1) + 0.14 * shy, head: 0, nearAnkle: ank(0.2, shN), farAnkle: ank(0.28, shF),
    nearPitch: -0.45 + 0.2 * Math.sin(w * t - 0.6), farPitch: -0.5 + 0.2 * Math.sin(w * t + 1.7), nearArm: [0.5, 0.4], farArm: [0.45, 0.45] };
}
function bodyPose(t) {
  if (t < TT.turn + 0.15) return TA.pose(t);
  if (t < TT.sit0) return TB.pose(t);
  if (t < TT.sit1) {                                                     // sitting down: hips back and down, leaning forward to balance; the feet lift late
    const k = sitK(t), A = TB.pose(t), B = seatPose(t), P = lerpP(A, B, k), kf = smoother(clamp01((k - 0.45) / 0.55));
    P.nearAnkle = [lerp(A.nearAnkle[0], B.nearAnkle[0], kf), lerp(A.nearAnkle[1], B.nearAnkle[1], kf)];
    P.farAnkle = [lerp(A.farAnkle[0], B.farAnkle[0], kf), lerp(A.farAnkle[1], B.farAnkle[1], kf)];
    P.hipH -= 12 * Math.sin(Math.PI * k); P.lean += 0.22 * Math.sin(Math.PI * k); return P;
  }
  if (t < TT.up0) return seatPose(t);
  if (t < TT.up1) {                                                      // hopping down: forward off the rock, landing with bent knees
    const k = upK(t), A = seatPose(t), B = TC.pose(t), P = lerpP(A, B, k), kf = smoother(clamp01(k / 0.6));
    P.nearAnkle = [lerp(A.nearAnkle[0], B.nearAnkle[0], kf), lerp(A.nearAnkle[1], B.nearAnkle[1], kf)];
    P.farAnkle = [lerp(A.farAnkle[0], B.farAnkle[0], kf), lerp(A.farAnkle[1], B.farAnkle[1], kf)];
    P.hipH -= 26 * Math.sin(Math.PI * Math.pow(k, 1.4)); P.lean += 0.2 * Math.sin(Math.PI * k); return P;
  }
  return TC.pose(t);
}
const TURN = 0.3, squash = t => { const u = (t - TT.turn) / TURN; return u <= 0 || u >= 1 ? 1 : u < 0.5 ? 1 - 0.5 * smooth(u / 0.5) : 0.5 + 0.5 * smooth((u - 0.5) / 0.5); };
// his hands (targets relative to the shoulder, ×H): the talking hand's gestures, the rub, the open palm, the lift, the hug
const gX = track([K(14.3, 0.05), K(14.55, 0.16), K(14.95, 0.2), K(15.3, 0.1), K(15.55, 0.22), K(15.95, 0.15), K(16.35, 0.06)]);
const gY = track([K(14.3, 0.2), K(14.55, 0.03), K(14.95, -0.06), K(15.3, 0.01), K(15.55, -0.03), K(15.95, 0.05), K(16.35, 0.2)]);
const hX = track([K(TT.hand, 0.17), K(TT.lift, 0.17), K(TT.lift + 0.35, 0.15), K(TT.hug, 0.15), K(TT.hug + 0.3, 0.07)]);
const hY = track([K(TT.hand, 0.08), K(TT.lift, 0.08), K(TT.lift + 0.35, -0.14), K(TT.hug, -0.14), K(TT.hug + 0.3, 0.1)]);
export function teenPose(t) {
  const flipped = t >= TT.turn + TURN / 2, P = flipped ? bodyPose(t) : TA.pose(t);
  const yaw = lagged(lookYaw, t, 0.12), pitch = lagged(lookPitch, t, 0.14);
  P.headYaw = yaw; P.headPitch = pitch; P.gaze = [lookYaw(t) - yaw, lookPitch(t) - pitch];
  P.head = -0.5 * (P.lean - 0.05); P.squashX = squash(t);
  // turning round, the arms settle to hang at his sides, so the mirrored drawing matches
  const tn = smooth(1 - Math.abs(t - TT.turn - TURN / 2) / 0.25); if (tn > 0) { P.nearArm = armMix(P.nearArm, [0.02, 0.12], tn); P.farArm = armMix(P.farArm, [0.0, 0.12], tn); }
  if (!TEENC) return P;
  const f = Math.sign(P.f), Sh = TEENC.shoulder(P), up = TEENC.len.upper, fo = TEENC.len.fore, at = (dx, dy) => [Sh[0] + f * dx * TH, Sh[1] + dy * TH];
  // sitting, the hands rest on his thighs
  const seated = t > TT.sit0 && t < TT.up1 ? (t < TT.sit1 ? sitK(t) : 1 - upK(t)) : 0;
  if (seated > 0) { const J = TEENC.joints(P); P.nearArm = armMix(P.nearArm, armIK(Sh, [lerp(J.Hp[0], J.lf.K[0], 0.65), lerp(J.Hp[1], J.lf.K[1], 0.65) - 8], up, fo, f), seated);
    P.farArm = armMix(P.farArm, armIK(Sh, [lerp(J.Hp[0], J.lb.K[0], 0.55), lerp(J.Hp[1], J.lb.K[1], 0.55) - 8], up, fo, f), seated); }
  // the wave, walking in: the near hand up by his face, the forearm rocking
  const wv = waveK(t); if (wv > 0) P.nearArm = armMix(P.nearArm, [2.6 + 0.05 * Math.sin(t * 13), 0.55 + 0.35 * Math.sin(t * 13)], wv);
  // talking with his hand
  const tk = talkK(t); if (tk > 0) P.nearArm = armMix(P.nearArm, armIK(Sh, at(gX(t), gY(t)), up, fo, f), tk);
  // shy: the near hand to the back of his head, rubbing
  const sh = shyK(t);
  if (sh > 0) { const hd = TEENC.headAt(P), tg = [hd.C[0] - f * hd.rx * 0.9 + 2 * Math.sin(t * 14), hd.C[1] - hd.ry * 0.1 + 2 * Math.cos(t * 14)];
    P.nearArm = armMix(P.nearArm, armIK(Sh, tg, up, fo, f, 0.99), sh); }
  // the open palm; lifting the pendant by its cord; holding it to his chest (the other hand joins); then away with it
  const rc = receiveK(t) * (1 - smooth((t - TT.up0) / 0.3));
  if (rc > 0) P.nearArm = armMix(P.nearArm, armIK(Sh, at(hX(t), hY(t)), up, fo, f), rc);
  const hg = smooth((t - TT.hug) / 0.3) * (1 - smooth((t - TT.up0) / 0.3)); if (hg > 0) P.farArm = armMix(P.farArm, armIK(Sh, at(0.05, 0.12), up, fo, f), hg);
  const rn = smooth((t - TT.run) / 0.3); if (rn > 0) P.nearArm = armMix(P.nearArm, armIK(Sh, at(0.14, 0.05), up, fo, f), rn * 0.85);
  P.open = blinkAt(t, blinks);
  return P;
}
function teenEmo(t) {
  const talk = talkK(t), shy = shyK(t), thank = between(t, 19.1, 19.3) * (1 - between(t, 21.9, 22.4)), talkV = MOUTH ? MOUTH('B02', t) : 0;
  const chatter = talk * Math.pow(Math.max(0, Math.sin(t * 9.3)), 0.7) * (0.6 + 0.4 * Math.sin(t * 2.3)), surprise = pulse(t, TT.hand - 0.1, 0.8, 1.4);
  return { brow: -0.1 + 0.4 * surprise, boil: 0.6, blush: 1 + 1.6 * shy + 0.6 * thank, mouth: 0.45 + 0.2 * shy + 0.4 * thank + 0.3 * between(t, 10.6, 11.0),
    mouthOpen: Math.max(0.3 * chatter, 0.35 * surprise, thank * (0.1 + 0.8 * talkV)), happy: shy > 0.5 || (t > 10.75 && t < 11.35) || (thank > 0.5 && t < 20.6) };
}
// the pendant: dangling from his fingers by its cord, it swings (a damped pendulum set going by his hand)
const swing = t => (t < TT.lift ? 0 : 0.5 * Math.exp(-(t - TT.lift) * 2.2) * Math.sin((t - TT.lift) * 7.5)) + (t > TT.run ? 0.35 * Math.sin((t - TT.run) * 11) : 0);

export const attachTeen = c => { TEENC = c; };
// his footsteps, for the sound (and the thump of landing when he hops down)
export const footsteps = () => [...TA.contacts, ...TB.contacts, ...TC.contacts].map(c => [c.t, c.x, c.run > 0.5 ? 'run' : 'walk', (c.soft ? -5 : 0) + (c.x > 1950 ? -6 : 0)])
  .concat([[TT.up1 - 0.12, 880, 'land', 2]]);                  // (for checking the motion outside the page)
let FILM = null;
export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    W = await loadWords(LINES);
    MOUTH = await loadMouth(LINES);
    L = new SimLayer(film, { start: -8.4, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 31,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintCreekScene(L, 'summer', -8.2, 9000, 1);
    [[900, 1110, 220, 60], [1280, 790, 170, 50], [60, 960, 140, 60], [1900, 820, 160, 60], [520, 1120, 200, 50]].forEach(([x, y, w, h], i) =>
      flowerMass(L, x, y, w, h, 6 + i * 3.3, { n: 12, seed: 9050 + i, dur: 0.6, colors: [{ ai: 0.85, turq: 0.25 }, { enji: 1.05, shu: 0.12 }, { too: 1.1 }, { ai: 0.6, enji: 0.55 }], greenFirst: false }));
    // Grokkert, already without his iron red
    GK = new RockActor(film, { ...GROWN, t0: -1.8, start: -2.2, accents: GROWN.accents.map(a => (a[3].taisha ? [a[0], a[1], a[2], { taisha: a[3].taisha * 0.25, stone: 0.05 }] : a)) });
    liftAccents(GK, GROWN, p => p.turq, 17.35, { dur: 1.6, amt: 0.7 });
    TEENC = new DrawnHuman(film, TEEN, 91);
  },
  scenes: [{
    id: 's09', t0: 0, paperSeed: 31,
    camera: cameraPath([[0, 980, 640, 1.1], [5.0, 1000, 630, 1.1], [9.0, 1040, 660, 1.18], [12.3, 900, 690, 1.35], [14.0, 800, 715, 1.7], [16.5, 790, 700, 1.9],
      [19.0, 800, 700, 1.95], [21.2, 860, 715, 1.6], [22.6, 1100, 680, 1.25], [DUR, 1000, 640, 1.12]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      streamGlints(S, t, CREEK, 170, { seed: 9800 });
      const wk = weightK(t), gp = { x: GX, y: GY, ...breathe(t, 0.4, 0.01), rot: 0 };
      gp.sy *= 1 - 0.05 * wk; gp.sx *= 1 + 0.03 * wk;
      GK.render(S, ctx.comp, t, gp);
      // Grokkert: waiting, looking down the path; happy when he knows him; bears the weight, looks up at him; concentrates to give
      const giving = t > 17.3 && t < TT.pend0 + 0.9, tx = (t >= TT.turn + TURN / 2 ? (t < TT.up1 ? SEAT[0] : TC.pelvisX(t)) : TA.pelvisX(t));
      GK.face(S, gp, { alpha: 1, open: giving ? 0.7 : blinkAt(t, [3.2, 8.1, 15.0, 23.6]), lookX: t < TT.sit0 ? Math.max(0.2, Math.min(0.9, (tx - GX) / 500)) : (t > TT.up1 ? 0.9 : 0.3),
        lookY: t > TT.sit1 - 0.3 && t < TT.up0 ? -0.7 : 0, determined: giving,
        happy: (t > w.N18.unmistakably && t < TT.sit0) || (t > TT.girl + 0.2 && t < 17.3) || (t > w.B02.thank && t < DUR) }, 980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // the teen (12 drawings a second for the line; smooth motion)
      const on = t > TT.walk + 1.5 && tx < 2400;
      if (on) TEENC.draw(S, teenPose, t, Math.floor(t * 12 + 1e-6), teenEmo(t));
      // turquoise leaves him and rises into the teen's open palm, where it sets into a teardrop pendant
      const hand = on && TEENC.hands ? TEENC.hands.near : [SEAT[0] + 120, SEAT[1] - 60];
      const fl = between(t, 17.35, TT.pend0 + 0.8);
      if (fl > 0 && fl < 1) giftFlow(S, [GK.toWorld(gp, [0.3 * GROWN.w, -0.35 * GROWN.h]), GK.toWorld(gp, [0.38 * GROWN.w, -0.22 * GROWN.h])], [hand[0], hand[1] - 6], fl, 0,
        { mix: { turq: 1 }, n: 5, spread: 30, width: 7, seed: 9600, bend: [70, 10] });
      const amt = between(t, TT.pend0, TT.pend0 + 0.85);
      if (amt > 0 && on) {
        if (t < TT.lift) pendant(S, hand[0] + 6, hand[1] - 9, 11, amt, 0, { cord: 0 });
        else { const th = swing(t), len = 34, px = hand[0] + Math.sin(th) * len, py = hand[1] + Math.cos(th) * len;
          pendant(S, px, py, 11, amt, 0, { cordTo: [[hand[0] - 2, hand[1]], [hand[0] + 3, hand[1]]] }); }
      }
      // dragonflies and grass
      dragonfly(S, FILM, t, { points: [[320, 560], [560, 520], [430, 610], [650, 580]], hover: 1.4, dart: 0.3, size: 1.2, seed: 9700 });
      dragonfly(S, FILM, t, { points: [[1480, 600], [1300, 560], [1560, 540]], hover: 1.8, dart: 0.34, size: 1.1, phase: 1.3, seed: 9701 });
      dragonfly(S, FILM, t, { points: [[1040, 500], [880, 470], [1120, 450], [960, 530]], hover: 1.2, dart: 0.28, size: 1.0, phase: 2.2, seed: 9702 });
      grassTufts(S, t, { seed: 9800, mix: { kusa: 0.9, ai: 0.3 }, dens: 0.95 });
    },
  }],
};
