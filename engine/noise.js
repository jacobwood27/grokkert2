// GLSL noise library. Integer (PCG) hashing so results are stable at large coordinates and across runs.
export const NOISE = /* glsl */`
uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
uint hu2(ivec2 p, uint seed){ return pcg(uint(p.x) ^ pcg(uint(p.y) ^ pcg(seed))); }
float h21(ivec2 p, float seed){ return float(hu2(p, uint(seed))) * (1.0/4294967295.0); }
vec2 h22(ivec2 p, float seed){ uint a = hu2(p, uint(seed)); uint b = pcg(a); return vec2(float(a), float(b)) * (1.0/4294967295.0); }
vec4 h24(ivec2 p, float seed){ uint a = hu2(p, uint(seed)); uint b = pcg(a); uint c = pcg(b); uint d = pcg(c);
  return vec4(float(a), float(b), float(c), float(d)) * (1.0/4294967295.0); }
float h11(float x, float seed){ return float(pcg(uint(int(floor(x))) ^ pcg(uint(seed)))) * (1.0/4294967295.0); }

float vnoise(vec2 p, float seed){
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0);
  ivec2 ii = ivec2(i);
  float a = h21(ii, seed), b = h21(ii+ivec2(1,0), seed), c = h21(ii+ivec2(0,1), seed), d = h21(ii+ivec2(1,1), seed);
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
vec2 grad2(ivec2 p, float seed){ float a = h21(p, seed) * 6.2831853; return vec2(cos(a), sin(a)); }
// gradient noise, roughly [-0.7, 0.7]
float gnoise(vec2 p, float seed){
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0);
  ivec2 ii = ivec2(i);
  float a = dot(grad2(ii, seed), f);
  float b = dot(grad2(ii+ivec2(1,0), seed), f-vec2(1,0));
  float c = dot(grad2(ii+ivec2(0,1), seed), f-vec2(0,1));
  float d = dot(grad2(ii+ivec2(1,1), seed), f-vec2(1,1));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
// fbm in about [-1, 1]
float fbm(vec2 p, float seed, int oct){
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 8; i++){ if (i >= oct) break; s += a * gnoise(p, seed + float(i) * 13.0); n += a; p = ROT * p * 2.03 + 17.1; a *= 0.5; }
  return s / n * 1.6;
}
float fbmv(vec2 p, float seed, int oct){ // value-noise fbm in [0,1]
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 8; i++){ if (i >= oct) break; s += a * vnoise(p, seed + float(i) * 7.0); n += a; p = ROT * p * 2.07 + 31.7; a *= 0.5; }
  return s / n;
}
// ridged / billowy for cauliflower blooms
float billow(vec2 p, float seed, int oct){
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 8; i++){ if (i >= oct) break; s += a * abs(gnoise(p, seed + float(i)*11.0)) * 2.0; n += a; p = ROT * p * 2.1 + 9.3; a *= 0.5; }
  return s / n;
}
// worley F1,F2
vec2 worley(vec2 p, float seed){
  vec2 i = floor(p); vec2 f = fract(p); float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    ivec2 c = ivec2(i) + ivec2(x, y);
    vec2 o = h22(c, seed);
    float d = length(vec2(x, y) + o - f);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return vec2(d1, d2);
}
vec2 warp(vec2 p, float seed, float amp, float scale){
  return p + amp * vec2(fbm(p * scale, seed, 3), fbm(p * scale + 41.3, seed + 5.0, 3));
}
float sat(float x){ return clamp(x, 0.0, 1.0); }
float remap(float x, float a, float b){ return sat((x - a) / (b - a)); }
`;

// Procedural washi: height (tooth for granulation / dry brush), fiber intensity, formation, fiber angle.
// w = world position in px (1 world unit = 1 px at zoom 1, 1080p). Deterministic for a given seed.
export const PAPER = /* glsl */`
float fiberLayer(vec2 w, float cell, float seed, float angBias, float angSpread, float width, out float ang){
  vec2 c = floor(w / cell);
  float best = 0.0; ang = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    ivec2 cc = ivec2(c) + ivec2(x, y);
    for (int k = 0; k < 2; k++){
      vec4 r = h24(cc * 3 + ivec2(k, 7*k), seed);
      vec2 ctr = (vec2(cc) + r.xy) * cell;
      float a = angBias + (r.z - 0.5) * angSpread;
      vec2 dir = vec2(cos(a), sin(a));
      vec2 d = w - ctr;
      float lx = dot(d, dir), ly = dot(d, vec2(-dir.y, dir.x));
      float L = cell * (0.7 + 1.5 * r.w);
      float curv = (h21(cc + ivec2(k*5, 3), seed + 3.0) - 0.5) * 2.2 / L;
      // and a slow irregular wobble: a fiber that is a perfect arc reads as drawn by a machine
      float yy = ly - curv * lx * lx - L * 0.022 * (sin(lx / L * 7.0 + r.x * 6.283) + 0.6 * sin(lx / L * 13.0 + r.y * 6.283));
      float wd = width * (0.55 + 0.9 * h21(cc + ivec2(9, k), seed + 9.0));
      float along = 1.0 - smoothstep(L * 0.35, L * 0.5, abs(lx));
      float v = (1.0 - smoothstep(0.0, wd, abs(yy))) * along * (0.35 + 0.65 * h21(cc + ivec2(k, 11), seed + 1.0));
      if (v > best){ best = v; ang = a; }
    }
  }
  return best;
}
// returns vec4(height 0..1, fiber 0..1, formation 0..1, fiberAngle)
vec4 paperAt(vec2 w, float seed){
  float form = 0.5 + 0.5 * fbm(w / 210.0, seed + 1.0, 5);
  float a1, a2, a3;
  float f1 = fiberLayer(w, 26.0, seed + 10.0, 0.25, 2.4, 0.85, a1);
  float f2 = fiberLayer(w, 58.0, seed + 20.0, 0.10, 2.0, 1.15, a2);
  float f3 = fiberLayer(w, 120.0, seed + 30.0, 0.0, 1.8, 1.5, a3);
  float fib = max(f1 * 0.75, max(f2 * 0.9, f3));
  float ang = f3 >= max(f1, f2) ? a3 : (f2 >= f1 ? a2 : a1);
  // tooth: rounded bumps (cellular) at two scales plus a little fine grain
  vec2 c1 = worley(w / 5.2, seed + 40.0), c2 = worley(w / 11.5, seed + 42.0);
  float bump = (1.0 - smoothstep(0.0, 0.9, c1.x)) * 0.6 + (1.0 - smoothstep(0.0, 1.0, c2.x)) * 0.4;
  float tooth = bump * 0.85 + vnoise(w / 1.8, seed + 41.0) * 0.15;
  float h = 0.5 + 0.20 * (form - 0.5) + 0.09 * fib + 0.34 * (tooth - 0.5);
  // bark inclusions: rare tiny dark specks and short dark fiber bits, as in kozo washi
  vec2 wc = worley(w / 38.0, seed + 50.0);
  float pick = h21(ivec2(floor(w / 38.0)), seed + 51.0);
  float inc = pick > 0.93 ? (1.0 - smoothstep(0.0, 0.035 + 0.03 * (pick - 0.93) * 14.0, wc.x)) : 0.0;
  // (short bits: long thin dark ones crossed whole skies as stray pen arcs)
  float dark = fiberLayer(w, 60.0, seed + 60.0, 0.4, 2.5, 0.6, ang);
  dark *= step(0.86, h21(ivec2(floor(w / 60.0)), seed + 61.0));
  return vec4(sat(h), fib, form, sat(inc + dark * 0.55));
}
`;
