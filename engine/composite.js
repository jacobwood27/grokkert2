// Final composite: Kubelka–Munk pigment layer over washi, metal paint (gold/silver) with flake glints, wet sheen.
// Also the plate->frame blit (with optional wet-reveal transition).
import { NOISE } from './noise.js';
import { pigmentKS, PAPER_RGB, GOLD_RGB, GOLD_HI, SILVER_RGB, SILVER_HI } from './pigments.js';

const HDR = /* glsl */`#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform vec3 uXf;
${NOISE}
`;

export const COMPOSITE_FS = HDR + /* glsl */`
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uC; uniform sampler2D uD; uniform sampler2D uPaper;
uniform vec3 uK[9]; uniform vec3 uS[9];
uniform vec3 uPaperRGB, uGold, uGoldHi, uSilver, uSilverHi;
uniform vec3 uLight; uniform float uExposure; uniform float uFlip; uniform float uLightFall;
uniform float uBoil, uBoilSeed, uBoilTex, uBoilPaper;
out vec4 o;
vec3 kmLayer(vec3 K, vec3 S, vec3 Rg){
  S = max(S, vec3(1e-4));
  vec3 a = 1.0 + K / S;
  vec3 b = sqrt(max(a*a - 1.0, vec3(1e-8)));
  vec3 bs = min(b * S, vec3(40.0));
  vec3 e = exp(bs), ei = exp(-bs);
  vec3 sh = 0.5*(e - ei), ch = 0.5*(e + ei);
  vec3 c = a*sh + b*ch;
  vec3 R = sh / c; vec3 T = b / c;
  return R + T*T*Rg / (1.0 - R*Rg);
}
vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(12.92*c, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  // uFlip=1: write rows top-down so readPixels returns an image in reading order
  ivec2 ij = ivec2(gl_FragCoord.xy);
  if (uFlip > 0.5) ij.y = int(uRes.y) - 1 - ij.y;
  vec2 pixTD = vec2(float(ij.x) + 0.5, uRes.y - (float(ij.y) + 0.5));
  vec2 w = (pixTD - uXf.yz) / uXf.x;
  // repainted frames: each new drawing is painted by a slightly different hand. Every edge sits a pixel or two elsewhere (a smooth
  // field that follows the painting), and optionally the sheet under it is a different sheet.
  ivec2 ijP = ij, ijQ = ij;
  if (uBoil > 0.0) {
    vec2 q = w / 38.0;
    vec2 d = vec2(gnoise(q, uBoilSeed), gnoise(q + 17.3, uBoilSeed + 5.0)) + 0.45 * vec2(gnoise(q * 2.7, uBoilSeed + 9.0), gnoise(q * 2.7 + 3.1, uBoilSeed + 13.0));
    ijP = clamp(ij + ivec2(round(d * uBoil * uXf.x)), ivec2(0), ivec2(uRes) - 1);
    ijQ = clamp(ij + ivec2(round((vec2(h11(uBoilSeed, 3.0), h11(uBoilSeed, 7.0)) * 2.0 - 1.0) * uBoilPaper)), ivec2(1), ivec2(uRes) - 2);
  }
  vec4 A = texelFetch(uA, ijP, 0), B = texelFetch(uB, ijP, 0), C = texelFetch(uC, ijP, 0), Dd = texelFetch(uD, ijP, 0);
  vec4 pp = texelFetch(uPaper, ijQ, 0);
  // paper: base color, formation clouds, fibers, and a very soft raking light on the tooth
  float hx = texelFetch(uPaper, ijQ + ivec2(1,0), 0).x - texelFetch(uPaper, ijQ - ivec2(1,0), 0).x;
  float hy = texelFetch(uPaper, ijQ + ivec2(0,1), 0).x - texelFetch(uPaper, ijQ - ivec2(0,1), 0).x;
  vec3 paper = uPaperRGB * (1.0 + 0.07 * (pp.z - 0.5)) * (1.0 + 0.055 * pp.y) * (1.0 + 0.12 * (hx * 0.7 - hy * 0.7));
  paper *= 1.0 - pp.w * vec3(0.30, 0.34, 0.40);
  float c[9];
  c[0] = A.x; c[1] = A.y; c[2] = A.z; c[3] = A.w; c[4] = B.x; c[5] = B.y; c[6] = B.z; c[7] = B.w; c[8] = C.z;
  vec3 K = vec3(0), S = vec3(0);
  // ...and the pigment settles differently in each drawing: new grain, new mottling
  float gr = 1.0;
  if (uBoil > 0.0 && uBoilTex > 0.0) gr = 1.0 + uBoilTex * (0.55 * gnoise(w / 3.0, uBoilSeed + 21.0) + 0.3 * gnoise(w / 9.0, uBoilSeed + 23.0) + 0.35 * gnoise(w / 70.0, uBoilSeed + 27.0));
  for (int i = 0; i < 9; i++){ float ci = max(c[i], 0.0) * gr; K += ci * uK[i]; S += ci * uS[i]; }
  vec3 R = kmLayer(K, S, paper) * exp(-max(Dd.rgb, 0.0));
  // wet paper: darker, faint sheen on the tooth
  float wet = clamp(C.w, 0.0, 1.0);
  R *= mix(vec3(1.0), vec3(0.87, 0.885, 0.9), wet);
  R += wet * 0.045 * smoothstep(0.55, 0.85, pp.x) * vec3(1.0);
  // metal paint
  float g = clamp(C.x, 0.0, 1.0), s = clamp(C.y, 0.0, 1.0);
  if (g + s > 0.002){
    vec2 cid = floor(w / 1.7);
    vec2 rn = h22(ivec2(cid), 93.0) - 0.5;
    vec3 n = normalize(vec3(rn * 0.7, 1.0));
    vec3 hv = normalize(uLight + vec3(0, 0, 1));
    float flake = pow(max(dot(n, hv), 0.0), 140.0) * step(0.55, h21(ivec2(cid) + 3, 94.0));
    // broad sheen: the paint film tilts with the paper tooth and with slow undulations of the brushed layer
    vec3 nb = normalize(vec3(-hx * 3.0 + 0.55 * gnoise(w / 16.0, 96.0) + 0.25 * gnoise(w / 5.0, 98.0),
                             hy * 3.0 + 0.55 * gnoise(w / 16.0 + 7.0, 97.0) + 0.25 * gnoise(w / 5.0 + 3.0, 99.0), 1.0));
    float sheen = pow(max(dot(nb, hv), 0.0), 7.0);
    float tone = 0.86 + 0.14 * vnoise(w / 7.0, 95.0);
    vec3 gold = uGold * tone * (0.75 + 0.35 * sheen) + uGoldHi * (flake * 0.5 + sheen * sheen * 0.55);
    vec3 silver = uSilver * tone * (0.75 + 0.35 * sheen) + uSilverHi * (flake * 0.55 + sheen * sheen * 0.5);
    R = mix(R, gold, g * 0.92);
    R = mix(R, silver, s * 0.9);
  }
  R *= uExposure;
  // gentle light falloff across the sheet (a painting lit by a window, not a vignette on the screen)
  R *= 1.0 - uLightFall * smoothstep(0.35, 1.25, length((pixTD / uRes - vec2(0.42, 0.40)) * vec2(1.25, 1.0)));
  vec3 outc = toSRGB(R);
  outc += (h21(ivec2(w * 1.0), 77.0) - 0.5) / 255.0;
  o = vec4(clamp(outc, 0.0, 1.0), 1.0);
}`;

