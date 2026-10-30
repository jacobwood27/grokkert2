// Brushes that paint over time into a WetSim, and a sim layer that advances deterministically with the film clock.
import { catmull, arcLengths, clamp01, lerp, mulberry32, hashStr, noise1 } from './shapes.js';
import { WetSim } from './sim.js';
import { Surface } from './paint.js';
import { handsK, makeHands } from './hands.js';

const easeInOut = x => { x = clamp01(x); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };

// stroke: {pts, t0, dur, r (radius px), water, pig:{name: amt}, taper=[0.3,0.4], load=1->end fraction, ease, seed, soft}
export function prepStroke(st) {
  if (st._path) return st;
  st._path = st.raw ? st.pts : catmull(st.pts, 3, false);
  st._L = arcLengths(st._path);
  st._tot = st._L[st._L.length - 1] || 1;
  return st;
}

// per-point radius (st.rs, aligned with raw st.pts): the brush follows a letter's thick and thin
function radiusAt(st, s) {
  const L = st._L, R = st.rs;
  let i = 1; while (i < L.length && L[i] < s) i++;
  if (i >= L.length) return R[R.length - 1];
  const t = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
  return lerp(R[i - 1], R[i], t);
}

function pointAt(st, s) {
  const L = st._L, P = st._path;
  let i = 1; while (i < L.length && L[i] < s) i++;
  if (i >= L.length) return P[P.length - 1];
  const t = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
  return [lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t)];
}

// dabs deposited by a stroke between times ta and tb
export function strokeDabs(st, ta, tb) {
  prepStroke(st);
  const e = st.ease || easeInOut;
  const pa = e((ta - st.t0) / st.dur), pb = e((tb - st.t0) / st.dur);
  if (pb <= 0 || pa >= 1 || pb <= pa) return [];
  const sA = pa * st._tot, sB = pb * st._tot;
  const r0 = st.r;
  const step = Math.max(1.0, r0 * 0.45);
  const out = [];
  const tp = st.taper || [0.25, 0.35];
  for (let s = sA; s < sB; s += step) {
    const s2 = Math.min(sB, s + step);
    const u = s / st._tot;
    const prof = Math.min(1, (u + 0.02) / tp[0]) * Math.min(1, (1 - u + 0.02) / tp[1]);
    // a pointed brush presses on the downstrokes and lifts on the upstrokes (st.nib = {min})
    let f = 1;
    if (st.rs) f = radiusAt(st, s) / r0;
    else if (st.nib) {
      const a = pointAt(st, Math.max(0, s - r0 * 1.5)), b = pointAt(st, Math.min(st._tot, s + r0 * 1.5 + step));
      const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, down = (b[1] - a[1]) / dl;
      const k = clamp01((down + 0.3) / 1.2);
      f = st.nib.min + (1 - st.nib.min) * k * k * (3 - 2 * k);
    }
    const r = r0 * f * (0.35 + 0.65 * Math.sqrt(clamp01(prof))) * (1 + 0.12 * noise1(s / (r0 * 2 + 5), st.seed || 1));
    const load = lerp(1, st.loadEnd ?? 0.55, u);
    const k = (s2 - s) / (2 * r0) * f * f;    // deposit per unit length (overlapping dabs sum to ~1 layer); a lighter touch carries less
    const pig = {};
    for (const [n, v] of Object.entries(st.pig || {})) pig[n] = v * load * k;
    if (st.pigEnd) for (const n of new Set([...Object.keys(st.pig || {}), ...Object.keys(st.pigEnd)]))
      pig[n] = lerp((st.pig || {})[n] || 0, st.pigEnd[n] || 0, u) * load * k;
    out.push({ a: pointAt(st, s), b: pointAt(st, s2), r, water: (st.water ?? 0.4) * k * (0.7 + 0.3 * load), pig, soft: st.soft ?? 0.14, seed: (st.seed || 1) + Math.floor(s),
      rough: st.rough ?? 1, bristle: st.bristle ?? 0.3 });
  }
  return out;
}

