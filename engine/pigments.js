// Pigments for the Kubelka–Munk compositor.
// Each pigment is defined by its reflectance over white (Rw) and over black (Rb) at unit concentration
// (Curtis et al. 1997); K and S are derived per RGB channel. Transparent pigments have Rb near 0,
// opaque/mineral pigments have Rb closer to Rw.
//
// Canvas layout: 3 RGBA16F attachments = 12 channels.
//   A: sumi, stone, ai, taisha
//   B: turquoise, kusa, too, enji
//   C: gold (metal coverage), silver (metal coverage), shu, wet (paper wetness, not a pigment)

export const CHANNELS = ['sumi', 'stone', 'ai', 'taisha', 'turq', 'kusa', 'too', 'enji', 'gold', 'silver', 'shu', 'wet'];
export const KM_PIGMENTS = ['sumi', 'stone', 'ai', 'taisha', 'turq', 'kusa', 'too', 'enji', 'shu'];

const srgb2lin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const hex = h => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => srgb2lin(v / 255));
};

// [Rw hex, opacity (Rb = Rw * opacity, floored)]
const DEFS = {
  sumi:   ['#252120', 0.10],   // carbon ink: near-black masstone, dilutes to a warm gray
  stone:  ['#77706A', 0.16],   // warm stone gray (a convenience mix for rock bodies)
  ai:     ['#2E4C70', 0.08],   // indigo: staining, transparent
  taisha: ['#A0492A', 0.34],   // red iron oxide: semi-opaque earth
  turq:   ['#2FA39E', 0.40],   // mineral turquoise: semi-opaque, luminous
  kusa:   ['#56703A', 0.10],   // grass green
  too:    ['#D99A1C', 0.06],   // gamboge: very transparent warm yellow
  enji:   ['#A01E38', 0.08],   // carmine: transparent crimson
  shu:    ['#C8391E', 0.62],   // vermilion seal paste: opaque
};

function kmFromRwRb(Rw, Rb) {
  // Curtis et al., eq. for K and S from reflectance over white and black at unit thickness
  const a = 0.5 * (Rw + (Rb - Rw + 1) / Rb);
  const b = Math.sqrt(Math.max(a * a - 1, 1e-9));
  const arg = (b * b - (a - Rw) * (a - 1)) / (b * (1 - Rw));
  const arccoth = x => 0.5 * Math.log((x + 1) / (x - 1));
  const S = (1 / b) * arccoth(arg);
  const K = S * (a - 1);
  return [K, S];
}

export function pigmentKS() {
  const K = [], S = [];
  for (const name of KM_PIGMENTS) {
    const [h, op] = DEFS[name];
    const rw = hex(h).map(v => Math.min(Math.max(v, 0.004), 0.96));
    const kk = [], ss = [];
    for (let c = 0; c < 3; c++) {
      const Rw = rw[c];
      const Rb = Math.max(Rw * op, 0.0015);
      const [k, s] = kmFromRwRb(Rw, Rb);
      kk.push(k); ss.push(Math.max(s, 1e-4));
    }
    K.push(...kk); S.push(...ss);
  }
  return { K: new Float32Array(K), S: new Float32Array(S) };
}

export const PAPER_RGB = hex('#F1EBDD');
export const GOLD_RGB = hex('#9A7B35');
export const GOLD_HI = hex('#FFF0B8');
export const SILVER_RGB = hex('#8F9295');
export const SILVER_HI = hex('#FFFFFF');

// weight vectors for the 3 attachments from a mix {sumi: 1, stone: .3, ...}
export function mixWeights(mix) {
  const w = [new Float32Array(4), new Float32Array(4), new Float32Array(4)];
  for (const [name, v] of Object.entries(mix)) {
    const i = CHANNELS.indexOf(name);
    if (i < 0) throw new Error('unknown pigment ' + name);
    w[i >> 2][i & 3] = v;
  }
  return w;
}
