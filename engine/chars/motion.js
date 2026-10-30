// Motion for side-view drawn characters: footstep-planned walking and a few acting controls. Everything is a pure function of time
// (seek anywhere, render any frame) once the moves are planned.
//
// Walking follows real gait: the body travels on a smooth path that starts and ends at rest; feet are planted one after another
// (heel strike, roll to flat, heel lifts, push off the toe), the swing foot travels fastest mid-swing and lifts by the knee; step length
// and cadence both grow with speed; the pelvis is lowest just after a contact (the legs spread) and highest past mid-step (the "up"
// on the standing leg); arms swing against the legs, a beat late; the torso leans into acceleration.
// Running (walk(..., { run: 1 })) adds a flight phase (the back foot leaves before the front one lands), a lower, springier body that is
// lowest at mid-stance and highest in the air, a high heel kick, a forward lean and bent, pumping arms. Walking backward (x1 behind
// him) plants each foot toe first and lifts it toes up, off the heel, with shorter steps.
import { lerp, clamp01 } from '../shapes.js';

export const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const smoother = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const TAU = Math.PI * 2;
const TOEOFF = 0.9;                  // how far the heel has lifted when the foot leaves the ground (rad)
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// a path that starts and ends at rest: smooth acceleration over ta, cruise, smooth deceleration over td
export function restPath(t0, t1, x0, x1, ta = 0.8, td = 0.9) {
  const T = t1 - t0, D = x1 - x0; ta = Math.min(ta, T * 0.45); td = Math.min(td, T * 0.45);
  const vc = D / (T - ta / 2 - td / 2), I = s => s * s * s - s * s * s * s / 2;           // I: the integral of smoothstep
  const xa = x0 + vc * ta / 2, xb = xa + vc * (T - td - ta);
  return {
    t0, t1, x0, x1, vc,
    x: t => { const u = t - t0; if (u <= 0) return x0; if (u >= T) return x1; if (u < ta) return x0 + vc * ta * I(u / ta);
      if (u < T - td) return xa + vc * (u - ta); const q = (u - (T - td)) / td; return xb + vc * td * (q - I(q)); },
    v: t => { const u = t - t0; if (u <= 0 || u >= T) return 0; if (u < ta) return vc * smooth(u / ta); if (u < T - td) return vc;
      return vc * (1 - smooth((u - (T - td)) / td)); },
    a: t => { const u = t - t0; if (u <= 0 || u >= T) return 0; if (u < ta) { const q = u / ta; return vc * 6 * q * (1 - q) / ta; }
      if (u < T - td) return 0; const q = (u - (T - td)) / td; return -vc * 6 * q * (1 - q) / td; },
  };
}

// one keyframed channel: keys [[t, value, ease?]], eased between keys (smoother by default)
export function track(keys, def = 0) {
  return t => {
    if (!keys.length) return def;
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
      const [ta, va] = keys[i - 1], [tb, vb, e] = keys[i], u = (t - ta) / (tb - ta);
      return lerp(va, vb, (e || smoother)(u));
    }
    return keys[keys.length - 1][1];
  };
}
// a signal through an underdamped spring (an arm that keeps swinging a little after he stops, and settles): look back in time
export function swung(fn, t, freq = 1.35, zeta = 0.28, n = 30, span = 1.6) {
  const w = TAU * freq, wd = w * Math.sqrt(1 - zeta * zeta), dt = span / n; let s = 0, ws = 0;
  for (let k = 0; k < n; k++) { const x = k * dt, wk = Math.exp(-zeta * w * x) * Math.sin(wd * x + 0.9); s += wk * fn(t - x); ws += wk; }
  return s / ws;
}
// a signal followed through a critically damped spring (a look that the head follows, a beat behind): a weighted look back in time
export function lagged(fn, t, tau = 0.12, n = 14) {
  let s = 0, w = 0; const dt = tau / 3.5;
  for (let k = 0; k < n; k++) { const x = k * dt, wk = (x / tau) * Math.exp(-x / tau) + (k === 0 ? 0.02 : 0); s += wk * fn(t - x); w += wk; }
  return s / w;
}

