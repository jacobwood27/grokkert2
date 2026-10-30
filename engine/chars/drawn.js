// A drawn human in the manner of The Tale of the Princess Kaguya (see docs/EXPERIMENTS.md for the research this follows):
//  - two tracings per drawing: the paint and the line come from the same ideal outline, each moved by its own displacement field, so the
//    wash misses the line here and overlaps it there, by itself
//  - broken contours: every form is drawn as a few separate strokes that never close, with lifts on the top/lit side; each stroke swells
//    and tapers (exits longer than entries); weight goes to undersides (jaw, sleeve bottoms, hem); the line is dark grey, not black
//  - drawn small and enlarged: the line is drawn on a half-resolution sheet whose paper tooth breaks it up, then enlarged into the frame
//  - pale, flat, silky fills with almost no texture; skin close to the paper; the only darks are the hair
//  - held drawings: a new drawing (and a fresh line) only when the drawing clock ticks; sleeves and hem follow the body on a damped spring;
//    the line's boil is set by the emotion
// Pose: { x (pelvis), y (ground), f (facing ±1), hipH (pelvis height above the ground), lean, head (extra head tilt), headYaw (the face's
//   direction: +π/2 faces screen right, 0 faces us), headPitch (nod down > 0), gaze [yaw, pitch] (the eyes, relative to the head),
//   nearAnkle, farAnkle ([x, y]), nearPitch, farPitch (toe up > 0), nearArm, farArm ([shoulder, elbow] angles) }. The older puppet fields
//   (footF, footB, armF, armB, hipDrop) still work.
import { rng, lerp, clamp01, ellipse, catmull, arcLengths } from '../shapes.js';
import { Surface } from '../paint.js';
import { Puppet } from './puppet.js';

// a village child of about four and a half heads
export const CHILD = { H: 290, head: [0.098, 0.112], torso: 0.27, thigh: 0.2, shin: 0.19, upper: 0.14, fore: 0.13, depth: 0.07, foot: { ah: 0.032, heel: 0.035, toe: 0.07 },
  line: { sumi: 1, ai: 0.06, enji: 0.03 }, lineDens: 0.8,
  skin: { too: 0.55, enji: 0.35, stone: 0.1 }, skinDens: 0.045, hair: { sumi: 1, ai: 0.12 }, hairDens: 0.62,
  cloth: { ai: 0.62, turq: 0.3, sumi: 0.02 }, clothDens: 0.13, motif: { ai: 0.9, sumi: 0.05 }, obi: { shu: 0.85, enji: 0.35, too: 0.08 }, obiDens: 0.2 };

// the boy grown: a lanky young man of about six heads. He still wears his colours, deeper: an indigo kimono, the same red sash
export const TEEN = { H: 440, head: [0.074, 0.084], torso: 0.3, thigh: 0.245, shin: 0.235, upper: 0.17, fore: 0.155, depth: 0.08, foot: { ah: 0.028, heel: 0.03, toe: 0.062 },
  line: { sumi: 1, ai: 0.06, enji: 0.03 }, lineDens: 0.8, hairStyle: 'short', hem: 0.85,
  skin: { too: 0.6, enji: 0.3, stone: 0.1 }, skinDens: 0.055, hair: { sumi: 1, ai: 0.1 }, hairDens: 0.64,
  cloth: { ai: 0.72, turq: 0.2, sumi: 0.06 }, clothDens: 0.22, motif: { ai: 1, sumi: 0.3 }, obi: { shu: 0.85, enji: 0.35, too: 0.08 }, obiDens: 0.22, sleeveLen: 0.7 };
// the man: about seven heads, hair tied up, a worn grey-blue work kimono (his blue, faded), a brown sash
export const MAN = { H: 500, head: [0.066, 0.074], torso: 0.3, thigh: 0.245, shin: 0.235, upper: 0.175, fore: 0.155, depth: 0.09, foot: { ah: 0.026, heel: 0.03, toe: 0.06 },
  line: { sumi: 1, ai: 0.05, enji: 0.02 }, lineDens: 0.82, hairStyle: 'tied', hem: 1.45, drape: true,
  skin: { too: 0.6, enji: 0.3, stone: 0.12 }, skinDens: 0.07, hair: { sumi: 1, ai: 0.08 }, hairDens: 0.66,
  cloth: { ai: 0.45, stone: 0.5, sumi: 0.08 }, clothDens: 0.2, motif: { ai: 0.8, sumi: 0.3 }, obi: { taisha: 0.8, sumi: 0.3 }, obiDens: 0.26, sleeveLen: 0.8 };

const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const norm = a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; }, perp = a => [-a[1], a[0]];
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

