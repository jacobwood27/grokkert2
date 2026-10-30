// Paint effects that operate on a whole frame canvas (post passes): wet bloom reveal, lift, etc.
import { NOISE } from './noise.js';

const HDR = /* glsl */`#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform vec3 uXf;
vec2 pixTD(){ return vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); }
vec2 worldAt(){ return (pixTD() - uXf.yz) / uXf.x; }
${NOISE}
`;

const BLUR4_FS = HDR + /* glsl */`
uniform sampler2D uSrc; uniform vec2 uDir; uniform float uSigma;
out vec4 o;
void main(){
  vec2 res = vec2(textureSize(uSrc, 0));
  vec2 uv = gl_FragCoord.xy / res;
  float step = max(1.0, uSigma / 4.0);
  int n = int(ceil(uSigma * 3.0 / step));
  vec4 acc = vec4(0); float ws = 0.0;
  for (int i = -40; i <= 40; i++){
    if (i < -n || i > n) continue;
    float x = float(i) * step; float w = exp(-0.5 * x * x / (uSigma * uSigma));
    acc += w * texture(uSrc, uv + uDir * x / res); ws += w;
  }
  o = acc / ws;
}`;

// Wet bloom reveal: water spreads from a drop; pigment follows the wet front, first soft and spread, then tightening as it dries.
const REVEAL_FS = HDR + /* glsl */`
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uC; uniform sampler2D uD;
uniform sampler2D uAb; uniform sampler2D uBb; uniform sampler2D uCb; uniform sampler2D uDb;
uniform vec2 uP0; uniform float uRw; uniform float uRp; uniform float uSpeed; uniform float uDropR; uniform float uSeed;
uniform float uDryT; uniform float uWetAmt;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec2 w = worldAt();
  vec2 d = w - uP0;
  float dist = length(d);
  // lobed, fibrous front
  float rr = dist * (1.0 + 0.24 * fbm(w / 300.0, uSeed, 3)) + 55.0 * fbm(w / 85.0, uSeed + 1.0, 4) + 9.0 * fbm(w / 14.0, uSeed + 2.0, 3);
  float wet = uRw - rr, pig = uRp - rr;
  float drop = uDropR - dist * (1.0 + 0.1 * fbm(w / 30.0, uSeed + 3.0, 3));
  float inWet = smoothstep(-2.5, 2.5, max(wet, drop));
  float inPig = smoothstep(-6.0, 10.0, pig);
  float age = max(pig, 0.0) / uSpeed;                  // seconds since the pigment arrived here
  float dry = smoothstep(0.05, uDryT, age);
  vec4 A = texelFetch(uA, ij, 0), B = texelFetch(uB, ij, 0), C = texelFetch(uC, ij, 0), D = texelFetch(uD, ij, 0);
  vec4 Ab = texelFetch(uAb, ij, 0), Bb = texelFetch(uBb, ij, 0), Cb = texelFetch(uCb, ij, 0), Db = texelFetch(uDb, ij, 0);
  // wet paint is darker and bleeds outward into the wet paper; it keeps its details, then dries lighter and the bleed sinks in
  float spread = 1.0 - dry;
  float feather = smoothstep(0.0, 30.0, pig);
  float tend = 0.6 + 0.8 * vnoise(w / 3.0, uSeed + 7.0);
  float k = inPig * mix(0.5, 1.0, feather);
  vec4 a = (A * (1.0 + 0.3 * spread) + max(Ab - A, 0.0) * 0.8 * spread * tend) * k;
  vec4 b = (B * (1.0 + 0.3 * spread) + max(Bb - B, 0.0) * 0.8 * spread * tend) * k;
  vec4 c = (C * (1.0 + 0.3 * spread) + max(Cb - C, 0.0) * 0.8 * spread * tend) * k;
  vec4 dd = (D * (1.0 + 0.3 * spread) + max(Db - D, 0.0) * 0.8 * spread * tend) * k;
  // paper wetness: shines where water has arrived, fades as it dries
  float wage = max(max(wet, drop), 0.0) / uSpeed;
  c.w = max(c.w, inWet * (1.0 - smoothstep(0.4, uDryT * 1.6, wage)) * 0.9 * uWetAmt);
  o0 = a; o1 = b; o2 = c; o3 = dd;
}`;

