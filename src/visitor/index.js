import { createReach } from './reach.js';
import { createFigure } from './figure.js';
import { createScan, people } from './scan.js';
import { replayLift } from '../lift.js';
import { cameraAt } from '../path.js';

// The other one. The same figure, placed by the Stay Late script and never
// attached to the camera.
export function createStranger(parent) {
  const figure = createFigure(parent, { emptyHanded: true });
  const [near, far] = figure.body.levels.map(l => l.object);
  figure.body.name = 'Stranger';
  figure.body.update = () => { near.visible = true; far.visible = false; };
  let shown = null;
  return {
    update(frame) {
      shown = frame;
      if (frame) figure.update(frame, null);
    },
    // Some of its appearances exist only in the glass.
    setReflection(mirror) {
      figure.body.visible = !!shown && (mirror || !shown.mirrorOnly);
    }
  };
}

export function createVisitor(parent, onReady) {
  const reach = createReach(parent);
  // ?person=a or ?person=b swaps the procedural visitor for a rigged model.
  const params = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
  const id = params?.get('person');
  const figure = people[id] ? createScan(parent, id, onReady) : createFigure(parent);
  // ?watch=1 keeps the visitor on the replay path and visible to a free
  // camera, to check the motion from outside (use with debug.view).
  const watch = !!params?.get('watch');
  const origin = figure.ownHand && params?.get('origin')==='3' ? 3 : 10;
  const shadow = {eye:null,centre:null};
  let pressing = false;
  return {
    fingertip:reach.fingertip, knuckle:reach.knuckle,
    facade:figure.facade,
    get occluder() { return shadow.centre ? shadow : null; },
    update(frame) {
      if (watch) {
        // Keep the replay pose. A free-camera photograph can set the
        // physical doors independently, including part way through a close.
        const lift = replayLift(frame.t,origin);
        frame = {...frame, sceneLift:frame.lift, lift, pose:cameraAt(frame.t, lift), mode:'replay'};
      }
      figure.update(frame, reach.update(frame));
      shadow.eye = frame.pose;
      shadow.centre = figure.occluder;
      if (shadow.centre && Math.abs(shadow.centre.y-(frame.sceneLift??frame.lift).y)>.2)
        shadow.centre = null;
      pressing = reach.group.visible;
      if (watch && figure.ownHand) reach.group.visible = false;
    },
    // A model brings its own hand: in mirrors show that one, and keep the
    // close-up pressing hand for the direct view only.
    setReflection(show) {
      figure.body.visible=show||watch;
      if (figure.ownHand) reach.group.visible = pressing && !show && !watch;
    }
  };
}