// two-bone reach for an arm: the [shoulder, elbow] angles (drawn.js convention: 0 hangs straight down, + swings toward the facing side)
// that put the wrist at target from the shoulder Sh. The elbow bends the natural way (it points back and down; up and forward when the
// hands go above the shoulder). slack < 1 keeps the arm from locking straight.
export function armIK(Sh, target, upper, fore, f, slack = 0.97) {
  const X = (target[0] - Sh[0]) * f, Y = target[1] - Sh[1];
  const d = clamp(Math.hypot(X, Y), Math.abs(upper - fore) + 1, (upper + fore) * slack), a0 = Math.atan2(X, Y);
  const al = Math.acos(clamp((upper * upper + d * d - fore * fore) / (2 * upper * d), -1, 1)), as = a0 - al;
  const E = [Math.sin(as) * upper, Math.cos(as) * upper], Wr = [Math.sin(a0) * d, Math.cos(a0) * d];
  return [as, Math.atan2(Wr[0] - E[0], Wr[1] - E[1]) - as];
}
// blend two [shoulder, elbow] arm poses
export const armMix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

export class Walker {
  // H: figure height; thigh, shin: leg bones; f: facing (±1, the direction he faces); x: where he stands at the start; ground: y of the
  // ground; foot: the foot's proportions (×H), as in the drawn character's spec
  constructor({ H, thigh, shin, f = 1, x, ground, stance = [0.03, -0.025], ahead = 0.5, foot = { ah: 0.032, heel: 0.035, toe: 0.07 } }) {
    Object.assign(this, { H, f, ground, stance, ahead });
    this.L = thigh + shin; this.ah = foot.ah * H; this.heel = foot.heel * H; this.toe = foot.toe * H;
    this.hStand = this.ah + this.L * 0.996;                                   // standing tall: the knees just soft, not bent
    this.vUnit = 0.52 * H;                                                          // an easy walking pace for this body (px/s)
    this.paths = [];
    this.x0 = x;
    this.plants = { near: [{ x: x + f * stance[0] * H, on: -1e9, off: 1e9, dur: 0.5 }], far: [{ x: x + f * stance[1] * H, on: -1e9, off: 1e9, dur: 0.5 }] };
    this.contacts = [];
  }
  pelvisX(t) { let x = this.x0; for (const p of this.paths) { if (t >= p.t0) x = p.x(t); } return x; }
  speed(t) { for (const p of this.paths) if (t > p.t0 && t < p.t1) return p.v(t); return 0; }
  pathAt(t) { for (const p of this.paths) if (t > p.t0 && t < p.t1) return p; return null; }
  // how much of a run this is at time t (0 walking … 1 running): rises with speed on a running path
  runK(t) { const p = this.pathAt(t); return p && p.run ? p.run * smooth(Math.abs(p.v(t)) / (0.8 * Math.abs(p.vc))) : 0; }
  accel(t) { for (const p of this.paths) if (t > p.t0 && t < p.t1) return p.a(t); return 0; }
  last(k) { const P = this.plants[k]; return P[P.length - 1]; }

