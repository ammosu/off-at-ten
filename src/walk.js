// A plan view of the room around the visitor. Nothing here depends on
// matrix updates, meshes or a browser. Distances are metres, angles degrees.
import { D, floorY, floors, nearestFloor } from './dimensions.js';
import { furnitureBounds } from './tenants.js';
import { Lift } from './lift.js';
import { NIGHT, nightBoxes, nightPosts } from './night/plan.js';

const rad=Math.PI/180;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const R=D.radius;
const { officeX:l, hallRight:r, hallBack:b, stairX:a, spacing:s, doorW, landingZ, carDoorZ, front, rear }=D;
const W=doorW*.5;
const K=D.carW*.5;

// [left, right, far, near]. The stairs are outside the left-hand shaft.
// Each return and both recesses extend down to the actual door plane.
const hallway=[
  [l-3,l+.024,-5,5],[r-.012,r+3,-5,5],
  [l-3,r+3,b-.006,5],
  [l-1,a+.4,-6,-2.901],
  [l,l+.067,-3,.066],[a-.067,a+.019,-3,.066],
  [l,l+.116,-.995,-.80], [a-.089,a,-1.49,-1.21],
  [a-.334,a-.149,-2.901,-2.823],
  [r-.058,r,D.reelZ-.423,D.reelZ+.429],[r-.089,r,D.reelZ-.365,D.reelZ-.262],
  [r-.112,r,D.reelZ+.221,D.reelZ+.344],
  [r-.051,r,1.811,2.239]
];
const offices=[
  ...hallway,
  [l,l+.125,D.officeDoorZ-.041,D.officeDoorZ+.157],
  [l,l+.168,.03,.754],
  [D.doorPost-.067-D.postRail,D.doorPost+.082,D.postFront-.004,b],
  [D.eastSeam-.113,D.eastSeam+.113,b-D.eastOffset-D.pullDepth-.014,b],
  [D.eastHinge-.051,D.eastPost+.051,b-.061,b],
  [2*D.glassSeam-D.pullX-.015,D.pullX+.021,b-D.pullDepth-.014,b]
];
const basement=[
  ...hallway,
  [l,r,b-.047,b], [l,l+.068,0,b],
  [l,l+.123,D.serviceDoor-.39,D.serviceDoor-.223],
  [D.parkDoor-D.parkWidth/2+.063,D.parkDoor+D.parkWidth/2-.063,b-D.parkPush-.01,b],
  [D.parkDoor+D.parkWidth/2-.024,D.parkDoor+D.parkWidth/2+.105,b-.087,b]
];
const street=[
  ...nightBoxes,
  [NIGHT.streetMin-3,NIGHT.streetMin,-4,NIGHT.kerb],
  [NIGHT.streetMax,NIGHT.streetMax+3,-4,NIGHT.kerb],
  [NIGHT.streetMin-4,NIGHT.streetMax+4,NIGHT.walkEnd,NIGHT.kerb+1],
  [NIGHT.minX-1,NIGHT.minX+.06,.45,NIGHT.glass],
  [NIGHT.maxX-.06,NIGHT.maxX+1,.4,NIGHT.glass]
];
const facade=[
  [a,-s-W,-5,.009],[-s-W,-s+W,-5,landingZ+.016],
  [-s+W,-W,front,.009],[W,8,front,.009],
  [D.callX-.056,D.callX+.056,0,.026]
];
// The rear rail, service handle and lower panel have a greater projection
// than the lining. Leave a buffer so the eye cannot clip through a fitting.
const enclosure=[
  [-1.5,-K,rear-.5,front],[K,1.5,rear-.5,front],
  [-1.5,1.5,rear-.5,rear+.079],
  [-1.5,-W,front-.025,carDoorZ],[W,1.5,front,carDoorZ],
  [K-.033,K,-1.12,front]
];

function circle(p,x,z,radius) {
  const dx=p.x-x,dz=p.z-z;
  const d=dx*dx+dz*dz;
  if(d<radius*radius){
    if(d===0) p.z+=radius;
    else {
      const s=radius/Math.sqrt(d)-1;
      p.x+=dx*s;
      p.z+=dz*s;
    }
  }
}

function rectangle(p,x0,x1,z0,z1) {
  if(p.x<=x0-R||p.x>=x1+R||p.z<=z0-R||p.z>=z1+R)return;
  const x=clamp(p.x,x0,x1),z=clamp(p.z,z0,z1);
  if(p.x!==x||p.z!==z)circle(p,x,z,R);
  else {
    // For a spawn exactly on a boundary, choose the nearest open side.
    const d=Math.min(p.x-x0,x1-p.x,p.z-z0,z1-p.z);
    if(d===p.x-x0)p.x=x0-R;
    else if(d===x1-p.x)p.x=x1+R;
    else if(d===p.z-z0)p.z=z0-R;
    else p.z=z1+R;
  }
}
function boxes(p,list) {
  for(const rect of list)rectangle(p,...rect);
}

export function throughBeam({x,z}) {
  return Math.abs(x)<W+R && z<landingZ+R+.037 && z>carDoorZ-R-.041;
}

export function inCabin({x,z}) {
  // The sill gap is still outside. Match the camera, reflections
  // and interaction ray at the actual car-door plane.
  return z<carDoorZ && Math.abs(x)<K;
}

