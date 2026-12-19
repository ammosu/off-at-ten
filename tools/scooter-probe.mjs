// node tools/scooter-probe.mjs <label> [quality=2] [/dist/index.html]
// A real-time, Explore-height survey of the bays. debug.view submits one
// frame at a time with the simulation frozen. The normal loop stays idle.
// This measures the cost of drawing the street without input, audio or HUD.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { host } from './host.mjs';

const [label,quality='2',page='/dist/index.html']=process.argv.slice(2);
assert.match(label??'',/^[a-z0-9_-]+$/i,'Supply a label');
assert.match(quality,/^[012]$/,'Quality must be 0, 1 or 2');
assert.match(page,/^\/(?!\/)[a-z0-9_./-]+\.html$/i,'Supply a local page starting with /');
const name='out/scooter-probe-'+label+'-q'+quality;
const size=[1920,1080],warmup=2,duration=20;
const url=page+'?floor=1&lift=1&t=35&freeze=1&fill=1&mute=1&hud=0&q='+quality;

function survey(warmup,duration) {
  const api=window.game.debug;
  // Travel at 0.90 m/s between the posts and the row, looking along the
  // bays in both directions. Rise to see traffic at the two busy crossings.
  // Use elapsed time so a missed refresh never slows the camera or traffic.
  function pose(s) {
    const wave=Math.cos(Math.PI*s/5);
    const x=.9*(s-10),z=8.96+.19*Math.sin(Math.PI*s/4);
    const y=1.236+.184*wave;
    const yaw=-180+56*Math.cos(Math.PI*s/10);
    return [x,y,z,yaw,-14+9*wave,0,76];
  }
  const samples=[];
  let start,previous;
  function frame(vsync) {
    const now=performance.now();
    if(previous) {
      previous.ms=now-previous.at;
      previous.refreshMs=vsync-previous.vsync;
      samples.push(previous);
    }
    if(start===undefined)start=vsync+1000*warmup;
    const measuring=vsync>=start;
    if(measuring&&!previous)start=vsync;
    const s=(vsync-start)/1000;
    if(s>=duration) {
      const {q,width,height}=api.state();
      const canvas=document.querySelector('canvas');
      window.streetSurvey={q,width,height,buffer:[canvas.width,canvas.height],samples};
      return;
    }
    const view={floor:1,lift:1,time:37+s,cam:pose(s)};
    const begin=performance.now();
    api.view(view);
    const submit=performance.now()-begin;
    if(measuring) {
      const {t,calls,triangles}=api.state();
      previous={at:now,vsync,t,submit,calls,triangles};
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const log=await host({url,size,steps:[
  {waitFor:'window.game?.ready'},
  '('+survey+')('+warmup+','+duration+')',
  1000*(warmup+duration-2),
  {waitFor:'!!window.streetSurvey'},'window.streetSurvey'
]},name+'-host.json');
const {q,width,height,buffer,samples}=log.steps.at(-1).result;
assert.equal(q,Number(quality));
assert.deepEqual([width,height],size);
assert.equal(samples[0].t,37);
assert(samples.every(r=>r.calls>0&&r.triangles>0&&r.t<37+duration));

function stats(key) {
  const a=samples.map(v=>v[key]).sort((a,b)=>a-b);
  const nth=p=>+a[Math.ceil(a.length*p)-1].toFixed(2);
  return {p50:nth(.5),p95:nth(.95),p99:nth(.99),max:nth(1)};
}
const elapsed=samples.reduce((sum,r)=>sum+r.refreshMs,0);
assert(elapsed>=duration*1000-.01);
const summary={
  url,width,height,buffer,q,warmup,duration,frames:samples.length,
  fps:+(1000*samples.length/elapsed).toFixed(2),
  over20:samples.filter(r=>r.ms>20).length,
  refreshOver25:samples.filter(r=>r.refreshMs>25).length,
  ms:stats('ms'),refreshMs:stats('refreshMs'),submit:stats('submit'),
  calls:stats('calls'),triangles:stats('triangles')
};
fs.writeFileSync(name+'.json',JSON.stringify(summary,null,2)+'\n');
console.log(name+'.json',summary);
