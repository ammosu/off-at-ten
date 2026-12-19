// Positions on the call plate measured in 720 x 1280 pixels. Work on
// both sides of the push-in, including the return of the phone to arm's
// length. At 7.5 s and 8 s only a single cap is in focus.
import { project, fit } from './survey.mjs';
import { D, floorY } from '../src/dimensions.js';
import { keys, cameraAt } from '../src/path.js';
import { replayLift } from '../src/lift.js';

const a=D.callW*.5, b=D.callH*.5;
const corners=[
  [-a,b,.012], [a,b,.012], [-a,-b,.012], [a,-b,.012],
  [0,.098,.019], [0,-.098,.019], [0,.030,.026], [0,-.030,.026],
  [-.041,b-.004,.018], [.041,-b+.004,.018],
  [0,.072,.018]
];
const samples={
  13:[[357,411],[534,420],[344,785],[504,801],[444,455],[422,769],[434,569],[428,664]],
  14:[[311,168],null,[252,1035],[607,1111],[520,286],[426,1022],[479,572],[456,798],[356,194],[551,1104],[519,429]],
  17:[[281,419],null,null,null,[533,536],null,[517,856],[504,1118],[336,446],null,[542,693]],
  18:[[397,533],[619,541],[385,969],[579,987],[507,585],[485,950],[496,721],[491,836],[424,547],[550,989],[509,650]]
};
function distort(x,y) {
  const u=x/360-.5,v=y/640-.5;
  let f=1;
  for(let i=0;i<3;++i)f=1/(.988+.034*(u*u+v*v)*f*f);
  return [360+720*u*f,640+1280*v*f];
}
function measure(i,points) {
  const t=i/2,lift=replayLift(t),cam=cameraAt(t,lift),key=keys[i];
  const offset=[cam.x,cam.y-floorY(10),cam.z,cam.yaw,cam.pitch,cam.roll].map((p,k)=>p-key[k]);
  const priors=key.map((p,k)=>[p,[.014,.012,.015,1.8,1.6,1.5][k]]);
  const residuals=v=>{
    const render=project(key.map((p,k)=>v[k]+offset[k]),cam.fov);
    const errs=[];
    points.forEach((item,k)=>{
      if(!item)return;
      const [x,y,z]=corners[k];
      const [u,v]=distort(...render([D.callX+x,D.callY+y,z]));
      const scale=k<4?5:k<8?3:6;
      errs.push((u-item[0])/scale,(v-item[1])/scale);
    });
    // Slab seams extend well beyond the station and constrain the
    // pitch/depth ambiguity when only one plate corner is visible.
    if(i===13||i===18) {
      for(const dx of [-.18,.056]) {
        const [x,y]=distort(...render([D.callX+dx,D.courses[1],0]));
        const target=i===13 ? 127+.017*x : 189+.007*x;
        errs.push((y-target)/5);
      }
    }
    return errs;
  };
  const result=fit(residuals,priors);
  const pose=Object.values(result.values);
  const rms=r=>Math.sqrt(r.reduce((a,b)=>a+b*b,0)/r.length).toFixed(2);
  console.log(i+1,JSON.stringify(pose.map(x=>+x.toFixed(5))),rms(residuals(key)),'→',rms(residuals(pose)));
  return pose;
}
for (const [i,points] of Object.entries(samples)) measure(+i,points);