// a smooth 2D displacement field (sum of a few seeded waves), amplitude amp, wavelength lam
function field(seed, lam, amp) {
  const R = rng('dfield', seed), P = Array.from({ length: 12 }, () => R() * 6.2832), K = Array.from({ length: 6 }, () => 0.7 + R() * 0.6);
  return ([x, y]) => [
    amp * (0.65 * Math.sin(x / lam * K[0] + P[0]) * Math.cos(y / lam * K[1] + P[1]) + 0.35 * Math.sin((x + 0.6 * y) / lam * 1.7 * K[2] + P[2])),
    amp * (0.65 * Math.cos(x / lam * K[3] + P[3]) * Math.sin(y / lam * K[4] + P[4]) + 0.35 * Math.sin((0.6 * x - y) / lam * 1.6 * K[5] + P[5]))];
}
// a stroke's weight along its length: swells, then tapers at both ends (exits longer than entries); a little living noise
function pressure(R, blunt = false) {
  const a = blunt ? 0.001 : 0.08 + R() * 0.12, b = 0.15 + R() * 0.2, g = 0.6 + R() * 0.2, k = 0.15 + R() * 0.1, ph = R() * 20;
  return s => Math.pow(Math.min(1, s / a), g) * Math.pow(Math.min(1, (1 - s) / b), g) * (1 + k * (Math.sin(s * 9 + ph) * 0.6 + Math.sin(s * 23 + ph * 2) * 0.4));
}
// break an open polyline into pieces: a few lifts (gaps of 4–12% of its length), preferring the top side; sometimes trimmed at the ends
function broken(pts, R, { lifts = 1, minLen = 45 } = {}) {
  const P = catmull(pts, 3, false), Ls = arcLengths(P), T = Ls[Ls.length - 1];
  if (T < minLen || lifts <= 0) return [P];
  const cuts = [];
  for (let g = 0; g < lifts; g++) {
    let best = null;
    for (let c = 0; c < 3; c++) { const s = 0.15 + R() * 0.7, i = Ls.findIndex(l => l >= s * T), y = P[Math.max(0, i)][1]; if (!best || y < best.y) best = { s, y }; }
    const w = 0.04 + R() * 0.08; cuts.push([best.s - w / 2, best.s + w / 2]);
  }
  cuts.sort((a, b) => a[0] - b[0]);
  let s0 = R() < 0.3 ? R() * 0.08 : 0; const out = [];
  const piece = (a, b) => { const q = P.filter((_, i) => Ls[i] / T >= a && Ls[i] / T <= b); if (q.length > 1) out.push(q); };
  for (const [a, b] of cuts) { if (a > s0) piece(s0, a); s0 = Math.max(s0, b); }
  piece(s0, R() < 0.3 ? 1 - R() * 0.08 : 1);
  return out;
}
// follow-through: a point that follows fn(t) through a damped spring (lag, a little overshoot), as a weighted look back in time
const SPRING = (() => { const z = 0.55, w = 2 * Math.PI * 1.7, wd = w * Math.sqrt(1 - z * z), n = 18, dt = 0.045, ws = [];
  for (let k = 0; k < n; k++) { const tau = k * dt; ws.push(Math.max(0, Math.exp(-z * w * tau) * Math.sin(wd * tau + 0.35))); }
  const s = ws.reduce((a, b) => a + b, 0); return { ws: ws.map(v => v / s), dt }; })();
const follow = (fn, t) => SPRING.ws.reduce((acc, w, k) => { const p = fn(Math.max(0, t - k * SPRING.dt)); return [acc[0] + w * p[0], acc[1] + w * p[1]]; }, [0, 0]);
const TAU_BAR = SPRING.ws.reduce((a, w, k) => a + w * k * SPRING.dt, 0);          // the spring's mean delay

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth01 = x => { x = clamp01(x); return x * x * (3 - 2 * x); };

export class DrawnHuman {
  constructor(film, spec = CHILD, seed = 1, { M = 2 } = {}) {
    this.film = film; this.s = spec; this.seed = seed; this.M = M;
    const H = spec.H;
    this.len = { torso: spec.torso * H, thigh: spec.thigh * H, shin: spec.shin * H, upper: spec.upper * H, fore: spec.fore * H };
    this.ah = spec.foot.ah * H; this.heelL = spec.foot.heel * H; this.toeL = spec.foot.toe * H;
    this.hipH = this.ah + (this.len.thigh + this.len.shin) * 0.996;
    this.shot = { line: field(seed * 31 + 1, 70, 1.6), fill: field(seed * 31 + 2, 110, 1.4) };       // this shot's fixed mismatch
  }
  // the sheet the line is drawn on: half resolution, its own paper (one per film, shared by every drawn character: each drawing
  // clears it, inks and lays it down before the next)
  sheet(S) {
    const f = this.film, M = this.M, key = 'drawnSheet' + M;
    if (!f[key]) f[key] = new Surface(f.G, Math.round(f.W / M), Math.round(f.H / M), [S.xf[0] / M, S.xf[1] / M, S.xf[2] / M], { paperSeed: 71 });
    const L = (this.low = f[key]); L.setXf([S.xf[0] / M, S.xf[1] / M, S.xf[2] / M]); L.paperSeed = 71 + 13 * (f.hand || 0); L.bakePaper(); L.clearCanvas();
    return L;
  }
  joints(P) {
    const { torso, thigh, shin, upper, fore } = this.len, f = Math.sign(P.f) || 1;
    const Hp = [P.x, P.y - (P.hipH ?? this.hipH) + (P.hipDrop || 0)], lean = P.lean || 0, up = [Math.sin(lean) * f, -Math.cos(lean)];
    const ts = P.stretch ?? 1, N = add(Hp, mul(up, torso * ts)), Sh = add(Hp, mul(up, torso * 0.86 * ts));
    const leg = (A, p) => { const { K } = Puppet.ik(Hp, A, thigh, shin, f); return { K, F: A, p }; };
    const arm = ([as, ae]) => { const d1 = [Math.sin(as) * f, Math.cos(as)], E = add(Sh, mul(d1, upper)), d2 = [Math.sin(as + ae) * f, Math.cos(as + ae)]; return { E, W: add(E, mul(d2, fore)), d1, d2 }; };
    const aN = P.nearAnkle ?? add(P.footF, [0, -this.ah]), aF = P.farAnkle ?? add(P.footB, [0, -this.ah]);
    return { f, fs: P.f, Hp, up, N, Sh, lean, head: P.head || 0, lf: leg(aN, P.nearPitch ?? 0), lb: leg(aF, P.farPitch ?? 0),
      af: arm(P.nearArm ?? P.armF), ab: arm(P.farArm ?? P.armB) };
  }

  // where the shoulder is in a pose (for reaching: see armIK in motion.js); where the head is (its centre and radii)
  shoulder(P) { return this.joints(P).Sh; }
  headAt(P) { const J = this.joints(P), H = this.s.H, ry = this.s.head[1] * H, ha = (0.55 * J.lean + J.head) * J.f;
    return { C: add(J.N, [Math.sin(ha) * ry * 1.02, -Math.cos(ha) * ry * 1.02]), rx: this.s.head[0] * H, ry }; }
  // set an arm ('near' | 'far') of pose P so the hand reaches target
  reach(P, which, target, armIK, slack = 0.97) { P[which + 'Arm'] = armIK(this.shoulder(P), target, this.len.upper, this.len.fore, Math.sign(P.f) || 1, slack); return P; }

