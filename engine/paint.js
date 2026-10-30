// Painter: paints washes and sumi strokes into a pigment canvas (3 x RGBA16F = 12 channels) on simulated washi.
// A Surface is a render region with its own world->pixel transform: plates (world-space paintings baked once)
// and the frame (screen space through the camera) use the same primitives.
import { NOISE, PAPER } from './noise.js';
import { mixWeights } from './pigments.js';
import { triangulate, strokeGeometry, STROKE_LAYOUT, bbox, unionBox } from './shapes.js';

const HDR = /* glsl */`#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform vec3 uXf;
vec2 pixTD(){ return vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); }
vec2 worldAt(){ return (pixTD() - uXf.yz) / uXf.x; }
${NOISE}
`;

const GEOM_VS = /* glsl */`#version 300 es
precision highp float;
in vec2 aPos;
uniform vec2 uRes; uniform vec3 uXf;
void main(){ vec2 p = aPos * uXf.x + uXf.yz; gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0); }`;

const FILL_FS = HDR + `uniform float uVal; out vec4 o; void main(){ o = vec4(uVal, 0, 0, 1); }`;

const STROKE_VS = /* glsl */`#version 300 es
precision highp float;
in vec2 aPos; in float aU; in float aV; in float aHW; in float aLen; in float aSeed; in float aLoad; in float aDry;
uniform vec2 uRes; uniform vec3 uXf;
out float vU; out float vV; out float vHW; out float vLen; out float vSeed; out float vLoad; out float vDry;
void main(){
  vU = aU; vV = aV; vHW = aHW; vLen = aLen; vSeed = aSeed; vLoad = aLoad; vDry = aDry;
  vec2 p = aPos * uXf.x + uXf.yz;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

const STROKE_FS = HDR + /* glsl */`
in float vU; in float vV; in float vHW; in float vLen; in float vSeed; in float vLoad; in float vDry;
uniform sampler2D uPaper;
uniform float uRough, uBristles, uInk, uPool, uKasure, uCore, uStriate;
out vec4 o;
void main(){
  float h = texelFetch(uPaper, ivec2(gl_FragCoord.xy), 0).x;
  float s = clamp(vU / max(vLen, 1.0), 0.0, 1.0);
  float d;
  if (vU < 0.0) d = length(vec2(vU / vHW, vV));
  else if (vU > vLen) d = length(vec2((vU - vLen) / vHW, vV));
  else d = abs(vV);
  float px = 1.0 / max(vHW * uXf.x, 0.3);
  float side = vV > 0.0 ? 1.0 : -1.0;
  // ragged edge: several scales along the stroke, plus the paper tooth
  float en = gnoise(vec2(vU / (4.0 + vHW * 1.2), side * 7.3), vSeed) * 0.55
           + gnoise(vec2(vU / 1.6, side * 3.1 + 11.0), vSeed + 4.0) * 0.35
           + gnoise(vec2(vU / 0.7, side * 5.7 + 3.0), vSeed + 6.0) * 0.2 * px * 3.0
           + (h - 0.5) * 0.9;
  float edge = 1.0 + uRough * en;
  float cov = 1.0 - smoothstep(edge - px * 1.2, edge + px * 1.0, d);
  if (cov <= 0.001) discard;
  // bristle striation along the stroke
  float stretch = 7.0 + vHW * 1.6;
  float b1 = vnoise(vec2(vV * uBristles + vSeed * 0.37, vU / stretch), vSeed + 2.0);
  float b2 = vnoise(vec2(vV * uBristles * 2.6 + vSeed * 0.71, vU / (stretch * 0.45)), vSeed + 5.0);
  float br = mix(b1, b2, 0.45);
  // ink load falls along the stroke; dry brush opens gaps where bristles and paper peaks meet
  float load = vLoad * (1.0 - vDry * pow(s, 1.15));
  float g = br * 0.58 + h * 0.46 + d * 0.16;
  float gap = uKasure * smoothstep(load - 0.14, load + 0.03, g);
  float ink = cov * (1.0 - gap);
  float along = 1.0 - vDry * 0.45 * pow(s, 1.2) + 0.14 * gnoise(vec2(vU / 55.0, 0.5), vSeed + 8.0);
  float dens = uInk * along * (1.0 - uStriate * 0.5 + uStriate * 0.75 * br) * mix(1.0, 0.72 + 0.4 * smoothstep(0.35, 0.95, d), uCore);
  float pool = exp(-max(vU, 0.0) / (vHW * 2.2)) + 0.6 * exp(-max(vLen - vU, 0.0) / (vHW * 1.5));
  dens *= 1.0 + uPool * pool;
  o = vec4(ink * dens, 0, 0, 1);
}`;

const BLUR_FS = HDR + /* glsl */`
uniform sampler2D uSrc; uniform vec2 uDir; uniform float uSigma;
out vec4 o;
void main(){
  vec2 res = vec2(textureSize(uSrc, 0));
  vec2 uv = gl_FragCoord.xy / res;
  if (uSigma < 0.3){ o = texture(uSrc, uv); return; }
  float step = max(1.0, uSigma / 4.0);
  int n = int(ceil(uSigma * 3.0 / step));
  vec4 acc = vec4(0); float wsum = 0.0;
  for (int i = -48; i <= 48; i++){
    if (i < -n || i > n) continue;
    float x = float(i) * step;
    float w = exp(-0.5 * x * x / (uSigma * uSigma));
    acc += w * texture(uSrc, uv + uDir * x / res);
    wsum += w;
  }
  o = acc / wsum;
}`;

// shape pass: sample the (softened) coverage at a displaced position -> irregular edges with real amplitude in px
const SHAPE_FS = HDR + /* glsl */`
uniform sampler2D uSrc; uniform sampler2D uPaper;
uniform float uSoft, uSeed, uThr, uFiberBleed;
uniform vec3 uDisp; uniform vec3 uDispScale;
uniform vec2 uLocal;
out vec4 o;
void main(){
  vec2 w = worldAt(); vec2 lw = w - uLocal;
  vec2 d = uDisp.x * vec2(fbm(lw / uDispScale.x, uSeed, 3), fbm(lw / uDispScale.x + 31.7, uSeed + 1.0, 3))
         + uDisp.y * vec2(fbm(lw / uDispScale.y, uSeed + 2.0, 3), fbm(lw / uDispScale.y + 17.3, uSeed + 3.0, 3))
         + uDisp.z * vec2(gnoise(lw / uDispScale.z, uSeed + 4.0), gnoise(lw / uDispScale.z + 5.1, uSeed + 5.0));
  vec2 pix = pixTD() + d * uXf.x;
  float m = texture(uSrc, vec2(pix.x / uRes.x, 1.0 - pix.y / uRes.y)).x;
  vec4 pp = texelFetch(uPaper, ivec2(gl_FragCoord.xy), 0);
  float v = m + uFiberBleed * pp.y * 0.4 * smoothstep(0.12, 0.45, m) + (pp.x - 0.5) * 0.10;
  o = vec4(smoothstep(uThr - uSoft, uThr + uSoft, v), 0, 0, 1);
}`;

const WASH_FS = HDR + /* glsl */`
uniform sampler2D uM; uniform sampler2D uMb; uniform sampler2D uPaper; uniform sampler2D uClip;
uniform float uHasClip;
uniform vec4 uWA; uniform vec4 uWB; uniform vec4 uWC;
uniform float uDens, uRim, uMottle, uMottleScale, uGran, uFlocc, uSeed, uPool, uTide, uDryTex;
uniform float uStreak, uStreakAng, uStreakLen;
uniform vec4 uBok;      // fromX, fromY, angle, len
uniform vec2 uBokVal;   // value at start, value at end
uniform float uBloom, uBloomScale, uBloomThr;
uniform vec2 uLocal;
uniform vec4 uGrow; uniform float uGrowSpeed, uGrowWet;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float M = texelFetch(uM, ij, 0).x;
  if (M < 0.002){ discard; }
  float dryK = 1.0, wetK = 0.0;
  if (uGrow.z < 1e8){
    vec2 wg = worldAt();
    float dg = length(wg - uGrow.xy) * (1.0 + 0.28 * fbm(wg / 70.0, uSeed + 51.0, 3)) + 10.0 * fbm(wg / 13.0, uSeed + 52.0, 2);
    float front = uGrow.z - dg;
    float g = smoothstep(-uGrow.w, uGrow.w, front);
    if (g < 0.002) discard;
    M *= g;
    float age = max(front, 0.0) / max(uGrowSpeed, 1.0);
    dryK = smoothstep(0.0, 0.9, age);
    wetK = uGrowWet * (1.0 - smoothstep(0.2, 1.6, age)) * g;
  }
  float Mb = texelFetch(uMb, ij, 0).x;
  vec4 pp = texelFetch(uPaper, ij, 0);
  float h = pp.x;
  vec2 w = worldAt();
  vec2 lw = w - uLocal;
  // uneven pigment: large soft pooling + mid mottling
  float m1 = fbm(lw / uMottleScale, uSeed + 1.0, 4);
  float m2 = fbm(lw / (uMottleScale * 0.28), uSeed + 21.0, 3);
  float mott = 1.0 + uMottle * (0.62 * m1 + 0.38 * m2);
  float pl = smoothstep(0.05, 0.55, fbm(warp(lw / (uMottleScale * 1.4), uSeed + 23.0, 0.4, 1.3), uSeed + 24.0, 4));
  mott += uPool * pl;
  vec2 sd = vec2(cos(uStreakAng), sin(uStreakAng));
  vec2 sp = vec2(dot(lw, sd), dot(lw, vec2(-sd.y, sd.x)));
  float streak = 1.0 + uStreak * fbm(vec2(sp.x / uStreakLen, sp.y / 9.0), uSeed + 2.0, 3);
  float bok = 1.0;
  if (uBok.w > 0.0){
    vec2 bd = vec2(cos(uBok.z), sin(uBok.z));
    float x = dot(w - uBok.xy, bd) / uBok.w + 0.1 * fbm(w / 80.0, uSeed + 7.0, 3);
    bok = mix(uBokVal.x, uBokVal.y, smoothstep(0.0, 1.0, x));
  }
  // dried edge: pigment carried to the rim, thin and strong, broken in places
  float edge = max(M - Mb, 0.0);
  float rimN = 0.35 + 1.1 * smoothstep(0.2, 0.8, vnoise(lw / 14.0, uSeed + 3.0)) * (0.7 + 0.5 * vnoise(lw / 3.0, uSeed + 4.0));
  float P = uDens * bok * (M * mott * streak * (1.0 + 0.25 * (1.0 - dryK)) + uRim * edge * rimN * 3.2 * dryK);
  // tide lines: thin hard lines where a drying front paused
  if (uTide > 0.0){
    float tf = fbm(warp(lw / (uMottleScale * 1.8), uSeed + 31.0, 0.3, 1.1), uSeed + 32.0, 3);
    float tl = exp(-abs(tf - 0.22) / 0.010) + 0.6 * exp(-abs(tf + 0.30) / 0.008);
    tl *= smoothstep(0.35, 0.75, vnoise(lw / (uMottleScale * 2.5), uSeed + 33.0));
    P += uTide * uDens * bok * tl * M * 1.4;
  }
  // cauliflower backruns
  if (uBloom > 0.0){
    vec2 q = warp(lw / uBloomScale, uSeed + 13.0, 0.3, 1.2);
    float bf = fbm(q, uSeed + 11.0, 3) + 0.10 * billow(lw / (uBloomScale * 0.12), uSeed + 12.0, 3);
    float inside = smoothstep(uBloomThr, uBloomThr + 0.06, bf);
    float rim = exp(-max(uBloomThr - bf, 0.0) / 0.03) * (1.0 - smoothstep(uBloomThr, uBloomThr + 0.012, bf));
    float center = smoothstep(uBloomThr + 0.02, uBloomThr + 0.25, bf);
    P *= 1.0 - uBloom * (0.35 * inside + 0.35 * center);
    P += uBloom * uDens * bok * 1.3 * rim * M * (0.6 + 0.8 * vnoise(lw / 3.5, uSeed + 17.0));
  }
  // granulation and flocculation
  float clump = smoothstep(0.62, 0.92, vnoise(w / 4.6, uSeed + 9.0)) * 0.8 - 0.12;
  float gr = 1.0 + uGran * (0.5 - h) * 2.6 + uFlocc * clump * 1.8 + uGran * 0.3 * (vnoise(w / 9.0, uSeed + 19.0) - 0.5);
  P *= max(gr, 0.08);
  // dry-brush wash: pigment skips the paper peaks
  if (uDryTex > 0.0){
    float dt = smoothstep(uDryTex - 0.1, uDryTex + 0.1, (1.0 - h) * 0.8 + 0.35 * vnoise(vec2(sp.x / 30.0, sp.y / 2.0), uSeed + 41.0));
    P *= dt;
  }
  if (uHasClip > 0.5) P *= texelFetch(uClip, ij, 0).x;
  o0 = P * uWA; o1 = P * uWB; o2 = P * uWC; o3 = vec4(0);
  o2.w += wetK * M;
}`;

// ink bleed (nijimi along fibers) + compose to canvas
const INK_FS = HDR + /* glsl */`
uniform sampler2D uInkRaw; uniform sampler2D uInkBlur; uniform sampler2D uPaper; uniform sampler2D uClip;
uniform float uHasClip, uBleed, uSeed, uAlpha;
uniform vec4 uWA; uniform vec4 uWB; uniform vec4 uWC;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float raw = texelFetch(uInkRaw, ij, 0).x;
  float bl = texelFetch(uInkBlur, ij, 0).x;
  vec4 pp = texelFetch(uPaper, ij, 0);
  vec2 w = worldAt();
  float fib = smoothstep(0.08, 0.5, pp.y);
  // ink wicks outward along fibers (hair-like tendrils) and leaves a pale halo
  float wick = bl * uBleed * (0.15 + 1.25 * fib) * (0.55 + 0.9 * vnoise(w / 2.6, uSeed + 1.0));
  float halo = smoothstep(0.015, 0.2, bl) * uBleed * 0.14 * (0.4 + pp.x);
  float P = max(raw, 0.0) + max(wick - raw, 0.0) * 0.8 + halo * (1.0 - smoothstep(0.0, 0.25, raw));
  if (P < 0.001) discard;
  if (uHasClip > 0.5) P *= texelFetch(uClip, ij, 0).x;
  P *= uAlpha;
  o0 = P * uWA; o1 = P * uWB; o2 = P * uWC; o3 = vec4(0);
}`;

const KNOCK_FS = HDR + /* glsl */`
uniform sampler2D uMask; uniform float uAmt; uniform float uKeepWet;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  float m = texelFetch(uMask, ivec2(gl_FragCoord.xy), 0).x * uAmt;
  float k = 1.0 - clamp(m, 0.0, 1.0);
  o0 = vec4(k); o1 = vec4(k); o2 = vec4(k, k, k, mix(k, 1.0, uKeepWet)); o3 = vec4(k);
}`;

const METAL_FS = HDR + /* glsl */`
uniform sampler2D uM; uniform sampler2D uClip; uniform float uHasClip;
uniform vec2 uAmt; uniform float uSeed; uniform vec2 uLocal;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float m = texelFetch(uM, ij, 0).x;
  if (m < 0.002) discard;
  vec2 lw = worldAt() - uLocal;
  float patchy = 0.75 + 0.35 * fbm(lw / 14.0, uSeed, 3);
  float c = clamp(m * patchy, 0.0, 1.0);
  if (uHasClip > 0.5) c *= texelFetch(uClip, ij, 0).x;
  o0 = vec4(0); o1 = vec4(0); o2 = vec4(c * uAmt.x, c * uAmt.y, 0, 0); o3 = vec4(0);
}`;

const IMAGE_FS = HDR + /* glsl */`
uniform sampler2D uImg; uniform vec4 uRect; uniform vec3 uWhite; uniform float uStrength, uGamma, uLift, uSat;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main(){
  vec2 w = worldAt();
  vec2 uv = (w - uRect.xy) / (uRect.zw - uRect.xy);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
  vec3 c = toLin(texture(uImg, vec2(uv.x, uv.y)).rgb);
  vec3 t = clamp(c / uWhite, 0.004, 1.0);
  vec3 D = -log(t);
  D = max(D - uLift, 0.0);
  D = pow(D, vec3(uGamma)) * uStrength;
  D = mix(vec3(dot(D, vec3(0.3333))), D, uSat);
  o0 = vec4(0); o1 = vec4(0); o2 = vec4(0); o3 = vec4(D, 0.0);
}`;

const TEXCOV_FS = HDR + /* glsl */`
uniform sampler2D uTex; uniform vec4 uRect; uniform float uRevealX; out vec4 o;
void main(){
  vec2 w = worldAt();
  vec2 uv = (w - uRect.xy) / (uRect.zw - uRect.xy);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(0); return; }
  float edge = uRevealX + 14.0 * fbm(w / 30.0, 5.0, 3);
  o = vec4(texture(uTex, uv).a * (1.0 - smoothstep(edge - 6.0, edge + 6.0, w.x)), 0, 0, 1);
}`;

const PAPER_FS = HDR + PAPER + /* glsl */`
uniform float uSeed; out vec4 o;
void main(){ o = paperAt(worldAt(), uSeed); }`;

const COPY_MAX_FS = HDR + `uniform sampler2D uA; uniform sampler2D uB; out vec4 o;
void main(){ ivec2 ij = ivec2(gl_FragCoord.xy); o = vec4(max(texelFetch(uA, ij, 0).x, texelFetch(uB, ij, 0).x), 0, 0, 1); }`;

export class Surface {
  // w,h in pixels; xf = [scale, ox, oy]: pix = world*scale + o
  constructor(G, w, h, xf, { paperSeed = 1, noScratch = false, sharePaper = null } = {}) {
    this.G = G; this.w = w; this.h = h; this.xf = xf.slice();
    this.A = G.target(w, h); this.B = G.target(w, h); this.C = G.target(w, h); this.D = G.target(w, h);
    this.canvas = G.mrt([this.A, this.B, this.C, this.D]);
    this.paper = sharePaper || G.target(w, h);
    this.ownPaper = !sharePaper;
    this.s = noScratch ? [] : [0, 1, 2, 3].map(() => G.target(w, h, { fmt: 'r16f' }));
    this.clip = noScratch ? null : G.target(w, h, { fmt: 'r16f' });
    this.paperSeed = paperSeed;
    this.paperXf = null;
  }
  dispose() {
    const G = this.G;
    [this.A, this.B, this.C, this.D, this.clip, ...this.s].forEach(t => G.free(t));
    if (this.ownPaper) G.free(this.paper);
    G.gl.deleteFramebuffer(this.canvas.fb);
  }
  // after a plate is painted only the pigment canvas is needed
  freeScratch() {
    const G = this.G;
    this.s.forEach(t => G.free(t)); this.s = [];
    G.free(this.clip); this.clip = null;
    if (this.ownPaper) { G.free(this.paper); this.paper = null; }
  }
  clearScratch() { for (const t of this.s) this.G.clear(t); }
  setXf(xf) { this.xf = xf.slice(); }
  U(extra = {}) { return { uXf: this.xf, ...extra }; }

  bakePaper(force = false) {
    const key = this.xf.join(',') + ':' + this.paperSeed;
    if (!force && this.paperXf === key) return;
    this.G.pass(PAPER_FS, { target: this.paper, uniforms: this.U({ uSeed: this.paperSeed }) });
    this.paperXf = key;
  }
  clearCanvas() { this.G.clear(this.canvas); }

  // world bbox -> scissor rect in GL coords (bottom-left origin), clamped; null if off-surface
  scissor(wb) {
    if (!wb) return null;
    const [s, ox, oy] = this.xf;
    let x0 = Math.floor(wb[0] * s + ox), x1 = Math.ceil(wb[2] * s + ox);
    let y0 = Math.floor(wb[1] * s + oy), y1 = Math.ceil(wb[3] * s + oy);
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(this.w, x1); y1 = Math.min(this.h, y1);
    if (x1 <= x0 || y1 <= y0) return 'empty';
    return [x0, this.h - y1, x1 - x0, y1 - y0];
  }

  // ---- rasterization ----
  rasterPolys(polys, dst, { value = 1, blend = 'max', clear = true, sc = null } = {}) {
    const G = this.G;
    if (clear) { G.clear(dst); }
    const tri = [];
    for (const p of polys) tri.push(...triangulate(p));
    G.geom(GEOM_VS, FILL_FS, new Float32Array(tri), [['aPos', 2]], { target: dst, uniforms: this.U({ uVal: value }), blend, scissor: sc });
  }
  rasterStrokes(strokes, dst, { rough = 0.22, bristles = 9, ink = 1, pool = 0.25, kasure = 1, core = 0.4, striate = 0.5, clear = true, sc = null } = {}) {
    const G = this.G;
    if (clear) G.clear(dst);
    const data = strokeGeometry(strokes);
    G.geom(STROKE_VS, STROKE_FS, data, STROKE_LAYOUT, {
      target: dst, blend: 'max', scissor: sc,
      uniforms: this.U({ uPaper: this.paper, uRough: rough, uBristles: bristles, uInk: ink, uPool: pool, uKasure: kasure,
        uCore: core, uStriate: striate }),
    });
  }
  blur(src, dst, tmp, sigma, sc) {
    const G = this.G;
    G.pass(BLUR_FS, { target: tmp, uniforms: this.U({ uSrc: src, uDir: [1, 0], uSigma: sigma * this.xf[0] }), scissor: sc });
    G.pass(BLUR_FS, { target: dst, uniforms: this.U({ uSrc: tmp, uDir: [0, 1], uSigma: sigma * this.xf[0] }), scissor: sc });
  }
  // displaced-edge mask from blurred coverage src -> dst
  _shape(src, dst, o, sc, defaults = {}) {
    const e = o.edge ?? defaults.edge ?? [7, 2.2, 0.8];
    const es = o.edgeScale ?? defaults.edgeScale ?? [90, 18, 3.5];
    this.G.pass(SHAPE_FS, { target: dst, scissor: sc, uniforms: this.U({
      uSrc: src, uPaper: this.paper, uSoft: o.thrSoft ?? defaults.thrSoft ?? 0.06, uSeed: o.seed ?? 1, uThr: o.thr ?? defaults.thr ?? 0.5,
      uFiberBleed: o.fiberBleed ?? 0.0, uDisp: e, uDispScale: es, uLocal: o.local || [0, 0] }) });
  }

  // ---- wash ----
  // shape: {polys:[...], subtract?:[...]} or {strokes:[...], strokeOpts} ; all lengths in world px
  wash(shape, o = {}) {
    const G = this.G;
    const soft = o.soft ?? 1.2;             // blur sigma of the raw shape before thresholding (px)
    const rimW = o.rimW ?? 1.6;             // width of the dried dark edge (px)
    const e = o.edge ?? [7, 2.2, 0.8];
    const pad = soft * 3 + rimW * 3 + (o.pad ?? 16) + e[0] * 1.6 + e[1] * 1.6 + e[2];
    const wb = shape.polys ? shape.polys.reduce((b, p) => unionBox(b, bbox(p, pad)), null)
             : shape.texture ? [shape.rect[0] - pad, shape.rect[1] - pad, shape.rect[2] + pad, shape.rect[3] + pad]
             : shape.strokes.reduce((b, s) => unionBox(b, bbox(s.pts, s.w * 2 + pad)), null);
    const sc = this.scissor(wb);
    if (sc === 'empty') return;
    this.clearScratch();
    const [s0, s1, s2, s3] = this.s;
    if (shape.polys) this.rasterPolys(shape.polys, s0, { sc });
    else if (shape.texture) G.pass(TEXCOV_FS, { target: s0, scissor: sc, uniforms: this.U({ uTex: shape.texture, uRect: shape.rect, uRevealX: shape.revealX ?? 1e9 }) });
    else this.rasterStrokes(shape.strokes, s0, { kasure: 0, striate: 0, pool: 0, core: 0, ...(shape.strokeOpts || {}), sc });
    if (shape.subtract) { // reserved paper
      this.rasterPolys(shape.subtract, s3, { sc });
      G.pass(HDR + `uniform sampler2D uA; uniform sampler2D uB; out vec4 o; void main(){ ivec2 ij=ivec2(gl_FragCoord.xy); o=vec4(max(texelFetch(uA,ij,0).x - texelFetch(uB,ij,0).x, 0.0),0,0,1);} `,
        { target: s1, uniforms: this.U({ uA: s0, uB: s3 }), scissor: sc });
      G.pass(COPY_MAX_FS, { target: s0, uniforms: this.U({ uA: s1, uB: s1 }), scissor: sc });
      G.clear(s3);
    }
    this.blur(s0, s1, s2, soft, sc);                         // s1 = softened coverage
    this._shape(s1, s2, o, sc);                              // s2 = final wash mask M
    this.blur(s2, s0, s1, rimW, sc);                         // s0 = M blurred for the dried rim
    const [wA, wB, wC] = mixWeights(o.mix || { stone: 1 });
    const bok = o.bokashi;
    const clipTex = o.clip ? this.clip : null;
    G.pass(WASH_FS, { target: this.canvas, blend: 'add', scissor: sc, uniforms: this.U({
      uM: s2, uMb: s0, uPaper: this.paper, uClip: clipTex || s3, uHasClip: clipTex ? 1 : 0,
      uWA: wA, uWB: wB, uWC: wC, uDens: o.dens ?? 0.2, uRim: o.rim ?? 0.8, uMottle: o.mottle ?? 0.35,
      uMottleScale: o.mottleScale ?? 70, uGran: o.gran ?? 0.3, uFlocc: o.flocc ?? 0.15, uSeed: o.seed ?? 1,
      uPool: o.pool ?? 0.25, uTide: o.tide ?? 0.0, uDryTex: o.dryTex ?? 0.0,
      uStreak: o.streak ?? 0.12, uStreakAng: o.streakAng ?? 0, uStreakLen: o.streakLen ?? 60,
      uBok: bok ? [bok.from[0], bok.from[1], bok.angle, bok.len] : [0, 0, 0, 0],
      uBokVal: bok ? [bok.a, bok.b] : [1, 1],
      uBloom: o.bloom ?? 0, uBloomScale: o.bloomScale ?? 60, uBloomThr: o.bloomThr ?? 0.35,
      uLocal: o.local || [0, 0],
      uGrow: o.grow ? [o.grow.at[0], o.grow.at[1], o.grow.r, o.grow.soft ?? 14] : [0, 0, 1e9, 1],
      uGrowSpeed: o.grow ? (o.grow.speed ?? 300) : 300, uGrowWet: o.grow ? (o.grow.wet ?? 0.8) : 0 }) });
    if (o.saveClip) G.pass(COPY_MAX_FS, { target: this.clip, uniforms: this.U({ uA: s2, uB: s2 }), scissor: null });
    return s2;
  }

  // build the clip mask from polys (with a wash-like edge) without painting
  makeClip(polys, o = {}) {
    const G = this.G;
    const [s0, s1, s2] = this.s;
    this.clearScratch();
    G.clear(this.clip);
    this.rasterPolys(polys, s0, {});
    this.blur(s0, s1, s2, o.soft ?? 1.2, null);
    this._shape(s1, this.clip, o, null);
  }

  // ---- sumi / pigment strokes ----
  ink(strokes, o = {}) {
    const G = this.G;
    if (!strokes.length) return;
    const bleed = o.bleed ?? 0.5, bleedW = o.bleedW ?? 2.2;
    const wb = strokes.reduce((b, s) => unionBox(b, bbox(s.pts, s.w * 2.5 + bleedW * 4 + 6)), null);
    const sc = this.scissor(wb);
    if (sc === 'empty') return;
    this.clearScratch();
    const [s0, s1, s2] = this.s;
    this.rasterStrokes(strokes, s0, { rough: o.rough ?? 0.22, bristles: o.bristles ?? 9, ink: o.dens ?? 1.0,
      pool: o.pool ?? 0.25, kasure: o.kasure ?? 1, core: o.core ?? 0.4, striate: o.striate ?? 0.5, sc });
    this.blur(s0, s1, s2, bleedW, sc);
    const [wA, wB, wC] = mixWeights(o.mix || { sumi: 1 });
    G.pass(INK_FS, { target: this.canvas, blend: 'add', scissor: sc, uniforms: this.U({
      uInkRaw: s0, uInkBlur: s1, uPaper: this.paper, uClip: o.clip ? this.clip : s2, uHasClip: o.clip ? 1 : 0,
      uBleed: bleed, uSeed: o.seed ?? 3, uAlpha: o.alpha ?? 1, uWA: wA, uWB: wB, uWC: wC }) });
  }

  // remove pigment under polys (reserve paper)
  knockout(polys, o = {}) {
    const G = this.G;
    const [s0, s1, s2] = this.s;
    const pad = (o.soft ?? 2) * 4 + 30;
    const wb = polys.reduce((b, p) => unionBox(b, bbox(p, pad)), null);
    const sc = this.scissor(wb);
    if (sc === 'empty') return;
    this.clearScratch();
    this.rasterPolys(polys, s0, { sc });
    this.blur(s0, s1, s2, o.soft ?? 2, sc);
    this._shape(s1, s2, { seed: o.seed ?? 5, thr: o.thr ?? 0.35, thrSoft: o.thrSoft ?? 0.18, edge: o.edge ?? [2.5, 1.0, 0.5], edgeScale: o.edgeScale ?? [40, 10, 3] }, sc);
    G.pass(KNOCK_FS, { target: this.canvas, blend: 'multiply', scissor: sc, uniforms: this.U({ uMask: s2, uAmt: o.amt ?? 1, uKeepWet: 0 }) });
  }

  // a painted image (generated plate) as optical density on this surface's paper.
  // img: {tex, w, h, white:[r,g,b] linear}; rect: world rect [x0,y0,x1,y1]; o.strength scales density
  image(img, rect, o = {}) {
    const G = this.G;
    const sc = this.scissor(rect);
    if (sc === 'empty') return;
    G.pass(IMAGE_FS, { target: this.canvas, blend: 'add', scissor: sc, uniforms: this.U({
      uImg: img.tex, uRect: rect, uWhite: img.white, uStrength: o.strength ?? 1, uGamma: o.gamma ?? 1, uLift: o.lift ?? 0, uSat: o.sat ?? 1 }) });
  }

  metal(shape, o = {}) {
    const G = this.G;
    const [s0, s1, s2] = this.s;
    this.clearScratch();
    let sc;
    if (shape.polys) {
      const wb = shape.polys.reduce((b, p) => unionBox(b, bbox(p, 20)), null);
      sc = this.scissor(wb); if (sc === 'empty') return;
      this.rasterPolys(shape.polys, s0, { sc });
    } else {
      const wb = shape.strokes.reduce((b, s) => unionBox(b, bbox(s.pts, s.w * 3 + 10)), null);
      sc = this.scissor(wb); if (sc === 'empty') return;
      this.rasterStrokes(shape.strokes, s0, { ...(shape.strokeOpts || {}), sc });
    }
    this.blur(s0, s1, s2, o.soft ?? 0.8, sc);
    G.pass(METAL_FS, { target: this.canvas, blend: 'add', scissor: sc, uniforms: this.U({
      uM: s1, uClip: o.clip ? this.clip : s2, uHasClip: o.clip ? 1 : 0,
      uAmt: [o.gold ?? 0, o.silver ?? 0], uSeed: o.seed ?? 7, uLocal: o.local || [0, 0] }) });
  }
}
