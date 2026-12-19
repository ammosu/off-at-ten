import assert from 'node:assert/strict';
import { D, floors, floorY, pitch } from '../src/dimensions.js';
import { project, pointOn } from '../tools/survey.mjs';
import { keys, fieldAt } from '../src/path.js';

// A frame, camera key, and a point on a measured plane should invert each
// other independent of camera roll. All reprojection errors below use
// 720 x 1280 phone pixels, including tolerance for distortion and shake.
const close=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
let corners=0;
function check(i,point,axis,xy,pixels=16) {
  const fov=fieldAt(i/2);
  const toScreen=project(keys[i],fov), toWorld=pointOn(keys[i],fov);
  const [x,y]=toScreen(point);
  const p=toWorld(x,y,axis,point[axis]);
  point.forEach((c,j)=>close(c,p[j]));
  const err=Math.hypot(2*x-xy[0],2*y-xy[1]);
  assert.ok(err<pixels,'Frame '+(i+1)+' residual '+err.toFixed(2)+'px for '+xy);
  corners++;
}
const [x,z]=D.marbleStart;
const counterEnd=[D.counterX+D.counterFront*Math.sin(D.counterAngle),0,D.counterZ-D.counterFront*Math.cos(D.counterAngle)];
check(0,[D.counterX,0,D.counterZ],1,[425,563]);
check(0,counterEnd,1,[495,550]);
check(1,[D.counterX,0,D.counterZ],1,[37,571]);
check(1,counterEnd,1,[109,554],20);
check(0,[D.pullX,D.pullY,D.hallBack-D.pullDepth],2,[172,693]);
check(0,[D.pullX,D.pullY,D.hallBack+D.pullDepth],2,[43,691]);
check(0,[D.doorPost+.078,0,D.postFront],1,[267,1079],6);
check(0,[D.doorPost+.078,0,D.hallBack],1,[195,1079],7);
check(0,[D.pullX,D.pullY+D.pullHeight/2,D.hallBack-.056],0,[135,568],7);
check(0,[D.pullX,D.pullY-D.pullHeight/2,D.hallBack-.056],0,[148,783],12);
check(0,[D.officeX,1.254,D.officeDoorZ+.487],0,[522,334]);
check(1,[D.officeX+.019,1.47,.81],0,[502,256]);
check(1,[x,0,z+D.marble],1,[441,1095]);
check(2,[x+(D.marble-D.inlay)*.5,0,z+(D.marble-D.inlay)*.5],1,[354,1144]);
check(2,[x+D.inlaySmall,0,z],1,[422,1038],22);
check(3,[x+D.marble-D.inlaySmall,0,z],1,[347,1244]);
check(10,[D.callX,D.callY,.018],2,[236,540]);
check(12,[D.callX,D.callY,.018],2,[390,580]);
check(18,[D.callX,D.callY-D.callStep/2,.026],2,[492,836]);
check(24,[D.displayX,D.displayY,.019],2,[596,366]);
check(27,[D.displayX,D.plaqueY,.01],2,[264,346]);
check(42,[0,0,D.landingZ+.016],2,[400,1114]);
check(47,[D.doorW*.5,0,D.landingZ+.016],2,[556,1018]);
// Both ends of the grip, floor-to-glass junction, and reflected
// readings during the continuous sweep across the side of the car.
const rail=side=>[side*(D.carW/2-.061),D.rail,D.rear+.068];
const retainer=[-D.carW/2+.004,D.mirror-.012,D.front-.004];
const one=[D.copX+.03,D.oneY,D.copZ];
check(48,rail(1),2,[384,404]);
check(49,rail(1),2,[424,430]);
check(50,[D.carW/2,D.mirror,D.rear],0,[608,382],18);
// The handle pair appears once in the back glass and the small
// diamond twice, off the back and right-hand planes.
const reflectedEntry=[D.eastSeam,D.eastY,2*D.rear-D.hallBack+D.eastOffset+D.pullDepth];
const reflectedCard=[D.carW+1.684,1.676,2*D.rear-D.hallBack+.004];
check(49,reflectedEntry,2,[106,280],19);
check(50,reflectedEntry,2,[242,277],19);
check(49,reflectedCard,2,[532,217],26);
check(50,reflectedCard,2,[705,217],26);
check(51,rail(-1),2,[12,568]);
check(52,[-D.carW/2,D.mirror,D.rear],2,[392,590]);
check(55,one,2,[74,908]);
// While pulling in and lifting across the blistered film, the two
// columns are constrained by adjacent keys and the top row of controls.
const right=y=>[D.copX-.03,y,D.copZ];
const two=[one[0],D.oneY+D.copStep,D.copZ];
const twelve=right(D.oneY+5*D.copStep);
const reflectedButton=([x,y,z])=>[-D.carW-x,y,z];
check(54,reflectedButton(twelve),2,[361,248]);
check(54,reflectedButton([one[0],D.oneY+4*D.copStep,D.copZ]),2,[438,357]);
check(55,right(D.oneY+D.copStep),2,[308,686]);
check(56,two,2,[46,594]);
check(57,two,2,[214,496]);
check(58,twelve,2,[148,430]);
check(61,right(D.controlY),2,[350,446]);
check(61,twelve,2,[332,872]);
check(62,one,2,[484,1240]);
check(62,twelve,2,[688,642]);
// Looking back through an 86 mm door gap. The steel post and
// the two sides of the small inset are visible in frame 65.
check(64,[D.eastPost,1.635,D.hallBack-.046],2,[77,284],6);
check(64,[D.eastPost,0,D.hallBack-.05],2,[104,716],7);
const inlayX=x+3*D.marble-D.inlaySmall/2;
check(64,[inlayX,0,z+D.marble],1,[139,872]);
check(64,[inlayX,0,z+D.marble-D.inlaySmall],1,[125,910]);
check(64,[.217,0,z],1,[139,1131]);
check(68,one,2,[516,868]);
check(69,one,2,[412,920]);
check(70,one,2,[376,948]);
check(71,one,2,[370,974]);
check(72,one,2,[460,1038]);
check(69,retainer,0,[554,988],21);
check(70,retainer,0,[526,1020],25);
check(71,retainer,0,[516,1042],25);
check(72,retainer,0,[604,1110],25);
// From the pan past the notices to the return to the panel, a hairline
// score in the paint ends at a chip on the spine of the doors.
const score=[0,D.scoreY,D.carDoorZ-.016];
const scoreAt=[[82,301],[254,323],[340,325],[350,321],[254,314],[179,322],
               [147,265],[64,139],[17,85],[25,58],[81,4]];
