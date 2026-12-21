import assert from 'node:assert/strict';
import { Haunting, nights } from '../src/haunt.js';
import { Explorer } from '../src/walk.js';
import { D, floorY } from '../src/dimensions.js';
import { copy } from '../src/copy.js';

const h=1/60;
function until(p,test,limit=60,input={},watch) {
  const end=p.time+limit;
  while(!test()){assert.ok(p.time<end,'story stalled after '+limit+' s, loop '+p.loop+' '+p.lift.phase+' floor '+p.floor);p.step(h,input);watch?.()}
}
// The light must never flash more than three times in any second.
function lamp() {
  const drops=[];let was=1,low=false;
  return p=>{
    const v=p.power;
    if(!low&&v<was-.004&&v<.72*p.peak){drops.push(p.time);low=true}
    if(v>.8*p.peak)low=false;
    was=v;
    while(drops.length&&p.time-drops[0]>1)drops.shift();
    assert.ok(drops.length<=3,'light flashes too quickly');
  };
}
const p=new Haunting({floor:10,inside:true,x:0,z:-1.05,yaw:0,door:1});
p.peak=1;
const check=lamp();
const seen=[], stops=[];
let last, mirrored;
const watch=()=>{
  check(p);
  for(const v of [p.dark,p.power,p.dread])assert.ok(v>=0&&v<=1.0001&&Number.isFinite(v));
  const m=p.subtitle?.key; if(m&&m!==last){seen.push(m);last=m}
  const s=p.stranger;
  if(!!s?.mirror!==!!mirrored)assert.ok(p.power<.1||p.lift.phase!=='moving','changed in plain light');
  mirrored=s?.mirror;
  if(s?.mirror&&!s.self)assert.ok(Math.hypot(s.x-p.x,s.z-p.z)>.3,'the passenger stands inside the visitor');
  const pose=p.pose(p.lift.snapshot());
  const r=p.reflection(pose,p.lift.snapshot());
  if(r)assert.ok(Object.values(r).every(Number.isFinite)&&Math.abs(r.x)<D.carW/2&&r.z>D.rear);
};
for(let n=0;n<nights;n++) {
  assert.ok(p.lift.press(1));
  until(p,()=>p.riding1,20,{},watch);
  until(p,()=>{if(p.lift.phase==='open'&&stops.at(-1)!==p.lift.floor)stops.push(p.lift.floor);return !p.riding1},60,{},watch);
  assert.equal(p.loop,n+1);
  assert.equal(p.display(10),1,'the indicator should still claim 1');
  until(p,()=>p.lift.phase==='open',10,{},watch);
  assert.equal(p.floor,10);
  assert.equal(p.lift.floor,10);
  assert.ok(Math.abs(p.pose().y-floorY(10)-D.eye)<.03);
  until(p,()=>p.display(10)===10,4,{},watch);
  until(p,()=>p.subtitle?.key==='ten'+(n+1),6,{},watch);
}
assert.deepEqual(stops,[4],'one stop nobody asked for');
p.press({action:1});
until(p,()=>p.riding1,20,{},watch);
until(p,()=>p.replaced,30,{},watch);
assert.ok(p.power<.05,'the exchange must happen in the dark');
{ // The new reflection turns to you, but late.
  p.turn(60,0);
  const gap=()=>Math.abs(p.stranger.yaw-p.yaw), before=gap();
  p.step(.5);assert.ok(gap()>.5*before);
  p.step(3);assert.ok(gap()<.3*before);
}
until(p,()=>p.floor===1&&p.lift.phase==='open',40,{},watch);
assert.equal(p.lift.floor,1);
p.yaw=180;p.pitch=0;
until(p,()=>p.z>2.2,12,{forward:1},watch);
assert.ok(p.stranger?.car);
p.x=-.8;
until(p,()=>p.ended!==null,14,{forward:1},watch);
until(p,()=>p.closing.done,16,{},watch);
assert.deepEqual(seen,['start','four','ten1','phone','ten2','behind','ten3','mirror','home']);

for(const lang of Object.values(copy))for(const key of seen)assert.ok(lang.late_[key],'untranslated '+key);

// Walking up to the figure at the glass makes it go, in the dark.
const q=new Haunting({floor:10,inside:true,x:0,z:-1,yaw:180,door:1});q.loop=1;
q.lift.press(1);until(q,()=>q.loop===2,60);until(q,()=>q.lift.door===1,10);
assert.ok(q.stranger?.shy);
q.yaw=180;until(q,()=>!q.stranger,14,{forward:1});
assert.ok(q.dark>.9);

// Spin on the spot through the third trip: whatever the visitor does, the
// passenger ends up behind them, and the lamps stay below three flashes a second.
const w=new Haunting({floor:10,inside:true,x:0,z:-1.1,yaw:180,door:1});w.loop=2;w.peak=1;
const calmLamp=lamp();
w.lift.press(1);until(w,()=>w.stranger?.mirror,20);
let behind=0,frames=0;
until(w,()=>!w.stranger,30,{yaw:35},()=>{calmLamp(w);if(w.stranger){frames++;if(w.ahead(w.stranger)<.35)behind++}});
assert.ok(behind>.7*frames,'the passenger was left standing in plain view '+behind/frames);
// Never looking at the glass earns a hint first, then the line on turning.
const g=new Haunting({floor:10,inside:true,x:0,z:-1.1,yaw:180,door:1});g.loop=3;
g.lift.press(1);until(g,()=>g.subtitle?.key==='glass',20);g.yaw=0;until(g,()=>g.subtitle?.key==='mirror',4);

// Going anywhere else, stepping out early or calling from outside leaves the
// lift honest and never strands the story.
const r=new Haunting({floor:10,inside:true,door:1});
r.lift.press(12);until(r,()=>r.floor===12&&r.lift.phase==='open',40);
assert.equal(r.loop,0);
r.lift.press(1);until(r,()=>r.stop4,60);
until(r,()=>r.lift.door===1,5);
r.yaw=180;r.x=0;until(r,()=>!r.riding&&r.z>.6,6,{forward:1});
until(r,()=>r.lift.floor===1&&r.lift.phase==='idle',60);
assert.equal(r.loop,0);
r.lift.call(4,-1);until(r,()=>r.lift.floor===4&&r.lift.door===1,60);
r.yaw=0;until(r,()=>r.riding&&r.z<-.9,8,{forward:1});
r.lift.press(1);until(r,()=>r.loop===1,60);
assert.equal(r.floor,10);

// A plain Explore walk is untouched.
const e=new Explorer({floor:10,inside:true,door:1});
e.press({action:1});
for(let i=0;i<60*30&&!(e.floor===1&&e.lift.phase==='open');i++)e.step(h);
assert.equal(e.floor,1);
console.log('Stay Late: three returns, one uninvited stop, held reflection, exit and early departures passed.');
