// node tools/playback.mjs [tag] [--portrait] [--person=a|b]
// Start from the actual intro with Web Audio and the replay controls enabled.
// Sample after scene submission from another animation callback. The regular
// profile.mjs instead samples at the start, at a fixed quality with sound off.
import assert from 'node:assert/strict';
import { host } from './host.mjs';

const options=process.argv.slice(2);
const tag=options.find(v=>!v.startsWith('-'))||'check';
assert.match(tag,/^[a-z0-9_-]+$/i);
const size=options.includes('--portrait')?[720,1280]:[1920,1080];
function observe(){
  const api=window.game.debug;
  const samples=[],events=[];
  let previous,phase,playing=0;
  document.getElementById('replay').click();
  function frame(vsync){
    const now=performance.now();
    const {mode,t,lift,frozen,width,height,calls,triangles}=api.state();
    if(mode!=='replay')throw Error('Unexpected mode '+mode);
    const audio=api.audio();
    if(audio.state==='running'&&!audio.paused&&!audio.muted)playing++;
    if(lift.phase!==phase){
      phase=lift.phase;
      events.push({t:+t.toFixed(3),phase,display:lift.display});
    }
    if(previous)samples.push({t,ms:now-previous.now,interval:vsync-previous.vsync,calls,triangles});
    previous={now,vsync};
    if(!frozen){requestAnimationFrame(frame);return}
    function stats(key){
      const a=samples.map(v=>v[key]).sort((a,b)=>a-b);
      const nth=p=>+a[Math.ceil(a.length*p)-1].toFixed(2);
      return {p50:nth(.5),p95:nth(.95),p99:nth(.99),max:nth(1)};
    }
    const fps=1000*samples.length/samples.reduce((a,v)=>a+v.interval,0);
    window.results={t,width,height,frames:samples.length,fps:+fps.toFixed(2),
      playing,atEnd:audio,events,callbackMs:stats('ms'),refreshMs:stats('interval'),
      over20:samples.filter(v=>v.interval>20).length,calls:stats('calls'),triangles:stats('triangles'),
      missed:samples.filter(v=>v.interval>20).slice(0,8),
      slowest:samples.sort((a,b)=>b.ms-a.ms).slice(0,5)};
  }
  requestAnimationFrame(frame);
}
const person=options.find(a=>/^--person=[ab]$/.test(a))?.slice(9);
const url='/dist/index.html?q=2&fill=1&mute=0'+(person?'&person='+person:'');
const log=await host({url,size,timeoutMs:100000,steps:[
  {waitFor:'window.game?.ready'+(person?' && window.__personReady':'')},500,'('+observe+')()',47000,
  {waitFor:'!!window.results'},'window.results'
]},'out/playback-'+tag+'-'+size.join('x')+'.json');
const r=log.steps.at(-1).result;
console.log(r);
assert.equal(r.t,50);
assert.deepEqual([r.width,r.height],size);
assert(r.playing>r.frames*.99);
assert.equal(r.atEnd.paused,true);
