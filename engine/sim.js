// WetSim: a small watercolor simulation. Brushes deposit water and pigment; water spreads through damp paper and pins at
// dry paper (irregular edges); pigment rides the water, bleeds between colors, is carried to drying edges (dark rims),
// and settles into the paper tooth (granulation) as the water evaporates. Up to 8 pigments per sim.
//
// State (world space, like a plate): W = (surface water, paper dampness, -, -), P1/P2 = suspended pigment, D1/D2 = deposited.
import { NOISE, PAPER } from './noise.js';

const HDR = /* glsl */`#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform vec3 uXf;
vec2 pixTD(){ return vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); }
vec2 worldAt(){ return (pixTD() - uXf.yz) / uXf.x; }
${NOISE}
`;

const POLYMASK = /* glsl */`
uniform float uMaskRough;
float polySD(vec2 p){
  float dmin = 1e9; bool inside = false;
  for (int i = 0; i < 40; i++){
    if (i >= uMaskN) break;
    vec2 A = uMask[i], B = uMask[(i + 1) % uMaskN];
    vec2 e = B - A, w = p - A;
    float t = clamp(dot(w, e) / max(dot(e, e), 1e-6), 0.0, 1.0);
    dmin = min(dmin, length(w - e * t));
    if (((A.y > p.y) != (B.y > p.y)) && (p.x < (B.x - A.x) * (p.y - A.y) / (B.y - A.y) + A.x)) inside = !inside;
  }
  float sd = inside ? -dmin : dmin;
  return sd + uMaskRough * (2.5 * gnoise(p / 9.0, 41.0) + 1.0 * gnoise(p / 2.5, 42.0));
}
float polyMask(vec2 p){ return 1.0 - smoothstep(-1.2, 1.2, polySD(p)); }
`;

