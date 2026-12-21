import './lift.mjs';
import './session.mjs';
import './survey.mjs';
import './reflections.mjs';
import './walk.mjs';
import './haunt.mjs';
import './offices.mjs';
import './garage.mjs';
import './night.mjs';
import './scooters.mjs';
import './scooter-sides.mjs';
import './steering.mjs';
import './commuters.mjs';
import './scan-rendering.mjs';
import { runVisitorTests } from './visitor.mjs';
import assert from 'node:assert/strict';
import { D, floorY, floors, nearestFloor } from '../src/dimensions.js';
import { cameraAt, keys } from '../src/path.js';
import { replayLift } from '../src/lift.js';

runVisitorTests();
assert.equal(keys.length,101);
assert.ok(D.carW < D.shaftW && -D.rear < D.shaftD && D.shaftW < D.spacing);
assert.ok(D.doorH < D.carH && D.hallH>D.doorH);
assert.ok(D.travel > D.doorW/2 && D.travel*2 < D.shaftW/2);
assert.ok(D.front<D.carDoorZ && D.carDoorZ<D.landingZ && D.landingZ<0);
assert.equal(D.callX,-D.spacing/2);
assert.ok(D.carDoorZ<D.carSill && D.carSill<D.landingSill && D.landingSill<D.landingZ);
assert.ok(Math.abs(D.landingSill-D.carSill-.032)<1e-6);
for(const f of floors)assert.equal(nearestFloor(floorY(f)),f);
for (const origin of [3,10]) {
  let prev;
  for(let k=0;k<=5000;k++){
    const t=k/100;
    const p=cameraAt(t,replayLift(t,origin));
    assert.deepEqual(p,cameraAt(t,replayLift(t,origin)));
    assert.ok(Object.values(p).every(Number.isFinite));
    if(prev){
      assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)<.06,'position jump at '+t);
      assert.ok(Math.max(...['yaw','pitch','roll'].map(a=>Math.abs(p[a]-prev[a])))<3,'angle jump at '+t);
    }
    prev=p;
  }
}
console.log('Dimensions and 10,002 deterministic path samples passed.');
import './touch.mjs';
