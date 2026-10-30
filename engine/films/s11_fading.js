// Scene 11 — "His life went on this way. The more he gave, the more he withered, and his brilliant colors faded. But he did it
// with a smile." The creek as a time-lapse: the seasons turn in the air (petals, fireflies, falling leaves, snow) while faint
// passers-by come to Grokkert one after another, like memories: each fades in walking up to him, holds out cupped hands for a thread of
// his color, thanks him (a bow, a hop) and goes, fading. He pales and cracks, and keeps smiling. The passers-by are Kaguya-style drawn
// characters (engine/chars/drawn.js), see-through, walked by footstep-planned gait (engine/chars/motion.js).
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01 } from '../shapes.js';
import { between, loadWords, simOverrides, cameraPath, blinkAt } from './lib2.js';
import { RockActor, breathe, ribbon, streamGlints, grassTufts } from './lib3.js';
import { GROWN, paintCreekScene, CREEK } from './s07_spring.js';
import { falling, snow, fireflies } from '../chars/particles.js';
import { DrawnHuman, CHILD, TEEN, MAN } from '../chars/drawn.js';
import { Walker, lagged, smooth, smoother, armIK, armMix } from '../chars/motion.js';

const DUR = 15.6;
const LINES = { N22: 1.2, N23: 9.2 };
let W = null, L = null, GK = null;
const GX = 700, GY = 905, VG = 1015;
const FADED = { ...GROWN, t0: -1.8, start: -2.2, accents: GROWN.accents.map(a => [a[0], a[1], a[2], Object.fromEntries(Object.entries(a[3]).map(([k, v]) => [k, v * 0.3]))]),
  veins: GROWN.veins.map(v => ({ ...v, pig: Object.fromEntries(Object.entries(v.pig).map(([k, x]) => [k, x * 0.6])) })) };

