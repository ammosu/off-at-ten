// Everyday movement for the procedural visitor, carried over from the rigged
// models in scan.js: a free arm that hangs and swings like a pendulum, a hand
// that follows its forearm, shoulders that turn after the head, and eyes that
// drop to the phone or go to the button. Every replay pose is a function of
// time alone, so a seek gives the same picture as playing up to it.
import * as T from 'three';
import { D } from '../dimensions.js';
import { replayLift } from '../lift.js';
import { cameraAt } from '../path.js';
import { V, PI, rad, clamp, fade } from './shape.js';

const limit=T.MathUtils.clamp;
const wrap=a=>a-360*Math.round(a/360);
const UPPER=.301, LOWER=.261;
const down=V(0,-1,0);

// Upper arm and forearm angles in degrees, forward positive. Further behind
// than in front; the elbow opens on the way back and closes coming forward.
export function hangingArm(shoulder,hip,{phase,speed,forward}) {
  const k=Math.min(1,1.15*speed), beat=2*PI*phase;
  const g=Math.cos(beat)*forward, late=Math.cos(beat-.5*forward)*forward;
  const line=Math.atan2(shoulder.z-hip.z+.03,shoulder.y-hip.y)*.6;
  const upper=line+rad*(-3+k*(.5+12.5*g));
  const lower=upper+rad*(10+k*(3+7*late));
  // Clear of the coat at the elbow, then straight down beside the thigh.
  const link=(out,angle,length)=>V(-Math.sin(out),-Math.cos(out)*Math.cos(angle),
    -Math.cos(out)*Math.sin(angle)).multiplyScalar(length);
  const elbow=link(.215,upper,UPPER).add(shoulder);
  const fore=link(.03,lower,LOWER);
  const wrist=elbow.clone().add(fore);
  // Knuckles outwards and a little ahead, the wrist barely bent.
  const turn=new T.Quaternion().setFromUnitVectors(down,fore.normalize())
    .multiply(new T.Quaternion().setFromEuler(new T.Euler(.04,-.34,.12,'YXZ')));
  const span=wrist.clone().sub(shoulder).normalize();
  const pole=elbow.sub(shoulder);
  pole.addScaledVector(span,-pole.dot(span)).normalize();
  return {wrist,turn,pole};
}

// How far the shoulders still have to turn, in radians. Inside the car the
// mirrors and walls are too close for the trunk to wander from the lens.
export function shoulderLag() {
  let yaw,last;
  return ({mode,t,pose})=>{
    let behind=0;
    if(mode==='replay') {
      yaw=undefined;
      let sum=0;
      for(let i=1;i<=6;i++) {
        const time=Math.max(0,t-.09*i), w=7-i;
        behind+=w*wrap(cameraAt(time,replayLift(time)).yaw-pose.yaw);
        sum+=w;
      }
      behind/=sum;
    } else if(mode==='explore') {
      const dt=yaw===undefined?-1:t-last;
      if(dt<0||dt>.26)yaw=pose.yaw;
      else yaw+=wrap(pose.yaw-yaw)*(1-Math.exp(-dt/.25));
      last=t;
      behind=wrap(yaw-pose.yaw);
    } else yaw=undefined;
    return limit(behind*.7,-20,20)*rad*fade(D.landingZ+.25,D.landingZ+.9,pose.z);
  };
}

const noise=n=>{const x=Math.sin(n*127.1+53.7)*43758.5453;return x-Math.floor(x)};
const spell=(t,start,length)=>fade(start,start+.28,t)*fade(start+length+.32,start+length,t);

// Nods to the screen every few seconds, once while the lift mirrors show it.
export function glance({mode,t},press,eye) {
  const n=Math.floor(t/6.5);
  let screen=spell(t,6.5*n+1+3*noise(n),1.2+.7*noise(n+.5));
  if(mode==='replay')screen=Math.max(screen,spell(t,24.9,1.1));
  const go=press?clamp(1.5*press.amount):0;
  let pitch=-.12*screen*(1-go), yaw=0;
  if(go) {
    const d=press.at.clone().sub(eye);
    yaw=limit(.3*Math.atan2(-d.x,-d.z),-.24,.24)*go;
    pitch+=limit(.3*Math.atan2(d.y,Math.hypot(d.x,d.z)),-.19,.19)*go;
  }
  return {pitch,yaw};
}