  // one drawing. poseAt(t): the pose at any time (for follow-through); td: this drawing's time; d: the drawing's number;
  // emo: { open, happy, lookX, brow, mouth, boil (px of line boil: 0.5 calm … 3 turmoil) }
  draw(S, poseAt, td, d, emo = {}) {
    const s = this.s, H = s.H, P = poseAt(td), R = rng('drawnv2', this.seed * 100003 + d);
    // squash and stretch: the trunk lengthens a little as the body rises and settles a little as it comes down onto a foot
    { const Pm = poseAt(Math.max(0, td - 0.05)), vy = ((P.hipH ?? this.hipH) - (Pm.hipH ?? this.hipH)) / 0.05;
      P.stretch = (P.stretch ?? 1) * (1 + Math.max(-0.045, Math.min(0.045, vy / (5.5 * H)))); }
    const J = this.joints(P), f = J.f, fs = J.fs, RV = rng('drawnvar', this.seed * 131), vw = () => 0.94 + 0.12 * RV();
    const boil = emo.boil ?? 0.7, bl = field(this.seed * 977 + d, 60, boil), bf = field(this.seed * 991 + d, 90, boil * 0.4);
    const toBody = p => sub(p, J.Hp);
    const sqx = P.squashX ?? 1, sq = p => (sqx === 1 ? p : [J.Hp[0] + (p[0] - J.Hp[0]) * sqx, p[1]]);
    const dispL = p => { p = sq(p); const a = this.shot.line(toBody(p)), b = bl(p); return [p[0] + a[0] + b[0], p[1] + a[1] + b[1]]; };
    const dispF = p => { p = sq(p); const a = this.shot.fill(toBody(p)), b = bf(p); return [p[0] + a[0] + b[0], p[1] + a[1] + b[1]]; };
    const mk = () => ({ lines: [], seconds: [], pupils: [], fills: { skin: [], cloth: [], clothB: [], motif: [], obi: [], hair: [], blush: [], hat: [] }, cover: [] });
    const layers = { far: mk(), mid: mk(), near: mk() }, shadow = [];
    let cur = layers.far, lines = cur.lines, seconds = cur.seconds, pupils = cur.pupils, fills = cur.fills;
    const use = k => { cur = layers[k]; lines = cur.lines; seconds = cur.seconds; pupils = cur.pupils; fills = cur.fills; };
    // a line from an ideal path: displaced by the line field, broken into pieces, each with its own pressure; some get a second pass
    const L = (pts, w, { lifts = 1, blunt = false, second = 0.12 } = {}) => {
      for (const piece of broken(pts, R, { lifts })) {
        const q = piece.map(dispL), st = { pts: q, w, pressure: pressure(R, blunt && R() < 0.8), seed: this.seed * 1000 + lines.length, start: 'blunt', end: 'blunt', dry: 0.4, wobble: 0 };
        lines.push(st);
        if (R() < second && q.length > 6) { const o = [(R() - 0.5) * 2.5, (R() - 0.5) * 2.5], a = Math.floor(q.length * R() * 0.2), b = q.length - Math.floor(q.length * R() * 0.2);
          seconds.push({ ...st, pts: q.slice(a, b).map(p => add(p, o)), w: w * 0.8, seed: st.seed + 500 }); }
      }
    };
    const F = (k, poly) => { const q = poly.map(dispF); fills[k].push(q); cur.cover.push(q); };

    // ---- the head: x forward (the facing side), y down; hair a big dark mass over the crown and back ----
    // the head is an ellipsoid on the neck: it turns (yaw), nods (pitch) and tilts (roll), and the face, hair and ears live on it
    const [rx, ry] = s.head.map(v => v * H), ha = (0.55 * J.lean + J.head) * f;
    const C = add(J.N, [Math.sin(ha) * ry * 1.02, -Math.cos(ha) * ry * 1.02]);
    const yaw = P.headYaw ?? fs * 1.13, pit = P.headPitch ?? 0, cyw = Math.cos(yaw), syw = Math.sin(yaw), cb = Math.cos(pit), sb = Math.sin(pit);
    const cr = Math.cos(ha), sr = Math.sin(ha);
    const toScr = (X, Y) => [C[0] + X * cr - Y * sr, C[1] + X * sr + Y * cr];
    const proj = (lam, mu, r = 1) => {                       // lam: around from the face centre, mu: up from the eyes' level
      const xl = Math.sin(lam) * Math.cos(mu), yl = Math.sin(mu), zl = Math.cos(lam) * Math.cos(mu);
      const y1 = yl * cb - zl * sb, z1 = yl * sb + zl * cb, x = xl * cyw + z1 * syw, z = -xl * syw + z1 * cyw;
      return { p: toScr(x * rx * r, -y1 * ry * r), z };
    };
    const P3 = (lam, mu, r) => proj(lam, mu, r).p;
    const sil = (th, r = 1) => toScr(Math.cos(th) * rx * r, Math.sin(th) * ry * r);            // the head's outline, at screen angle th
    const angOf = p => { const d = sub(p, C), X = d[0] * cr + d[1] * sr, Y = -d[0] * sr + d[1] * cr; return Math.atan2(Y / ry, X / rx); };
    // the bowl of hair: the hairline runs low over the brow, above the ears, down to the nape
    const bald = s.hairStyle === 'bald';
    const HS = { bowl: [0.3, -0.12, -0.9], short: [0.55, 0.1, -0.55], tied: [0.62, 0.18, -0.35], long: [0.4, -0.02, -0.95], bald: [0.62, 0.18, -0.35] }[s.hairStyle || 'bowl'];
    const hairMu = lam => { const a = Math.abs(lam); return a <= Math.PI / 2 ? lerp(HS[0], HS[1], smooth01(a / (Math.PI / 2))) : lerp(HS[1], HS[2], smooth01((a - Math.PI / 2) / (Math.PI / 2))); };
    const hl = []; for (let k = -48; k < 48; k++) { const lam = k / 48 * Math.PI; hl.push({ lam, ...proj(lam, hairMu(lam)) }); }
    let run = [];
    { const vis = hl.map(h => h.z > 0.02), n = hl.length; let best = null;
      for (let i = 0; i < n; i++) if (vis[i] && !vis[(i - 1 + n) % n]) { let j = i, len = 0; while (vis[j % n] && len < n) { j++; len++; } if (!best || len > best.len) best = { i, len }; }
      if (best) for (let k = 0; k < best.len; k++) run.push(hl[(best.i + k) % n]); }
    const thBack = angOf(P3(Math.PI, 0.45)), arcBetween = (a, b, through, r, n = 14) => {            // the arc from a to b that passes 'through'
      const norm2 = x => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), d1 = norm2(b - a), dt = norm2(through - a);
      const dir = dt < d1 ? 1 : -1, span = dir > 0 ? d1 : 2 * Math.PI - d1;
      return Array.from({ length: n + 1 }, (_, k) => sil(a + dir * span * k / n, r));
    };
    let hairPoly, hairEdge = [], jawArc = [], thA = 0, thB = 0;
    if (run.length >= 2) {
      const A0 = run[0].p, B0 = run[run.length - 1].p; thA = angOf(A0); thB = angOf(B0);
      const cap = arcBetween(thB, thA, thBack, 1.1, 18);
      hairPoly = [...run.map(h => h.p), ...cap]; hairEdge = run.map(h => h.p);
      const other = thBack + Math.PI;
      jawArc = arcBetween(thA, thB, other, 1.0, 16);
    } else hairPoly = Array.from({ length: 24 }, (_, k) => sil(k / 24 * 2 * Math.PI, 1.1));
    if (bald) jawArc = Array.from({ length: 21 }, (_, k) => sil(-0.15 * Math.PI + k / 20 * 1.3 * Math.PI));      // a shaven head: the whole outline but its top
    // ---- body frame ----
    const bk = mul(norm(perp(J.up)), -f), depth = H * s.depth;                    // bk: toward his back
    const at = (u, v) => add(add(J.Hp, mul(J.up, u * this.len.torso)), mul(bk, v * depth));     // a point in the torso's frame
    // the hem hangs from the waist and follows the knees late; the sleeves' bottoms follow the arms late (damped spring)
    // cloth follows the body through the spring, relative to the hips (a steady pace leaves it hanging), plus its inertia (it swings
    // on starts, stops and turns) and a little air drag; the joints at each looked-back time are shared by every follower
    const QS = SPRING.ws.map((_, k) => this.joints(poseAt(Math.max(0, td - k * SPRING.dt))));
    const Hp1 = this.joints(poseAt(Math.max(0, td - 0.02))).Hp, vel = [(J.Hp[0] - Hp1[0]) / 0.02, (J.Hp[1] - Hp1[1]) / 0.02];
    const lagHp = SPRING.ws.reduce((a, w, k) => [a[0] + w * QS[k].Hp[0], a[1] + w * QS[k].Hp[1]], [0, 0]);
    const inertia = [clamp(lagHp[0] - (J.Hp[0] - vel[0] * TAU_BAR), -0.05 * H, 0.05 * H), clamp(lagHp[1] - (J.Hp[1] - vel[1] * TAU_BAR), -0.03 * H, 0.03 * H)];
    const followBody = fn => { const r = SPRING.ws.reduce((a, w, k) => { const p = sub(fn(QS[k]), QS[k].Hp); return [a[0] + w * p[0], a[1] + w * p[1]]; }, [0, 0]);
      return [J.Hp[0] + r[0] + inertia[0] - vel[0] * 0.012, J.Hp[1] + r[1] + inertia[1] * 0.5]; };
    const hk = s.hem ?? 0.6, hem = followBody(Q => [lerp(Q.Hp[0], (Q.lf.K[0] + Q.lb.K[0]) / 2, hk), lerp(Q.Hp[1], (Q.lf.K[1] + Q.lb.K[1]) / 2, hk * 0.92)]);
    let hemB = add(hem, [-f * depth * 1.3, 0]), hemF = add(hem, [f * depth * 1.2, 3]);
    if (s.drape) {                                       // a long kimono drapes over a knee that juts out (kneeling, a long stride), and
      const kF = f * J.lf.K[0] > f * J.lb.K[0] ? J.lf.K : J.lb.K, kB = kF === J.lf.K ? J.lb.K : J.lf.K, gnd = Math.max(J.lf.F[1], J.lb.F[1]) - H * 0.012;
      const out = (h, k, sg) => [sg * f > 0 ? (f > 0 ? Math.max(h[0], k[0] + H * 0.02) : Math.min(h[0], k[0] - H * 0.02)) : (f > 0 ? Math.min(h[0], k[0] - H * 0.02) : Math.max(h[0], k[0] + H * 0.02)), Math.min(h[1], gnd)];
      hemF = out(hemF, kF, 1); hemB = out(hemB, kB, -1);          // never hangs below the ground
    }
    const neckB = at(1.0, 0.55), neckF = at(1.0, -0.35), waistB = at(0.28, 0.85), waistF = at(0.28, -0.7);
    const backLine = [neckB, at(0.62, 0.72), waistB, hemB], frontLine = [neckF, at(0.62, -0.62), waistF, hemF];
    const hemLine = [hemB, add(mix(hemB, hemF, 0.5), [0, 4]), hemF];
    const sleeve = (key, A) => {
      const w = mix(A.E, A.W, s.sleeveLen ?? 0.72), top = at(0.9, 0.1);
      const hang = followBody(Q => add(mix(Q[key].E, Q[key].W, 0.2), [0, H * 0.11])), hang2 = followBody(Q => add(mix(Q.Sh, Q[key].E, 0.55), [0, H * 0.075]));
      return { top: [top, A.E, w], cuff: [w, add(w, [0, H * 0.036])], bottom: [add(w, [0, H * 0.036]), hang, hang2, add(J.Sh, [0, H * 0.06])],
        poly: [top, A.E, w, add(w, [0, H * 0.036]), hang, hang2, add(J.Sh, [0, H * 0.06])] };
    };
    const slB = sleeve('ab', J.ab), slF = sleeve('af', J.af);
    const leg = lg => {
      const k = lg.K, A = lg.F, st = mix(J.Hp, k, 0.6), nT = perp(norm(sub(k, st))), nS = perp(norm(sub(A, k))), nK = norm(add(nT, nS));
      const wT = H * 0.03 * vw(), wK = H * 0.026 * vw(), wA = H * 0.018 * vw(), ah = this.ah;              // (every drawing a little different)
      const front = [add(st, mul(nT, -wT * f)), add(k, mul(nK, -wK * f)), add(mix(k, A, 0.6), mul(nS, -wA * 1.1 * f)), add(A, mul(nS, -wA * 0.85 * f))];
      const back = [add(st, mul(nT, wT * f)), add(k, mul(nK, wK * f)), add(mix(k, A, 0.65), mul(nS, wA * 1.15 * f)), add(A, mul(nS, wA * 0.9 * f))];
      // the foot at its pitch: a straw sandal's sole from heel to toe, the top of the foot from the ankle down to the toes
      const p = lg.p, u = [f * Math.cos(p), -Math.sin(p)], n = [f * Math.sin(p), Math.cos(p)];
      const heel = add(add(A, mul(n, ah)), mul(u, -this.heelL)), toe = add(add(A, mul(n, ah)), mul(u, this.toeL));
      const instep = [add(A, mul(u, wA * 0.7)), add(add(A, mul(n, ah * 0.35)), mul(u, this.toeL * 0.6)), add(toe, mul(n, -ah * 0.3))];
      return { front, back, sole: [heel, mix(heel, toe, 0.5), toe], instep, heelUp: [add(A, mul(u, -wA * 0.9)), add(heel, mul(n, -ah * 0.4))],
        poly: [...front, ...back.slice().reverse()], footPoly: [add(A, mul(u, -wA * 0.9)), add(A, mul(u, wA * 0.8)), ...instep.slice(1), toe, heel] };
    };
    const lgB = leg(J.lb), lgF = leg(J.lf);

