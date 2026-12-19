// Read the complete drawing buffer twice in different orders. All comparisons
// stay in Chromium. The report contains only bounds and counts of differences.
import { host } from './host.mjs';
import assert from 'node:assert/strict';
const flags=process.argv.slice(2);
const quality=Number(flags.find(x=>x.startsWith('--q='))?.slice(4)??2);
const path=flags.includes('--dev')?'/index.html':'/dist/index.html';
const size=flags.includes('--wide')?[1920,1080]:flags.includes('--small')?[405,720]:[720,1280];
const origin=flags.includes('--local')?3:10;
const url=path+'?replay=1&t=23.5&fill=1&freeze=1&q='+quality+'&origin='+origin;
const times=Array.from({length:100},(_,i)=>i/2);
times.push(7.95,8.2,22.48,23.15,23.81,24.31,27.75,28.36,30.07,32.55,33.2,34.11,34.89,39.22,43.51,43.81,44.35,44.67,45.37,50);

function compare(batch) {
  const d=window.game.debug;
  const canvas=document.querySelector('canvas');
  const gl=canvas.getContext('webgl2');
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  function pixels(t){
    d.seek(t);
    const a=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
    if(gl.getError()!==gl.NO_ERROR)throw Error('Read failed at '+t);
    if(a[3]===0||!a.some((v,i)=>i%4!==3&&v>45))throw Error('Empty frame at '+t);
    return a;
  }
  const reference=batch.map(t=>pixels(t));
  d.view({floor:8,door:1,cam:[.31,1.4,-1.23,62,0,0]});
  const differences=[];
  for(let j=batch.length-1;j>=0;--j) {
    const t=batch[j];
    const a=reference[j],b=pixels(t);
    let channels=0,max=0,x0=w,x1=-1,y0=h,y1=-1;
    for(let i=0;i<a.length;i++){
      if(a[i]===b[i])continue;
      channels++;
      max=Math.max(max,Math.abs(a[i]-b[i]));
      const x=(i>>2)%w,y=h-1-Math.floor((i>>2)/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);
      y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    if(channels)differences.push({t,channels,max,bounds:[x0,y0,x1,y1]});
  }
  return {w,h,differences};
}
const steps=[];
for(let i=0;i<15;i++) {
  const batch=times.filter((_,j)=>j%15===i);
  steps.push('('+compare.toString()+')('+JSON.stringify(batch)+')');
}
const tag=size.join('x')+'-q'+quality+'-f'+origin;
const result=await host({url,size,steps,timeoutMs:180000},'.work/repeat-'+tag+'.json');
const changed=result.steps.flatMap(s=>s.result.differences);
const {w,h}=result.steps[0].result;
console.log(tag,'compared',times.length,'frames,',w*h*times.length,'pixels in',result.ms,'ms.');
for(const d of changed)console.log(d.t,'s',d.channels,'subchannels, max',d.max,'bounds',d.bounds);
assert.equal(changed.length,0,'drawing buffer changed on a repeat visit');
console.log('All drawing buffers reproduced exactly.');