// Transition between two pigment canvases (A = outgoing, B = incoming) through a wet front.
// type 0 bloom (radial from uP0), 1 mist (a band sweeping along uDir), 2 wash (a wet edge sweeping along uDir), 3 cut
const TRANS_FS = HDR + /* glsl */`
uniform sampler2D uA0; uniform sampler2D uA1; uniform sampler2D uA2; uniform sampler2D uA3;
uniform sampler2D uB0; uniform sampler2D uB1; uniform sampler2D uB2; uniform sampler2D uB3;
uniform int uType; uniform float uP; uniform vec2 uP0; uniform vec2 uDir; uniform float uSeed; uniform float uSoft;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec2 w = worldAt();
  vec2 sp = pixTD() / uRes;                       // screen space 0..1 (transitions are staged on the frame)
  float n1 = fbm(w / 260.0, uSeed, 4), n2 = fbm(w / 60.0, uSeed + 3.0, 3), n3 = fbm(w / 14.0, uSeed + 5.0, 2);
  float f;
  if (uType == 0){
    float r = length((sp - uP0) * vec2(uRes.x / uRes.y, 1.0));
    float rr = r * (1.0 + 0.3 * n1) + 0.05 * n2 + 0.012 * n3;
    f = uP * 1.35 - rr;
  } else if (uType == 1){
    float x = dot(sp - 0.5, normalize(uDir)) + 0.5;
    f = uP * 1.5 - 0.25 - x + 0.18 * n1 + 0.05 * n2 + 0.01 * n3;
  } else if (uType == 2){
    float x = dot(sp - 0.5, normalize(uDir)) + 0.5;
    f = uP * 1.3 - 0.15 - x + 0.1 * n1 + 0.035 * n2 + 0.01 * n3;
  } else { f = uP >= 0.5 ? 1.0 : -1.0; }
  float m = smoothstep(-uSoft, uSoft, f);
  // near the front the paper is wet: pigment of both scenes spreads a little and a faint tide line forms
  float front = exp(-abs(f) / (uSoft * 1.2 + 1e-4));
  float tide = exp(-abs(f - uSoft * 0.2) / 0.004) * 0.35;
  vec4 A0 = texelFetch(uA0, ij, 0), A1 = texelFetch(uA1, ij, 0), A2 = texelFetch(uA2, ij, 0), A3 = texelFetch(uA3, ij, 0);
  vec4 B0 = texelFetch(uB0, ij, 0), B1 = texelFetch(uB1, ij, 0), B2 = texelFetch(uB2, ij, 0), B3 = texelFetch(uB3, ij, 0);
  float ka = (1.0 - m), kb = m;
  o0 = A0 * ka + B0 * kb; o1 = A1 * ka + B1 * kb; o2 = A2 * ka + B2 * kb; o3 = A3 * ka + B3 * kb;
  o0.x += tide * 0.02 * (uType == 3 ? 0.0 : 1.0);
  o2.w = max(o2.w, front * 0.8 * (uType == 3 ? 0.0 : 1.0));
}`;

const ADD_FS = HDR + /* glsl */`
uniform sampler2D uS0; uniform sampler2D uS1; uniform sampler2D uS2; uniform sampler2D uS3; uniform float uAmt;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){ ivec2 ij = ivec2(gl_FragCoord.xy);
  o0 = texelFetch(uS0, ij, 0) * uAmt; o1 = texelFetch(uS1, ij, 0) * uAmt; o2 = texelFetch(uS2, ij, 0) * uAmt; o3 = texelFetch(uS3, ij, 0) * uAmt; }`;

