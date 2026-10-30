// The boy: a sumi-e rig. Paper is his skin; clothes are pale indigo washes; everything else is brush line.
// Local frame: origin between the feet on the ground, +x = the way he faces, -y up. Poses are joint angles (radians).
import { ellipse, chaikin, noise1, lerp, clamp01, smooth } from '../shapes.js';

// proportions per age (fractions of standing height H)
export const OUTFITS = {
  child: { top: { mix: { ai: 1, sumi: 0.04 }, dens: 0.2 }, bottom: { mix: { too: 0.6, stone: 0.4 }, dens: 0.14 } },
  teen:  { top: { mix: { too: 0.4, enji: 0.25 }, dens: 0.05 }, bottom: { mix: { ai: 1, sumi: 0.2 }, dens: 0.2 } },
  man:   { top: { mix: { ai: 1, sumi: 0.25 }, dens: 0.2 }, bottom: { mix: { sumi: 0.8, stone: 0.4 }, dens: 0.14 } },
};

export const AGES = {
  child: { head: 0.23, neck: 0.025, torso: 0.28, upperArm: 0.135, foreArm: 0.12, thigh: 0.165, shin: 0.165, shoulderW: 0.12, hipW: 0.08,
           waistW: 0.1, limbW: 0.028, legW: 0.034, tuft: 1.0, faceRound: 1.0, sleeve: 0.55, hem: 0.18, pants: 0.5 },
  teen:  { head: 0.16, neck: 0.04, torso: 0.31, upperArm: 0.16, foreArm: 0.15, thigh: 0.215, shin: 0.215, shoulderW: 0.11, hipW: 0.07,
           waistW: 0.085, limbW: 0.022, legW: 0.027, tuft: 0.85, faceRound: 0.86, sleeve: 0.6, hem: 0.12, pants: 1.0 },
  man:   { head: 0.14, neck: 0.045, torso: 0.31, upperArm: 0.17, foreArm: 0.155, thigh: 0.225, shin: 0.225, shoulderW: 0.125, hipW: 0.075,
           waistW: 0.095, limbW: 0.023, legW: 0.028, tuft: 0.7, faceRound: 0.78, sleeve: 1.0, hem: 0.2, pants: 1.0 },
};

// neutral pose (standing): limb angles measured from straight down (+ = forward, toward facing)
export const STAND = { lean: 0, neck: 0, head: 0, shF: 0.08, elF: 0.15, shB: -0.08, elB: 0.12, hipF: 0.02, knF: 0, hipB: -0.02, knB: 0,
  ankF: 0, ankB: 0, sit: 0 };

const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
// a limb pointing "down" rotated forward by angle a (forward = +x)
const limb = (len, a) => [Math.sin(a) * len, Math.cos(a) * len];

export function solve(age, H, p) {
  const A = AGES[age];
  const L = k => A[k] * H;
  // legs first from a hip at origin, then place on the ground
  const hip = [0, 0];
  const legs = {};
  for (const s of ['F', 'B']) {
    const hipJ = add(hip, [s === 'F' ? A.hipW * H * 0.35 : -A.hipW * H * 0.35, 0]);
    const knee = add(hipJ, limb(L('thigh'), p['hip' + s]));
    const ankle = add(knee, limb(L('shin'), p['hip' + s] - p['kn' + s]));
    const toe = add(ankle, rot(L('shin') * 0.28, 0, (p['ank' + s] || 0)));
    legs[s] = { hip: hipJ, knee, ankle, toe };
  }
  const spineTop = add(hip, rot(0, -L('torso'), p.lean));
  const neckTop = add(spineTop, rot(0, -L('neck'), p.lean + p.neck));
  const headC = add(neckTop, rot(0, -L('head') * 0.44, p.lean + p.neck));
  const arms = {};
  for (const s of ['F', 'B']) {
    const sh = add(spineTop, rot(s === 'F' ? A.shoulderW * H * 0.28 : -A.shoulderW * H * 0.12, L('torso') * 0.1, p.lean));
    const el = add(sh, limb(L('upperArm'), p['sh' + s] + p.lean));
    const wr = add(el, limb(L('foreArm'), p['sh' + s] + p['el' + s] + p.lean));
    arms[s] = { sh, el, wr };
  }
  // ground: lowest point of the feet sits at y = 0 unless sitting (then the hip is the anchor)
  const lowest = Math.max(legs.F.ankle[1], legs.B.ankle[1], legs.F.toe[1], legs.B.toe[1]);
  const dy = p.sit ? -(p.seatY ?? 0) : -lowest;
  const sh = q => [q[0], q[1] + dy];
  const out = { age, H, A, hip: sh(hip), spineTop: sh(spineTop), neckTop: sh(neckTop), headC: sh(headC), legs: {}, arms: {} };
  for (const s of ['F', 'B']) {
    out.legs[s] = Object.fromEntries(Object.entries(legs[s]).map(([k, v]) => [k, sh(v)]));
    out.arms[s] = Object.fromEntries(Object.entries(arms[s]).map(([k, v]) => [k, sh(v)]));
  }
  return out;
}

