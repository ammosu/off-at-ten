import fs from 'node:fs';
import { host } from './host.mjs';

// node tools/person-views.mjs HHMM_person_check --dist [--extended] [a|b|none]
// Matched photographs of the optional visitors. One time, camera and frame
// size per comparison. Only rendered views go in the public timeline.
const tag = process.argv[2];
if (!/^[a-z0-9_-]+$/i.test(tag ?? '')) throw Error('Expected a unique name, e.g. 0210_person_light');
const base = process.argv.includes('--dist') ? '/dist/index.html' : '/index.html';
const dir = process.argv.includes('--temp') ? '.work/person' : 'out/timeline';
const quality = Number(process.argv.find(s => s.startsWith('--q='))?.slice(4) ?? 2);
const times = [25.5,26,26.5,27,28,29];
if (process.argv.includes('--extended')) {
  times.push(0,23.5,24,24.5,25,25.25,25.75,26.25,26.75);
  times.sort((a,b)=>a-b);
}
const replay = times.map(t => [
  Number.isInteger(t*2) ? 'f'+String(t*2+1).padStart(3,'0') : 't'+Math.round(t*100), t
]);
const outside = [
  ['hall',16, [.66,1.32,.39,134,-12,0,62]],
  ['car',29, [.25,1.46,.27,31,-22,0,79]],
  ['ground',47, [1.08,1.22,3.32,38,-10,0,56]],
  ['street',50, [-2.18,1.27,6.53,-46,-11,0,60]],
  ['head',16, [-.57,1.574,1.13,156,-6,0,43]],
  ['soles',16, [.18,.32,1.34,111,-9,0,37]],
  ['stride',24.2, [.57,.38,1.47,68,-10,0,52]],
  ['inside',26.5, [.62,1.8,-.55,60,-32,0,92]],
  ['marble',12, [-2.37,.84,.28,-138,-8,0,74]],
  ['glass',48.5, [.83,1.3,1.51,140,-9,0,62]],
  ['collar',26.5, [-.682,1.57,-1.42,-131,-9,0,60]],
];
const selected = process.argv.filter(a => ['a','b','none'].includes(a));
for (const person of selected.length ? selected : ['a','b']) {
  for (const watch of [false,true]) {
    if ((watch && (person === 'none'||process.argv.includes('--replay'))) || (!watch && process.argv.includes('--watch'))) continue;
    const url = base+'?replay=1&freeze=1&hud=0&fill=1&mute=1&q='+quality
      +(person==='none' ? '' : '&person='+person)+(watch?'&watch=1':'');
    const steps = [{waitFor:'window.game?.ready'+(person==='none'?'':' && window.__personReady'),timeout:60000}];
    for (const [key,t,cam] of watch ? outside : replay) {
      const path = dir+'/'+tag+'_'+person+'_'+key+'.png';
      if (fs.existsSync(path)) throw Error('Existing photograph '+path);
      const action = watch ? 'view('+JSON.stringify({floor:t>44?1:10,time:t,door:t<22?0:1,cam})+')' : 'seek('+t+')';
      steps.push('(async()=>{game.debug.'+action+';await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); return true})()', {shot:path});
    }
    const log = await host({url,size:watch?[800,900]:[720,1280],steps,timeoutMs:150000},'.work/person/'+tag+'_'+person+(watch?'_watch':'_replay')+'.json');
    console.log(url,log.ok,log.steps.length,log.errors,log.failedRequests);
  }
}