// sample a plate (world-space painting) into the frame canvas
export const BLIT_FS = HDR + /* glsl */`
uniform sampler2D uPA; uniform sampler2D uPB; uniform sampler2D uPC; uniform sampler2D uPD;
uniform vec3 uPXf; uniform vec2 uPRes; uniform float uAmt;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  vec2 pixTD = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 w = (pixTD - uXf.yz) / uXf.x;
  vec2 pp = w * uPXf.x + uPXf.yz;
  vec2 uv = vec2(pp.x / uPRes.x, 1.0 - pp.y / uPRes.y);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0){ o0 = vec4(0); o1 = vec4(0); o2 = vec4(0); o3 = vec4(0); return; }
  o0 = texture(uPA, uv) * uAmt; o1 = texture(uPB, uv) * uAmt; o2 = texture(uPC, uv) * uAmt; o3 = texture(uPD, uv) * uAmt;
}`;

// blit a plate through an affine placement: uInv maps frame-world to the plate's own world (a layer that moves, turns, squashes)
export const BLITXF_FS = HDR + /* glsl */`
uniform sampler2D uPA; uniform sampler2D uPB; uniform sampler2D uPC; uniform sampler2D uPD;
uniform vec3 uPXf; uniform vec2 uPRes; uniform float uAmt; uniform mat3 uInv; uniform vec4 uClipR;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  vec2 pixTD = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 w = (pixTD - uXf.yz) / uXf.x;
  vec2 lw = (uInv * vec3(w, 1.0)).xy;
  vec2 pp = lw * uPXf.x + uPXf.yz;
  vec2 uv = vec2(pp.x / uPRes.x, 1.0 - pp.y / uPRes.y);
  // only the part of the plate inside uClipR (in the plate's own world): one mark's cell on a sheet of marks
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 || lw.x < uClipR.x || lw.y < uClipR.y || lw.x > uClipR.z || lw.y > uClipR.w){ o0 = vec4(0); o1 = vec4(0); o2 = vec4(0); o3 = vec4(0); return; }
  o0 = texture(uPA, uv) * uAmt; o1 = texture(uPB, uv) * uAmt; o2 = texture(uPC, uv) * uAmt; o3 = texture(uPD, uv) * uAmt;
}`;