    // ---- fills (their own tracing: the paint lines) ----
    const handPoly = A => { const c0 = mix(A.E, A.W, 0.72), n = perp(A.d2), w = A.W;
      return [add(c0, mul(n, H * 0.013)), add(w, mul(n, H * 0.018)), add(w, mul(A.d2, H * 0.038)), add(w, mul(n, -H * 0.017)), add(c0, mul(n, -H * 0.013))]; };
    use('far'); F('skin', lgB.poly); F('skin', lgB.footPoly); F('clothB', slB.poly); F('skin', handPoly(J.ab));
    use('mid'); F('skin', lgF.poly); F('skin', lgF.footPoly); F('skin', [at(1.0, 0.3), at(1.14, 0.25), at(1.14, -0.2), at(1.0, -0.25)]);     // the neck
    F('cloth', [...backLine, hemLine[1], ...frontLine.slice().reverse()]);
    // the sash: a band round the waist, its edges curving with the body, a small soft knot at the back
    const obiEdge = (u, k0) => Array.from({ length: 9 }, (_, k) => { const v = lerp(0.84, -0.72, k / 8); return at(u - k0 * Math.sin(Math.PI * k / 8), v); });
    const obiTop = obiEdge(0.345, 0.04), obiBot = obiEdge(0.2, 0.025);
    F('obi', [...obiTop, ...obiBot.slice().reverse()]);
    F('obi', [at(0.36, 0.8), at(0.42, 0.98), at(0.3, 1.1), at(0.17, 0.98), at(0.2, 0.8)]);
    use('near'); F('skin', Array.from({ length: 28 }, (_, k) => sil(k / 28 * 2 * Math.PI)));
    // the ear on the side we can see
    const earSide = syw > 0 ? -1 : 1, ear = proj(earSide * 1.62, -0.22), earOn = ear.z > 0.08;
    if (earOn) F('skin', [P3(earSide * 1.62, -0.02), P3(earSide * 1.78, -0.12), P3(earSide * 1.8, -0.3), P3(earSide * 1.62, -0.42)]);
    // long hair hangs down the back over the kimono, and swings a little behind the body
    if (s.hairStyle === 'long') { use('mid');
      const hb = sil(thBack, 1.02), tipK = followBody(Q => add(add(Q.Hp, mul(Q.up, this.len.torso * 0.5)), mul(norm(perp(Q.up)), -Q.f * depth * 1.05)));
      const top = P3(Math.PI * 0.62, 0.5, 1.05), mid1 = mix(hb, tipK, 0.45), wd = mul(norm(perp(sub(tipK, hb))), rx * 0.45);
      F('hair', [top, hb, add(mid1, wd), add(tipK, mul(wd, 0.6)), tipK, sub(add(tipK, mul(wd, -0.2)), [0, 0]), sub(mid1, mul(wd, 0.8)), P3(Math.PI * 0.85, -0.2, 1.0)]);
      use('near'); }
    if (!bald) F('hair', hairPoly); F('cloth', slF.poly); F('skin', handPoly(J.af));
    const crownLight = (() => { const c = dispF(P3(-0.35 * Math.sign(syw || 1), 1.0)); return ellipse(c[0], c[1], rx * 0.36, ry * 0.09, 14); })();
    for (const side of [-1, 1]) { const q = proj(side * 0.62, -0.4); if (q.z > 0.15) fills.blush.push(ellipse(...q.p, rx * 0.2 * (0.45 + 0.55 * q.z), ry * 0.12, 14)); }
    // the kimono's pattern: small dots of deeper blue in the cloth's own space (no outline), drawn anew each drawing
    const clothPoly = [...backLine, hemLine[1], ...frontLine.slice().reverse()];
    const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
    for (const [u, v] of [[0.85, -0.1], [0.7, 0.45], [0.55, -0.35], [0.45, 0.25], [0.12, 0.55], [0.05, -0.25], [-0.12, 0.2]]) {
      const p = u > 0 ? at(u, v) : add(mix(J.Hp, hem, -u * 3), mul(bk, v * depth));
      if (!inside(p, clothPoly) || (u > 0.17 && u < 0.38)) continue;                  // (never off the cloth, never on the sash)
      layers.mid.fills.motif.push(ellipse(p[0] + (R() - 0.5) * 1.5, p[1] + (R() - 0.5) * 1.5, 3.2, 3.2, 10));
    }
    shadow.push(ellipse((J.lf.F[0] + J.lb.F[0]) / 2, P.y + 2, H * 0.14, H * 0.018, 20));
    // smears, as painted animation makes them: a limb that moved fast since the last drawing drags a thin streak of its paint across
    // the space it swept (the forearms and the shins)
    const Jp = this.joints(poseAt(Math.max(0, td - 1 / 12))), smear = [];
    const sweep = (a0, a1, b0, b1, k, key) => { const dm = Math.max(Math.hypot(b0[0] - a0[0], b0[1] - a0[1]), Math.hypot(b1[0] - a1[0], b1[1] - a1[1]));
      if (dm > H * 0.07) smear.push({ poly: [a0, a1, b1, b0].map(dispF), a: Math.min(1, (dm - H * 0.07) / (H * 0.2)), key, k }); };
    sweep(Jp.af.E, Jp.af.W, J.af.E, J.af.W, 'near', 'cloth'); sweep(Jp.ab.E, Jp.ab.W, J.ab.E, J.ab.W, 'far', 'cloth');
    sweep(Jp.lf.K, Jp.lf.F, J.lf.K, J.lf.F, 'mid', 'skin'); sweep(Jp.lb.K, Jp.lb.F, J.lb.K, J.lb.F, 'far', 'skin');