// offset with a width function of arc fraction s in [0,1]
function contourFn(pts, wf) {
  const n = pts.length, Lft = [], Rgt = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = wf(i / Math.max(1, n - 1));
    Lft.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rgt.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return [Lft, Rgt];
}

// offset a polyline to both sides with a width profile -> [left, right] polylines
function contour(pts, w0, w1) {
  const n = pts.length, Lft = [], Rgt = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = lerp(w0, w1, i / (n - 1));
    Lft.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rgt.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return [Lft, Rgt];
}
function bend(a, b, c, n = 6) { // smooth polyline through a joint
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
  for (let i = 1; i <= n; i++) { const t = i / n; out.push([lerp(b[0], c[0], t), lerp(b[1], c[1], t)]); }
  return chaikin(out, 2, false, 0.25);
}

// st: {x, y, H, age, facing(+1/-1), pose, drawing, boil, expr:{eyes:'open'|'closed'|'happy', brows:'neutral'|'worried'|'up',
//      mouth:'flat'|'smile'|'open'|'cry'|'o', look:[x,y], blush, tears}, alpha, held(fn)}
export function drawHuman(S, st) {
  const age = st.age || 'child';
  const H = st.H;
  const f = st.facing ?? 1;
  const d = st.drawing ?? 0;
  const boil = st.boil ?? 1;
  const alpha = st.alpha ?? 1;
  const R = solve(age, H, { ...STAND, ...(st.pose || {}) });
  const A = R.A;
  const seed = 7000 + d * 13;
  const J = (p, k) => [st.x + f * (p[0] + noise1(d * 1.9 + k * 2.3, 51) * boil * 1.0), st.y + p[1] + noise1(d * 1.4 + k * 3.7, 52) * boil * 1.0];
  const W = pts => pts.map((p, i) => J(p, i));
  const lw = Math.max(1.3, H * 0.0045);
  const line = (dens, k) => ({ dens: dens * alpha, bleed: 0.5, bleedW: 1.3, rough: 0.3, bristles: 7, kasure: 1, pool: 0.25, striate: 0.5, seed: seed + k });
  const OUT = st.outfit || OUTFITS[age];
  const cloth = (poly, k, dens, part = 'top') => {
    const o = OUT[part];
    if (!o || o.dens <= 0) return;
    S.wash({ polys: [W(poly)] }, { mix: o.mix, dens: o.dens * (dens / 0.17) * alpha, soft: 1.3, edge: [3, 1.2, 0.6],
      edgeScale: [36, 9, 3], rim: 0.8, rimW: 1.2, mottle: 0.6, mottleScale: H * 0.12, pool: 0.4, gran: 0.25, tide: 0.2, seed: seed + k,
      local: [st.x, st.y], bokashi: { from: J([0, -H * 0.9], 0), angle: 1.2, len: H * 0.9, a: 0.55, b: 1.15 } });
  };
  const stroke = (pts, w, k, o = {}) => ({ pts: W(pts), w, seed: seed + k, start: o.start || 'taper', end: o.end || 'taper',
    load: o.load ?? 0.95, dry: o.dry ?? 0.45, wobble: o.wobble ?? 0.3 });

  const drawLeg = (leg, k, dens) => {
    const bare = A.pants < 0.9;
    const path = bend(leg.hip, leg.knee, leg.ankle, 5);
    const n = path.length;
    const cut = bare ? Math.floor(n * 0.42) : n - 2;                 // where the cloth ends
    const cl = contourFn(path.slice(0, cut + 1), s => A.legW * H * (bare ? 1.4 + 0.22 * s : 1.45 - 0.35 * s));
    const tube = chaikin([...cl[0], ...cl[1].slice().reverse()], 1, true, 0.18);
    const strokes = [];
    if (bare) {                                                       // skin: paper, but it hides what is behind it
      const sk = contourFn(path.slice(cut - 1), s => A.legW * H * (0.95 + 0.14 * Math.sin(Math.PI * Math.min(1, s * 1.5))) * (1 - 0.32 * s));
      S.knockout([W([...sk[0], ...sk[1].slice().reverse()])], { soft: 0.8, thr: 0.4, amt: alpha });
      strokes.push(stroke(sk[0], lw * 0.9, k + 3), stroke(sk[1], lw * 0.9, k + 4));
    }
    S.knockout([W(tube)], { soft: 1, thr: 0.4, amt: alpha });
    cloth(tube, k, bare ? 0.24 : 0.2, 'bottom');
    strokes.push(stroke(cl[1], lw, k + 1), stroke(chaikin([cl[0][cl[0].length - 1], cl[1][cl[1].length - 1]], 0, false), lw * 0.9, k + 2));
    // foot
    const an = leg.ankle, to = leg.toe;
    const heel = [an[0] - H * 0.02, an[1] + H * 0.005];
    const foot = [heel, [an[0] - H * 0.01, an[1] + H * 0.012], [lerp(an[0], to[0], 0.6), an[1] + H * 0.014], [to[0] + H * 0.016, to[1] + H * 0.004],
      [to[0] + H * 0.006, to[1] - H * 0.012]];
    S.knockout([W(foot.concat([[an[0], an[1] - H * 0.01]]))], { soft: 0.6, thr: 0.4, amt: alpha });
    strokes.push(stroke(foot, lw * 1.05, k + 5, { start: 'press', dry: 0.35 }));
    S.ink(strokes, line(dens, k + 6));
  };
  const drawArm = (arm, k, dens) => {
    const path = bend(arm.sh, arm.el, arm.wr, 5);
    const n = path.length;
    const cut = Math.max(2, Math.floor(n * Math.min(A.sleeve, 0.97)));
    const w0 = A.limbW * H * 1.7, w1 = A.limbW * H * (A.sleeve > 0.9 ? 1.25 : 1.95);
    const cl = contour(path.slice(0, cut + 1), w0, w1);
    const sleeve = chaikin([...cl[0], ...cl[1].slice().reverse()], 1, true, 0.18);
    const sk = contour(path.slice(cut - 1), A.limbW * H * 0.95, A.limbW * H * 0.8);
    S.knockout([W([...sk[0], ...sk[1].slice().reverse()])], { soft: 0.8, thr: 0.4, amt: alpha });
    const strokes = [stroke(sk[0], lw * 0.85, k + 1), stroke(sk[1], lw * 0.85, k + 2)];
    // mitten hand
    const tip = arm.wr, prev = path[n - 3];
    const dx = tip[0] - prev[0], dy = tip[1] - prev[1], dl = Math.hypot(dx, dy) || 1;
    const hc = [tip[0] + dx / dl * A.limbW * H * 0.85, tip[1] + dy / dl * A.limbW * H * 0.85];
    const hand = ellipse(hc[0], hc[1], A.limbW * H * 0.85, A.limbW * H * 1.1, 14, Math.atan2(dy, dx) + Math.PI / 2);
    S.knockout([W(hand)], { soft: 0.8, thr: 0.4, amt: alpha });
    S.knockout([W(sleeve)], { soft: 1, thr: 0.4, amt: alpha });
    cloth(sleeve, k + 7, 0.17);
    strokes.push(stroke(hand.slice(3).concat(hand.slice(0, 2)), lw * 0.85, k + 3));
    strokes.push(stroke([hand[1], [hc[0] - dy / dl * A.limbW * H * 1.3, hc[1] + dx / dl * A.limbW * H * 1.3]], lw * 0.8, k + 4));   // thumb
    strokes.push(stroke(cl[1], lw, k + 5), stroke([cl[0][cl[0].length - 1], cl[1][cl[1].length - 1]], lw * 0.95, k + 6),
                 stroke(cl[0].slice(0, Math.ceil(cl[0].length * 0.7)), lw * 0.9, k + 8));
    S.ink(strokes, line(dens, k + 9));
    return hc;
  };

  // far side first (lighter), body, near side, head
  drawLeg(R.legs.B, 10, 0.72);
  const hB = drawArm(R.arms.B, 20, 0.72);
  const torso = torsoPoly(R, A, H);
  S.knockout([W(torso)], { soft: 1.1, thr: 0.4, amt: alpha });
  cloth(torso, 30, 0.15);
  const tl = torso.length;
  S.ink([stroke(torso.slice(Math.floor(tl * 0.08), Math.floor(tl * 0.62)), lw * 1.15, 31, { start: 'press', dry: 0.5 }),
         stroke(torso.slice(Math.floor(tl * 0.66), tl).concat([torso[0]]), lw, 32, { dry: 0.5 }),
         stroke(collar(R, A, H), lw * 0.9, 33, { dry: 0.3 })], line(1.0, 34));
  drawLeg(R.legs.F, 50, 1.0);
  const hF = drawArm(R.arms.F, 60, 1.0);
  if (st.held) st.held(J(hF, 0), J(hB, 1));
  // neck
  if (A.neck > 0.03) {
    const nb = R.spineTop, nt = R.neckTop, nw = A.limbW * H * 1.3;
    S.ink([stroke([[nb[0] + nw * 0.9, nb[1] + H * 0.005], [nt[0] + nw * 0.9, nt[1] - H * 0.02]], lw * 0.85, 70),
           stroke([[nb[0] - nw * 0.8, nb[1] + H * 0.002], [nt[0] - nw * 0.9, nt[1] - H * 0.02]], lw * 0.8, 71)], line(0.95, 72));
  }
  drawHead(S, R, A, H, st, W, J, seed, lw, alpha);
}

