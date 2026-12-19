import { createReach } from './reach.js';
import { createFigure } from './figure.js';

export function createVisitor(parent) {
  const reach = createReach(parent);
  const figure = createFigure(parent);
  return {
    fingertip:reach.fingertip, knuckle:reach.knuckle,
    update(frame) { figure.update(frame, reach.update(frame)); },
    setReflection(show) { figure.body.visible=show; }
  };
}
