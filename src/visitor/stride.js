import { D, floorY, nearestFloor } from '../dimensions.js';
import { replayLift } from '../lift.js';
import { cameraAt } from '../path.js';
import { V, PI, clamp, fade, rad } from './shape.js';

const limit=(x,a,b)=>Math.min(b,Math.max(x,a));
const mix=(x,y,t)=>x+(y-x)*t;

// The phone can be much nearer the glass than the person holding it.
// Bring the shoulders in through the jamb, leaving room for the rear rail.
export function stance({pose,lift,t,mode}) {
  const yaw=pose.yaw*rad;
  const inCar=pose.z<D.carDoorZ && Math.abs(pose.x)<D.carW*.5;
  const ground=inCar ? lift.y : floorY(nearestFloor(pose.y-D.eye));
  const facing=Math.cos(yaw), lateral=Math.sin(yaw);
  const crouch=mode==='explore'?fade(D.eye-.04,D.eye-.352,pose.y-ground):0;
  const extending=mode==='replay' ? Math.max(
    fade(6.76,7.39,t)*fade(9.21,8.31,t),fade(26.62,27.32,t)*fade(31.34,30.54,t)) : 0;
  // While approaching the doors the right arm carries the phone a little
  // to the side. The shoulders square up again to pass through the jamb.
  const carrying=mode==='replay'?fade(21.7,23.3,t)*fade(25.1,24.23,t):0;
  const pan=mode==='replay'?fade(25.83,26.37,t)*fade(27.53,26.73,t):0;
  const reachLength=.322+.093*extending+.061*crouch+.061*fade(-20,-67,pose.pitch)+.043*pan;
  const offset=.146*carrying;
  let x=pose.x+reachLength*lateral-offset*facing;
  let z=pose.z+reachLength*facing+offset*lateral;
  const crossing=fade(.21,.49,lift.door)*fade(.488,.264,Math.abs(pose.x));
  if (inCar) {
    const up=fade(31,74,pose.pitch);
    const margin=.334+.03*extending+.02*crouch+.036*up;
    const panel=.024*fade(-1.29,-.88,z);
    x=limit(x,-D.carW/2+margin,D.carW/2-margin-panel);
    // Sideways at a corner the sleeve is nearest the glass.
    // Keep that elbow inside the rail.
    const turn=Math.abs(lateral);
    const atJamb=Math.max(fade(.201,.416,Math.abs(x)),1-fade(.18,.79,lift.door));
    z=Math.max(z,D.rear+.264+.158*turn+.053*crouch);
    z-=Math.max(0,z-D.front+.248+.117*turn*atJamb+.027*up+.018*crouch)*(1-crossing);
  } else if (Math.abs(x)<2.9) {
    z+=Math.max(0,.344-z)*(1-crossing);
  }
  if(!inCar && Math.abs(ground)>.5) {
    x=limit(x,D.officeX+.346,D.hallRight-.346);
    z=Math.min(z,D.hallBack-.341);
  }
  // Pass the phone through first. When striding across the sill sideways,
  // tuck the near shoulder towards the centre and leave space on the
  // opposite side for the outstretched handset.
  const distance=Math.min(Math.abs(z+.222),Math.abs(pose.z+.222));
  const door=Math.max(crossing*fade(.767,.453,distance),
    inCar ? fade(D.front-.264,D.front,z) : 0);
  const middle=.083*lateral;
  x+=door*(limit(x,middle-.031,middle+.031)-x);
  return {yaw,ground,facing,lateral,x,z,extending,carrying,crouch,inCar,pan,gap:D.travel*lift.door};
}

// Heel strikes in seconds, including the quieter shuffles and the pivot
// toward the control panel. Negative strength is walking backwards.
const passages = [
  [0,2.64,.56,[.45,1.04,1.65,2.21,2.72]],
  [5.11,7.46,.7,[5.57,6.20,6.9]],
  [8.22,11.08,-.6,[8.73,9.63,10.78]],
  [23.24,27.36,.87,[23.70,24.20,24.82,25.43,26.27,26.82,27.31],[24.82,25.43],25.43],
  [30.24,32.56,-.54,[30.57,31.10,31.68,32.18]],
  [43.47,50.6,1,[44.12,44.80,45.25,45.82,46.42,46.88,47.37,47.83,48.4,48.97,49.4,49.8,50.3],[44.12,49.8],44.80]
];

