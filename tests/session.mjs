import assert from 'node:assert/strict';
import { launch, photograph } from '../src/session.js';
import { D, floorY, floors, nearestFloor } from '../src/dimensions.js';
import { Lift } from '../src/lift.js';
import { Explorer } from '../src/walk.js';

const from=(s,q)=>launch(new URLSearchParams(s),q);
const still=s=>photograph(from(s).view);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
assert.equal(from('').mode,'title');
assert.equal(from('view=explore').mode,'explore');
assert.equal(from('t=23.5').mode,'replay');
assert.equal(from('replay=1&freeze=1').hud,false);
assert.ok(from('freeze=1&hud=1').hud);
assert.equal(from('floor=B1').mode,'view');
assert.equal(from('cam=1,2,3').mode,'view');
assert.equal(from('origin=3').origin,3);
assert.equal(from('origin=12').origin,10);
assert.equal(from('explore=1&floor=B1').explore.floor,-1);
assert.equal(from('explore=1&door=.7&floor=11').explore.carFloor,11);
assert.equal(from('explore=1&floor=8&lift=12').explore.carFloor,12);
assert.equal(from('q=&t=Infinity',0).quality,0);
assert.equal(from('q=0').quality,0);
assert.equal(from('q=2.8').quality,2);
assert.equal(from('q=.87').quality,1);
assert.equal(from('q=low',1).quality,1);
assert.equal(from('t=59').t,50);
assert.equal(from('t=-11').t,0);
const partial=still('cam=-1,1.53,,,9.2&floor=6');
assert.deepEqual(partial.pose,{x:-1,y:floorY(6)+1.53,z:2,yaw:0,pitch:9.2,roll:0,fov:68});
const broken=still('floor=0&cam=2,x,,Infinity,1,roll,-60&lift=7.5&door=.2');
assert.equal(broken.floor,10);
assert.equal(broken.lift.floor,10);
assert.ok(Object.values(broken.pose).every(Number.isFinite));
assert.equal(broken.pose.fov,15);

for(const floor of floors){
  for(let i=0;i<=20;i++){
    const gap=i*.05;
    for(const closing of [true,false]){
      const car=Lift.parked(floor,gap,closing);
      close(car.door,gap);
      car.step(.001);
      assert.ok(gap===0||gap===1||(closing?car.door<gap:car.door>gap));
      car.step(12);
      assert.equal(car.phase,'idle');
      assert.equal(car.door,0);
      assert.equal(car.floor,floor);
    }
  }
  const v=photograph({liftY:floorY(floor),door:.751,ride:true});
  close(v.lift.door,.751);
  assert.equal(v.floor,floor);
  close(v.pose.y,floorY(floor)+D.eye);
  const badStart=new Explorer({floor,x:0,z:-1.2});
  assert.equal(badStart.riding,false);
  assert.ok(badStart.z>=D.landingZ+D.radius);
  const passenger=new Explorer({floor,inside:true,x:99,z:80,door:1});
  assert.ok(passenger.riding);
  assert.equal(passenger.lift.door,1);
}
for(let i=0;i<400;i++){
  const y=-6.576+i*.107;
  for(const down of [true,false]){
    const v=photograph({liftY:y,down,door:.5,ride:true});
    if(Math.abs(y-floorY(nearestFloor(y)))<1e-6)continue;
    close(v.lift.y,y);
    assert.equal(v.floor,nearestFloor(y));
    assert.equal(v.lift.phase,'moving');
    assert.equal(Math.sign(v.lift.velocity),down?-1:1);
    assert.deepEqual(v.lift.lit,[down?-2:12]);
    assert.equal(v.lift.door,0);
  }
}
console.log('Session options, door photography and between-floor camera checks passed.');