function torsoPoly(R, A, H) {
  const sT = R.spineTop, hp = R.hip;
  const ux = sT[0] - hp[0], uy = sT[1] - hp[1], ul = Math.hypot(ux, uy) || 1;
  const up = [ux / ul, uy / ul], side = [-up[1], up[0]];          // side points toward +x (front) when upright
  const at = (u, w) => [hp[0] + up[0] * u * ul + side[0] * w, hp[1] + up[1] * u * ul + side[1] * w];
  const sw = A.shoulderW * H, ww = A.waistW * H, hw = A.hipW * H * 1.25, hem = -A.hem;
  const pts = [at(1.03, -sw * 0.5), at(0.95, -sw * 0.92), at(0.72, -sw * 0.82), at(0.45, -ww * 0.98), at(hem + 0.02, -hw * 1.08),
               at(hem - 0.03, -hw * 0.3), at(hem - 0.02, hw * 0.4), at(hem + 0.03, hw * 1.12), at(0.42, ww * 1.12), at(0.72, sw * 0.9),
               at(0.95, sw * 0.9), at(1.04, sw * 0.45), at(1.07, 0)];
  return chaikin(pts, 3, true, 0.22);
}
function collar(R, A, H) {
  const sT = R.spineTop, hp = R.hip;
  const ux = sT[0] - hp[0], uy = sT[1] - hp[1], ul = Math.hypot(ux, uy) || 1;
  const up = [ux / ul, uy / ul], side = [-up[1], up[0]];
  const at = (u, w) => [hp[0] + up[0] * u * ul + side[0] * w, hp[1] + up[1] * u * ul + side[1] * w];
  const sw = A.shoulderW * H;
  return [at(1.05, -sw * 0.3), at(0.9, sw * 0.05), at(0.62, sw * 0.28)];
}