  // walk from where he is (at t0) to x1, arriving at rest at t1. ln: step length at speed vn (×H); ta/td: speeding up / slowing down;
  // ds: double support (a fraction of each step); lift: how high the swing foot clears (×H); firstStep: the first step's length factor
  walk(t0, t1, x1, { ln = 0.3, vn = 150, ta = 0.8, td = 1.0, ds = 0.22, lift = 0.05, run = 0, runDs = -0.35, ahead = null } = {}) {
    const H = this.H, f = this.f, x0 = this.pelvisX(t0), dir = Math.sign(x1 - x0) || f, back = dir !== f;
    const path = restPath(t0, t1, x0, x1, ta, td); path.run = run; path.back = back;
    this.paths.push(path);
    this.last('near').back = back; this.last('far').back = back;                    // (the feet he sets off from leave the way he's going)
    const rk = v => run * smooth(Math.abs(v) / (0.8 * Math.abs(path.vc)));
    const len = v => clamp(ln * H * Math.pow(Math.abs(v) / vn, 0.55), 0.1 * H, 1.4 * ln * H) * (back ? 0.72 : 1);
    const dur = v => clamp(len(v) / Math.max(1, Math.abs(v)), lerp(0.32, 0.2, rk(v)), 0.72);
    const dsv = v => lerp(ds, runDs, rk(v));
    const finalX = k => x1 + f * this.stance[k === 'near' ? 0 : 1] * H;
    // the foot that trails (farthest from where he's going) steps first
    let mover = (this.last('near').x - this.last('far').x) * dir < 0 ? 'near' : 'far';
    let tOff = t0 + 0.06;
    for (let guard = 0; guard < 300; guard++) {
      const other = mover === 'near' ? 'far' : 'near';
      // (a run speeds up hard: each step is timed by the speed it will have, not the speed it starts at)
      let v = path.v(tOff + 0.25), d = dur(v);
      if (run) for (let it = 0; it < 3; it++) { v = path.v(tOff + 0.6 * d); d = dur(v); }
      const dk = dsv(v), T = tOff + d * (1 - dk);
      const X = path.x(T) + dir * lerp(ahead ?? this.ahead, 0.3, rk(v)) * len(path.v(T)), fx = finalX(mover);
      if (T > t1 - 0.3 || (X - fx) * dir > -0.04 * H) {
        // the last steps: this foot to its standing place, then the other one alongside (if it isn't there already)
        const Tm = clamp(Math.max(T, tOff + 0.3), tOff + 0.28, t1 + 0.05);
        this.last(mover).off = tOff; this.plants[mover].push({ x: fx, on: Tm, off: 1e9, dur: d, lift, back });
        this.contacts.push({ t: Tm, foot: mover, dur: d, run: 0, x: fx });
        const fo = finalX(other);
        if (Math.abs(this.last(other).x - fo) > 0.012 * H) {
          const to = Tm + d * Math.max(ds, 0.1), To = Math.max(to + 0.28, t1 + 0.12);
          this.last(other).off = to; this.plants[other].push({ x: fo, on: To, off: 1e9, dur: d, lift: lift * 0.6, back });
          this.contacts.push({ t: To, foot: other, dur: To - Tm, run: 0, x: fo, soft: 1 });
        }
        break;
      }
      this.last(mover).off = tOff; this.plants[mover].push({ x: X, on: T, off: 1e9, dur: d, lift, back, run: rk(v) });
      this.contacts.push({ t: T, foot: mover, dur: d, run: rk(v), x: X });
      tOff = T + d * dk; mover = other;
    }
    this.contacts.sort((a, b) => a.t - b.t);
    return this;
  }