// brush dabs: capsules from a to b with radius r; outputs water and pigment additions (MRT: W, P1, P2)
const DAB_VS = /* glsl */`#version 300 es
precision highp float;
in vec2 aPos; in vec4 aSeg; in vec4 aProp; in vec4 aP1; in vec4 aP2; in vec4 aX;
uniform vec2 uRes; uniform vec3 uXf;
out vec2 vW; out vec4 vSeg; out vec4 vProp; out vec4 vP1; out vec4 vP2; out vec4 vX;
void main(){
  vW = aPos; vSeg = aSeg; vProp = aProp; vP1 = aP1; vP2 = aP2; vX = aX;
  vec2 p = aPos * uXf.x + uXf.yz;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;
const DAB_FS = HDR + /* glsl */`
in vec2 vW; in vec4 vSeg; in vec4 vProp; in vec4 vP1; in vec4 vP2; in vec4 vX;   // seg: a.xy, b.xy; prop: r, water, soft, seed; x: rough, bristle
uniform sampler2D uPaper; uniform vec3 uPXf; uniform vec2 uPRes;
uniform vec2 uMask[40]; uniform int uMaskN; uniform sampler2D uReserve;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
${POLYMASK}
void main(){
  vec2 a = vSeg.xy, b = vSeg.zw, p = vW;
  vec2 ab = b - a; float l2 = max(dot(ab, ab), 1e-6);
  float t = clamp(dot(p - a, ab) / l2, 0.0, 1.0);
  float d = length(p - (a + ab * t));
  float r = vProp.x;
  // ragged brush edge: bristles leave uneven edges, the paper tooth catches the rest
  vec2 pp = p * uPXf.x + uPXf.yz;
  float h = texture(uPaper, vec2(pp.x / uPRes.x, 1.0 - pp.y / uPRes.y)).x;
  float n = (gnoise(p / (r * 0.35 + 2.0), vProp.w) * 0.22 + gnoise(p / 3.0, vProp.w + 3.0) * 0.08 + (h - 0.5) * 0.25) * vX.x;
  float cov = 1.0 - smoothstep(1.0 - vProp.z, 1.0 + 0.02, d / r + n);
  if (uMaskN > 2) cov *= polyMask(p);
  cov *= 1.0 - texelFetch(uReserve, ivec2(gl_FragCoord.xy), 0).x;
  if (cov <= 0.001) discard;
  float bristle = 1.0 - vX.y * 0.5 + vX.y * vnoise(vec2(dot(p - a, vec2(-ab.y, ab.x)) / sqrt(l2) / 2.2, t * 3.0), vProp.w + 7.0);
  o0 = vec4(vProp.y * cov, cov, 0.0, 0.0);
  o1 = vP1 * cov * bristle; o2 = vP2 * cov * bristle;
}`;

// flow: water moves toward lower water between wet cells; it pins at dry paper unless the push is strong enough
// pigment rides the water (upwind) and diffuses inside wet paper (bleeding between colors)
const FLOW_FS = HDR + /* glsl */`
uniform sampler2D uW; uniform sampler2D uP1; uniform sampler2D uP2; uniform sampler2D uPaper; uniform sampler2D uReserve;
uniform float uKw, uKp, uPin, uGrav; uniform vec2 uGDir;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uW, ij, 0);
  vec4 A1 = texelFetch(uP1, ij, 0), A2 = texelFetch(uP2, ij, 0);
  float h = W.x, inA = step(0.5, W.y);
  float pin = uPin * (0.55 + 0.9 * texelFetch(uPaper, ij, 0).x);
  float blockMe = step(0.5, texelFetch(uReserve, ij, 0).x);
  float nh = h; vec4 n1 = A1, n2 = A2;
  ivec2 off[4] = ivec2[4](ivec2(1,0), ivec2(-1,0), ivec2(0,1), ivec2(0,-1));
  for (int k = 0; k < 4; k++){
    ivec2 q = ij + off[k];
    vec4 Wq = texelFetch(uW, q, 0);
    float hq = Wq.x, inB = step(0.5, Wq.y);
    float pinQ = uPin * (0.55 + 0.9 * texelFetch(uPaper, q, 0).x);
    float g = uGrav * dot(vec2(off[k]) * vec2(1.0, -1.0), uGDir);
    // inside the wet area water levels by height; at its edge only water above the paper's pin creeps out (slowly)
    float f = 0.0;
    if (inA * inB > 0.5) f = uKw * (hq - h + g * (h + hq) * 0.5);
    else if (inA > 0.5 && h > pinQ) f = -uKw * 0.25 * (h - pinQ);
    else if (inB > 0.5 && hq > pin) f = uKw * 0.25 * (hq - pin);
    f *= (1.0 - step(0.5, texelFetch(uReserve, q, 0).x)) * (1.0 - blockMe);
    nh += f;
    vec4 B1 = texelFetch(uP1, q, 0), B2 = texelFetch(uP2, q, 0);
    // upwind pigment transport with the water
    vec4 c1 = f > 0.0 ? B1 / max(hq, 1e-3) : A1 / max(h, 1e-3);
    vec4 c2 = f > 0.0 ? B2 / max(hq, 1e-3) : A2 / max(h, 1e-3);
    n1 += f * c1; n2 += f * c2;
    // diffusion of pigment inside wet paper (colors bleed into each other)
    float wk = uKp * inA * inB * min(h, hq) / (0.02 + min(h, hq));
    n1 += wk * (B1 - A1); n2 += wk * (B2 - A2);
  }
  o0 = vec4(max(nh, 0.0), W.yzw);
  o1 = max(n1, 0.0); o2 = max(n2, 0.0);
}`;

// dry: evaporation (faster at wet edges -> pigment is carried there), deposition into the paper tooth, and lifting
const DRY_FS = HDR + /* glsl */`
uniform sampler2D uW; uniform sampler2D uP1; uniform sampler2D uP2; uniform sampler2D uD1; uniform sampler2D uD2; uniform sampler2D uPaper;
uniform float uEvap, uEdgeEvap, uDep, uGran, uLift, uDt, uEvapMul, uRinse; uniform vec4 uGw1, uGw2; uniform sampler2D uEvapN;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; layout(location=4) out vec4 o4;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uW, ij, 0);
  vec4 P1 = texelFetch(uP1, ij, 0), P2 = texelFetch(uP2, ij, 0), D1 = texelFetch(uD1, ij, 0), D2 = texelFetch(uD2, ij, 0);
  float ph = texelFetch(uPaper, ij, 0).x;
  float h = W.x;
  // how "edge" is this cell: fraction of dry neighbours in a 5x5 ring
  float dry = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++){ if (x == 0 && y == 0) continue; dry += step(texelFetch(uW, ij + ivec2(x, y) * 2, 0).x, 1e-3); }
  dry /= 24.0;
  // a drying boost (the painter waiting, or a hair dryer) reaches different patches at different rates, so a wash dries unevenly
  float e = min(h, (uEvap + uEdgeEvap * dry) * uDt * (1.0 + (uEvapMul - 1.0) * texelFetch(uEvapN, ij, 0).x));
  float nh = h - e;
  // deposition: pigment settles as its water leaves (the fraction that evaporated), plus a little direct staining;
  // valleys of the tooth catch more (granulation). Whatever is left when the water is gone settles where it is.
  // each pigment granulates by its own nature (earths and minerals do, dyes like carmine and gamboge stay silky)
  float tooth = (0.5 - ph) * 3.0;
  vec4 g1 = clamp(1.0 + uGran * uGw1 * tooth, 0.2, 3.0), g2 = clamp(1.0 + uGran * uGw2 * tooth, 0.2, 3.0);
  float frac = h > 1e-5 ? e / h : 1.0, base = frac + uDep * uDt;
  vec4 k1 = nh <= 1e-4 ? vec4(1.0) : clamp(base * g1, 0.0, 1.0), k2 = nh <= 1e-4 ? vec4(1.0) : clamp(base * g2, 0.0, 1.0);
  vec4 d1 = P1 * k1, d2 = P2 * k2;
  // lifting: standing water re-dissolves some of what was deposited (used by rain)
  vec4 l1 = D1 * clamp(uLift * uDt * h, 0.0, 0.5), l2 = D2 * clamp(uLift * uDt * h, 0.0, 0.5);
  o0 = vec4(nh, nh > 1e-3 ? max(W.y, step(0.02, nh)) : 0.0, W.zw);
  // rinsing: where water stands, some of the paint it holds is carried off the page (rain washing a picture away)
  float rn = clamp(uRinse * uDt * h, 0.0, 0.3);
  o1 = (P1 - d1 + l1) * (1.0 - rn); o2 = (P2 - d2 + l2) * (1.0 - rn); o3 = D1 + d1 - l1; o4 = D2 + d2 - l2;
}`;

// wet-in-wet spreading: blur pigment concentration over wet cells only (normalized convolution), then relax toward it
const DIFF_FS = HDR + /* glsl */`
uniform sampler2D uW; uniform sampler2D uP1; uniform sampler2D uP2; uniform sampler2D uPerm; uniform vec2 uDir; uniform float uSigma; uniform int uFirst; uniform float uTime;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 s1 = vec4(0), s2 = vec4(0); float sw = 0.0, sh = 0.0;
  for (int k = -14; k <= 14; k++){
    float x = float(k) * 0.75 * uSigma / 3.5;
    ivec2 q = ij + ivec2(round(uDir * x));
    float perm = texelFetch(uPerm, q, 0).x;
    float g = exp(-0.5 * x * x / (uSigma * uSigma)) * perm;
    vec4 Wq = texelFetch(uW, q, 0);
    float wet, hq;
    if (uFirst == 1) { hq = Wq.x; wet = smoothstep(0.004, 0.06, hq); vec4 c1 = texelFetch(uP1, q, 0) / max(hq, 1e-3); vec4 c2 = texelFetch(uP2, q, 0) / max(hq, 1e-3);
      s1 += g * wet * c1; s2 += g * wet * c2; sw += g * wet; sh += g * wet * hq; }
    else { wet = Wq.y; s1 += g * texelFetch(uP1, q, 0); s2 += g * texelFetch(uP2, q, 0); sw += g * wet; sh += g * Wq.x; }
  }
  // first pass stores sums; second pass stores sums of sums (water in .x, weights in .y)
  o0 = vec4(sh, sw, 0.0, 0.0); o1 = s1; o2 = s2;
}`;
const RELAX_FS = HDR + /* glsl */`
uniform sampler2D uW; uniform sampler2D uP1; uniform sampler2D uP2; uniform sampler2D uN; uniform sampler2D uN1; uniform sampler2D uN2; uniform float uRate, uLevel;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uW, ij, 0);
  vec4 P1 = texelFetch(uP1, ij, 0), P2 = texelFetch(uP2, ij, 0);
  float h = W.x;
  vec2 nn = texelFetch(uN, ij, 0).xy;
  float den = nn.y;
  float wet = smoothstep(0.004, 0.06, h);
  if (den > 1e-4 && wet > 0.0){
    // the water levels toward its neighbourhood; the pigment's concentration relaxes toward its neighbourhood's
    float h2 = mix(h, nn.x / den, uLevel * smoothstep(0.02, 0.2, h));
    vec4 cb1 = texelFetch(uN1, ij, 0) / den, cb2 = texelFetch(uN2, ij, 0) / den;
    // water moved by the leveling carries pigment: arriving water brings the neighbourhood's concentration, leaving water this cell's
    float dh = h2 - h;
    P1 = max(P1 + dh * (dh > 0.0 ? cb1 : P1 / max(h, 1e-3)), 0.0); P2 = max(P2 + dh * (dh > 0.0 ? cb2 : P2 / max(h, 1e-3)), 0.0);
    vec4 c1 = P1 / max(h2, 1e-3), c2 = P2 / max(h2, 1e-3);
    float k = uRate * smoothstep(0.06, 0.55, h2);
    c1 = mix(c1, cb1, k); c2 = mix(c2, cb2, k);
    W.x = h2; P1 = c1 * h2; P2 = c2 * h2;
  }
  o0 = W; o1 = max(P1, 0.0); o2 = max(P2, 0.0);
}`;

const PERM_FS = HDR + /* glsl */`
out vec4 o;
void main(){ vec2 q = gl_FragCoord.xy;
  o = vec4(0.25 + 0.75 * smoothstep(-0.35, 0.45, fbm(q / 38.0, 7.0, 3) + 0.4 * fbm(q / 9.0, 8.0, 2)), 0, 0, 1); }`;

const LIFT_FS = HDR + /* glsl */`
uniform sampler2D uW; uniform sampler2D uP1; uniform sampler2D uP2; uniform sampler2D uD1; uniform sampler2D uD2;
uniform vec2 uMask[40]; uniform int uMaskN; uniform float uAmt, uSoft;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; layout(location=4) out vec4 o4;
${POLYMASK}
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float m = (1.0 - smoothstep(-uSoft, uSoft, polySD(worldAt()) + uSoft * 0.5)) * uAmt;
  o0 = texelFetch(uW, ij, 0);
  o1 = texelFetch(uP1, ij, 0) * (1.0 - m); o2 = texelFetch(uP2, ij, 0) * (1.0 - m);
  o3 = texelFetch(uD1, ij, 0) * (1.0 - m); o4 = texelFetch(uD2, ij, 0) * (1.0 - m);
}`;

const EVAPN_FS = HDR + /* glsl */`
out vec4 o;
void main(){ vec2 q = gl_FragCoord.xy;
  o = vec4(0.75 + 0.5 * smoothstep(-0.45, 0.45, fbm(q / 220.0, 21.0, 2)), 0, 0, 1); }`;

// advection of the pigment on the water: a gentle curl-noise swirl, plus a steerable field — vortices (world x, y, strength, radius),
// a drift, and two target fields that draw the warm bank (P1) and the cool bank (P2) toward their own shapes
const ADVECT_FS = HDR + /* glsl */`
uniform sampler2D uW; uniform sampler2D uP1; uniform sampler2D uP2; uniform float uTime; uniform float uAmp;
uniform vec4 uVort[12]; uniform int uVortN; uniform vec2 uDrift;
uniform sampler2D uTgtA; uniform sampler2D uTgtB; uniform float uAttA, uAttB;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float pot(vec2 p){ return fbm(p / 70.0 + vec2(0.0, uTime * 0.05), 11.0, 3) + 0.5 * fbm(p / 23.0 - vec2(uTime * 0.07, 0.0), 12.0, 2); }
vec2 grad(sampler2D T, ivec2 ij){
  return vec2(texelFetch(T, ij + ivec2(3, 0), 0).x - texelFetch(T, ij - ivec2(3, 0), 0).x, texelFetch(T, ij + ivec2(0, 3), 0).x - texelFetch(T, ij - ivec2(0, 3), 0).x) / 6.0;
}
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uW, ij, 0);
  float wet = smoothstep(0.01, 0.2, W.x);
  vec2 res = vec2(textureSize(uP1, 0));
  if (wet <= 0.0) { o0 = W; o1 = texelFetch(uP1, ij, 0); o2 = texelFetch(uP2, ij, 0); return; }
  vec2 p = gl_FragCoord.xy;
  float e = 1.5;
  vec2 v = vec2(pot(p + vec2(0, e)) - pot(p - vec2(0, e)), -(pot(p + vec2(e, 0)) - pot(p - vec2(e, 0)))) / (2.0 * e) * uAmp * 70.0;
  // steerable part, computed in world units and turned into texels (the texture's rows run bottom-up)
  vec2 w = worldAt(), vw = uDrift;
  for (int i = 0; i < 12; i++){
    if (i >= uVortN) break;
    vec4 V = uVort[i]; vec2 d = w - V.xy;
    vw += V.z * V.w * vec2(-d.y, d.x) / (dot(d, d) + V.w * V.w);
  }
  v += vec2(vw.x, -vw.y) * uXf.x;
  vec2 vA = (v + uAttA * grad(uTgtA, ij) * 60.0) * wet, vB = (v + uAttB * grad(uTgtB, ij) * 60.0) * wet;
  o0 = W; o1 = texture(uP1, (p - vA) / res); o2 = texture(uP2, (p - vB) / res);
}`;

const TGT_BLUR_FS = HDR + /* glsl */`
uniform sampler2D uSrc; uniform vec2 uDir; uniform float uSig;
out vec4 o;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy); float s = 0.0, ws = 0.0;
  for (int k = -24; k <= 24; k++){ float x = float(k) * uSig / 8.0; float g = exp(-0.5 * x * x / (uSig * uSig)); s += g * texelFetch(uSrc, ij + ivec2(round(uDir * x)), 0).x; ws += g; }
  o = vec4(s / ws, 0.0, 0.0, 1.0);
}`;

// write the sim's pigment into a Surface canvas (plate), mapping 8 pigment slots onto the 12 canvas channels
const OUT_FS = HDR + /* glsl */`
uniform sampler2D uW; uniform sampler2D uP1; uniform sampler2D uP2; uniform sampler2D uD1; uniform sampler2D uD2;
uniform mat4 uMapA1; uniform mat4 uMapA2; uniform mat4 uMapB1; uniform mat4 uMapB2; uniform mat4 uMapC1; uniform mat4 uMapC2;
uniform float uWetDark, uRim;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float h = texelFetch(uW, ij, 0).x;
  vec4 d1 = texelFetch(uD1, ij, 0), d2 = texelFetch(uD2, ij, 0);
  // dried rim: pigment piled at the edge of a dried area (compare with a small neighbourhood)
  float tot = dot(d1, vec4(1)) + dot(d2, vec4(1));
  float bare = 0.0;
  for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++){
    vec4 q1 = texelFetch(uD1, ij + ivec2(x, y), 0), q2 = texelFetch(uD2, ij + ivec2(x, y), 0);
    bare = max(bare, 1.0 - smoothstep(0.004, 0.03, dot(q1, vec4(1)) + dot(q2, vec4(1))));
  }
  float dryHere = 1.0 - smoothstep(0.0, 0.02, h);
  float edgeK = bare * smoothstep(0.01, 0.05, tot) * uRim * dryHere;
  vec4 r1 = d1 * edgeK * 0.35, r2 = d2 * edgeK * 0.35;
  vec4 s1 = d1 + r1 + texelFetch(uP1, ij, 0) * (1.0 + uWetDark);
  vec4 s2 = d2 + r2 + texelFetch(uP2, ij, 0) * (1.0 + uWetDark);
  o0 = uMapA1 * s1 + uMapA2 * s2;
  o1 = uMapB1 * s1 + uMapB2 * s2;
  o2 = uMapC1 * s1 + uMapC2 * s2;
  o2.w += clamp(h * 0.9, 0.0, 1.0);
  o3 = vec4(0);
}`;

const RES_VS = /* glsl */`#version 300 es
precision highp float; in vec2 aPos; uniform vec2 uRes; uniform vec3 uXf;
void main(){ vec2 p = aPos * uXf.x + uXf.yz; gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0); }`;
const RES_FS = /* glsl */`#version 300 es
precision highp float; uniform float uVal; out vec4 o; void main(){ o = vec4(uVal); }`;

const CH = ['sumi', 'stone', 'ai', 'taisha', 'turq', 'kusa', 'too', 'enji', 'gold', 'silver', 'shu', 'wet'];

export class WetSim {
  // surface: a Surface (plate) whose paper and transform the sim shares; pigments: up to 8 canvas channel names
  constructor(G, surface, pigments) {
    this.G = G; this.S = surface; this.pig = pigments;
    const w = surface.w, h = surface.h;
    const T = () => G.target(w, h);
    this.W = [T(), T()]; this.P1 = [T(), T()]; this.P2 = [T(), T()]; this.D1 = [T(), T()]; this.D2 = [T(), T()];
    this.IW = T(); this.IP1 = T(); this.IP2 = T();
    this.inMRT = G.mrt([this.IW, this.IP1, this.IP2]);
    this.flowMRT = [0, 1].map(i => G.mrt([this.W[i], this.P1[i], this.P2[i]]));
    this.dryMRT = [0, 1].map(i => G.mrt([this.W[i], this.P1[i], this.P2[i], this.D1[i], this.D2[i]]));
    this.cur = 0;
    for (const t of [...this.W, ...this.P1, ...this.P2, ...this.D1, ...this.D2]) G.clear(t);
    G.clear(this.inMRT);
    this.params = { kw: 0.2, kp: 0.15, pin: 0.42, grav: 0.0, gdir: [0, 1], evap: 0.0022, edgeEvap: 0.006, dep: 0.001, gran: 0.6, lift: 0.0,
      sigma: 12.0, relax: 0.55, level: 0.5, rim: 2.0, iters: 2, swirl: 0.5 };
    this.N = G.target(w, h); this.N1 = G.target(w, h); this.N2 = G.target(w, h);
    this.M = G.target(w, h); this.M1 = G.target(w, h); this.M2 = G.target(w, h);
    this.nMRT = G.mrt([this.N, this.N1, this.N2]); this.mMRT = G.mrt([this.M, this.M1, this.M2]);
    this.perm = G.target(w, h, { fmt: 'r16f' });
    this.res = G.target(w, h, { fmt: 'r16f' }); G.clear(this.res);
    this.evapN = G.target(w, h, { fmt: 'r16f' });
    this.tgt = [G.target(w, h, { fmt: 'r16f' }), G.target(w, h, { fmt: 'r16f' })]; this.tgtTmp = G.target(w, h, { fmt: 'r16f' });
    G.clear(this.tgt[0]); G.clear(this.tgt[1]);
    G.pass(EVAPN_FS, { target: this.evapN });
    const GRAN = { sumi: 0.15, stone: 0.8, ai: 0.05, taisha: 0.6, turq: 0.5, kusa: 0.25, too: 0, enji: 0, shu: 0.3 };
    this.gw = [0, 1].map(b => [0, 1, 2, 3].map(i => GRAN[pigments[b * 4 + i]] ?? 0.3));
    G.pass(PERM_FS, { target: this.perm });
    // channel map matrices (column = sim slot, row = canvas channel within attachment)
    const map = (att, bank) => {
      const m = new Float32Array(16);
      for (let s = 0; s < 4; s++) {
        const name = pigments[bank * 4 + s];
        if (!name) continue;
        const ci = CH.indexOf(name);
        if ((ci >> 2) === att) m[s * 4 + (ci & 3)] = 1;     // column-major: m[col*4+row]
      }
      return m;
    };
    this.maps = { uMapA1: map(0, 0), uMapA2: map(0, 1), uMapB1: map(1, 0), uMapB2: map(1, 1), uMapC1: map(2, 0), uMapC2: map(2, 1) };
  }

  clear() {
    for (const t of [...this.W, ...this.P1, ...this.P2, ...this.D1, ...this.D2]) this.G.clear(t);
    this.G.clear(this.inMRT); this.G.clear(this.res); this.cur = 0; this.pending = false; this.time = 0; this._stage = -1;
  }

  // lift a fraction amt of the paint (suspended and settled) inside poly: a damp brush, then blotting paper
  lift(poly, amt, soft = 6) {
    const c = this.cur, n = 1 - c;
    this.G.pass(LIFT_FS, { target: this.dryMRT[n], scissor: this.rect, uniforms: { uXf: this.S.xf, uW: this.W[c], uP1: this.P1[c], uP2: this.P2[c], uD1: this.D1[c], uD2: this.D2[c],
      uMask: this._maskArr(poly), uMaskN: Math.min(40, poly.length), uAmt: amt, uSoft: soft, uMaskRough: this.params.maskRough ?? 1 } });
    this.cur = n;
  }

  // bank 0 (pigment slots 0-3) or 1 (slots 4-7) is drawn toward these shapes when params.attA / attB are set
  setTargets(bank, polys, sigma = 36, holes = []) {
    const G = this.G, T = this.tgt[bank];
    G.clear(this.tgtTmp);
    const fan = list => { const V = []; for (const poly of list) {
      const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
      for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; V.push(cx, cy, a[0], a[1], b[0], b[1]); } } return V; };
    const V = fan(polys), H = fan(holes);
    if (V.length) G.geom(RES_VS, RES_FS, new Float32Array(V), [['aPos', 2]], { target: this.tgtTmp, uniforms: { uXf: this.S.xf, uVal: 1 } });
    if (H.length) G.geom(RES_VS, RES_FS, new Float32Array(H), [['aPos', 2]], { target: this.tgtTmp, uniforms: { uXf: this.S.xf, uVal: 0 } });
    for (let k = 0; k < 2; k++) {
      G.pass(TGT_BLUR_FS, { target: T, uniforms: { uSrc: this.tgtTmp, uDir: [1, 0], uSig: sigma } });
      G.pass(TGT_BLUR_FS, { target: this.tgtTmp, uniforms: { uSrc: T, uDir: [0, 1], uSig: sigma } });
    }
    G.pass(TGT_BLUR_FS, { target: T, uniforms: { uSrc: this.tgtTmp, uDir: [1, 0], uSig: 1 } });
  }

  // masking fluid: polygons (star-shaped, world coords) where no paint or water can go
  setReserve(polys) {
    const G = this.G; G.clear(this.res);
    const V = [];
    for (const poly of polys) {
      const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
      for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; V.push(cx, cy, a[0], a[1], b[0], b[1]); }
    }
    if (V.length) G.geom(RES_VS, RES_FS, new Float32Array(V), [['aPos', 2]], { target: this.res, uniforms: { uXf: this.S.xf, uVal: 1 } });
  }

  // dabs: [{a:[x,y], b:[x,y], r, water, pig:{name: amount}, soft=0.25, seed}]
  dabs(list, mask = null) {
    if (!list.length) return;
    const G = this.G, S = this.S;
    const V = [];
    for (const d of list) {
      const p = new Float32Array(8);
      for (const [n, v] of Object.entries(d.pig || {})) { const i = this.pig.indexOf(n); if (i >= 0) p[i] = v; }
      // (the quad reaches as far as the ragged edge can: coverage lasts while d/r + n < 1.02 and the edge noise n goes down to
      // about -0.425 * rough; a tighter quad clipped rough edges into straight lines)
      const r = d.r * (1.06 + 0.44 * Math.max(0, d.rough ?? 1));
      const minx = Math.min(d.a[0], d.b[0]) - r, maxx = Math.max(d.a[0], d.b[0]) + r;
      const miny = Math.min(d.a[1], d.b[1]) - r, maxy = Math.max(d.a[1], d.b[1]) + r;
      const quad = [[minx, miny], [maxx, miny], [maxx, maxy], [minx, miny], [maxx, maxy], [minx, maxy]];
      for (const [x, y] of quad) V.push(x, y, d.a[0], d.a[1], d.b[0], d.b[1], d.r, d.water ?? 0.5, d.soft ?? 0.25, d.seed ?? 1, ...p, d.rough ?? 1, d.bristle ?? 0.3, 0, 0);
    }
    G.geom(DAB_VS, DAB_FS, new Float32Array(V), [['aPos', 2], ['aSeg', 4], ['aProp', 4], ['aP1', 4], ['aP2', 4], ['aX', 4]],
      { target: this.inMRT, blend: 'add', uniforms: { uXf: S.xf, uPaper: S.paper, uPXf: S.xf, uPRes: [S.w, S.h],
        uMask: this._maskArr(mask), uMaskN: mask ? Math.min(40, mask.length) : 0, uReserve: this.res, uMaskRough: this.params.maskRough ?? 1 } });
    this.pending = true;
  }

  // masks hold at most 40 points: longer outlines are resampled evenly (never silently cut off)
  _fitMask(mask) {
    if (!mask || mask.length <= 40) return mask;
    return Array.from({ length: 40 }, (_, i) => mask[Math.floor(i * mask.length / 40)]);
  }
  // the region that may change: a world-space box [x0, y0, x1, y1], or null for everything
  setActive(box) {
    if (!box) { this.rect = null; return; }
    const S = this.S, [k, ox, oy] = S.xf;
    const x0 = Math.max(0, Math.floor(box[0] * k + ox)), x1 = Math.min(S.w, Math.ceil(box[2] * k + ox));
    const y0 = Math.max(0, Math.floor(box[1] * k + oy)), y1 = Math.min(S.h, Math.ceil(box[3] * k + oy));
    this.rect = x1 > x0 && y1 > y0 ? [x0, S.h - y1, x1 - x0, y1 - y0] : [0, 0, 1, 1];
  }

  _maskArr(mask) {
    const a = new Float32Array(80);
    if (mask) this._fitMask(mask).forEach((p, i) => { a[i * 2] = p[0]; a[i * 2 + 1] = p[1]; });
    return a;
  }

  _applyInput() {
    if (!this.pending) return;
    const G = this.G, c = this.cur, n = 1 - c;
    // add input into the current state (write into n, then swap)
    G.pass(HDR + `uniform sampler2D uA0; uniform sampler2D uA1; uniform sampler2D uA2; uniform sampler2D uB0; uniform sampler2D uB1; uniform sampler2D uB2;
      layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
      void main(){ ivec2 ij = ivec2(gl_FragCoord.xy);
        vec4 w = texelFetch(uA0, ij, 0) + texelFetch(uB0, ij, 0); w.x = min(w.x, 0.9); w.y = min(w.y, 1.0);
        o0 = w; o1 = texelFetch(uA1, ij, 0) + texelFetch(uB1, ij, 0); o2 = texelFetch(uA2, ij, 0) + texelFetch(uB2, ij, 0); }`,
      { target: this.flowMRT[n], scissor: this.rect, uniforms: { uA0: this.W[c], uA1: this.P1[c], uA2: this.P2[c], uB0: this.IW, uB1: this.IP1, uB2: this.IP2 } });
    // deposited layers are unchanged by input: copy D into the n side so the banks stay aligned
    this._copyD(c, n);
    this.cur = n;
    G.clear(this.inMRT);
    this.pending = false;
  }

  _copyD(from, to) {
    this.G.pass(HDR + `uniform sampler2D uA; uniform sampler2D uB; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
      void main(){ ivec2 ij = ivec2(gl_FragCoord.xy); o0 = texelFetch(uA, ij, 0); o1 = texelFetch(uB, ij, 0); }`,
      { target: this._dMRT(to), scissor: this.rect, uniforms: { uA: this.D1[from], uB: this.D2[from] } });
  }
  _dMRT(i) { this._dm = this._dm || [0, 1].map(k => this.G.mrt([this.D1[k], this.D2[k]])); return this._dm[i]; }

  step(dt = 1 / 60, sub = 3) {
    const G = this.G, P = this.params, S = this.S;
    this._applyInput();
    for (let k = 0; k < sub; k++) {
      const c = this.cur, n = 1 - c;
      G.pass(FLOW_FS, { target: this.flowMRT[n], scissor: this.rect, uniforms: { uW: this.W[c], uP1: this.P1[c], uP2: this.P2[c], uPaper: S.paper,
        uKw: P.kw, uKp: P.kp, uPin: P.pin, uGrav: P.grav, uGDir: P.gdir, uReserve: this.res } });
      this._copyD(c, n);
      // dry pass: reads n, writes c (all five)
      G.pass(DRY_FS, { target: this.dryMRT[c], scissor: this.rect, uniforms: { uW: this.W[n], uP1: this.P1[n], uP2: this.P2[n], uD1: this.D1[n], uD2: this.D2[n],
        uPaper: S.paper, uEvap: P.evap, uEdgeEvap: P.edgeEvap, uDep: P.dep, uGran: P.gran, uLift: P.lift, uRinse: P.rinse ?? 0, uDt: dt / sub * 60,
        uEvapMul: P.evapMul ?? 1, uGw1: this.gw[0], uGw2: this.gw[1], uEvapN: this.evapN } });
    }
    // wet-in-wet spreading (separable normalized blur over wet cells), then relax the pigment toward it
    this.time = (this.time || 0) + dt;
    const vort = P.vortices || [];
    if (P.swirl > 0 || vort.length || P.attA || P.attB || P.drift) {
      const c = this.cur, n = 1 - c, va = new Float32Array(48);
      vort.slice(0, 12).forEach((v, i) => va.set(v, i * 4));
      G.pass(ADVECT_FS, { target: this.flowMRT[n], scissor: this.rect, uniforms: { uXf: S.xf, uW: this.W[c], uP1: this.P1[c], uP2: this.P2[c], uTime: this.time, uAmp: P.swirl || 0,
        uVort: va, uVortN: Math.min(12, vort.length), uDrift: P.drift || [0, 0], uTgtA: this.tgt[0], uTgtB: this.tgt[1], uAttA: P.attA || 0, uAttB: P.attB || 0 } });
      this._copyD(c, n); this.cur = n;
    }
    for (let it = 0; it < (P.iters ?? 1); it++) {
      const c = this.cur, n = 1 - c;
      G.pass(DIFF_FS, { target: this.nMRT, scissor: this.rect, uniforms: { uW: this.W[c], uP1: this.P1[c], uP2: this.P2[c], uDir: [1, 0], uSigma: P.sigma, uFirst: 1, uPerm: this.perm } });
      G.pass(DIFF_FS, { target: this.mMRT, scissor: this.rect, uniforms: { uW: this.N, uP1: this.N1, uP2: this.N2, uDir: [0, 1], uSigma: P.sigma, uFirst: 0, uPerm: this.perm } });
      G.pass(RELAX_FS, { target: this.flowMRT[n], scissor: this.rect, uniforms: { uW: this.W[c], uP1: this.P1[c], uP2: this.P2[c], uN: this.M, uN1: this.M1, uN2: this.M2, uRate: P.relax, uLevel: P.level ?? 0.5 } });
      this._copyD(c, n);
      this.cur = n;
    }
  }

  // write pigment (deposited + suspended) into the surface's canvas (additive)
  render(target = this.S, wetDark = 0.25) {
    const c = this.cur;
    this.G.pass(OUT_FS, { target: target.canvas, blend: 'add', uniforms: { uXf: this.S.xf, uW: this.W[c], uP1: this.P1[c], uP2: this.P2[c],
      uD1: this.D1[c], uD2: this.D2[c], uWetDark: wetDark, uRim: this.params.rim ?? 2.5, ...this.maps } });
  }
}