    // ---- lines, far to near. Weights (half-widths): interior 0.6–0.9, contours 1.1–1.5, undersides and overlaps 1.8–2.4 ----
    use('far');
    L(lgB.front, 1.1); L(lgB.back, 1.0, { lifts: 0 }); L(lgB.sole, 1.8, { lifts: 0, blunt: true }); L(lgB.instep, 0.8, { lifts: 0 }); L(lgB.heelUp, 0.8, { lifts: 0 });
    L(slB.top, 1.1, { lifts: 0 }); L(slB.bottom, 1.8, { lifts: 1 });
    { const A = J.ab, w = A.W, dn = A.d2, n = perp(dn); L([add(w, mul(n, H * 0.017)), add(add(w, mul(dn, H * 0.03)), mul(n, H * 0.013)), add(w, mul(dn, H * 0.039)), add(w, mul(n, -H * 0.015))], 1.0, { lifts: 0 }); }
    use('mid');
    L(backLine, 1.4, { lifts: 1 }); L(frontLine.slice(1), 1.25, { lifts: 1 });
    L(hemLine, 2.0, { lifts: 0, blunt: true });
    L([neckF, at(0.62, -0.05), at(0.32, 0.35)], 0.8, { lifts: 0 });                                      // the collar crossing over
    L(obiTop, 0.5, { lifts: 1 }); L(obiBot, 0.65, { lifts: 1 });
    L(lgF.front, 1.25); L(lgF.back, 1.1, { lifts: 0 }); L(lgF.sole, 2.0, { lifts: 0, blunt: true }); L(lgF.instep, 0.9, { lifts: 0 }); L(lgF.heelUp, 0.9, { lifts: 0 });
    use('near');
    // head: the jaw and chin (heavy underneath), the back of the head below the hair, an ear; the near cheek and temple are left open
    // the cheek and jaw along the outline below the hair, heavier underneath; the neck; the ear
    if (jawArc.length > 3) { const k = Math.floor(jawArc.length * 0.55); L(jawArc.slice(0, k + 1), 1.35, { lifts: 0 }); L(jawArc.slice(k), 1.6, { lifts: 0 });
      // the neck: from the outline where the neck meets it (points on the jaw, never inside the face) down to the collar
      const low = jawArc.reduce((b, q) => (q[1] > b[1] ? q : b), jawArc[0]);
      const onJaw = x => jawArc.reduce((b, q) => (q[1] > C[1] + ry * 0.3 && Math.abs(q[0] - x) < Math.abs(b[0] - x) ? q : b), low);
      const jb = onJaw(neckB[0]), jf = onJaw(neckF[0]);
      if (Math.hypot(...sub(jb, neckB)) < ry * 1.1) L([jb, neckB], 0.9, { lifts: 0 });
      if (Math.hypot(...sub(jf, neckF)) < ry * 1.1) L([jf, neckF], 0.8, { lifts: 0 }); }
    if (earOn) L([P3(earSide * 1.6, -0.04), P3(earSide * 1.78, -0.14), P3(earSide * 1.76, -0.32), P3(earSide * 1.6, -0.4)], 0.8, { lifts: 0 });
    // hair: the outer edge in two strokes, the fringe edge heavy underneath, a few strands, a tuft that springs
    if (bald) L(Array.from({ length: 13 }, (_, k) => sil(1.15 * Math.PI + k / 12 * 0.7 * Math.PI)), 0.8, { lifts: 1 });
    if (!bald) { const cap = hairPoly.slice(hairEdge.length), k = Math.floor(cap.length * 0.5);
      if (cap.length > 3) { L(cap.slice(0, k + 1), 0.95, { lifts: 1 }); L(cap.slice(k), 1.15, { lifts: 1 }); }
      if (hairEdge.length > 2) L(hairEdge, 1.3, { lifts: 1, blunt: true });
      for (const [l0, l1] of [[0.2, -0.3], [-0.5, -0.9]]) { const a = proj(l0, 1.1), b = proj(l1, hairMu(l1) + 0.1); if (a.z > -0.3 && b.z > 0.05) L([a.p, P3((l0 + l1) / 2, 0.6), b.p], 0.5, { lifts: 0 }); } }
    const tuftK = { bowl: 0.45, short: 0, tied: 0 }[s.hairStyle || 'bowl'];
    if (tuftK > 0) { const tuft = followBody(Q => add(Q.N, [0, -ry * 2.3])), tuftBase = P3(-0.25 * Math.sign(syw || 1), 1.25);
      const tv = sub(tuft, tuftBase), tl = Math.hypot(...tv), tip = add(tuftBase, mul(tv, Math.min(1, ry * tuftK / Math.max(1, tl))));
      L([tuftBase, mix(tuftBase, tip, 0.5), tip], 1.3, { lifts: 0 }); }
    if (s.hairStyle === 'tied') {                                                   // the topknot, up at the crown's back
      const b = P3(Math.PI * 0.82, 0.88, 1.1), q = proj(Math.PI * 0.82, 0.88, 1.1), bw = rx * 0.34, bh = ry * 0.26;
      const knot = Array.from({ length: 16 }, (_, k) => { const a = k / 16 * 2 * Math.PI; return add(b, [Math.cos(a) * bw, Math.sin(a) * bh - bh * 0.5]); });
      F('hair', knot); L([...knot.slice(9), knot[0], knot[1], knot[2]], 1.3, { lifts: 0 }); L([knot[3], knot[6]], 0.9, { lifts: 0 }); }
    // a wide straw hat (kasa): a shallow cone over the head, its brim wide; ties down to the chin
    if (s.hat === 'kasa') { const ap = toScr(0, -ry * 1.85), bl = toScr(-rx * 2.5, -ry * 0.62), br = toScr(rx * 2.5, -ry * 0.62), bm = toScr(0, -ry * 0.42);
      const hat = [bl, mix(bl, ap, 0.5), ap, mix(br, ap, 0.5), br, mix(br, bm, 0.5), bm, mix(bl, bm, 0.5)];
      F('hat', hat); L([bl, ap, br], 1.0, { lifts: 1 }); L([bl, bm, br], 1.5, { lifts: 0 });
      for (const u of [0.3, 0.65]) { L([ap, mix(bl, br, u)], 0.45, { lifts: 0 }); }
      L([mix(bl, bm, 0.7), P3(-0.55, -0.75)], 0.45, { lifts: 0 }); }
    if (s.flower) { const c = P3(-0.95 * Math.sign(syw || 1), 0.62, 1.05);
      fills.flower = (fills.flower || []).concat([0, 1, 2, 3, 4].map(k => { const a = k / 5 * 6.2832; return ellipse(c[0] + Math.cos(a) * rx * 0.13, c[1] + Math.sin(a) * rx * 0.13, rx * 0.11, rx * 0.11, 8); })); }
    if (s.prop === 'cane' || s.prop === 'staff') { const h = J.af.W, top = s.prop === 'staff' ? add(h, [0, -H * 0.22]) : add(h, [0, -H * 0.02]);
      L([top, [h[0] + f * H * 0.03, P.y + (s.prop === 'staff' ? 0 : 0)]], s.prop === 'staff' ? 1.6 : 1.4, { lifts: 0, blunt: true }); }
    // the near sleeve over the body; the hands out of the sleeves
    L(slF.top, 1.3, { lifts: 1 }); L(slF.bottom, 2.0, { lifts: 1 }); L(slF.cuff, 1.0, { lifts: 0 });
    { const A = J.af, w = A.W, dn = A.d2, n = perp(dn), c0 = mix(A.E, A.W, 0.72);
      L([add(c0, mul(n, H * 0.013)), add(w, mul(n, H * 0.012))], 0.8, { lifts: 0 });
      L([add(w, mul(n, H * 0.017)), add(add(w, mul(dn, H * 0.03)), mul(n, H * 0.013)), add(w, mul(dn, H * 0.039)), add(w, mul(n, -H * 0.015))], 1.1, { lifts: 0 }); }
    // the face: two dark ovals (no whites), small brows, one mouth stroke; closed and happy eyes are single strokes
    const gz = P.gaze || [0, 0], eo = emo.open ?? P.open ?? 1;
    for (const side of [-1, 1]) {
      const le = side * 0.47, me = -0.1, q = proj(le, me);
      if (q.z < 0.1) continue;
      const lp = le + clamp(gz[0], -0.6, 0.6) * 0.3, mp = me + clamp(gz[1], -0.5, 0.5) * 0.25;
      if (emo.happy) L([P3(le - 0.2, me - 0.02), P3(le, me + 0.1), P3(le + 0.2, me - 0.02)], 1.1, { lifts: 0 });
      else if (eo < 0.5) L([P3(le - 0.19, me), P3(le, me - 0.05), P3(le + 0.19, me)], 1.0, { lifts: 0 });
      else pupils.push({ pts: [P3(lp, mp + 0.085 * eo), P3(lp, mp - 0.085)].map(dispL), w: rx * 0.075 * (0.55 + 0.45 * q.z), seed: this.seed * 1000 + 900 + side * 10, start: 'blunt', end: 'blunt', dry: 0, wobble: 0 });
      const br = (emo.brow || 0), inner = le - side * 0.17, outer = le + side * 0.17;
      L([P3(inner, 0.26 + 0.1 * br), P3(outer, 0.28 - 0.02 * br)], 0.7, { lifts: 0 });
    }
    const mo = emo.mouth || 0, mq = proj(0, -0.66), mOpen = emo.mouthOpen || 0;
    if (mq.z > 0.05) {
      if (mOpen > 0.08) {                                                         // open (a laugh, a gasp): the lips' line, and the dark inside
        const w0 = 0.14 + 0.04 * mOpen, top = [P3(-w0, -0.62), P3(0, -0.63 - mo * 0.05), P3(w0, -0.62)], bot = [P3(w0 * 0.8, -0.66), P3(0, -0.66 - 0.2 * mOpen - mo * 0.06), P3(-w0 * 0.8, -0.66)];
        const inside = [...top, ...bot].map(dispF); cur.fills.mouth = (cur.fills.mouth || []).concat([inside]);
        L(top, 0.8, { lifts: 0 }); L([top[2], ...bot, top[0]], 0.9, { lifts: 0 });
      } else L([P3(-0.16, -0.63), P3(0, -0.67 - mo * 0.12), P3(0.16, -0.63)], 0.8, { lifts: 0 });
    }
    // tears: a bead on the lower lid and a thin wet track down the cheek, catching the light
    const tears = emo.tears || 0;
    if (tears > 0.05) for (const side of [-1, 1]) { const q = proj(side * 0.5, -0.3); if (q.z < 0.2) continue;
      const tr = [P3(side * 0.47, -0.2), P3(side * 0.5, -0.35 - 0.15 * tears), P3(side * 0.52, -0.5 - 0.25 * tears)].map(dispF), wt = rx * 0.022;
      const band = [...tr.map(p => [p[0] - wt, p[1]]), ...tr.slice().reverse().map(p => [p[0] + wt, p[1]])];
      cur.fills.tear = (cur.fills.tear || []).concat([band, ellipse(tr[2][0], tr[2][1], rx * 0.045, ry * 0.06 * (0.6 + 0.4 * tears), 10)]); }