// drops: pigment (and water) placed at a point at a time: {at:[x,y], t, r, water, pig}
export function dropDabs(d, ta, tb) {
  if (!(d.t > ta && d.t <= tb)) return [];
  return [{ a: d.at, b: [d.at[0] + 0.5, d.at[1]], r: d.r, water: d.water ?? 0.2, pig: d.pig || {}, soft: d.soft ?? 0.5, seed: d.seed || 1, rough: d.rough ?? 1, bristle: d.bristle ?? 0 }];
}

// A sim layer bound to a world region. advanceTo(t) replays from the start if time goes backwards.
export class SimLayer {
  // defaults: per-dab look applied to every stroke and drop unless they say otherwise (e.g. { rough: 0.3, bristle: 0.05 } for clean edges)
  // start: the layer's clock may begin before the scene's (negative), so whatever is scheduled before 0 is already painted at t = 0
  constructor(film, opts) {
    // ?hands=K: every layer is painted by K hands, one shown per drawing (see hands.js); `single` layers (the marks sheet) have one
    if (!opts.single && handsK() > 1) return makeHands(film, opts, handsK(), SimLayer);
    let { region, density = 1, pigments, paperSeed = 1, params = {}, dt = 1 / 60, sub = 3, defaults = {}, start = 0 } = opts;
    // ?simdensity=0.5: previews simulate the paint at a lower resolution (the spread of wet-in-wet blur is kept in world units)
    // (opts.fullDensity: a layer whose paintings are seen enlarged, like the sheet of painted marks, keeps full density regardless)
    const dq = opts.fullDensity ? 1 : typeof location !== 'undefined' ? +(new URLSearchParams(location.search).get('simdensity') || 1) : 1;
    if (dq !== 1) { density *= dq; params = { ...params, sigma: (params.sigma ?? 12) * dq }; }
    this.defaults = defaults; this.start = start;
    this.film = film; this.region = region; this.density = density; this.pigments = pigments; this.dt = dt; this.sub = sub;
    const [x0, y0, x1, y1] = region;
    const w = Math.round((x1 - x0) * density), h = Math.round((y1 - y0) * density);
    this.surface = new Surface(film.G, w, h, [density, -x0 * density, -y0 * density], { paperSeed });
    this.surface.bakePaper(true);
    this.params = params;
    this.events = [];              // functions (ta, tb) -> dabs
    this.fullSim = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fullsim');   // A/B check for the active-region stepping
    this._reset();
  }
  _reset() {
    if (!this.sim) { this.sim = new WetSim(this.film.G, this.surface, this.pigments); Object.assign(this.sim.params, this.params); }
    else this.sim.clear();
    this.t = this.start || 0; this._resKey = ''; this.act = []; this.version = (this.version || 0) + 1;
  }
  stroke(st) { st = { ...this.defaults, ...st }; this.events.push((ta, tb) => strokeDabs(st, ta, tb).map(d => (d.mask = st.mask, d))); return this; }
  drop(d) { d = { ...this.defaults, ...d }; this.events.push((ta, tb) => dropDabs(d, ta, tb).map(x => (x.mask = d.mask, x))); return this; }
  dry(t0, dur, mul = 25) { (this.dries = this.dries || []).push([t0, t0 + dur, mul]); return this; }
  // lift paint inside poly: a total fraction amt, spread over dur seconds from t
  lift(l) { (this.lifts = this.lifts || []).push(l); return this; }
  // masking fluid over poly from t0 until t1 (lifted when that shape is painted)
  reserve(poly, t0, t1) { (this.reserves = this.reserves || []).push([poly, t0, t1]); return this; }
  // Only the part of the paper that is wet (touched within `settle` seconds, plus a margin) is simulated, and when nothing
  // is wet the layer rests. `fullSim` turns this off.
  advanceTo(t) {
    if (t < this.t - 1e-6 && this.t > (this.start || 0) + 1e-6) this._reset();
    const SETTLE = this.settle ?? 9, M = 80;
    while (this.t + this.dt <= t + 1e-6) {
      const ta = this.t, tb = this.t + this.dt;
      // a finished layer (dry, nothing left to paint) is frozen: skip its steps
      if (this.freezeAt !== undefined && ta >= this.freezeAt) { this.t = tb; continue; }
      const dabs = [];
      for (const ev of this.events) dabs.push(...ev(ta, tb));
      for (const d of dabs) {
        const r = d.r * 1.3;
        this.act.push([Math.min(d.a[0], d.b[0]) - r, Math.min(d.a[1], d.b[1]) - r, Math.max(d.a[0], d.b[0]) + r, Math.max(d.a[1], d.b[1]) + r, tb]);
      }
      for (const l of (this.lifts || [])) if (tb > l.t && ta < l.t + l.dur) {
        const xs = l.poly.map(p => p[0]), ys = l.poly.map(p => p[1]);
        this.act.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), tb]);
      }
      if (this.act.length && this.act[0][4] <= tb - SETTLE) this.act = this.act.filter(a => a[4] > tb - SETTLE);
      const resAct = (this.reserves || []).map(([, a, b], i) => (tb > a && tb <= b ? i : -1)).filter(i => i >= 0).join(',');
      if (!this.act.length && !this.fullSim && resAct === this._resKey) { this.t = tb; continue; }        // nothing wet anywhere: rest
      if (!this.fullSim && this.act.length) {
        let b0 = 1e9, b1 = 1e9, b2 = -1e9, b3 = -1e9;
        for (const a of this.act) { if (a[0] < b0) b0 = a[0]; if (a[1] < b1) b1 = a[1]; if (a[2] > b2) b2 = a[2]; if (a[3] > b3) b3 = a[3]; }
        this.sim.setActive([b0 - M, b1 - M, b2 + M, b3 + M]);
      } else this.sim.setActive(null);
      this.version = (this.version || 0) + 1;
      const groups = new Map();
      for (const d of dabs) { const k = d.mask || null; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); }
      const act = (this.reserves || []).map(([, a, b], i) => (tb > a && tb <= b ? i : -1)).filter(i => i >= 0).join(',');
      if (act !== this._resKey) { this.sim.setReserve(act ? act.split(',').map(i => this.reserves[+i][0]) : []); this._resKey = act; this.version++; }
      for (const [mask, list] of groups) this.sim.dabs(list, mask);
      for (const l of (this.lifts || [])) if (tb > l.t && ta < l.t + l.dur) this.sim.lift(l.poly, 1 - Math.pow(1 - l.amt, (Math.min(tb, l.t + l.dur) - Math.max(ta, l.t)) / l.dur), l.soft ?? 6);
      let mul = 1;
      // drying windows ease in over their first third
      for (const [a, b, m] of (this.dries || [])) if (tb > a && tb <= b) mul = Math.max(mul, 1 + (m - 1) * Math.min(1, (tb - a) / (0.33 * (b - a))));
      this.sim.params.evapMul = mul;
      if (this.onStep) this.onStep(this.sim, tb);
      this.sim.step(this.dt, this.sub);
      this.t = tb;
    }
  }
  // paint the current state into the frame surface (through its camera)
  // inv: optional placement (see layerInv) for a layer that moves, turns or squashes as a whole
  renderInto(S, comp, inv = null, amt = 1) {
    this._refresh();
    if (inv) comp.blitXf(this.surface, S, inv, amt); else comp.blit(this.surface, S, amt);
  }
  // a moving body that covers what is behind it: opts = { amt, poly (its silhouette in its own coords), polyAmt }
  renderOver(S, comp, inv, opts = {}) {
    this._refresh();
    comp.blitOver(this.surface, S, inv, opts);
  }
  _refresh() {
    if (this._rendered === this.version && this.version !== undefined) return;
    this.surface.clearCanvas();
    this.sim.render(this.surface);
    this._rendered = this.version;
  }
}