function drawHead(S, R, A, H, st, W, J, seed, lw, alpha) {
  const age = R.age;
  const hc = R.headC, r = A.head * H * 0.5;
  const ex = st.expr || {};
  const look = ex.look || [0, 0];
  const tilt = (st.pose && st.pose.head) || 0;
  const P = (x, y) => { const [a, b] = rot(x, y, tilt); return [hc[0] + a, hc[1] + b]; };
  // head silhouette: slightly wider at the cheeks, pointing toward the face
  const shape = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    let x = Math.cos(a) * r * (1.02 + 0.05 * A.faceRound), y = Math.sin(a) * r * (1.0 + 0.1 * (1 - A.faceRound));
    if (y > 0) { x *= 1 - 0.1 * (y / r) * (1.1 - A.faceRound); y *= 1.02 + 0.08 * (1 - A.faceRound); }
    if (x > 0 && y > -0.2 * r) x *= 1.03;
    shape.push(P(x, y));
  }
  S.knockout([W(shape)], { soft: 1.2, thr: 0.4, amt: alpha });
  // faint skin tint on the lit side and a blush
  S.wash({ polys: [W(shape)] }, { mix: { too: 0.4, enji: 0.25 }, dens: 0.018 * alpha, soft: 2, edge: [2, 1, 0.5], edgeScale: [30, 8, 3],
    rim: 0.5, gran: 0.1, seed: seed + 80, local: [st.x, st.y] });
  if ((ex.blush ?? 0.4) > 0) S.wash({ polys: [W(ellipse(...P(r * 0.42, r * 0.38), r * 0.2, r * 0.12, 12))] }, { mix: { enji: 1 },
    dens: 0.05 * (ex.blush ?? 0.4) * alpha, soft: 3, thrSoft: 0.25, rim: 0.1, edge: [1.5, 0.6, 0.3], edgeScale: [20, 6, 3], seed: seed + 81 });
  // outline (ensō-like, broken where hair covers the top)
  const outl = shape.slice(3, 23);
  S.ink([{ pts: W(outl), w: lw * 1.15, seed: seed + 82, start: 'taper', end: 'taper', load: 0.95, dry: 0.4, wobble: 0.35 }],
    { dens: 1.0 * alpha, bleed: 0.5, bleedW: 1.3, rough: 0.28, bristles: 7, kasure: 1, seed: seed + 83 });
  // hair: an ink mass over the crown and back, with bangs; the tuft at the crown is his signature
  const hair = [];
  for (let i = 0; i <= 16; i++) { const a = Math.PI * (1.0 + i / 16 * 1.05) - 0.12; hair.push(P(Math.cos(a) * r * 1.07, Math.sin(a) * r * 1.07 - r * 0.02)); }
  hair.push(P(r * 0.62, -r * 0.28), P(r * 0.35, -r * 0.42), P(r * 0.12, -r * 0.3), P(-r * 0.15, -r * 0.44), P(-r * 0.45, -r * 0.2), P(-r * 0.8, r * 0.05), P(-r * 1.02, r * 0.25));
  S.wash({ polys: [W(hair)] }, { mix: { sumi: 1 }, dens: 0.55 * alpha, soft: 1.2, edge: [2.5, 1.2, 0.7], edgeScale: [25, 7, 3], rim: 0.9, rimW: 1.1,
    mottle: 0.45, pool: 0.4, gran: 0.15, dryTex: 0.0, streak: 0.4, streakAng: -0.4, streakLen: 25, seed: seed + 84, local: [st.x, st.y] });
  const tf = A.tuft;
  S.ink([{ pts: W([P(-r * 0.1, -r * 1.02), P(-r * 0.02, -r * (1.25 + 0.2 * tf)), P(r * 0.2, -r * (1.38 + 0.25 * tf)), P(r * 0.34, -r * (1.3 + 0.2 * tf))]),
    w: lw * 1.5, seed: seed + 85, start: 'press', end: 'taper', load: 1, dry: 0.5 }], { dens: 1.1 * alpha, bleed: 0.5, bleedW: 1.2, kasure: 1, seed: seed + 86 });
  // face (3/4 toward +x)
  const eyeY = r * 0.12, eR = r * (0.085 + 0.02 * A.faceRound);
  const eyes = [[r * 0.48 + look[0] * r * 0.05, eyeY + look[1] * r * 0.04, 1.0], [r * 0.02 + look[0] * r * 0.05, eyeY + look[1] * r * 0.04, 0.85]];
  const strokes = [], holes = [];
  for (const [x, y, s] of eyes) {
    const c = P(x, y);
    if (ex.eyes === 'closed' || ex.eyes === 'happy') {
      const up = ex.eyes === 'happy' ? -1 : 1;
      strokes.push({ pts: W([P(x - eR * 1.3 * s, y), P(x, y + up * eR * 0.8), P(x + eR * 1.3 * s, y)]), w: lw * 0.9, seed: seed + 90 + s * 10,
        start: 'taper', end: 'taper', load: 1, dry: 0.2 });
    } else {
      strokes.push({ pts: W([P(x, y - eR * 0.35), P(x, y + eR * 0.35)]), w: eR * s, seed: seed + 92 + s * 10, start: 'blunt', end: 'blunt', load: 1, dry: 0, spacing: 1 });
      holes.push(W(ellipse(c[0] - eR * 0.3 * s, c[1] - eR * 0.35, eR * 0.34 * s, eR * 0.34 * s, 10)));
    }
    // brows
    const bw = eR * 1.35 * s, by = y - eR * 2.5;
    const near = x > r * 0.2;                     // near eye's inner end is toward -x, far eye's toward +x
    const inner = near ? -1 : 1;
    const innerLift = ex.brows === 'worried' ? -eR * 0.9 : ex.brows === 'angry' ? eR * 0.6 : 0;
    const lift = ex.brows === 'up' ? -eR * 0.9 : 0;
    const bIn = P(x + inner * bw, by + lift + innerLift), bOut = P(x - inner * bw * 0.9, by + lift + (ex.brows === 'worried' ? eR * 0.2 : 0));
    const browW = lw * (age === 'child' ? 0.6 : 0.75);
    strokes.push({ pts: W([bOut, bIn]), w: browW, seed: seed + 94 + s * 10, start: 'taper', end: 'taper', load: 0.9, dry: 0.4 });
  }
  // nose
  strokes.push({ pts: W([P(r * 0.62, r * 0.28), P(r * 0.7, r * 0.36), P(r * 0.62, r * 0.4)]), w: lw * 0.7, seed: seed + 96, start: 'taper', end: 'taper', load: 0.8, dry: 0.3 });
  // mouth
  const mx = r * 0.42, my = r * 0.6;
  const m = ex.mouth || 'flat';
  if (m === 'smile') strokes.push({ pts: W([P(mx - r * 0.2, my - r * 0.04), P(mx, my + r * 0.06), P(mx + r * 0.16, my - r * 0.05)]), w: lw * 0.8, seed: seed + 97, start: 'taper', end: 'taper', load: 1, dry: 0.3 });
  else if (m === 'flat') strokes.push({ pts: W([P(mx - r * 0.12, my), P(mx + r * 0.1, my + r * 0.01)]), w: lw * 0.7, seed: seed + 97, start: 'taper', end: 'taper', load: 1, dry: 0.3 });
  else { // open shapes: beaming (wide), crying (corners down), o
    const wide = m === 'open' ? 0.2 : m === 'cry' ? 0.18 : 0.08;
    const tall = m === 'open' ? 0.16 : m === 'cry' ? 0.14 : 0.12;
    const sag = m === 'cry' ? 0.06 : m === 'open' ? -0.05 : 0;
    const mouthPts = [P(mx - r * wide, my + r * sag), P(mx, my - r * tall * 0.3), P(mx + r * wide * 0.8, my + r * sag), P(mx, my + r * tall), P(mx - r * wide, my + r * sag)];
    S.wash({ polys: [W(mouthPts)] }, { mix: { sumi: 0.6, enji: 0.5 }, dens: 0.35 * alpha, soft: 0.8, edge: [1, 0.5, 0.3], edgeScale: [10, 4, 2], rim: 0.6, seed: seed + 98 });
    strokes.push({ pts: W(mouthPts), w: lw * 0.75, seed: seed + 99, start: 'taper', end: 'taper', load: 1, dry: 0.3 });
  }
  // ear
  strokes.push({ pts: W([P(-r * 0.28, r * 0.02), P(-r * 0.42, r * 0.1), P(-r * 0.36, r * 0.3), P(-r * 0.24, r * 0.3)]), w: lw * 0.75, seed: seed + 100, start: 'taper', end: 'taper', load: 0.9, dry: 0.4 });
  S.ink(strokes, { dens: 1.3 * alpha, bleed: 0.35, bleedW: 1.0, rough: 0.12, bristles: 5, kasure: 0.3, core: 0.1, seed: seed + 101 });
  if (holes.length) S.knockout(holes, { soft: 0.5, thr: 0.5, amt: 0.95, edge: [0.5, 0.2, 0.1] });
  // tears: small indigo drops under the eyes
  if (ex.tears) {
    const tr = [];
    for (const [x, y, s] of eyes) {
      const k = ex.tears;
      tr.push(W(chaikin([P(x - eR * 0.4, y + eR * 1.4), P(x, y + eR * (1.6 + 2.2 * k)), P(x + eR * 0.4, y + eR * 1.4), P(x, y + eR * 1.1)], 2, true)));
    }
    S.wash({ polys: tr }, { mix: { ai: 1 }, dens: 0.3 * alpha, soft: 0.8, edge: [1, 0.4, 0.2], edgeScale: [10, 4, 2], rim: 1.2, seed: seed + 110 });
  }
}

