// node tools/gpu.mjs tag [--dev] [--portrait] [--quality=0|1|2] [--no-film]
//                       [--times=23.5,26.5,28.5,35] [--samples=4] [--person=a|b]
// Use browser GPU queries separately from the real-time playback test. Do
// not charge the measured replay any query/poll overhead. Timings on ANGLE
// include driver scheduling, so use repeated samples at fixed camera poses.
import {host} from './host.mjs';
const options=process.argv.slice(2);
const tag=options.find(x=>!x.startsWith('-')) || 'test';
if(!/^[-_a-zA-Z0-9]+$/.test(tag))throw Error('Invalid tag');
const quality=Number(options.find(x=>x.startsWith('--quality='))?.split('=')[1]??2);
if(![0,1,2].includes(quality))throw Error('Invalid quality');
const page=options.includes('--dev')?'/index.html':'/dist/index.html';
const size=options.includes('--portrait')?[720,1280]:[1920,1080];
const sequence=[0,.5,1,1.5,2,3.5,5.5,7,8,8.5,9,12,14.5,17.5,21,22.4,23,23.5,24,24.5,25,25.5,26,
  26.5,27,27.5,28.5,30.5,32,33,34,35,37,38,38.5,39.5,40.5,42,43.49,44,44.5,45,45.5,46,46.5,47,47.5,48,48.5,49,49.5,50];
const points=options.find(x=>x.startsWith('--times='))?.slice(8);
const samples=Number(options.find(x=>x.startsWith('--samples='))?.slice(10)??4);
const times=points==null?sequence:[...new Set(points.split(',').map(x=>x.trim()?Number(x):NaN))];
if(!times.every(x=>x>=0&&x<=50))throw Error('Times must be seconds in [0, 50]');
if(!Number.isInteger(samples)||samples<1||(samples+1)*times.length>1800)
  throw Error('Specify positive integer samples and at most 1800 frames including a warm-up sweep');
function probe(times,samples) {
  const api=window.game.debug;
  const gl=document.querySelector('canvas').getContext('webgl2');
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ext)throw Error('Timer extension unavailable');
  const pending=[],data=[],todo=[];
  for(let run=0;run<=samples;run++)for(const t of times)todo.push({run,t});
  function measure(){
    const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
    if(disjoint) for(const entry of pending)entry.row.invalid=true;
    while(pending.length&&gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)){
      const {query,row}=pending.shift();
      row.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
      gl.deleteQuery(query);
      data.push(row);
    }
    if(todo.length) {
      const row=todo.shift(),query=gl.createQuery(),start=performance.now();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
      api.seek(row.t);
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      gl.flush();
      row.submit=performance.now()-start;
      const {calls,triangles}=api.state();
      row.width=gl.drawingBufferWidth; row.height=gl.drawingBufferHeight;
      row.calls=calls;row.triangles=triangles;
      pending.push({row,query});
    }
    if(todo.length||pending.length)requestAnimationFrame(measure);
    else window.gpuResults=data;
  }
  requestAnimationFrame(measure);
}
const person=options.find(a=>/^--person=[ab]$/.test(a))?.slice(9);
const url=page+'?freeze=1&replay=1&hud=0&fill=1&q='+quality+'&fx='+(options.includes('--no-film')?0:1)
  +(person?'&person='+person:'');
const report=await host({url,size,steps:[
  {waitFor:'window.game?.ready'+(person?' && window.__personReady':'')},'('+probe+')('+JSON.stringify(times)+','+samples+')',
  {waitFor:'window.gpuResults?.length'},'window.gpuResults'
]},'.work/gpu-'+tag+'.json');
const data=report.steps.at(-1).result.filter(r=>!r.invalid&&r.run);
if(!data.length)throw Error('No valid timer samples');
const median=(rows,key)=>{
  const values=rows.map(r=>r[key]).sort((a,b)=>a-b);
  const a=(values.length-1)/2;
  return (values[Math.floor(a)]+values[Math.ceil(a)])*.5;
};
console.log('Render target '+data[0].width+'x'+data[0].height+', quality '+quality);
console.log(' time   GPU  CPU  draws triangles  individual GPU samples (ms)');
for(const t of times) {
  const rows=data.filter(r=>r.t===t);
  if(!rows.length) {
    console.warn(t,'all timer samples disjoint');
    continue;
  }
  console.log(String(t).padStart(5),median(rows,'gpu').toFixed(2).padStart(5),
    median(rows,'submit').toFixed(1).padStart(4),rows[0].calls,rows[0].triangles,rows.map(r=>r.gpu.toFixed(1)).join(' '));
}
console.log('Analyzed '+data.length+' valid samples excluding first sweep on '+page);
