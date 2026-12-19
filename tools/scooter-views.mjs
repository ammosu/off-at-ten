// node tools/scooter-views.mjs before [--dist] [--scratch] [--row|--replay] [--profiles] [--quality=2]
import fs from 'node:fs';
import { host } from './host.mjs';

const args=process.argv.slice(2), stage=args[0];
if(!/^[a-z0-9_-]+$/i.test(stage))throw Error('Supply a stage name');
const quality=Number(args.find(a=>a.startsWith('--quality='))?.split('=')[1]??2);
if(![0,1,2].includes(quality))throw Error('Choose 0, 1 or 2');
const time=new Date().toTimeString().slice(0,5).replace(':','');
const file=args.includes('--scratch')?'.work/'+stage+'_':'out/timeline/'+time+'_scooter_'+stage+'_';
const url=(args.includes('--dist')?'/dist':'')+'/index.html?replay=1&t=48&freeze=1&hud=0&mute=1&fill=1&q='+quality;
const ready={waitFor:'window.game && game.ready'};
const radians=180/Math.PI;
function look(eye,target,fov=54) {
  const [x,y,z]=eye.map((n,i)=>n-target[i]);
  return [...eye,Math.atan2(x,z)*radians,-Math.atan2(y,Math.hypot(x,z))*radians,0,fov];
}
const views={
  side:look([-.38,.82,7.71],[1.604,.61,7.462],50),
  front:look([-.46,1.07,8.88],[-1.89,.606,10.76],49),
  rear:look([-.73,1.17,12.62],[-2.03,.6,10.91],51),
  above:look([-2.67,3.67,10.1],[-2.67,.47,10.71],60),
  along:look([.41,1.26,9.21],[-2.55,.733,10.36],52),
  compact:look([.91,1.17,8.48],[2.47,.584,10.72],51),
  rider:look([-.54,1.008,15.26],[1.052,.756,13.216],52)
};
// A long lens along the road, a direct look across the muffler and a
// low oblique view. Same clock and exposure as the fixed street views.
if(args.includes('--profiles'))Object.assign(views,{
  roadside:look([.263,1.958,13.453],[2.57,.791,10.732],47),
  tele:look([1.37,1.682,14.24],[-3.63,.906,10.82],29),
  quarter:look([3.523,1.125,8.84],[1.615,.614,7.634],43),
  flank:look([3.713,.806,7.187],[1.61,.537,7.61],42)
});
async function record(size,shots){
  const steps=[ready];
  for(const [label,js] of shots){
    const shot=file+label+'.png';
    if(fs.existsSync(shot)&&!args.includes('--scratch'))throw Error('Already exists: '+shot);
    steps.push(js,85,{shot});
  }
  const log=await host({url,size,steps},'.work/'+stage+'-'+size[0]+'.json');
  console.log(log.steps.filter(s=>s.shot).map(s=>s.shot),file,size,'console',log.console,'errors',log.errors,'failed',log.failedRequests);
}
if(!args.includes('--row'))await record([720,1280],[46,47,48,49,50].map(t=>['t'+t,'game.debug.seek('+t+')']));
if(!args.includes('--replay'))await record([1280,800],Object.entries(views).map(([label,cam])=>
  [label,'game.debug.view('+JSON.stringify({floor:1,lift:1,time:label==='rider'?48.2:48,door:1,cam})+')']));