// the passers-by: who, from which side (+1: from the right), when, the thread of color they're given, and how they go
// the passers-by, each somebody else: an old woman bent over her cane, a farmer in a wide straw hat, a little girl with a flower in
// her hair who skips away, a wandering monk with his staff, a young woman with her long hair down her back
const VISITORS = [
  { t0: 1.3, spec: { ...MAN, H: 430, hairStyle: 'tied', hair: { stone: 0.6, ai: 0.1, sumi: 0.12 }, hairDens: 0.5, cloth: { enji: 0.28, ai: 0.32, sumi: 0.1 }, clothDens: 0.18,
    motif: { enji: 0.5, sumi: 0.2 }, obi: { stone: 0.6, sumi: 0.2 }, obiDens: 0.22, prop: 'cane', hem: 1.05 }, seed: 111, side: 1, mix: { taisha: 0.8 }, exit: 'back', stoop: 0.3, slow: 1 },
  { t0: 3.7, spec: { ...MAN, hat: 'kasa', hairStyle: 'short', cloth: { stone: 0.45, taisha: 0.22, sumi: 0.08 }, hem: 0.72, obi: { ai: 0.7, sumi: 0.2 } }, seed: 112, side: -1,
    mix: { gold: 1.0, too: 0.3 }, exit: 'go' },
  { t0: 6.2, spec: { ...CHILD, H: 262, cloth: { enji: 0.55, too: 0.15 }, clothDens: 0.14, motif: { too: 0.9, shu: 0.2 }, obi: { too: 0.8, shu: 0.2 }, flower: { shu: 0.9, enji: 0.3 } },
    seed: 113, side: 1, mix: { turq: 0.9 }, exit: 'skip' },
  { t0: 8.6, spec: { ...MAN, hairStyle: 'bald', cloth: { sumi: 0.32, stone: 0.42 }, clothDens: 0.24, motif: { stone: 0.02 }, obi: { sumi: 0.5, taisha: 0.2 }, prop: 'staff', hem: 1.05 },
    seed: 114, side: -1, mix: { silver: 1.0, stone: 0.2 }, exit: 'back' },
  { t0: 11.0, spec: { ...TEEN, hairStyle: 'long', cloth: { ai: 0.3, turq: 0.35, too: 0.05 }, clothDens: 0.16, motif: { turq: 0.8, ai: 0.2 }, obi: { enji: 0.7, too: 0.2 }, hem: 1.0 },
    seed: 115, side: 1, mix: { gold: 0.8, too: 0.3 }, exit: 'go' },
];
const ALPHA = 0.78;
// each passer-by's part, all times from its t0: walks up (fading in), stops, cupped hands for the thread (it arrives at +2.1…+2.9),
// thanks him (+3.1), goes (from +3.6), fading out
function plan(v) {
  const o = { ...v }, s = v.spec, H = s.H, side = v.side, f = -side, xe = GX + side * (250 + 0.25 * H), xs = xe + side * 1.35 * H;
  const mk = (ff, x, stance) => new Walker({ H, thigh: s.thigh * H, shin: s.shin * H, f: ff, x, ground: VG, foot: s.foot, ...(stance ? { stance } : {}) });
  const A = mk(f, v.slow ? xe + side * 0.8 * H : xs);
  A.walk(v.t0, v.t0 + 1.9, xe, v.slow ? { ln: 0.17, vn: 0.3 * H, ta: 0.7, td: 0.9, lift: 0.025 } : { ln: 0.28, vn: 0.52 * H, ta: 0.6, td: 0.8, lift: 0.04 });
  let B = null;
  if (v.exit === 'back') A.walk(v.t0 + 3.7, v.t0 + 5.6, xe + side * 0.45 * H, { ln: 0.24, vn: 0.52 * H, ta: 0.5, td: 0.6, lift: 0.03 });
  else { B = mk(side, xe, [-0.03, 0.025]); B.walk(v.t0 + 3.95, v.t0 + 5.8, xe + side * 1.6 * H, { ln: v.exit === 'skip' ? 0.45 : 0.3, vn: v.exit === 'skip' ? 0.9 * H : 0.52 * H,
    ta: 0.6, td: 0.7, run: v.exit === 'skip' ? 1 : 0, lift: 0.05 }); }
  const turnAt = v.t0 + 3.65, TURN = 0.3;
  const squash = t => { const u = (t - turnAt) / TURN; return !B || u <= 0 || u >= 1 ? 1 : u < 0.5 ? 1 - 0.5 * smooth(u / 0.5) : 0.5 + 0.5 * smooth((u - 0.5) / 0.5); };
  const flipped = t => B && t >= turnAt + TURN / 2;
  const yawT = t => { if (!B) return f * 1.0; const u = (t - turnAt + 0.1) / (TURN + 0.1); return lerp(f * 1.0, side * 1.1, smoother(u)); };
  const bow = t => { const u = (t - v.t0 - 3.0) / 0.7; return u > 0 && u < 1 ? Math.sin(Math.PI * (u < 0.4 ? 0.5 * smooth(u / 0.4) : 0.5 + 0.5 * smooth((u - 0.4) / 0.6))) : 0; };
  const hop = t => { const u = (t - v.t0 - 3.05) / 0.45; return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0; };
  const cup = t => smooth((t - v.t0 - 1.8) / 0.4) * (1 - smooth((t - v.t0 - 3.5) / 0.5));
  const pose = t => {
    const P = (flipped(t) ? B : A).pose(t, { toes: v.exit === 'skip' ? 0.9 * hop(t) : 0 });
    P.headYaw = lagged(yawT, t, 0.1); P.headPitch = 0.12 + 0.25 * cup(t); P.gaze = [0, 0.1 * cup(t)]; P.head = -0.5 * (P.lean - 0.05);
    P.squashX = squash(t);
    const b = v.exit === 'skip' ? 0 : bow(t); P.lean += 0.32 * b + (v.stoop || 0); P.head += 0.1 * b - 0.5 * (v.stoop || 0);
    const c = cup(t), prop = s.prop;
    if (o.dh && prop) { const Sh = o.dh.shoulder(P), ff = Math.sign(P.f);
      P.nearArm = armIK(Sh, prop === 'cane' ? [Sh[0] + ff * 0.13 * H, Sh[1] + 0.3 * H] : [Sh[0] + ff * 0.15 * H, Sh[1] + 0.12 * H], o.dh.len.upper, o.dh.len.fore, ff); }
    if (c > 0 && o.dh) { const Sh = o.dh.shoulder(P), ff = Math.sign(P.f), up = o.dh.len.upper, fo = o.dh.len.fore;
      if (!prop) P.nearArm = armMix(P.nearArm, armIK(Sh, [Sh[0] + ff * 0.19 * H, Sh[1] + 0.07 * H], up, fo, ff), c);
      P.farArm = armMix(P.farArm, armIK(Sh, [Sh[0] + ff * 0.17 * H, Sh[1] + 0.06 * H], up, fo, ff), c); }
    P.open = blinkAt(t, [v.t0 + 1.2, v.t0 + 3.4]);
    return P;
  };
  const alpha = t => ALPHA * smooth((t - v.t0) / 0.7) * (1 - smooth((t - v.t0 - 4.3) / 1.2));
  return Object.assign(o, { xe, pose, alpha, x: t => (flipped(t) ? B : A).pelvisX(t) });
}
const PLANS = VISITORS.map(plan);