// Horizontal projection of each moving panel. The landing can be closed
// while the car is open elsewhere. Never use the rounded display number as
// evidence that the car is level.
function separate(p,floor,lift) {
  const ground=floor===1;
  const gap=Math.abs(lift.y-floorY(floor))<.001 ? D.travel*lift.door : 0;
  const furniture=ground?null:furnitureBounds.get(floor);
  for(let pass=0;pass<4;pass++){
    const x=p.x,z=p.z;
    boxes(p,ground?street:floor<0?basement:offices);
    if(furniture)boxes(p,furniture);
    if(ground){
      rectangle(p,NIGHT.minX,a,-4,.009);
      for(const [cx,cz,radius] of nightPosts)circle(p,cx,cz,R+radius);
    }
    boxes(p,facade);
    boxes(p,enclosure);
    for(const [a,b] of [[landingZ-.016,landingZ+.016],[carDoorZ-.017,carDoorZ+.052]]) {
      rectangle(p,-.98,-gap,a,b);
      rectangle(p,gap,.98,a,b);
    }
    if(x===p.x&&z===p.z)break;
  }
}

// Compress slightly into the floor on acceleration. Only a body standing
// on the deck feels cable vibration. The camera and replay share the offset.
export function suspension(time,lift) {
  return -.0071*lift.acceleration+.00039*lift.velocity*(Math.sin(time*49.3)+.25*Math.sin(time*76.4));
}

export class Explorer {
  constructor({floor=10,door=0,closing=false,carFloor=door>0?floor:1,inside=false,x=inside?0:-1.19,
    z=inside?-1.2:1.52,yaw=inside?161:-7.24,pitch=inside?-7:-10.15}={}) {
    if(!floors.includes(floor))throw new RangeError('Invalid starting floor');
    this.floor=floor;
    this.lift=Lift.parked(inside?floor:carFloor,door,closing);
    // Explicit Explore starts stay on the specified side of a closed
    // doorway. For a free camera without collision use view() instead.
    if(inside) {
      this.x=clamp(x,-K+R,K-R);
      this.z=clamp(z,rear+R,carDoorZ-R-.018);
    } else if(floor===1) {
      const outside=z>NIGHT.glass;
      this.x=outside?clamp(x,NIGHT.streetMin+R,NIGHT.streetMax-R):clamp(x,NIGHT.minX+R,NIGHT.maxX-R);
      this.z=clamp(z,landingZ+R+.016,NIGHT.walkEnd-R);
    } else {
      this.x=clamp(x,l+R,r-R);
      const stair=this.x<a-R-.058;
      const recess=Math.min(Math.abs(this.x+s),Math.abs(this.x))<W-R;
      const start=stair?-2.901:recess?landingZ+.016:0;
      this.z=clamp(z,start+R,b-R);
    }
    this.yaw=yaw; this.pitch=clamp(pitch,-86,86);
    this.time=0;
    this.phase=0;
    this.sway=0;
    this.vx=this.vz=this.duck=0;
    separate(this,floor,this.lift);
  }
  get riding() {
    return inCabin(this);
  }
  get blocked() {
    return throughBeam(this) && Math.abs(this.lift.y-floorY(this.floor))<.001;
  }
  turn(yaw,pitch) {
    this.yaw+=yaw;
    this.pitch=clamp(this.pitch+pitch,-86,86);
  }
  press(button) {
    if(!button)return false;
    if(button.dir)return !this.riding && this.lift.call(this.floor,button.dir);
    return this.riding && this.lift.press(button.action);
  }

  // Substep at most 1/80 s, including the beam test. Even a sprint between
  // frames then moves much less than the radius of the shoulder capsule.
  step(dt,input={}) {
    const {forward=0,right=0,yaw=0,pitch=0,fast=false,crouch=false}=input;
    if(!(dt>=0&&Number.isFinite(dt)))throw new RangeError('Invalid walking time');
    const h=dt/Math.max(1,Math.ceil(dt*80));
    const magnitude=Math.hypot(forward,right);
    const speed=(crouch?.862:fast?2.47:1.47)/Math.max(1,magnitude);
    for(let n=0;n<dt-1e-9;n+=h) {
      this.time+=h;
      this.turn(yaw*h,pitch*h);
      const a=this.yaw*rad,co=Math.cos(a),si=Math.sin(a);
      const x=this.x,z=this.z;
      const ease=1-Math.exp(-h*(magnitude>.05?15:20));
      this.vx+=(speed*(right*co-forward*si)-this.vx)*ease;
      this.vz+=(speed*(-right*si-forward*co)-this.vz)*ease;
      this.duck+=((crouch?1:0)-this.duck)*ease;
      this.x+=h*this.vx;
      this.z+=h*this.vz;
      separate(this,this.floor,this.lift);
      const dist=Math.hypot(this.x-x,this.z-z);
      this.phase+=dist*4.83;
      this.sway+=(Math.min(1,dist/h/1.25)-this.sway)*ease;
      this.lift.step(h,this.blocked);
      if(this.riding)this.floor=nearestFloor(this.lift.y);
    }
  }
  pose(lift=this.lift.snapshot(),reduced=false) {
    const deck=this.riding?lift.y:floorY(this.floor);
    const bob=reduced?0:this.sway;
    const y=D.eye-.368*this.duck+.016*Math.sin(this.phase*2)*bob;
    const motor=this.riding&&!reduced?suspension(this.time,lift):0;
    return {x:this.x,y:y+deck+motor,z:this.z,yaw:this.yaw,
      pitch:this.pitch+Math.sin(this.phase*2+.27)*bob*.207,roll:Math.sin(this.phase)*bob*.43,fov:76};
  }
}
