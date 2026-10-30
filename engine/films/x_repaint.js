// Experiment: every drawing painted from scratch. Twelve times a second the whole of scene 3 is painted again, from the first wet
// sky to the last flower, on a fresh sheet, by a hand that never lays a stroke in quite the same place; Grokkert and his neighbor are
// painted into the same sheet wherever they are at that moment. Nothing is carried over from one drawing to the next.
//   render at 12 fps, then hold each drawing for five frames at 60 fps.
import { SimLayer } from '../brush.js';
import { rng, lerp, clamp01 } from '../shapes.js';
import { simOverrides, cameraPath, blinkAt } from './lib2.js';
import { RockActor, hops } from './lib3.js';
import { paintGiftWorld, GROK3, NEIGHBOR, GROUND, NBX } from './s03_gift.js';

const DRAW = 12;
let L = null, GKf = null, NBf = null, TREE = null, cur = -1;

// a new hand for drawing d: new seeds everywhere, and each stroke lands a little differently
function withHand(Lr, d) {
  const R = rng('hand', d + 1), K = d * 7919;
  const s0 = Lr.stroke.bind(Lr), d0 = Lr.drop.bind(Lr);
  Lr.stroke = st => { const ox = (R() - 0.5) * 5, oy = (R() - 0.5) * 5;
    return s0({ ...st, seed: (st.seed || 1) + K, pts: st.pts.map(([x, y]) => [x + ox + (R() - 0.5) * 1.6, y + oy + (R() - 0.5) * 1.6]) }); };
  Lr.drop = dp => d0({ ...dp, seed: (dp.seed || 1) + K, at: [dp.at[0] + (R() - 0.5) * 5, dp.at[1] + (R() - 0.5) * 5] });
  return () => { delete Lr.stroke; delete Lr.drop; };
}
// a rock painted straight into the sheet at its pose (the same strokes a RockActor paints into its own layer)
function paintRockIn(Lr, o, p, t0, seed) {
  const { w, h } = o, sx = p.sx ?? 1, sy = p.sy ?? 1, c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0);
  const Wp = ([u, v]) => [p.x + u * sx * c - v * sy * s, p.y + u * sx * s + v * sy * c], poly = o.poly.map(Wp);
  const sub = pig => { const q = { ...pig }; if (q.taisha) { q.shu = (q.shu || 0) + q.taisha * 0.6; q.sumi = (q.sumi || 0) + q.taisha * 0.25; delete q.taisha; }
    if (q.gold) { q.too = (q.too || 0) + q.gold * 0.5; q.shu = (q.shu || 0) + q.gold * 0.1; delete q.gold; } if (q.silver) { q.stone = (q.stone || 0) + q.silver * 0.4; delete q.silver; } return q; };
  const arc = []; for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; arc.push([Math.cos(a) * w * 0.36, -16 * h / 200 + Math.sin(a) * h * 0.7]); }
  Lr.stroke({ pts: arc.map(Wp), t0, dur: 0.3, r: h * 0.28, water: 0.36, pig: sub(o.body), seed, taper: [0.05, 0.05], mask: poly, bristle: 0.2 });
  for (let i = 0; i < 2; i++) { const y = -h * (0.42 - i * 0.3);
    Lr.stroke({ pts: [[-w * 0.6, y], [w * 0.6, y - 3]].map(Wp), t0: t0 + 0.2 + i * 0.08, dur: 0.15, r: h * 0.21, water: 0.36, pig: sub(o.body2 || o.body), seed: seed + 1 + i, taper: [0.03, 0.03], mask: poly }); }
  if (o.shadow) Lr.drop({ at: Wp([w * 0.24, -h * 0.22]), t: t0 + 0.45, r: w * 0.24, water: 0.06, pig: sub(o.shadow), seed: seed + 6, mask: poly });
  (o.accents || []).forEach(([u, v, r, pig], i) => Lr.drop({ at: Wp([u * w, v * h]), t: t0 + 0.5 + i * 0.03, r: r * w, water: 0.05, pig: sub(pig), seed: seed + 20 + i, mask: poly }));
  (o.veins || []).forEach((v, i) => Lr.stroke({ pts: v.pts.map(([u, vv]) => Wp([u * w, vv * h])), t0: t0 + 0.75 + i * 0.05, dur: 0.15, r: v.r ?? 2.4, water: 0.12, pig: sub(v.pig), seed: seed + 40 + i, taper: [0.25, 0.4], mask: poly, bristle: 0 }));
}
const gkPose = t => hops(t, [[1.5, -130, 1058], [2.0, 200, 1028], [2.45, 480, 988], [2.9, 720, 958], [3.3, 935, GROUND + 22]], 48);
const nbPose = t => ({ x: NBX, y: GROUND + 6, rot: 0, sx: 1, sy: 1 });

function repaint(d, td) {
  L.events = []; L.dries = []; L.lifts = []; L.reserves = [];
  L.surface.paperSeed = 300 + d; L.surface.bakePaper(true);            // a fresh sheet
  L._reset();
  const restore = withHand(L, d);
  // the rocks' shapes keep clean paper under masking fluid while the world is painted round them
  for (const [o, p, t1] of [[NEIGHBOR, nbPose(td), -0.9], [GROK3, gkPose(td), -0.8]]) {
    const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), sx = p.sx ?? 1, sy = p.sy ?? 1;
    L.reserve(o.poly.map(([u, v]) => [p.x + u * sx * c - v * sy * sn, p.y + u * sx * sn + v * sy * c]), -8.3, t1 - 0.01);
  }
  TREE = paintGiftWorld(L);
  paintRockIn(L, NEIGHBOR, nbPose(td), -0.9, 7000);
  paintRockIn(L, GROK3, gkPose(td), -0.8, 7100);
  restore();
  L.advanceTo(0);
}

export default {
  dur: 8.0,
  async init(film) {
    L = new SimLayer(film, { start: -8.2, region: [-120, -80, 2040, 1160], density: 1, paperSeed: 13,
      pigments: ['enji', 'too', 'ai', 'sumi', 'kusa', 'turq', 'stone', 'shu'], params: { swirl: 0.45, ...simOverrides() } });
    GKf = new RockActor(film, { ...GROK3 });                              // (not painted: only its geometry, for the faces)
    NBf = new RockActor(film, { ...NEIGHBOR });
  },
  scenes: [{
    id: 'x_repaint', t0: 0, get paperSeed() { return 300 + Math.max(0, cur); },
    camera: cameraPath([[0, 880, 600, 1.08], [2.0, 975, 630, 1.14], [3.4, 1015, 670, 1.24], [5.0, 1030, 690, 1.3], [8.0, 1040, 720, 1.4]]),
    look: () => ({ lightFall: 0.05 }),
    draw(ctx) {
      const { S, t } = ctx, d = Math.floor(t * DRAW + 1e-6), td = d / DRAW;
      if (d !== cur) { repaint(d, td); cur = d; }
      if (S.paperSeed !== 300 + d) { S.paperSeed = 300 + d; S.bakePaper(); }          // the frame's sheet changes with the painting, not a frame later
      L.renderInto(S, ctx.comp);
      TREE.draw(S, td);
      const gp = gkPose(td), np = nbPose(td);
      NBf.face(S, np, { alpha: 1, open: 0.3, lookX: -0.2, lookY: 0.6, sad: true }, 990 + d);
      GKf.face(S, gp, { alpha: 1, open: blinkAt(td, [5.6]), lookX: 0.6, lookY: 0 }, 980 + d, { ey: 0.56, dx: 0.17, er: 0.05 });
    },
  }],
};
