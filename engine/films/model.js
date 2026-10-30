// Model sheet: the boy at three ages, key poses and expressions; Grokkert for scale.
import { drawHuman, STAND } from '../chars/human.js';
import { GROKKERT, drawRock } from '../chars/rock.js';
const CROUCH = { ...STAND, lean: 0.45, hipF: 1.55, knF: 2.35, hipB: 1.35, knB: 2.15, shF: 0.7, elF: 0.5, shB: 0.5, elB: 0.6, ankF: 0.3, ankB: 0.3 };
const SIT = { ...STAND, sit: 1, seatY: 0, lean: -0.05, hipF: 1.5, knF: 1.3, hipB: 1.45, knB: 1.5, shF: 0.55, elF: 0.9, shB: 0.2, elB: 0.5 };
const JOY = { ...STAND, shF: 2.7, elF: 0.25, shB: 2.5, elB: 0.35, lean: -0.08, head: -0.15 };
const CRY = { ...STAND, shF: 1.9, elF: 1.9, shB: 1.7, elB: 2.0, lean: 0.12, head: 0.12 };
export default {
  dur: 1,
  scenes: [{ id: 'model', t0: 0, paperSeed: 9,
    draw(ctx) {
      const S = ctx.S, d = 0;
      drawRock(S, GROKKERT, { x: 150, y: 1010, scale: 0.55, drawing: d, look: [0.4, -0.2], veins: {} });
      drawHuman(S, { x: 330, y: 1010, H: 430, age: 'child', facing: 1, drawing: d, pose: STAND, expr: { eyes: 'open', mouth: 'flat' } });
      drawHuman(S, { x: 560, y: 1010, H: 630, age: 'teen', facing: 1, drawing: d, pose: STAND, expr: { mouth: 'smile' } });
      drawHuman(S, { x: 800, y: 1010, H: 720, age: 'man', facing: 1, drawing: d, pose: STAND, expr: { mouth: 'flat', brows: 'worried' } });
      drawHuman(S, { x: 1060, y: 1010, H: 430, age: 'child', facing: 1, drawing: d, pose: CRY, expr: { eyes: 'closed', mouth: 'cry', brows: 'worried', tears: 1 } });
      drawHuman(S, { x: 1290, y: 1010, H: 430, age: 'child', facing: -1, drawing: d, pose: CROUCH, expr: { eyes: 'open', mouth: 'open', brows: 'up', look: [0.5, 0.6] } });
      drawHuman(S, { x: 1500, y: 780, H: 630, age: 'teen', facing: 1, drawing: d, pose: SIT, expr: { mouth: 'smile', look: [0.5, 0] } });
      drawHuman(S, { x: 1760, y: 1010, H: 720, age: 'man', facing: -1, drawing: d, pose: JOY, expr: { eyes: 'happy', mouth: 'open', brows: 'up' } });
    },
  }],
};
