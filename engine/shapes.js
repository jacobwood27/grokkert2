// Geometry helpers: seeded RNG, polygons, triangulation, smoothing, and sumi stroke ribbons.

export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashStr = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
export const rng = (...keys) => mulberry32(hashStr(keys.join('|')));
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeInOut = x => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const sineInOut = x => -(Math.cos(Math.PI * clamp01(x)) - 1) / 2;
export const expoOut = x => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp01(x)));

// smooth 1D value noise for JS-side wobble (deterministic)
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const h = n => mulberry32(hashStr(seed + ':' + n))();
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}

// ---------- polygons ----------
export function ellipse(cx, cy, rx, ry, n = 48, rot = 0) {
  const pts = [];
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return pts;
}

export function chaikin(pts, iters = 2, closed = true, cut = 0.25) {
  let p = pts;
  for (let k = 0; k < iters; k++) {
    const q = [];
    const n = p.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = p[i], b = p[(i + 1) % n];
      q.push([lerp(a[0], b[0], cut), lerp(a[1], b[1], cut)]);
      q.push([lerp(a[0], b[0], 1 - cut), lerp(a[1], b[1], 1 - cut)]);
    }
    if (!closed) { q.unshift(p[0]); q.push(p[n - 1]); }
    p = q;
  }
  return p;
}

export function polyArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; }
  return a / 2;
}

export function bbox(pts, pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}
export const unionBox = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);

// ear clipping for simple polygons -> flat triangle vertex list [x,y,x,y,...]
export function triangulate(poly) {
  const pts = polyArea(poly) < 0 ? poly.slice().reverse() : poly.slice(); // make CCW in y-down => area>0
  const idx = pts.map((_, i) => i);
  const out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inTri = (p, a, b, c) => {
    const d1 = cross(p, a, b), d2 = cross(p, b, c), d3 = cross(p, c, a);
    const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(neg && pos);
  };
  let guard = 0;
  while (idx.length > 3 && guard++ < 20000) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length];
      const a = pts[i0], b = pts[i1], c = pts[i2];
      if (cross(a, b, c) <= 1e-9) continue; // reflex or degenerate
      let ok = true;
      for (const j of idx) {
        if (j === i0 || j === i1 || j === i2) continue;
        if (inTri(pts[j], a, b, c)) { ok = false; break; }
      }
      if (!ok) continue;
      out.push(a[0], a[1], b[0], b[1], c[0], c[1]);
      idx.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) { // fallback: fan the rest (degenerate input)
      for (let i = 1; i < idx.length - 1; i++) out.push(...pts[idx[0]], ...pts[idx[i]], ...pts[idx[i + 1]]);
      return out;
    }
  }
  if (idx.length === 3) out.push(...pts[idx[0]], ...pts[idx[1]], ...pts[idx[2]]);
  return out;
}

// ---------- paths ----------
export function catmull(pts, spacing = 2, closed = false) {
  if (pts.length < 2) return pts.slice();
  const P = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(segLen / spacing));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[pts.length - 1]);
  return out;
}

export function arcLengths(p) {
  const L = [0];
  for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return L;
}

// sub-path between arc fractions a..b
export function subPath(p, a, b) {
  const L = arcLengths(p), tot = L[L.length - 1];
  const A = a * tot, B = b * tot, out = [];
  for (let i = 0; i < p.length; i++) {
    if (L[i] >= A && L[i] <= B) out.push(p[i]);
  }
  return out.length >= 2 ? out : p.slice(0, 2);
}

// ---------- sumi stroke ribbons ----------
// stroke: { pts, w (half-width px), seed, load=1, dry=0.3, start='press'|'taper'|'blunt', end='taper'|'stop'|'blunt',
//           wobble=0.15, spacing=1.5, closed=false, pressure: optional fn(s)->mult }
// vertex layout: aPos(2) aU(1) aV(1) aHW(1) aLen(1) aSeed(1) aLoad(1) aDry(1) = 9 floats
export const STROKE_LAYOUT = [['aPos', 2], ['aU', 1], ['aV', 1], ['aHW', 1], ['aLen', 1], ['aSeed', 1], ['aLoad', 1], ['aDry', 1]];

export function pressureProfile(s, st, L, w) {
  // s in [0,1]; returns width multiplier
  const hw = Math.max(w, 0.5);
  const startLen = Math.min(0.35, (hw * 2.2) / Math.max(L, 1));
  const endLen = Math.min(0.45, (hw * 4.0) / Math.max(L, 1));
  let m = 1;
  if (st.start === 'press') {
    // brush pressed down: fat knob that narrows into the body
    const x = s / startLen;
    m *= x < 1 ? 0.75 + 0.45 * Math.sin(Math.min(x, 1) * Math.PI * 0.5) + 0.15 * (1 - x) : 1.0;
  } else if (st.start === 'taper') {
    m *= smooth(0, startLen * 1.6, s) * 0.92 + 0.08;
  }
  if (st.end === 'taper') {
    m *= 0.06 + 0.94 * (1 - smooth(1 - endLen * 1.4, 1, s));
  } else if (st.end === 'stop') {
    const x = (s - (1 - endLen * 0.6)) / (endLen * 0.6);
    if (x > 0) m *= 1 + 0.18 * Math.sin(Math.min(x, 1) * Math.PI);
  }
  return m;
}

