// Every drawing repainted. Hand-painted animation (Petrov's paint on glass, Loving Vincent's oils, watercolour animation painted on a new
// sheet for every frame) keeps its composition, its big shapes and its values from one frame to the next, and everything else moves:
// the sheet is new, so the paper's grain and where the pigment settles into it are new; wet edges, blooms and granulation form in other
// places; strokes land a little elsewhere and a little wider or narrower; and no two mixes are the same, so a colour's hue and value
// drift a little from painting to painting.
//
// Here each paint layer is painted by several hands at once (K SimLayers given the same strokes, each hand with its own small offsets,
// its own mixes, its own water and its own paper), and each drawing (12 a second) shows one hand's painting, never the same hand twice
// in a row. ?hands=4 turns it on (1: a single hand, as before).
import { rng } from './shapes.js';

export const handsK = () => (typeof location !== 'undefined' ? Math.max(1, +(new URLSearchParams(location.search).get('hands') || 1)) : 1);
// how far the hands wander (?handJitter=1 is the default amount)
const JIT = () => (typeof location !== 'undefined' ? +(new URLSearchParams(location.search).get('handJitter') || 1) : 1);

// which hand paints drawing d: a fixed shuffled sequence where no hand follows itself
const SEQ = new Map();
export function handFor(d, K) {
  if (K <= 1) return 0;
  if (!SEQ.has(K)) {
    const R = rng('handseq', K), s = [0];
    for (let i = 1; i < 20000; i++) s.push((s[i - 1] + 1 + Math.floor(R() * (K - 1))) % K);
    SEQ.set(K, s);
  }
  const s = SEQ.get(K); return s[((d % s.length) + s.length) % s.length];
}

const gauss = R => { let u = 0; for (let i = 0; i < 4; i++) u += R(); return (u - 2) * 1.732; };          // ~N(0, 1), bounded
// a mix as another painter would make it: its strength and the balance of its pigments drift. Broad washes drift less in strength (a
// whole sky getting lighter and darker every drawing is tiring to watch); small touches drift freely
function mixJitter(pig, R, j, r = 10) {
  if (!pig) return pig;
  const broad = Math.min(1, Math.max(0.35, 28 / Math.max(1, r))), g = 1 + 0.06 * j * broad * gauss(R), o = {};
  for (const [n, v] of Object.entries(pig)) o[n] = Math.max(0, v * g * (1 + 0.11 * j * (0.5 + 0.5 * broad) * gauss(R)));
  return o;
}
const jitStroke = (st, k, R, j) => {
  const fine = st.raw || st.rs;                                                     // lettering: a steadier hand
  // (a broad wash keeps its width from hand to hand: a meadow row 25% thinner in one hand leaves a hairline contact with the next row,
  // and two wet washes meeting along a short contact level into each other as a pale box)
  const s = fine ? 0.35 : 1, ox = 1.8 * j * s * gauss(R), oy = 1.8 * j * s * gauss(R), pj = 0.7 * j * s, wk = Math.min(1, 18 / Math.max(1, st.r));
  return { ...st, pts: st.pts.map(([x, y]) => [x + ox + pj * gauss(R), y + oy + pj * gauss(R)]), r: st.r * (1 + 0.07 * j * s * wk * gauss(R)),
    water: st.water === undefined ? st.water : st.water * (1 + 0.1 * j * gauss(R)), pig: mixJitter(st.pig, R, j, st.r), pigEnd: st.pigEnd && mixJitter(st.pigEnd, R, j, st.r),
    t0: st.t0 + 0.012 * j * gauss(R), seed: (st.seed || 1) + 7919 * k };
};
const jitDrop = (d, k, R, j) => ({ ...d, at: [d.at[0] + 1.8 * j * gauss(R), d.at[1] + 1.8 * j * gauss(R)], r: d.r * (1 + 0.07 * j * gauss(R)),
  water: d.water === undefined ? d.water : d.water * (1 + 0.1 * j * gauss(R)), pig: mixJitter(d.pig, R, j, d.r), seed: (d.seed || 1) + 7919 * k });
const jitLift = (l, k, R, j) => { const ox = 1.5 * j * gauss(R), oy = 1.5 * j * gauss(R);
  return { ...l, poly: l.poly.map(([x, y]) => [x + ox, y + oy]), amt: Math.min(1, l.amt * (1 + 0.04 * j * gauss(R))) }; };

// K layers behind one object that looks like a SimLayer: painting calls go to every hand (each in its own way); rendering shows the
// hand for the current drawing (film.hand)
export function makeHands(film, opts, K, Layer) {
  const layers = Array.from({ length: K }, (_, k) => new Layer(film, { ...opts, single: true, paperSeed: (opts.paperSeed || 1) + 1013 * k }));
  const j = (opts.handJitter ?? 1) * JIT(), count = new Array(K).fill(0), base = (opts.paperSeed || 1) * 31;
  const R = k => rng('hand', base + k * 100003 + count[k]++);
  const cur = () => layers[(film.hand || 0) % K];
  const J = { stroke: jitStroke, drop: jitDrop, lift: jitLift };
  let proxy = null;
  proxy = new Proxy({}, {
    get(_, p) {
      if (p === 'layers') return layers;
      if (p === 'hands') return K;
      if (p in J) return a => { layers.forEach((L, k) => L[p](J[p](a, k, R(k), j))); return proxy; };
      if (p === 'advanceTo' || p === '_reset' || p === 'dry' || p === 'reserve') return (...a) => { layers.forEach(L => L[p](...a)); return proxy; };
      if (p === 'renderInto' || p === 'renderOver' || p === '_refresh') return (...a) => cur()[p](...a);
      if (p === 'surface' || p === 'sim' || p === 'version') return cur()[p];
      const v = layers[0][p];
      return typeof v === 'function' ? v.bind(layers[0]) : v;
    },
    set(_, p, v) { layers.forEach(L => { L[p] = v; }); return true; },
  });
  return proxy;
}