// a moving layer that covers what is behind it (like opaque paint, or paper laid over paper): first the background is lifted
// where the layer has paint (or inside its silhouette, once it is painted), then the layer's paint is added
export const KNOCKXF_FS = HDR + /* glsl */`
uniform sampler2D uPA; uniform sampler2D uPB; uniform sampler2D uPC;
uniform vec3 uPXf; uniform vec2 uPRes; uniform float uAmt, uC0, uC1, uPolyAmt; uniform mat3 uInv;
uniform vec2 uPoly[40]; uniform int uPolyN;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
float inside(vec2 p){
  float dmin = 1e9; bool ins = false;
  for (int i = 0; i < 40; i++){
    if (i >= uPolyN) break;
    vec2 A = uPoly[i], B = uPoly[(i + 1) % uPolyN], e = B - A, w = p - A;
    float t = clamp(dot(w, e) / max(dot(e, e), 1e-6), 0.0, 1.0);
    dmin = min(dmin, length(w - e * t));
    if (((A.y > p.y) != (B.y > p.y)) && (p.x < (B.x - A.x) * (p.y - A.y) / (B.y - A.y) + A.x)) ins = !ins;
  }
  // (the cover stops a hair inside the outline, under the paint's own edge: no thin ring of white paper round a moving body)
  return 1.0 - smoothstep(-2.2, 0.4, ins ? -dmin : dmin);
}
void main(){
  vec2 pixTD = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 w = (pixTD - uXf.yz) / uXf.x;
  vec2 lw = (uInv * vec3(w, 1.0)).xy;
  vec2 pp = lw * uPXf.x + uPXf.yz;
  vec2 uv = vec2(pp.x / uPRes.x, 1.0 - pp.y / uPRes.y);
  float cov = 0.0;
  if (uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0){
    vec4 a = texture(uPA, uv), b = texture(uPB, uv), c = texture(uPC, uv);
    float tot = dot(a, vec4(1)) + dot(b, vec4(1)) + c.x + c.y + c.z;
    cov = smoothstep(uC0, uC1, tot);
  }
  if (uPolyN > 2) cov = max(cov, uPolyAmt * inside(lw));
  vec4 k = vec4(1.0 - clamp(cov * uAmt, 0.0, 1.0));
  o0 = k; o1 = k; o2 = k; o3 = k;
}`;