// Rain on a painting: each drop wets a spot, lifts pigment and pushes it to a dark bloom rim;
// as the page soaks, the paint runs down and thins; then the paper dries.
const RAIN_FS = HDR + /* glsl */`
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uC; uniform sampler2D uD;
uniform sampler2D uAb; uniform sampler2D uBb; uniform sampler2D uCb; uniform sampler2D uDb;
uniform vec4 uDrops[64]; uniform int uN; uniform float uT; uniform float uWet; uniform float uRun; uniform float uFade; uniform float uDry; uniform float uSeed;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
vec2 uvAt(vec2 pixTD, vec2 res){ return vec2(pixTD.x / res.x, 1.0 - pixTD.y / res.y); }
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec2 w = worldAt();
  vec2 p = pixTD();
  vec2 res = vec2(textureSize(uA, 0));
  // --- drops: irregular blooms, pale centers, dark crinkled rims ---
  float lift = 0.0, rim = 0.0, wetL = 0.0;
  for (int i = 0; i < 64; i++){
    if (i >= uN) break;
    vec4 dr = uDrops[i];
    float a = uT - dr.z;
    if (a < 0.0) continue;
    vec2 dv = w - dr.xy;
    float d = length(dv);
    if (d > dr.w * 2.0) continue;
    float ang = atan(dv.y, dv.x);
    float fi = float(i);
    float shape = 1.0 + 0.32 * gnoise(vec2(cos(ang), sin(ang)) * 1.6 + fi * 7.1, uSeed) + 0.12 * gnoise(vec2(cos(ang), sin(ang)) * 5.0 + fi, uSeed + 1.0);
    float grow = 1.0 - exp(-a / 0.22);
    float R = dr.w * grow * shape;
    float dn = d + 1.6 * gnoise(w / 2.2, uSeed + fi);                     // crinkled edge
    float inside = 1.0 - smoothstep(R - 1.5, R + 0.8, dn);
    float settle = smoothstep(0.1, 0.9, a);
    lift += inside * (0.35 + 0.3 * settle) * (0.8 + 0.4 * vnoise(w / 4.0, uSeed + fi));
    rim += exp(-abs(dn - R) / (1.3 + 0.8 * settle)) * settle * (0.8 + 0.5 * vnoise(w / 3.0, uSeed + fi + 3.0));
    wetL = max(wetL, inside * (1.0 - smoothstep(1.0, 3.2, a)));
  }
  lift = clamp(lift, 0.0, 0.85);
  // --- the soaked page runs: pigment from above trickles down in drips of different lengths ---
  float col = 0.55 + 0.45 * fbm(vec2(w.x / 26.0, 3.1), uSeed + 5.0, 3) + 0.25 * vnoise(vec2(w.x / 7.0, 1.7), uSeed + 6.0);
  float len = uRun * max(col, 0.05) * uXf.x;
  vec4 sA = vec4(0), sB = vec4(0), sC = vec4(0), sD = vec4(0); float ws = 0.0;
  for (int k = 0; k < 10; k++){
    float f = float(k) / 9.0;
    float wk = exp(-f * 1.2) * (1.0 + 0.8 * f * f);                          // darker drip tips
    vec2 uv = uvAt(p - vec2(0.0, len * f), res);
    sA += texture(uAb, uv) * wk; sB += texture(uBb, uv) * wk; sC += texture(uCb, uv) * wk; sD += texture(uDb, uv) * wk; ws += wk;
  }
  sA /= ws; sB /= ws; sC /= ws; sD /= ws;
  vec4 A = texelFetch(uA, ij, 0), B = texelFetch(uB, ij, 0), C = texelFetch(uC, ij, 0), D = texelFetch(uD, ij, 0);
  vec4 Ab = texelFetch(uAb, ij, 0), Bb = texelFetch(uBb, ij, 0), Cb = texelFetch(uCb, ij, 0), Db = texelFetch(uDb, ij, 0);
  float soak = clamp(uWet, 0.0, 1.0);
  float runMix = clamp(uRun / 60.0, 0.0, 1.0) * soak;
  // wet paint softens (spreads) and runs
  A = mix(mix(A, Ab, soak * 0.6), sA, runMix * 0.85); B = mix(mix(B, Bb, soak * 0.6), sB, runMix * 0.85);
  C = mix(mix(C, Cb, soak * 0.6), sC, runMix * 0.85); D = mix(mix(D, Db, soak * 0.6), sD, runMix * 0.85);
  float keep = (1.0 - lift) * uFade;
  float rk = min(rim, 1.6) * 0.95 * uFade * (1.0 - runMix * 0.7);
  o0 = A * keep + Ab * rk; o1 = B * keep + Bb * rk; o2 = C * keep + Cb * rk; o3 = D * keep + Db * rk;
  o2.w = clamp(max(max(C.w, soak * (1.0 - uDry)), wetL * (1.0 - uDry)), 0.0, 1.0);
}`;