// ---- pose library ----
export const POSES = {
  stand: { ...STAND },
  cry: { ...STAND, shF: 2.05, elF: 2.05, shB: 1.85, elB: 2.15, lean: 0.12, head: 0.14 },
  crouch: { ...STAND, lean: 0.45, hipF: 1.55, knF: 2.35, hipB: 1.35, knB: 2.15, shF: 0.7, elF: 0.5, shB: 0.5, elB: 0.6, ankF: 0.3, ankB: 0.3 },
  crouchHold: { ...STAND, lean: 0.35, hipF: 1.55, knF: 2.35, hipB: 1.35, knB: 2.15, shF: 1.05, elF: 0.75, shB: 0.95, elB: 0.85, ankF: 0.3, ankB: 0.3, head: -0.1 },
  crouchPlead: { ...STAND, lean: 0.4, hipF: 1.5, knF: 2.3, hipB: 1.3, knB: 2.1, shF: 0.9, elF: 0.1, shB: 0.75, elB: 0.2, ankF: 0.3, ankB: 0.3, head: 0.1 },
  sit: { ...STAND, sit: 1, seatY: 0, lean: -0.04, hipF: 1.5, knF: 1.35, hipB: 1.45, knB: 1.5, shF: 0.35, elF: 0.6, shB: 0.15, elB: 0.4 },
  sitTalk: { ...STAND, sit: 1, seatY: 0, lean: 0.05, hipF: 1.5, knF: 1.35, hipB: 1.45, knB: 1.5, shF: 0.9, elF: 1.2, shB: 0.2, elB: 0.5, head: 0.05 },
  sitHold: { ...STAND, sit: 1, seatY: 0, lean: 0.12, hipF: 1.5, knF: 1.35, hipB: 1.45, knB: 1.5, shF: 1.15, elF: 0.95, shB: 1.0, elB: 1.05, head: 0.2 },
  joy: { ...STAND, shF: 2.7, elF: 0.25, shB: 2.5, elB: 0.35, lean: -0.08, head: -0.15 },
  hold: { ...STAND, shF: 1.0, elF: 0.95, shB: 0.9, elB: 1.05, lean: 0.03, head: 0.18 },
};

export function mixPose(a, b, k) {
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) out[key] = (a[key] ?? 0) + ((b[key] ?? 0) - (a[key] ?? 0)) * k;
  return out;
}

// walk / run cycle at phase (radians). amp ~0.45 walk, ~0.9 run
export function walkPose(phase, amp = 0.45, run = 0) {
  const s = Math.sin(phase), c2 = Math.sin(phase + Math.PI);
  return { ...STAND, lean: 0.06 + 0.2 * run,
    hipF: amp * s, knF: Math.max(0, -Math.sin(phase - 0.6)) * (0.7 + 0.8 * run),
    hipB: amp * c2, knB: Math.max(0, -Math.sin(phase + Math.PI - 0.6)) * (0.7 + 0.8 * run),
    ankF: 0.15 * Math.max(0, s), ankB: 0.15 * Math.max(0, c2),
    shF: -0.6 * amp * s - 0.1 * run, elF: 0.25 + 0.9 * run, shB: -0.6 * amp * c2 - 0.1 * run, elB: 0.25 + 0.9 * run, head: -0.05 * run };
}
