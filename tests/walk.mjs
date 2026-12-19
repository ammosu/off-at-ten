import assert from 'node:assert/strict';
import { D, floorY, floors } from '../src/dimensions.js';
import { NIGHT, nightBoxes, nightPosts } from '../src/night/plan.js';
import { Explorer } from '../src/walk.js';

const eps=1e-5;
const close=(a,b,tol=eps)=>assert.ok(Math.abs(a-b)<tol,`${a} expected ${b} ± ${tol}`);
const forward={forward:1,fast:true};
const backward={forward:-1,fast:true};
const left={right:-1,fast:true};
const right={right:1,fast:true};
const R=D.radius;
function attemptCall(p,dir) {
  assert.ok(p.press({dir}));
  assert.ok(!p.press({action:2}));
}

for(const floor of floors) {
  const carFloor=floor===1?10:1;
  const p=new Explorer({floor,carFloor,x:0,z:1.4,yaw:0});
  p.step(2,forward);
  // A parked car with its doors open somewhere else cannot leave a hole.
  p.lift.press('open');
  p.step(3,forward);
  assert.equal(p.riding,false);
  close(p.z,D.landingZ+.016+R);
  assert.equal(p.floor,floor);
  assert.ok(p.lift.door>.9);
  p.step(.39,backward);
  p.step(.4);
  attemptCall(p,floor===12?-1:1);
  for(let k=0;p.lift.door<1 || p.lift.floor!==floor;k++){
    assert.ok(k<85);
    p.step(.5);
  }
  assert.equal(p.floor,p.lift.floor);
  assert.equal(p.lift.phase,'open');
  p.step(2,forward);
  p.step(.6);
  assert.equal(p.riding,true);
  close(p.z,D.rear+.079+R);
  p.step(.4,right);
  p.step(.4);
  close(p.x,D.carW/2-R);
  p.step(2,left);
  p.step(.4);
  close(p.x,-D.carW/2+R);
  assert.equal(p.press({dir:1}),false);
  assert.ok(p.press({action:carFloor}));
  assert.ok(p.press({action:'close'}));
  p.step(3.63);
  assert.equal(p.lift.phase,'moving');
  for(let k=0;k<360&&p.lift.phase==='moving';k++) {
    p.step(.05);
    const pose=p.pose();
    assert.ok(p.riding);
    close(pose.y,p.lift.y+D.eye,.015);
    assert.ok(p.lift.door===0);
  }
  assert.equal(p.floor,carFloor);
  p.step(2.5);
  assert.equal(p.lift.phase,'open');
  // Turn right enough to line up with the centre and then back out.
  p.yaw=0;
  p.step(.257,right);
  p.step(.4);
  assert.ok(Math.abs(p.x)<.11);
  p.step(1.2,backward);
  assert.ok(!p.riding && p.z>0);
  close(p.pose().y,floorY(carFloor)+D.eye,.02);
}
// A pedestrian lingering across either threshold keeps the two-door system
// open indefinitely. The safety beam must also reverse a closing stroke.
for(const floor of [1,10]) {
  const p=new Explorer({floor,carFloor:floor,x:0,z:.52,yaw:0});
  attemptCall(p,1);
  p.step(2.5);
  p.step(.651,{forward:1});
  p.step(.3);
  assert.ok(p.blocked);
  p.step(20);
  close(p.lift.door,1);
  p.step(2,forward);
  p.step(2.75);
  close(p.lift.door,0);
  p.press({action:'open'});
  p.step(2.5);
  p.press({action:'close'});
  p.step(.3);
  assert.equal(p.lift.phase,'closing');
  p.step(.78,{forward:-1});
  const reversing=p.lift.door;
  assert.equal(p.lift.phase,'opening');
  p.step(.3);
  assert.ok(p.lift.door>reversing);
}

// Test unfilmed room limits at sprint speed. The stair, decorative glass,
// lobby seat and scooter are actual obstacles, not just camera prompts.
const make=(x,z,floor=10)=>new Explorer({floor,x,z,yaw:0});
let p=make(-D.spacing,1.2);
p.step(4,forward);close(p.z,D.landingZ+.016+R);
p=make(-3.7,2.3);p.step(4,forward);close(p.z,-2.901+R);
p.step(3,left);assert.ok(p.x>D.officeX+R);
p.step(6,right);assert.ok(p.x<D.stairX-R);
p=make(-3,1.1);p.step(4,backward);assert.ok(p.z<D.hallBack-R-.2);
p=make(.8,2.2);p.step(4,right);assert.ok(p.x<D.hallRight-R);
p=make(-2.065,1.1,1);p.step(4,backward);assert.ok(p.z<NIGHT.glass-R);
p=make(NIGHT.chairX,1,1);p.step(4,backward);assert.ok(p.z<NIGHT.chairZ-.25-R);
p=make(NIGHT.entry,1,1);p.step(5,backward);close(p.z,NIGHT.walkEnd-R);
p=make(-4.08,5.5,1);p.step(2,backward);close(p.z,NIGHT.columnZ-NIGHT.radius-R);
p=make(1.5,5.6,1);p.step(2,forward);assert.ok(p.z>NIGHT.glass);
p=make(0,5.87,1);p.step(12,left);close(p.x,NIGHT.streetMin+R);
p.step(15,right);close(p.x,NIGHT.streetMax-R);

for(const floor of [-2,-1]){
  p=make(D.parkDoor,1.2,floor);
  p.step(2,backward);close(p.z,D.hallBack-D.parkPush-.01-R);
  p=make(1.3,.5,floor);
  p.step(2,backward);close(p.z,D.hallBack-.047-R);
  p=make(-2.72,D.serviceDoor-.315,floor);
  p.step(3,left);close(p.x,D.officeX+.123+R);
  p=make(-3.714,2,floor);
  p.step(3,forward);close(p.z,-2.901+R);
}
let seed=23;
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
const inRange=(v,a,b)=>v>=a+R-eps&&v<=b-R+eps;
const freeBox=({x,z},[a,b,c,d])=> Math.hypot(Math.max(a-x,0,x-b),Math.max(c-z,0,z-d))>R-eps;
for(const floor of [10,1,-1,-2]) {
  const p=make(-.8,1.12,floor);
  for(let i=0;i<2600;i++){
    const u=rnd(), v=rnd();
    p.yaw=720*rnd()-360;
    p.step(.04+.5*rnd(),{forward:u*2-1,right:v*2-1,fast:true});
    assert.ok(!p.riding);
    const recess=Math.min(Math.abs(p.x),Math.abs(p.x+D.spacing))<D.doorW/2+eps;
    const stair=floor!==1 && p.x<D.stairX;
    assert.ok(p.z>= (stair?-2.901:recess?D.landingZ+.016:0)+R-eps);
    if(floor===1){
      assert.ok(inRange(p.x,NIGHT.streetMin,NIGHT.streetMax)&&p.z<=NIGHT.walkEnd-R+eps);
      for(const box of nightBoxes) assert.ok(freeBox(p,box));
      for(const [x,z,r] of nightPosts)assert.ok(Math.hypot(p.x-x,p.z-z)>=R+r-eps);
    } else assert.ok(inRange(p.x,D.officeX,D.hallRight)&&p.z<=D.hallBack-R+eps);
  }
}
console.log('Walking passed all floors, obstruction and reopen, shell limits and 10,400 seeded movements');
