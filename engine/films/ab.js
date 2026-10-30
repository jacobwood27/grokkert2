// A/B: the same Grokkert on (a) the engine-painted creek and (b) the generated plate recomposited on engine washi.
import { GROKKERT, drawRock } from '../chars/rock.js';
import test from './test.js';
const enginePlate = test.scenes[0].plate;
const genPlate = {
  region: [-320, -180, 2240, 1260], density: 1.0,
  async paint(P, film) {
    const img = await film.loadImage('/gen/plates/creek_A.png');
    P.image(img, [-320, -180, 2240, 1260], { strength: 1.0 });
  },
};
const rock = (ctx) => drawRock(ctx.S, GROKKERT, { x: 700, y: 872, scale: 1.4, tilt: -0.02, drawing: 3, look: [0.35, 0.1], veins: {} });
export default {
  dur: 2,
  scenes: [
    { id: 'engine', t0: 0, paperSeed: 3, plate: enginePlate, draw: rock },
    { id: 'gen', t0: 1, paperSeed: 3, plate: genPlate, draw: rock },
  ],
};