export class FX {
  constructor(film) {
    this.film = film;
    const G = film.G, W = film.W, H = film.H;
    this.tmp = G.target(W, H);
    this.bl = [G.target(W, H), G.target(W, H), G.target(W, H), G.target(W, H)];
  }
  blurCanvas(S, sigma) {
    const G = this.film.G;
    [S.A, S.B, S.C, S.D].forEach((src, i) => {
      G.pass(BLUR4_FS, { target: this.tmp, uniforms: { uSrc: src, uDir: [1, 0], uSigma: sigma } });
      G.pass(BLUR4_FS, { target: this.bl[i], uniforms: { uSrc: this.tmp, uDir: [0, 1], uSigma: sigma } });
    });
  }
  // rain: drops = [[x, y, tLand, rMax], ...] (<=64 active), p = {t, wet, run, fade, dry, seed, sigma}
  rain(S, drops, p) {
    const film = this.film, G = film.G, out = S.aux;
    this.blurCanvas(S, (p.sigma ?? 6) * S.xf[0]);
    out.setXf(S.xf);
    const arr = new Float32Array(64 * 4);
    drops.slice(-64).forEach((d, i) => arr.set(d, i * 4));
    G.pass(RAIN_FS, { target: out.canvas, uniforms: {
      uXf: S.xf, uA: S.A, uB: S.B, uC: S.C, uD: S.D, uAb: this.bl[0], uBb: this.bl[1], uCb: this.bl[2], uDb: this.bl[3],
      uDrops: arr, uN: Math.min(64, drops.length), uT: p.t, uWet: p.wet, uRun: p.run, uFade: p.fade, uDry: p.dry, uSeed: p.seed ?? 5 } });
    return out;
  }

  // add the pigment of surface src into surface dst (same transform)
  addSurface(dst, src, amt = 1) {
    this.film.G.pass(ADD_FS, { target: dst.canvas, blend: 'add', uniforms: { uS0: src.A, uS1: src.B, uS2: src.C, uS3: src.D, uAmt: amt } });
  }

  // mix two canvases (surfaces A,B) into film.frame2 with a wet front; p: {type, p, p0, dir, seed, soft}
  transition(SA, SB, p) {
    const film = this.film, G = film.G, out = film.frameT;
    out.setXf(SB.xf);
    const types = { bloom: 0, mist: 1, wash: 2, cut: 3 };
    G.pass(TRANS_FS, { target: out.canvas, uniforms: {
      uXf: SB.xf, uA0: SA.A, uA1: SA.B, uA2: SA.C, uA3: SA.D, uB0: SB.A, uB1: SB.B, uB2: SB.C, uB3: SB.D,
      uType: types[p.type] ?? 2, uP: p.p, uP0: p.p0 || [0.5, 0.5], uDir: p.dir || [1, 0], uSeed: p.seed ?? 11, uSoft: p.soft ?? 0.02 } });
    return out;
  }

  // p: {p0:[x,y], rw, rp, speed, dropR, dryT, seed, sigma}
  reveal(S, p) {
    const film = this.film, G = film.G, out = S.aux || film.frame2;
    this.blurCanvas(S, (p.sigma ?? 9) * S.xf[0]);
    out.setXf(S.xf);
    G.pass(REVEAL_FS, { target: out.canvas, uniforms: {
      uXf: S.xf, uA: S.A, uB: S.B, uC: S.C, uD: S.D, uAb: this.bl[0], uBb: this.bl[1], uCb: this.bl[2], uDb: this.bl[3],
      uP0: p.p0, uRw: p.rw, uRp: p.rp, uSpeed: p.speed, uDropR: p.dropR ?? 0, uSeed: p.seed ?? 3, uDryT: p.dryT ?? 1.2, uWetAmt: p.wetAmt ?? 1 } });
    return out;
  }
}
