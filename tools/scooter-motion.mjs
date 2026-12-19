// Follow several lanes with a matched camera. The first three exposures
// are 13 ms apart, about 24 degrees per photograph for the 12 inch rim.
// node tools/scooter-motion.mjs <stage> [--dist] [--scratch] [--cars]
import fs from 'node:fs';
import {host} from './host.mjs';
import {traffic,NIGHT} from '../src/night/plan.js';

const args=process.argv.slice(2);
if(!/^[a-z0-9_-]+$/i.test(args[0]))throw Error('Supply a stage name');
const stamp=new Date().toTimeString().slice(0,5).replace(':','');
const temp=args.includes('--scratch'), key=args[0];
const prefix=temp?'.work/'+key+'_':'out/timeline/'+stamp+'_scooter_'+key+'_';
const url=(args.includes('--dist')?'/dist':'')+'/index.html?t=48&freeze=1&hud=0&mute=1&fill=1&q=2';
const steps=[{waitFor:'window.game?.ready'}];
function track(name,t,i,yaw,eye,radius,fov,height=.793,ahead=0) {
  const {x,z,velocity}=traffic(t)[i], a=yaw*Math.PI/180;
  const cam=[x+ahead*Math.sign(velocity)+Math.sin(a)*radius,eye,z+Math.cos(a)*radius,
    yaw,Math.atan2(height+NIGHT.roadY-eye,radius)*180/Math.PI,0,fov];
  const shot=prefix+name+'.png';
  if(!temp&&fs.existsSync(shot))throw Error('File exists '+shot);
  steps.push('game.debug.view('+JSON.stringify({floor:1,time:t,lift:1,door:1,cam})+')',75,{shot});
}
if(args.includes('--cars')) {
  for(const [model,t,i] of [['wagon',47.376,0],['saloon',46.63,3]]) {
    track(model+'Side',t,i,180,.751,3.521,64,.722);
    track(model+'Front',t,i,i?-124:-56,.912,4.71,45,.671,.234);
    track(model+'Rear',i?45.82:t,i,129,1.037,4.54,45,.691,-.378);
    track(model+'Hub',t,i,164,.269,1.842,51,.342,i?1.328:1.172);
  }
  for(const [label,cam] of [
    ['garage',[-.364,1.22,4.793,166,-7,0,50]],
    ['aisle',[-1.771,1.114,19.71,36,-8,0,55]]
  ]) {
    const shot=prefix+label+'.png';
    if(!temp&&fs.existsSync(shot))throw Error('File exists '+shot);
    steps.push('game.debug.view('+JSON.stringify({floor:-2,time:1,lift:-2,door:1,cam})+')',110,{shot});
  }
} else {
  for(let i=0;i<3;i++)track('rim'+i,48.2+.013*i,10,0,.224,1.421,34,.273,.613);
  track('riderprofile',48.2,10,0,.831,2.845,52);
  track('rearview',48.3,10,44,.91,3.01,53);
  track('tandem',46.52,18,15,.971,2.79,52);
  track('oncoming',45.89,9,-96,.667,3.31,51);
  track('nightlane',50.31,12,-131,.427,3.51,48);
}
const result=await host({url,size:[1152,768],steps},'.work/'+key+'-motion.json');
console.log(prefix,'x',steps.filter(s=>s.shot).length,result.console,result.errors,result.failedRequests);
