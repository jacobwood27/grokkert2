// A painted cut-out puppet: every body part is painted once, as real watercolor, in its own small sim layer (like the rocks), and a
// smooth skeleton places the parts every frame. Walking plants the feet on the ground (two-bone IK), so nothing slides; the hips
// bob, the arms swing against the legs, the head steadies itself; actions blend into each other with eased weights.
import { SimLayer } from '../brush.js';
import { layerInv } from '../composite.js';
import { lerp, clamp01, ellipse, chaikin } from '../shapes.js';
import { fill } from '../films/lib2.js';

const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const smoother = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const capsule = (len, w0, w1, n = 10) => {                     // a limb from its joint (0,0) down to (0,len), round at both ends
  const pts = [];
  for (let k = 0; k <= n; k++) { const a = Math.PI + (k / n) * Math.PI; pts.push([Math.cos(a) * w0 / 2, Math.sin(a) * w0 / 2]); }
  for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI; pts.push([Math.cos(a) * w1 / 2, len + Math.sin(a) * w1 / 2]); }
  return pts.reverse();
};

// one painted part: a silhouette in its own coordinates (joint at 0,0), painted with a body color, a shadow dropped in wet, details
class Part {
  constructor(film, poly, { pig, shade, seed = 1, t0 = -2.2, details, pigments } = {}) {
    this.poly = poly;
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), m = 18;
    this.L = new SimLayer(film, { region: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m], density: 1, paperSeed: seed,
      pigments: pigments || ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.15, pin: 0.9 }, start: t0 - 0.4 });
    this.L.settle = 4;
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), r = Math.max(6, Math.min(w, h) * 0.32);
    fill(this.L, poly, { t0, dur: 0.25, r, gap: 0.8, water: 0.4, pig, seed, rowDur: 0.12 });
    if (shade) this.L.drop({ at: shade.at, t: t0 + 0.3, r: shade.r, water: 0.12, pig: shade.pig, seed: seed + 3, mask: poly });
    this.L.dry(t0 + 0.4, 0.25, 40);                             // the base dries before anything is painted over it
    if (details) details(this.L, t0 + 0.75);
    this.L.dry(t0 + 1.15, 0.3, 40);
  }
  render(S, comp, t, X) { this.L.advanceTo(t); this.L.renderOver(S, comp, layerInv(X), { amt: 1, poly: this.poly, polyAmt: 1 }); }
}

export const PUPPET_CHILD = { H: 290, head: 0.135, torso: 0.28, thigh: 0.19, shin: 0.185, upper: 0.13, fore: 0.12, shoulderW: 0.19, hipW: 0.155,
  skin: { too: 0.075, enji: 0.042, stone: 0.008 }, hair: { sumi: 0.9, ai: 0.12 }, top: { ai: 0.62, sumi: 0.03 }, sash: { shu: 0.55, enji: 0.12 },
  bottom: { too: 0.32, stone: 0.22 }, shoe: { sumi: 0.55, enji: 0.12 }, sleeve: 0.6 };