for(const [j,[u,v]] of scoreAt.entries())check(j+73,score,2,[2*u,2*v],15);
const corner=(i,j)=>[i*D.ledW/2,D.ledY+j*D.ledH/2,D.front-.002];
check(74,corner(1,1),2,[292,138]);
check(74,corner(-1,-1),2,[676,162]);
check(75,corner(1,1),2,[458,132]);
check(76,corner(1,1),2,[478,118]);
check(77,corner(-1,-1),2,[696,140]);
check(78,corner(1,1),2,[168,124]);
check(78,corner(-1,-1),2,[542,186]);
check(79,corner(-1,-1),2,[484,44]);
// Locate the tees from views of both doors. These are image-plane
// measurements at 720 x 1280. Each ray should hit the specified run.
const tee=[
  [5,437,29,0],[5,429,59,0],[7,338,179,1],[7,260,250,1],
  [8,217,102,1],[8,311,25,1],[8,532,166,2],[8,650,107,2],
  [22,313,9,-1],[22,369,129,-1],[24,44,162,-1],[24,102,259,-1],
  [24,582,165,0],[24,535,265,0],[27,203,45,0],[27,628,83,1],
  [34,116,53,-1],[34,619,52,0],[35,82,120,-2],[35,474,81,-1]
];
const cuts=[
  [7,0,122],[7,338,179],[7,720,241],[8,311,25],[8,650,107],
  [22,0,46],[22,313,9],[24,44,162],[24,308,164],[24,582,165]
];
function ceilingError(list,axis,anchor) {
  let e=0;
  for(const [i,u,v,k=0] of list) {
    const hit=pointOn(keys[i],fieldAt(i/2))(u*.5,v*.5,1,D.hallH);
    e+=(hit[axis]-anchor-k*D.tile)**2;
  }
  return Math.sqrt(e/list.length);
}
const runError=ceilingError(tee,0,D.gridX), cutError=ceilingError(cuts,2,D.gridZ);
assert.ok(runError<.013 && cutError<.019);
for(const [u,v] of D.troffers) {
  for(const z of [(u-D.gridX)/D.tile,(v-D.gridZ)/D.tile])close(z-Math.floor(z),.5);
}
console.log('Ceiling · '+(tee.length+cuts.length)+' sight lines · RMS '+[runError,cutError].map(e=>(1000*e).toFixed(1)).join(' × ')+' mm');
// Track the location of the centre fluorescent reflection on the
// marble over the turn towards the lift and the entire wait. The left
// edge of the lamp's reflection is the least obscured by the display.
const glints=[[6,197,112],[24,331,193],[25,234,209],[26,146,206],
  [27,107,170],[28,90,127],[29,102,99],[30,38,78],[31,2,62],
  [32,6,64],[33,16,91],[34,101,132],[35,267,152],[38,281,101],
  [39,103,77],[40,29,56]];
