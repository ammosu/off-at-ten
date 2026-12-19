import assert from 'node:assert/strict';
import { D, floors } from '../src/dimensions.js';
import { Explorer } from '../src/walk.js';
import { floorUse,tenant,fittings,furnitureBounds } from '../src/tenants.js';

const uses=new Set();
let blocked=0;
for(const floor of floors) {
  const unit=tenant(floor);
  assert.equal(unit.name,floorUse(floor));
  assert.ok(unit.name&&unit.en);
  assert.ok(!uses.has(unit.name));
  uses.add(unit.name);
  if(floor<2)continue;
  if(floor!==10)assert.ok(unit.finish&&unit.accent&&unit.paper&&unit.detail&&unit.title);
  const list=fittings.get(floor);
  assert.ok(list.length<=2);
  for(const [x0,x1,z0,z1] of furnitureBounds.get(floor)){
    assert.ok(x0>D.officeX && x1<D.hallRight && z1<D.hallBack&&z0>1.57);
    // Keep the central aisle free even when cases are placed at an angle.
    assert.ok(x0>.78||x1<-.78);
    const walker=new Explorer({floor,x:(x0+x1)/2,z:1.1,yaw:180});
    walker.step(1.27,{forward:1,fast:true});
    assert.ok(walker.z<=z0-D.radius+.001);
    assert.ok(walker.z>=z0-D.radius-.001);
    blocked++;
  }
}
assert.equal(uses.size,14);
console.log('Office directory and '+blocked+' furniture stops passed.');