export class Puppet {
  constructor(film, spec = PUPPET_CHILD, seed = 400) {
    const S = this.s = spec, H = S.H;
    this.len = { torso: S.torso * H, thigh: S.thigh * H, shin: S.shin * H, upper: S.upper * H, fore: S.fore * H, head: S.head * H };
    const { torso, thigh, shin, upper, fore, head } = this.len;
    const dark = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v * 1.25])), deep = p => ({ ...dark(p), ai: (p.ai || 0) * 1.25 + 0.05 });
    // the torso: hips at (0,0), neck at (0,-torso); a sash at the waist
    const tw = S.shoulderW * H, hw = S.hipW * H;
    const torsoPoly = chaikin([[-hw / 2, 4], [-tw / 2, -torso * 0.72], [-tw * 0.42, -torso * 0.95], [0, -torso * 1.02], [tw * 0.42, -torso * 0.95], [tw / 2, -torso * 0.72], [hw / 2, 4]], 2, true);
    this.torso = new Part(film, torsoPoly, { pig: S.top, seed: seed, shade: { at: [-tw * 0.3, -torso * 0.5], r: tw * 0.3, pig: { ai: 0.25, sumi: 0.05 } },
      details: (L, t) => { L.stroke({ pts: [[-hw * 0.6, -torso * 0.08], [hw * 0.6, -torso * 0.08]], t0: t, dur: 0.08, r: torso * 0.06, water: 0.2, pig: S.sash, seed: seed + 7, mask: torsoPoly });
        L.stroke({ pts: [[-tw * 0.12, -torso * 0.98], [tw * 0.02, -torso * 0.8], [tw * 0.16, -torso * 0.98]], t0: t + 0.05, dur: 0.08, r: 2.2, water: 0.15, pig: { ai: 0.5, sumi: 0.2 }, seed: seed + 8 }); } });
    // the head: skin, hair over the crown and back, a tuft, an ear
    const r = head, headPoly = ellipse(0, -r * 0.95, r, r * 1.02, 28);
    const hairPoly = chaikin([[-r * 1.02, -r * 0.7], [-r * 0.9, -r * 1.6], [-r * 0.2, -r * 2.02], [r * 0.6, -r * 1.85], [r * 1.0, -r * 1.3], [r * 0.55, -r * 1.35], [0, -r * 1.25], [-r * 0.45, -r * 0.9]], 2, true);
    this.head = new Part(film, headPoly, { pig: S.skin, seed: seed + 20, shade: { at: [-r * 0.5, -r * 0.6], r: r * 0.5, pig: { enji: 0.04, too: 0.04 } },
      details: (L, t) => {
        fill(L, hairPoly, { t0: t, dur: 0.15, r: r * 0.28, gap: 0.8, water: 0.3, pig: S.hair, seed: seed + 21, rowDur: 0.08 });
        L.stroke({ pts: [[-r * 0.1, -r * 1.95], [r * 0.05, -r * 2.35], [r * 0.35, -r * 2.45]], t0: t + 0.1, dur: 0.1, r: r * 0.09, water: 0.2, pig: S.hair, seed: seed + 22, taper: [0.1, 0.9] });
        L.drop({ at: [-r * 0.28, -r * 0.95], t: t + 0.12, r: r * 0.2, water: 0.1, pig: { too: 0.1, enji: 0.1 }, seed: seed + 23 });
        L.drop({ at: [r * 0.3, -r * 0.55], t: t + 0.14, r: r * 0.16, water: 0.14, pig: { enji: 0.12 }, seed: seed + 24 });
      } });
    // limbs: the near ones in their colors, the far ones a shade deeper (they are further from the light)
    const limb = (len, w0, w1, pig, k, extra) => new Part(film, capsule(len, w0, w1), { pig, seed: seed + 40 + k, shade: { at: [-w0 * 0.25, len * 0.5], r: w0 * 0.5, pig: { ai: 0.12, sumi: 0.03 } }, details: extra });
    const armW = H * 0.052, legW = H * 0.068;
    const sleeveLen = upper * (S.sleeve > 0.5 ? 1.0 : 0.6);
    const upperPaint = (pig) => (L, t) => { if (S.sleeve <= 0.5) fill(L, capsule(sleeveLen, armW * 1.1, armW * 1.05), { t0: t, dur: 0.1, r: 8, gap: 0.8, water: 0.3, pig, seed: seed + 60, rowDur: 0.06 }); };
    const hand = (L, t) => L.drop({ at: [0, fore + 2], t, r: armW * 0.62, water: 0.2, pig: S.skin, seed: seed + 61 });
    const shoe = (pig) => (L, t) => { L.stroke({ pts: [[-legW * 0.2, shin], [legW * 0.75, shin + 2]], t0: t, dur: 0.06, r: legW * 0.32, water: 0.15, pig, seed: seed + 62 }); };
    const topOrSkin = S.sleeve > 0.5 ? S.top : S.skin;
    this.armF = [limb(upper, armW * 1.15, armW, topOrSkin, 1, upperPaint(S.top)), limb(fore, armW, armW * 0.85, S.skin, 2, hand)];
    this.armB = [limb(upper, armW * 1.15, armW, deep(topOrSkin), 3, upperPaint(deep(S.top))), limb(fore, armW, armW * 0.85, deep(S.skin), 4, hand)];
    this.legF = [limb(thigh, legW * 1.1, legW, S.bottom, 5), limb(shin, legW * 0.8, legW * 0.7, S.skin, 6, shoe(S.shoe))];
    this.legB = [limb(thigh, legW * 1.1, legW, deep(S.bottom), 7), limb(shin, legW * 0.8, legW * 0.7, deep(S.skin), 8, shoe(deep(S.shoe)))];
    this.hipH = thigh + shin + legW * 0.35;                      // how high the hip rides when standing straight
  }

  // two-bone IK: hip -> knee -> foot, the knee bending toward f (facing); returns the two limb directions
  static ik(Hp, F, L1, L2, f) {
    let dx = F[0] - Hp[0], dy = F[1] - Hp[1], d = Math.hypot(dx, dy);
    const dm = Math.max(1e-3, Math.min(d, L1 + L2 - 0.5)); dx *= dm / d; dy *= dm / d; d = dm;
    const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const base = Math.atan2(dy, dx), th = base - a * f;                // knee forward: rotate toward the facing side
    const K = [Hp[0] + Math.cos(th) * L1, Hp[1] + Math.sin(th) * L1];
    return { K, Fp: [Hp[0] + dx, Hp[1] + dy] };
  }
  static rotOf(A, B) { return Math.atan2(-(B[0] - A[0]), B[1] - A[1]); }   // the rotation that points a part's local +y from A to B

  // draw the puppet from a pose: { x (hip x), y (ground), f (facing ±1, may pass through 0 when turning), hipDrop, lean, head,
  //   footF: [x, y], footB: [x, y] (world, on or above the ground), armF: [shoulder, elbow], armB: [...], face: {...} }
  draw(S, comp, t, P, faceFn) {
    const { torso, thigh, shin, upper, fore, head } = this.len, f = Math.sign(P.f) || 1, fs = P.f;     // fs: the visible width (paper flip)
    const hipY = P.y - this.hipH + (P.hipDrop || 0), Hp = [P.x, hipY];
    const lean = P.lean || 0, up = [Math.sin(lean) * f, -Math.cos(lean)];
    const neck = [Hp[0] + up[0] * torso, Hp[1] + up[1] * torso], sh = [Hp[0] + up[0] * torso * 0.86, Hp[1] + up[1] * torso * 0.86];
    const X = (piv, rot) => ({ pivot: [0, 0], offset: piv, rot, sx: fs, sy: 1 });
    const legs = [['B', P.footB], ['F', P.footF]].map(([k, Fo]) => {
      const { K, Fp } = Puppet.ik(Hp, Fo, thigh, shin, f);
      return { k, K, Fp, r1: Puppet.rotOf(Hp, K), r2: Puppet.rotOf(K, Fp) };
    });
    const arm = ([as, ae]) => { const d1 = [Math.sin(as) * f, Math.cos(as)], E = [sh[0] + d1[0] * upper, sh[1] + d1[1] * upper], d2 = [Math.sin(as + ae) * f, Math.cos(as + ae)];
      return { E, r1: Math.atan2(-d1[0], d1[1]), r2: Math.atan2(-d2[0], d2[1]) }; };
    const aB = arm(P.armB), aF = arm(P.armF);
    // back to front: far arm, far leg, torso, near leg, head, near arm
    this.armB[0].render(S, comp, t, X(sh, aB.r1)); this.armB[1].render(S, comp, t, X(aB.E, aB.r2));
    const lb = legs[0]; this.legB[0].render(S, comp, t, X(Hp, lb.r1)); this.legB[1].render(S, comp, t, X(lb.K, lb.r2));
    this.torso.render(S, comp, t, X(Hp, lean * f));
    const lf = legs[1]; this.legF[0].render(S, comp, t, X(Hp, lf.r1)); this.legF[1].render(S, comp, t, X(lf.K, lf.r2));
    const hr = (lean + (P.head || 0)) * f;
    this.head.render(S, comp, t, X(neck, hr));
    this.armF[0].render(S, comp, t, X(sh, aF.r1)); this.armF[1].render(S, comp, t, X(aF.E, aF.r2));
    this.neckAt = neck; this.headRot = hr;
    if (faceFn) faceFn(S, { neck, rot: hr, sx: fs, r: head });
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// motion: a timeline of actions, each producing a pose; poses blend with eased weights over `blend` seconds.
// walk(x0 -> x1) plants the feet: the swing foot travels to the next footprint while the body glides over the stance foot.
export function walkPose(pp, x, ground, f, dist, speedK, { stride = 0.5, lift = 0.07, bob = 0.022, swing = 0.5, lean = 0.06 } = {}) {
  const H = pp.s.H, S = stride * H, ph = dist / S, legs = {};
  for (const [k, off] of [['F', 0], ['B', 0.5]]) {
    const u = ((ph + off) % 1 + 1) % 1;
    let fx, fy = ground;
    if (u < 0.5) fx = x + f * S * (0.25 - u);                                     // stance: fixed on the ground
    else { const v = (u - 0.5) * 2, e = smoother(v); fx = x + f * S * (-0.25 + 0.5 * e); fy = ground - lift * H * Math.sin(Math.PI * v) * speedK; }
    legs[k] = [lerp(x, fx, speedK), lerp(ground, fy, 1)];
  }
  const w = 2 * Math.PI * ph;
  return { x, y: ground, f, hipDrop: speedK * bob * H * (0.5 - 0.5 * Math.cos(2 * w)), lean: lean * speedK, head: -0.03 * speedK * Math.sin(2 * w),
    footF: legs.F, footB: legs.B, armF: [-swing * speedK * Math.sin(w) + 0.05, 0.25 + 0.2 * speedK], armB: [swing * speedK * Math.sin(w) + 0.05, 0.25 + 0.2 * speedK] };
}
export function blendPose(a, b, k) {
  const L = (p, q) => lerp(p, q, k), V = (p, q) => [L(p[0], q[0]), L(p[1], q[1])];
  return { x: L(a.x, b.x), y: L(a.y, b.y), f: L(a.f, b.f), hipDrop: L(a.hipDrop || 0, b.hipDrop || 0), lean: L(a.lean || 0, b.lean || 0), head: L(a.head || 0, b.head || 0),
    footF: V(a.footF, b.footF), footB: V(a.footB, b.footB), armF: V(a.armF, b.armF), armB: V(a.armB, b.armB) };
}
export { smooth, smoother };
