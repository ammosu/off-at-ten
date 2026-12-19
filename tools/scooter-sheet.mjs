// node tools/scooter-sheet.mjs stage [row=city&angle=45] [--scratch]
import {host} from './host.mjs';
import fs from 'node:fs';
const [tag,params='']=process.argv.slice(2).filter(arg=>!arg.startsWith('--'));
if(!/^[a-z0-9_-]+$/i.test(tag))throw Error('Supply a stage name');
const time=new Date().toTimeString().slice(0,5).replace(':','');
const query=new URLSearchParams(params);
// Fit the host's 2560 x 1440 backbuffer. A single column still
// needs enough vertical field to include the mirrors in all four rows.
const w=query.has('angle')?(query.has('row')?1120:532):2560;
const h=query.has('row')?(query.has('angle')?800:330):query.has('angle')?1440:1152;
const scratch=process.argv.includes('--scratch');
const shot=scratch?'.work/'+tag+'.png':'out/timeline/'+time+'_scooter_'+tag+'_sheet.png';
if(!scratch&&fs.existsSync(shot))throw Error('File exists '+shot);
const log=await host({url:'/tools/scooter-turntable.html?'+query,size:[w,h],
  steps:[{waitFor:'window.turntable'},'window.turntable',{shot}]});
console.log(shot,log.steps[1].result,log.errors,log.console);