export function strokeGeometry(strokes, { margin = 1.8 } = {}) {
  const V = [];
  for (const st of strokes) {
    if (!st.pts || st.pts.length < 2) continue;
    const R = mulberry32(hashStr('stroke:' + st.seed));
    const path = st.raw ? st.pts : catmull(st.pts, st.spacing || 1.5, !!st.closed);
    const L = arcLengths(path);
    const tot = L[L.length - 1];
    if (tot < 0.5) continue;
    const w = st.w;
    const wob = st.wobble ?? 0.15;
    const ph = R() * 100;
    let n = path.length;
    const hw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const s = L[i] / tot;
      let m = pressureProfile(s, st, tot, w);
      if (st.pressure) m *= st.pressure(s);
      m *= 1 + wob * noise1(L[i] / (w * 6 + 8) + ph, st.seed);
      hw[i] = Math.max(0.15, w * m);
    }
    if (st.reveal !== undefined && st.reveal < 1) {           // drawn so far: the finished stroke, cut at the brush
      if (st.reveal <= 0) continue;
      const cutL = st.reveal * tot;
      let k = 1; while (k < n && L[k] < cutL) k++;
      n = Math.max(2, k);
      path.length = n;
    }
    // tangents / normals
    const nx = new Float32Array(n), ny = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      dx /= l; dy /= l;
      nx[i] = -dy; ny[i] = dx;
    }
    const seed = st.seed % 10000;
    const load = st.load ?? 1, dry = st.dry ?? 0.3;
    const push = (x, y, u, v, h) => V.push(x, y, u, v, h, tot, seed, load, dry);
    // start cap (extends backwards by hw*margin)
    {
      const h0 = hw[0], ext = h0 * margin;
      const tx = ny[0], ty = -nx[0]; // tangent = (dx,dy) = (ny, -nx)
      const [x, y] = path[0];
      const bx = x - tx * ext, by = y - ty * ext;
      const e = h0 * margin;
      push(bx + nx[0] * e, by + ny[0] * e, -ext, margin, h0);
      push(bx - nx[0] * e, by - ny[0] * e, -ext, -margin, h0);
      push(x + nx[0] * e, y + ny[0] * e, 0, margin, h0);
      push(bx - nx[0] * e, by - ny[0] * e, -ext, -margin, h0);
      push(x - nx[0] * e, y - ny[0] * e, 0, -margin, h0);
      push(x + nx[0] * e, y + ny[0] * e, 0, margin, h0);
    }
    for (let i = 0; i < n - 1; i++) {
      const [x0, y0] = path[i], [x1, y1] = path[i + 1];
      const e0 = hw[i] * margin, e1 = hw[i + 1] * margin;
      const a = [x0 + nx[i] * e0, y0 + ny[i] * e0], b = [x0 - nx[i] * e0, y0 - ny[i] * e0];
      const c = [x1 + nx[i + 1] * e1, y1 + ny[i + 1] * e1], d = [x1 - nx[i + 1] * e1, y1 - ny[i + 1] * e1];
      push(a[0], a[1], L[i], margin, hw[i]); push(b[0], b[1], L[i], -margin, hw[i]); push(c[0], c[1], L[i + 1], margin, hw[i + 1]);
      push(b[0], b[1], L[i], -margin, hw[i]); push(d[0], d[1], L[i + 1], -margin, hw[i + 1]); push(c[0], c[1], L[i + 1], margin, hw[i + 1]);
    }
    {
      const k = n - 1, h1 = hw[k], ext = h1 * margin;
      const tx = ny[k], ty = -nx[k];
      const [x, y] = path[k];
      const fx = x + tx * ext, fy = y + ty * ext;
      const e = h1 * margin;
      push(x + nx[k] * e, y + ny[k] * e, tot, margin, h1);
      push(x - nx[k] * e, y - ny[k] * e, tot, -margin, h1);
      push(fx + nx[k] * e, fy + ny[k] * e, tot + ext, margin, h1);
      push(x - nx[k] * e, y - ny[k] * e, tot, -margin, h1);
      push(fx - nx[k] * e, fy - ny[k] * e, tot + ext, -margin, h1);
      push(fx + nx[k] * e, fy + ny[k] * e, tot + ext, margin, h1);
    }
  }
  return new Float32Array(V);
}

export function strokesBBox(strokes, pad = 0) {
  let b = null;
  for (const s of strokes) b = unionBox(b, bbox(s.pts, s.w * 3 + pad));
  return b;
}
