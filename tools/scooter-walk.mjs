// Close free views along the accessible pavement. All positions in metres.
// node tools/scooter-walk.mjs stage [--road] [--quality=0] [--dist] [--scratch]
import {host} from './host.mjs';
import fs from 'node:fs';

const args=process.argv.slice(2), tag=args[0];
const quality=+(args.find(s=>s.startsWith('--quality='))?.split('=')[1]??2);
if(!/^[a-z0-9_-]+$/i.test(tag)||![0,1,2].includes(quality))throw Error('Supply a stage and quality 0–2');
const time=new Date().toTimeString().slice(0,5).replace(':','');
const prefix=(args.includes('--scratch')?'.work/':'out/timeline/'+time+'_scooter_')+tag+'_';
const url=(args.includes('--dist')?'/dist':'')+'/index.html?freeze=1&hud=0&fill=1&t=48&mute=1&q='+quality;
const steps=[{waitFor:'window.game?.ready'}];
const frame=(label,eye,at,fov,t=48)=>{
  const [x,y,z]=eye.map((a,i)=>a-at[i]);
  const toDegrees=180/Math.PI;
  const cam=[...eye,Math.atan2(x,z)*toDegrees,-Math.atan2(y,Math.hypot(x,z))*toDegrees,0,fov];
  const shot=prefix+label+'.png';
  if(!args.includes('--scratch')&&fs.existsSync(shot))throw Error('File exists '+shot);
  steps.push('game.debug.view('+JSON.stringify({time:t,floor:1,lift:1,cam,door:1})+')',75,{shot});
};
if(args.includes('--road')) {
  // Both runs as seen from the lane, both ends of the walk and close
  // details of the windscreen, cockpit, tail lamp and fork.
  frame('rearline',[.423,2.1,13.646],[-3.897,.753,10.874],35,49.9);
  frame('loop',[.263,1.958,13.453],[2.57,.791,10.732],47,49.9);
  frame('baywest',[-12.369,1.53,8.961],[-10.579,.847,10.582],57);
  frame('bayeast',[12.7,1.514,8.957],[11.584,.865,10.711],57);
  frame('visor',[7.832,1.42,9.147],[7.331,1.033,10.239],45);
  frame('timer',[-6.518,1.447,9.205],[-6.265,.963,11.144],37);
  frame('pushrod',[-6.491,.693,8.935],[-6.45,.504,9.973],42);
  frame('helmet',[-2.062,1.481,8.976],[-2.173,1.135,10.148],37);
  frame('tail',[1.075,.797,12.909],[1.611,.608,11.391],47,45.6);
  frame('rails',[-8.549,1.61,12.93],[-6.244,.804,11.281],49,45.6);
  frame('lower',[.619,.404,6.498],[1.617,.362,7.516],46);
} else {
  frame('bars',[1.156,1.554,8.242],[1.56,.936,7.073],52);
  frame('saddle',[2.629,1.455,7.581],[1.588,.586,7.752],55);
  frame('exhaust',[3.12,.773,7.321],[1.578,.42,7.936],41);
  frame('entry',[-.354,1.59,7.967],[-2.789,.711,10.532],64);
  frame('sport',[-1.222,1.473,9.19],[-1.877,.759,10.302],59);
  frame('lamps',[-3.118,1.421,8.929],[-3.272,.637,10.438],59);
  frame('shopping',[-4.376,1.527,9.219],[-5.227,.694,10.659],58);
  frame('parked',[-6.291,1.346,8.615],[-6.354,.591,10.733],53);
  frame('blue',[1.106,1.347,8.823],[1.703,.745,10.466],53);
  frame('ignition',[3.776,1.469,8.667],[3.381,.766,10.277],59);
  frame('mesh',[4.937,1.465,9.244],[4.292,.664,10.46],58);
  frame('walk',[7.756,1.582,8.963],[10.467,.842,10.647],64);
}
const log=await host({url,size:[1200,800],steps},'.work/'+tag+(args.includes('--road')?'-road':'-walk')+'.json');
console.log(prefix,'×',steps.filter(s=>s.shot).length,log.console,log.errors,log.failedRequests);