    // ---- lay it down, far to near. Each layer first covers what is behind it (the painting behind him, and his own farther parts, both
    // paint and line), then gets its pale, flat paint, then its line on the small sheet
    // every drawing is painted anew: the washes' own texture changes, and no two mixes are quite the same (hue and strength drift a little)
    let W = (polys, mix, dens, k, o = {}) => polys.length && S.wash({ polys }, { mix, dens, soft: 1.8, edge: [1.4, 0.6, 0.25],
      edgeScale: [40, 10, 3], rim: 0.06, rimW: 1.0, mottle: 0.12, mottleScale: 70, pool: 0, gran: 0, tide: 0, seed: this.seed * 10 + k + (d % 997) * 37, ...o });
    const AL = emo.alpha ?? 1;                                                                        // < 1: a faint, see-through figure
    if (AL < 1) { const W0 = W; W = (polys, mix, dens, k, o) => W0(polys, mix, dens * AL, k, o); }
    W(shadow, { ai: 0.5, sumi: 0.2 }, 0.05, 0, { soft: 6 });
    smear.forEach((m, i) => W([m.poly], m.key === 'skin' ? s.skin : s.cloth, (m.key === 'skin' ? s.skinDens : s.clothDens) * 0.55 * m.a, 90 + i, { soft: 2.6, mottle: 0.45, edge: [1.6, 0.8, 0.3] }));
    const low = this.sheet(S);
    const ink = (list, dens, k) => list.length && low.ink(list, { mix: s.line, dens: dens * AL, bleed: 0.25, bleedW: 0.8, rough: 0.55, bristles: 3, kasure: 0.6, core: 0.2, striate: 0.2, pool: 0.08, seed: this.seed + k + (d % 7) });
    ['far', 'mid', 'near'].forEach((name, li) => {
      const Ly = layers[name], fl = Ly.fills;
      // (a faint figure is painted lightly on clean paper, not see-through: what is behind it is covered at full strength early)
      if (Ly.cover.length) { S.knockout(Ly.cover, { soft: 1.2, thr: 0.45, amt: 0.97 * Math.min(1, AL * 2.2), edge: [1.0, 0.5, 0.2], seed: 60 + li });
        low.knockout(Ly.cover, { soft: 0.8, thr: 0.45, amt: 1, edge: [0.6, 0.3, 0.1], seed: 70 + li }); }
      W(fl.clothB, s.cloth, s.clothDens * 1.18, 1 + li * 10); W(fl.skin, s.skin, s.skinDens, 2 + li * 10); W(fl.cloth, s.cloth, s.clothDens, 3 + li * 10);
      W(fl.motif, s.motif, s.clothDens * 1.3, 4 + li * 10, { soft: 0.8 }); W(fl.obi, s.obi, s.obiDens, 5 + li * 10, { soft: 2.2, edge: [1.8, 0.8, 0.3], mottle: 0.2 });
      W(fl.hair, s.hair, s.hairDens, 6 + li * 10, { soft: 2.2, edge: [2.2, 1.0, 0.35], edgeScale: [18, 6, 2], mottle: 0.22, mottleScale: 24 });
      if (name === 'near' && fl.hair.length) S.knockout([crownLight], { soft: 3.2, thr: 0.4, amt: 0.32 * AL, edge: [0.4, 0.2, 0.1], seed: 80 + li });
      W(fl.blush, { enji: 1, too: 0.1 }, 0.09 * (emo.blush ?? 1), 7 + li * 10, { soft: 3.5, edge: [0.6, 0.3, 0.1] });
      if (fl.hat) W(fl.hat, { too: 0.55, taisha: 0.25, sumi: 0.05 }, 0.3, 11 + li * 10, { soft: 1.6, edge: [1.6, 0.7, 0.3], mottle: 0.3 });
      if (fl.flower) W(fl.flower, s.flower, 0.4, 12 + li * 10, { soft: 0.9, edge: [1.2, 0.5, 0.2] });
      if (fl.mouth) W(fl.mouth, { enji: 0.7, sumi: 0.25 }, 0.3, 8 + li * 10, { soft: 0.9 });
      if (fl.tear) W(fl.tear, { ai: 0.8, turq: 0.5 }, 0.2 * (emo.tears ?? 0), 9 + li * 10, { soft: 0.9, rim: 0.8, rimW: 0.8 });
      ink(Ly.lines, s.lineDens, li * 3); ink(Ly.seconds, s.lineDens * 0.55, 20 + li * 3); ink(Ly.pupils, s.lineDens * 1.55, 40 + li * 3);
    });
    this.film.comp.blit(low, S, 1);
    this.hands = { near: sq(J.af.W), far: sq(J.ab.W), nearDir: J.af.d2, farDir: J.ab.d2 };         // for props held in the hands
  }
}