  // ---- the foot: its ankle and pitch at time t (pitch > 0: toe up). heelUp: an extra lift of both heels (standing on the toes)
  footLocal(p) { const f = this.f; return { u: [f * Math.cos(p), -Math.sin(p)], n: [f * Math.sin(p), Math.cos(p)] }; }
  ankleFromHeel(hx, p) { const { u, n } = this.footLocal(p), g = this.ground; return [hx - n[0] * this.ah + u[0] * this.heel, g - n[1] * this.ah + u[1] * this.heel]; }
  ankleFromToe(tx, p) { const { u, n } = this.footLocal(p), g = this.ground; return [tx - n[0] * this.ah - u[0] * this.toe, g - n[1] * this.ah - u[1] * this.toe]; }
  // a planted foot: heel strike rolls flat, then (if it will leave) the heel lifts and it pushes off the toe
  stanceFoot(pl, t, heelUp = 0) {
    const f = this.f, heelX = pl.x - f * this.heel, toeX = pl.x + f * this.toe;
    const since = t - pl.on, S = pl.off - pl.on, rk = pl.run || 0;
    let p = 0;
    if (pl.back) {                                                                          // stepping back: toe first; leaves toes up
      if (pl.on > -1e8 && since < 0.1) { p = -0.25 * (1 - smooth(since / 0.1)); if (p < -0.001) return { a: this.ankleFromToe(toeX, p), p, pivot: 'toe' }; }
      if (pl.off < 1e8) { const lo = pl.off - Math.min(0.4 * S, 0.25); if (t > lo) p = 0.35 * smooth((t - lo) / (pl.off - lo)); }
      if (p > 0.001) return { a: this.ankleFromHeel(heelX, p), p, pivot: 'heel' };
      if (heelUp > 0.001) return { a: this.ankleFromToe(toeX, -heelUp), p: -heelUp, pivot: 'toe' };
      return { a: [pl.x, this.ground - this.ah], p: 0, pivot: 'flat' };
    }
    const land = lerp(0.3, 0.08, rk), roll = lerp(0.1, 0.06, rk);
    if (pl.on > -1e8 && since < roll) p = land * (1 - smooth(since / roll));                // heel strike (a run lands flatter), rolling flat
    if (p > 0.001) return { a: this.ankleFromHeel(heelX, p), p, pivot: 'heel' };
    if (pl.off < 1e8) { const ho = pl.off - Math.min(lerp(0.5, 0.6, rk) * S, 0.34); if (t > ho) p = -lerp(TOEOFF, 1.1, rk) * smooth((t - ho) / (pl.off - ho)); }
    p = Math.min(p, -heelUp);
    if (p < -0.001) return { a: this.ankleFromToe(toeX, p), p, pivot: 'toe' };
    return { a: [pl.x, this.ground - this.ah], p: 0, pivot: 'flat' };
  }
  foot(k, t, heelUp = 0) {
    const P = this.plants[k];
    for (let i = P.length - 1; i >= 0; i--) {
      const pl = P[i];
      if (t >= pl.on) {
        if (t <= pl.off || i === P.length - 1) return { ...this.stanceFoot(pl, t, heelUp), stance: true };
        // in the air: from push-off to the next heel strike
        const nx = P[i + 1], u = clamp01((t - pl.off) / (nx.on - pl.off)), A = this.stanceFoot(pl, pl.off).a;
        const stepLen = Math.abs(nx.x - pl.x), lift = (nx.lift ?? 0.05) * this.H * Math.sqrt(clamp(stepLen / (0.3 * this.H), 0.15, 1.6));
        if (nx.back) {                                                                          // a step back: low, toes up, then down to land toe first
          const B = this.ankleFromToe(nx.x + this.f * this.toe, -0.25), e = u - Math.sin(TAU * u) / TAU, c = 0.7 * lift * Math.pow(Math.sin(Math.PI * u), 1.2);
          return { a: [lerp(A[0], B[0], e), lerp(A[1], B[1], e) - c], p: lerp(0.35, -0.25, smooth(u)), pivot: 'air', stance: false, u };
        }
        const rk = nx.run || 0, B = this.ankleFromHeel(nx.x - this.f * this.heel, lerp(0.3, 0.08, rk));
        // walking: fastest mid-swing, the foot just clearing the ground. Running: the heel kicks up behind first, then the foot swings
        // through fast and reaches forward to land
        const eW = u - Math.sin(TAU * u) / TAU, eR = smoother(u);
        const cW = lift * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 1.4), cR = 0.17 * this.H * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 1.3);
        const c = lerp(cW, cR, rk), xW = lerp(A[0], B[0], eW);
        // (a running foot is placed relative to the moving body, so it never trails out of the leg's reach)
        const xR = rk > 0 ? this.pelvisX(t) + lerp(A[0] - this.pelvisX(pl.off), B[0] - this.pelvisX(nx.on), eR) : xW;
        const pW = u < 0.4 ? lerp(-TOEOFF, -0.15, smooth(u / 0.4)) : lerp(-0.15, 0.3, smooth((u - 0.4) / 0.6));
        const pR = u < 0.35 ? lerp(-1.1, -0.75, smooth(u / 0.35)) : lerp(-0.75, 0.08, smooth((u - 0.35) / 0.65));
        return { a: [lerp(xW, xR, rk), lerp(A[1], B[1], lerp(eW, eR, rk)) - c], p: lerp(pW, pR, rk), pivot: 'air', stance: false, u };
      }
    }
    return { ...this.stanceFoot(P[0], t, heelUp), stance: true };
  }

  // ---- the body at time t. o: acting inputs { crouch 0..1, toes 0..1 (up on the toes), sad 0..1 }
  pose(t, o = {}) {
    const H = this.H, f = this.f, crouch = o.crouch || 0, toes = o.toes || 0;
    let x = this.pelvisX(t);
    const v = this.speed(t), a = this.accel(t), vk = clamp(Math.abs(v) / this.vUnit, 0, 1.3), rk = this.runK(t), bk = this.pathAt(t)?.back ? 1 : 0;
    const heelUp = Math.max(0.26 * crouch, 0.28 * toes);
    const fn = this.foot('near', t, heelUp), ff = this.foot('far', t, heelUp);
    // step phase: where are we between contacts (for the rise and fall, and the torso)
    let s = 0, k = -1; const C = this.contacts;
    for (let i = 0; i < C.length; i++) if (C[i].t <= t) k = i;
    if (k >= 0 && k < C.length - 1 && t < C[k + 1].t) s = (t - C[k].t) / (C[k + 1].t - C[k].t);
    // standing still, the weight settles onto one leg: the hip drifts over it, and the other knee softens
    const still = 1 - Math.min(1, vk * 4), shift = (o.weight ?? 0) * still;
    x += shift * 0.022 * H;
    // hips back and down for the squat
    x -= f * 0.08 * H * smooth(crouch);
    // pelvis height: standing height, with the walk's rise past mid-step, capped (smoothly) by what the planted legs can reach
    // (running: lower and springier, lowest at mid-stance and highest in the air)
    let h = this.hStand - 0.004 * H + lerp(0.012 * H * vk * Math.sin(TAU * (s - 0.45)), -0.028 * H - 0.02 * H * Math.cos(TAU * (s - 0.38)), rk) + 0.022 * H * toes;
    h = lerp(h, this.ah + this.L * 0.5, smoother(crouch));
    h += 0.004 * H * Math.sin(t * 2.1) * (1 - Math.min(1, vk * 3)) - 0.008 * H * Math.abs(shift);   // breathing, when still; a little lower on one leg
    // both legs must reach their feet, the one in the air too: as the swing foot reaches forward and down for its next step, the
    // hips come down to meet it, so the weight passes from foot to foot without a bump
    for (const F of [fn, ff]) {
      const dx = x - F.a[0], reach = this.ground - F.a[1] + Math.sqrt(Math.max(0, (0.997 * this.L) ** 2 - dx * dx));
      h = smin(h, reach, 0.03 * H);
    }
    // torso: leans with speed and lags the hips' acceleration (tips back as he sets off, forward as he stops, forward as he sets off
    // backwards), tips forward a little at the bottom of each step
    let lean = 0.03 + 0.05 * vk * (1 - bk) + clamp(-0.3 * lagged(tt => this.accel(tt), t, 0.12) * f / (1.03 * H), -0.07, 0.12) + 0.012 * vk * Math.sin(TAU * (s - 0.15)) + 0.08 * rk - 0.05 * bk * vk;
    lean += 0.09 * (o.sad || 0) + 0.52 * smoother(crouch);
    // arms swing against the legs (a beat late): how far forward each leg is, relative to the pelvis
    const fwd = (k2, tt) => { const F = this.foot(k2, tt, heelUp); return clamp(((F.a[0] - this.pelvisX(tt)) * f) / (0.16 * H), -1.3, 1.3); };
    const A = 0.44 * Math.min(1, Math.pow(vk, 0.7)) * (1 - 0.4 * (o.sad || 0));
    // the swing is driven by the legs and passes through a loose spring: a beat late, and still swinging a little when he stops
    const aAt = tt => lerp(0.34, 0.55, this.runK(tt)) * Math.min(1, Math.pow(clamp(Math.abs(this.speed(tt)) / this.vUnit, 0, 1.3), 0.7)) * (1 - 0.4 * (o.sad || 0)) * (1 - 0.5 * bk);
    const swN = swung(tt => -aAt(tt) * fwd('near', tt), t - 0.04), swF = swung(tt => -aAt(tt) * fwd('far', tt), t - 0.04);
    // the elbow bends more as the arm swings forward, and the forearm trails the swing a little
    const soft = x2 => 0.06 * Math.log(1 + Math.exp(x2 / 0.06));                              // a smooth max(0, x)
    let armN = [lean * 0.25 + 0.03 + swN, 0.24 + 0.6 * soft(swN) + 0.1 * vk - 0.2 * A * fwd('near', t - 0.16) * 0.5];
    let armF = [lean * 0.25 + 0.01 + swF, 0.28 + 0.6 * soft(swF) + 0.1 * vk - 0.2 * A * fwd('far', t - 0.16) * 0.5];
    // running: the elbows bent near a right angle, the arms pumping from the shoulder
    if (rk > 0) { armN = armMix(armN, [0.12 + swN * 0.8, 1.45 + 0.3 * swN], rk); armF = armMix(armF, [0.12 + swF * 0.8, 1.45 + 0.3 * swF], rk); }
    return { x, y: this.ground, f, hipH: h, lean, head: 0, nearAnkle: fn.a, farAnkle: ff.a, nearPitch: fn.p, farPitch: ff.p, nearArm: armN, farArm: armF,
      phase: s, speed: v, stepK: k, run: rk, feet: { near: fn, far: ff } };
  }
}