// The planted foot stays in world space until it lifts again. Build the
// positions once so a seek from any direction produces the same stride.
function passage([start,end,strength,beats,full,sillBeat]) {
  const first=beats[1]-beats[0],last=beats.at(-1)-beats.at(-2);
  const times=[...beats];
  for(let i=0;i<4;i++) {
    times.unshift(times[0]-first);
    times.push(times.at(-1)+last);
  }
  const at=t=>{
    const lift=replayLift(t);
    return stance({t,lift,mode:'replay',pose:cameraAt(t,lift)});
  };
  const prints=times.map((time,i)=>{
    const frame=at(mix(time,times[i+1]??time,.53));
    const offset=i%2===0?.101:-.101;
    // Through the doorway the handset accelerates ahead of the hips.
    // For a full stride use the midpoint of the two support positions,
    // with ten percent double support before the trailing toe lifts.
    const long=full && time>=full[0] && time<=full[1];
    let {x,z}=frame;
    if(long) {
      const down=at(time),up=at(mix(times[i+1],times[i+2],.1));
      x=(down.x+up.x)*.5;
      z=(down.z+up.z)*.5;
    }
    z-=offset*frame.lateral;
    // Centre the supporting heel over the metal guide, leaving the toe
    // free to pivot. Both the ankle and the contact sound use this print.
    if(time===sillBeat)z=limit(z,D.front+.044,D.landingZ-.024);
    return {time,yaw:frame.yaw,x:x+offset*frame.facing,z,reach:long?.075:0};
  });
  return {start,end,strength,prints};
}

export function gait() {
  const walks=passages.map(passage);
  let previous,phase=0,vx=0,vz=0;
  return ({mode,t},root)=>{
    if(mode!=='explore') {
      previous=null;
      const track=mode==='replay' && walks.find(({start,end})=>t>=start && t<end);
      if(!track)return {phase:0,speed:0,forward:1,across:0,weight:0};
      const {start,end,strength,prints}=track;
      let i=0;
      while(prints[i+1].time<t)i++;
      const progress=(t-prints[i].time)/(prints[i+1].time-prints[i].time);
      const weight=fade(start,start+.37,t)*fade(end,end-.43,t);
      return {phase:(i+progress)*.5,speed:Math.abs(strength)*weight,
        forward:Math.sign(strength),across:0,weight,prints};
    }
    // In explore, use the walker velocity in torso space. This includes
    // strafing and rotating with the handset held out in front.
    const {x,z,facing,lateral}=root;
    const dt=previous ? t-previous.t : -1;
    if(dt<0 || dt>.26)phase=vx=vz=0;
    else if(dt>0){
      const factor=1-Math.exp(-dt*12);
      vx=mix(vx,(x-previous.x)/dt,factor);
      vz=mix(vz,(z-previous.z)/dt,factor);
    }
    previous={x,z,t};
    const velocity=Math.hypot(vx,vz);
    const speed=clamp(velocity/1.18);
    if(dt>0 && dt<=.26)phase+=dt*(.52+.53*speed);
    const forward=-(vx*lateral+vz*facing)/Math.max(velocity,.01);
    const across=(vx*facing-vz*lateral)/Math.max(velocity,.01);
    return {phase,speed,forward,across,weight:fade(0,.68,speed)};
  };
}

export function foot(side,step,root) {
  const {phase,weight,speed,prints,forward,across}=step;
  const cycle=phase+(side<0?.5:0);
  const stroke=cycle%1;
  const swing=clamp((stroke-.55)/.45);
  const progress=fade(0,1,swing);
  let x,z,yaw=0,reach=0;
  if(prints){
    const i=2*Math.floor(cycle)-(side<0?1:0);
    const a=prints[i],b=prints[i+2];
    const dx=mix(a.x,b.x,progress)-root.x,dz=mix(a.z,b.z,progress)-root.z;
    x=dx*root.facing-dz*root.lateral;
    z=dz*root.facing+dx*root.lateral;
    yaw=limit(mix(a.yaw,b.yaw,progress)-root.yaw,-.43,.43);
    reach=mix(a.reach,b.reach,progress);
  } else {
    const offset=(stroke<.55 ? .5-stroke/.55 : progress-.5)*.57;
    x=.104*side+offset*across*.43;
    z=-offset*forward;
  }
  const ankle=V(
    mix(.115,limit(side*x,.06,.209),weight)*side,
    .082+Math.sin(swing*PI)*.077*speed,
    mix(.041*side,limit(z,-.265-reach,.26+reach),weight)
  );
  const pitch=-.212*Math.sin(swing*2*PI)*speed;
  yaw=yaw*weight-.093*side;
  // The walking capsule need not contain the toe of the swinging shoe.
  // Shorten that step at the walls, preserving ankle height and toe angle.
  if(root.inCar){
    const {facing:c,lateral:s}=root;
    const a=root.yaw+yaw,co=Math.cos(a),si=Math.sin(a);
    const extent=(axis,across)=>.059*Math.abs(across)+Math.max(.214*axis,-.098*axis);
    const left=extent(si,co),right=extent(-si,co);
    let u=root.x+ankle.x*c+ankle.z*s;
    let v=root.z+ankle.z*c-ankle.x*s;
    u=limit(u,-D.carW*.5+left,D.carW*.5-right);
    v=Math.max(v,D.rear+extent(co,si));
    // Release each toe as soon as its actual silhouette fits. A common
    // gap threshold made the leading shoe jump as the doors parted.
    const room=Math.min(root.gap,D.doorW*.5)-Math.max(left-u,u+right);
    v-=Math.max(0,v+extent(-co,si)-D.front)*fade(.04,.003,room);
    ankle.x=(u-root.x)*c-(v-root.z)*s;
    ankle.z=(v-root.z)*c+(u-root.x)*s;
  }
  return {ankle,pitch,yaw};
}