// placement of a layer: its own point p appears at pivot + offset + R(rot) * S(sx, sy) * (p - pivot). Returns the inverse (column-major mat3).
export function layerInv({ pivot = [0, 0], offset = [0, 0], rot = 0, sx = 1, sy = 1 } = {}) {
  const c = Math.cos(rot), s = Math.sin(rot);
  // forward linear part A = R * S; inverse = S^-1 * R^T
  const i00 = c / sx, i01 = s / sx, i10 = -s / sy, i11 = c / sy;
  const qx = pivot[0] + offset[0], qy = pivot[1] + offset[1];
  // p = pivot + Ainv * (w - q)
  const tx = pivot[0] - (i00 * qx + i01 * qy), ty = pivot[1] - (i10 * qx + i11 * qy);
  return new Float32Array([i00, i10, 0, i01, i11, 0, tx, ty, 1]);
}

export class Compositor {
  constructor(G) {
    this.G = G;
    const { K, S } = pigmentKS();
    this.K = K; this.S = S;
  }
  // surface: frame Surface; out: RGBA8 target (or null for canvas)
  composite(surface, out, { light = [0.35, -0.45, 0.8], exposure = 1.0, flip = true, lightFall = 0.06, boil = 0, boilSeed = 1, boilTex = 0, boilPaper = 0 } = {}) {
    const l = Math.hypot(...light);
    this.G.pass(COMPOSITE_FS, { target: out, uniforms: {
      uXf: surface.xf, uA: surface.A, uB: surface.B, uC: surface.C, uD: surface.D, uPaper: surface.paper,
      uK: this.K, uS: this.S, uPaperRGB: PAPER_RGB, uGold: GOLD_RGB, uGoldHi: GOLD_HI, uSilver: SILVER_RGB, uSilverHi: SILVER_HI,
      uLight: light.map(v => v / l), uExposure: exposure, uFlip: flip ? 1 : 0, uLightFall: lightFall, uBoil: boil, uBoilSeed: boilSeed, uBoilTex: boilTex, uBoilPaper: boilPaper } });
  }
  blitXf(plate, surface, inv, amt = 1, scissor = null, clipR = [-1e9, -1e9, 1e9, 1e9]) {
    this.G.pass(BLITXF_FS, { target: surface.canvas, blend: 'add', scissor, uniforms: { uClipR: clipR,
      uXf: surface.xf, uPA: plate.A, uPB: plate.B, uPC: plate.C, uPD: plate.D, uPXf: plate.xf, uPRes: [plate.w, plate.h], uAmt: amt, uInv: inv } });
  }
  // opts: { amt, poly (silhouette in the layer's own coords), polyAmt, c0, c1 }
  blitOver(plate, surface, inv, o = {}) {
    const poly = o.poly || [], P = new Float32Array(80);
    poly.slice(0, 40).forEach((p, i) => { P[i * 2] = p[0]; P[i * 2 + 1] = p[1]; });
    this.G.pass(KNOCKXF_FS, { target: surface.canvas, blend: 'multiply', uniforms: {
      uXf: surface.xf, uPA: plate.A, uPB: plate.B, uPC: plate.C, uPXf: plate.xf, uPRes: [plate.w, plate.h], uInv: inv,
      uAmt: o.amt ?? 1, uC0: o.c0 ?? 0.035, uC1: o.c1 ?? 0.14, uPolyAmt: o.polyAmt ?? 1, uPoly: P, uPolyN: Math.min(40, poly.length) } });
    this.blitXf(plate, surface, inv, o.amt ?? 1);
  }
  blit(plate, surface, amt = 1) {
    this.G.pass(BLIT_FS, { target: surface.canvas, blend: 'add', uniforms: {
      uXf: surface.xf, uPA: plate.A, uPB: plate.B, uPC: plate.C, uPD: plate.D, uPXf: plate.xf, uPRes: [plate.w, plate.h], uAmt: amt } });
  }
}
