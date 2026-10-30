// Shared scene helpers.
import { clamp01, smooth, lerp, rng, mulberry32, hashStr } from '../shapes.js';

export const PLATE_REGION = [-320, -180, 2240, 1260];

export function imagePlate(name, { strength = 1.0, region = PLATE_REGION, sat = 1.0 } = {}) {
  const file = name === 'creek_A' ? '/gen/plates/creek_A.png' : `/gen/plates/${name}_0.png`;
  return {
    region, density: 1.0,
    async paint(P, film) {
      const img = await film.loadImage(file);
      P.image(img, region, { strength, sat });
    },
  };
}

// deterministic blinks: returns 0..1 (1 = closed) at time t for a character key
export function blinkAt(t, key, { every = 3.4, jitter = 1.6, dur = 0.16 } = {}) {
  const R = mulberry32(hashStr('blink:' + key));
  let s = R() * every;
  while (s < t + 1) {
    const d = t - s;
    if (d >= 0 && d < dur) return Math.sin((d / dur) * Math.PI);
    s += every - jitter / 2 + R() * jitter;
  }
  return 0;
}

// gentle breathing squash for rocks (they breathe like sleeping cats)
export const breathe = (t, key = 0, amt = 0.01) => amt * Math.sin(t * 1.6 + key * 1.7);

// eased value between cue times: 0 before a, 1 after b
export const between = (t, a, b) => smooth(a, b, t);
export const pulse = (t, a, dur) => { const x = (t - a) / dur; return x < 0 || x > 1 ? 0 : Math.sin(x * Math.PI); };

// a quick "snap then hold" hop: returns squash offset
export function hop(t, a, { amp = 0.06, dur = 0.35 } = {}) {
  const x = (t - a) / dur;
  if (x < 0 || x > 1.6) return 0;
  if (x < 0.25) return amp * (x / 0.25);                   // anticipation squash
  return -amp * 0.8 * Math.sin((x - 0.25) / 1.35 * Math.PI) * Math.exp(-(x - 0.25) * 1.2);
}

export { clamp01, smooth, lerp, rng };