const smooth01 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
let FILM = null;
export default {
  dur: DUR,
  async init(film) {
    FILM = film;
    W = await loadWords(LINES);
    L = new SimLayer(film, { start: -8.4, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 41,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    paintCreekScene(L, 'summer', -8.2, 11000, 2.5);
    GK = new RockActor(film, FADED);
    // with every gift he pales: his paint lifts a little more, and fine cracks come
    PLANS.forEach(v => GK.L.lift({ poly: [[-0.52, 0.02], [0.52, 0.02], [0.52, -1.06], [-0.52, -1.06]].map(([u, q]) => [u * GROWN.w, q * GROWN.h]),
      t: v.t0 + 2.3, dur: 0.9, amt: 0.22, soft: 20 }));
    [[[-0.1, -0.98], [-0.02, -0.75], [-0.12, -0.55]], [[0.28, -0.8], [0.22, -0.6], [0.3, -0.45]], [[-0.35, -0.5], [-0.25, -0.38]]].forEach((pts, i) =>
      GK.L.stroke({ pts: pts.map(([u, q]) => [u * GROWN.w, q * GROWN.h]), t0: 7 + i * 2.5, dur: 0.3, r: 1.6, water: 0.1, pig: { sumi: 0.5, stone: 0.3 }, seed: 11100 + i, taper: [0.2, 0.6], mask: GK.poly }));
    PLANS.forEach(v => { v.dh = new DrawnHuman(film, v.spec, v.seed); });
  },
  scenes: [{
    id: 's11', t0: 0, paperSeed: 41,
    // (ends where scene 12 begins, for the dissolve)
    camera: cameraPath([[0, 740, 810, 1.85], [2.4, 800, 720, 1.35], [5.0, 770, 680, 1.25], [DUR - 2.5, 800, 690, 1.25], [DUR, 860, 700, 1.3]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, w = W;
      L.advanceTo(t); L.renderInto(S, ctx.comp);
      streamGlints(S, t, CREEK, 170, { seed: 11800 });
      // the year turning, in a tint over everything: spring rose, summer green-gold, autumn amber, winter blue
      const season = t / DUR;
      const tint = season < 0.25 ? { enji: 0.5 } : season < 0.5 ? { kusa: 0.4, too: 0.3 } : season < 0.75 ? { too: 0.5, shu: 0.2 } : { ai: 0.5 };
      const k = 0.05 * Math.sin(Math.PI * ((season * 4) % 1));
      S.wash({ polys: [[[-200, -200], [2200, -200], [2200, 1300], [-200, 1300]]] }, { mix: tint, dens: k, soft: 4, edge: [0.5, 0.2, 0.1], seed: 11200 });
      const gp = { x: GX, y: GY, ...breathe(t, 0.4, 0.01), rot: 0 };
      GK.render(S, ctx.comp, t, gp);
      // his face first: the passers-by stand in front of him
      const near = PLANS.reduce((b, v) => (t > v.t0 && t < v.t0 + 5.5 && (!b || Math.abs(t - v.t0 - 2.5) < Math.abs(t - b.t0 - 2.5)) ? v : b), null);
      GK.face(S, gp, { alpha: 1, open: blinkAt(t, [3.3, 8.7, 13.9]), lookX: near ? Math.max(-0.9, Math.min(0.9, (near.x(t) - GX) / 400)) : 0.3 * Math.sin(t * 0.7), lookY: 0.1,
        happy: t > w.N23.smile - 0.2 || PLANS.some(v => t > v.t0 + 2.6 && t < v.t0 + 3.6), smile: t > w.N23.smile ? between(t, w.N23.smile, w.N23.smile + 0.4) : 0.4 },
        980, { ey: 0.56, dx: 0.17, er: 0.05 });
      // the passers-by, faint, like memories; each is given a thread of his color
      for (const [i, v] of PLANS.entries()) {
        const a = v.alpha(t); if (a <= 0.01) continue;
        const u = t - v.t0;
        v.dh.draw(S, v.pose, t, Math.floor(t * 12 + 1e-6), { alpha: a, boil: 0.5, mouth: 0.5 + 0.3 * between(u, 2.6, 3.0), happy: u > 2.8 && u < 3.9, blush: 1 });
        const hd = v.dh.hands, to = hd ? [(hd.near[0] + hd.far[0]) / 2, (hd.near[1] + hd.far[1]) / 2 - 4] : [v.xe, VG - v.spec.H * 0.55];
        const from = GK.toWorld(gp, [v.side * 0.25 * GROWN.w, -GROWN.h * 0.55]);
        ribbon(S, t, { from, to, via: [[lerp(from[0], to[0], 0.5), Math.min(from[1], to[1]) - 70]], t0: v.t0 + 2.05, dur: 0.8, mix: v.mix, width: 4.5, tail: 0.5, seed: 11300 + i, dens: 0.8, sparkle: 0.8 });
      }
      // the seasons in the air: each season's things crossfade into the next (all painted marks)
      const band = (a0, a1, b0, b1) => smooth01((season - a0) / (a1 - a0)) * (1 - smooth01((season - b0) / (b1 - b0)));
      const wSp = 1 - smooth01((season - 0.2) / 0.1), wSu = band(0.2, 0.3, 0.46, 0.55), wAu = band(0.46, 0.55, 0.72, 0.8), wWi = smooth01((season - 0.72) / 0.08);
      if (wSp > 0.01) falling(S, FILM, t, { box: [-120, 330, 2040, 1170], n: 30, group: 'petal', seed: 11400, wind: -20, fall: 55, alpha: 0.8 * wSp });
      if (wSu > 0.01) fireflies(S, FILM, t, { box: [100, 620, 1900, 1000], n: 14, seed: 11420, alpha: wSu });
      if (wAu > 0.01) falling(S, FILM, t, { box: [-120, 330, 2040, 1170], n: 30, group: 'maple', seed: 11410, wind: -25, fall: 65, alpha: 0.9 * wAu });
      if (wWi > 0.01) snow(S, t, { box: [-120, 300, 2040, 1170], n: 80, seed: 11430, alpha: wWi });
      grassTufts(S, t, { seed: 11500, mix: { kusa: 0.9, ai: 0.2 }, dens: 0.9 });
    },
  }],
};