const [lampX,lampZ]=D.troffers[1];
let dx=0,dy=0;
for(const [frame,u,v] of glints){
  const i=frame-1;
  const [x,y]=project(keys[i],fieldAt(i/2))([lampX-.27,D.hallH,-lampZ+D.lampOffset]);
  dx+=(2*x-2*u)**2;
  dy+=(2*y-2*v)**2;
}
assert.ok(Math.sqrt(dx/glints.length)<17);
assert.ok(Math.sqrt(dy/glints.length)<8);
console.log('Fluorescent band, 16 views, RMS '+[dx,dy].map(s=>Math.sqrt(s/glints.length).toFixed(1)).join(' × ')+' px');
// Two diffuse peaks slide across the paint. Compare the virtual lights
// through the paint plane with the operator's original sweep and wait.
const glintPairs=[
  [3,629,384,424,449],
  [3.5,385,432,195,484],
  [4,362,321,166,372],
  [13.5,713,329,489,392],
  [14,704,273,469,344],
  [14.5,630,246,399,323],
  [15,559,235,330,310],
  [15.5,541,245,319,318],
  [20,578,212,352,286],
  [21,546,192,322,276],
  [22,539,182,318,266],
  [22.5,539,169,312,258],
  [23,563,104,321,201]
];
let rms=0;
for(const [t,...points] of glintPairs){
  const view=project(keys[2*t],fieldAt(t));
  for(const [i,[u,h,d]] of D.enamelGlints.entries()){
    const [x,y]=view([u,h,2*(D.landingZ+.0155)-d]);
    rms+=(2*x-points[2*i])**2+(2*y-points[2*i+1])**2;
  }
}
rms=Math.sqrt(rms/(glintPairs.length*2));
assert.ok(rms<13.5,'Enamel glints moved by '+rms.toFixed(1)+' px');
// Three images on the reveal. Infer height from the ray-plane intersection,
// without imposing the locations along the brushed strip.
const bars=[
  [3.5,449,410,457,458,457,479],
  [4,423,302,460,339,448,374],
  [15,650,219,650,279,650,308],
  [15.5,650,220,650,289,650,312],
  [20,688,179,688,248,688,281],
  [21,659,152,659,227,659,262],
  [22,651,143,651,223,651,256],
  [22.5,659,129,659,204,659,240],
  [23,681,68,681,148,681,191]
];
let offsets=0;
for(const [t,...points] of bars) {
  const eye=keys[2*t];
  const ray=pointOn(eye,fieldAt(t));
  const plane=D.doorW/2;
  for(const [i,[x,h]] of D.revealBands.entries()) {
    const point=ray(points[2*i]/2,points[2*i+1]/2,0,plane);
    const predicted=eye[1]+(h-eye[1])*(plane-eye[0])/(2*plane-x-eye[0]);
    offsets+=(predicted-point[1])**2;
  }
}
offsets=Math.sqrt(offsets/(bars.length*3));
assert.ok(offsets<.012,'Reveal reflection height moved by '+(offsets*1000).toFixed(1)+' mm');
console.log('26 marks in enamel, RMS '+rms.toFixed(1)+' px and 27 in steel, RMS '+(1000*offsets).toFixed(1)+' mm');
assert.equal(pointOn(keys[0],64)(180,320,1,10),null);

// Verify the field, borders and moving envelope independently of rendering.
assert.ok(2*D.inlaySmall+D.inlay<D.marble);
assert.ok(z>D.floorBand && z+D.marble<D.hallBack);
assert.ok(x>D.stairX && x+5*D.marble<D.hallRight);
const rackZ=D.rackD*Math.cos(D.rackAngle)-D.rackW*Math.sin(D.rackAngle);
assert.ok(D.rackZ+rackZ/2 < D.hallBack);
assert.ok(D.postFront>D.hallBack-.21 && D.postFront<D.hallBack);
assert.ok(D.doorPost<D.glassSeam && D.pullX>D.glassSeam);
assert.ok(D.officeDoorZ+D.leafW < D.hallBack);
assert.ok(D.glassBottom>0 && D.glassTop<D.officeH && D.officeH<D.hallH);
assert.ok(D.pullY>D.pullHeight/2 && D.pullY+D.pullHeight/2<D.officeH);
assert.ok(D.rail<D.mirror && D.mirror<D.carH);
close(D.front-D.rear,D.carD);
assert.ok(D.carW/2 > Math.abs(D.copX)+.063);
assert.ok(D.travel*2+.03<D.shaftW/2);
assert.ok(D.carDoorZ+.052 < D.carSill && D.landingSill<D.landingZ-.016);
for(let i=0;i<floors.length;i++) {
  const deck=floorY(floors[i]);
  assert.ok(D.carH+.4<pitch);
  close(deck, (i-2)*pitch);
  for(const dir of [-1,1]) {
    const innerEdge=dir*D.travel;
    assert.ok(Math.abs(innerEdge)>D.doorW/2);
    assert.ok(Math.abs(innerEdge)+D.travel < D.shaftW/2);
    if(!i)continue;
    const below=floorY(floors[i-1]);
    assert.ok(below+D.doorH+.12<deck);
  }
}
console.log('Survey passed '+corners+' reprojections, the office plan and all landing clearances.');
