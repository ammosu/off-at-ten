// Check the launch routes against the renderer in addition to the plain
// Node option tests. Run after npm run build, or pass --dev.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { host } from './host.mjs';

const prefix=process.argv.includes('--dev')?'/index.html?':'/dist/index.html?';
const dir='.work/session';
fs.mkdirSync(dir,{recursive:true});
const step=(name,code)=>`(()=>{const s=game.debug.state();if(!(${code}))throw Error('${name} '+JSON.stringify(s));return {name:'${name}',floor:s.floor,phase:s.lift.phase,door:s.lift.door,q:s.q,f:s.t}})()`;
async function run(key,options,steps){
  const log=await host({url:prefix+options,size:[640,480],steps:[
    'window.d=game.debug;true',...steps.map(s=>s.startsWith('#')?{shot:dir+'/'+s.slice(1)+'.png'}:s)
  ]},dir+'/'+key+'.json');
  console.log(key,log.ms+' ms',log.shots.length+' photos');
}

await run('car','liftY=14.2&down=1&ride=1&fill=1&cam=0,1.3,-1.18,177,26&q=1.67',[
  step('moving','s.mode==="view"&&s.lift.phase==="moving"&&s.lift.dir===-1&&s.riding&&s.q===2&&Math.abs(s.pose.y-15.5)<.00001'),
  '#moving','d.view({liftY:4.25,door:1,ride:true})',
  step('between','s.floor===2&&s.lift.display===2&&s.lift.door===0&&s.lift.velocity>0'),
  '#ascending','d.view({floor:-1,cam:[1.57,1.37,2.1,51,-7],door:.32,closing:true})',
  step('door','s.floor===-1&&s.lift.phase==="closing"&&s.lift.doorSpeed<0&&s.lift.edge>.018'),
  '#basement','d.play()','d.view({floor:2,cam:[-1,1.1],time:6})',
  step('stopped','s.floor===2&&s.frozen&&s.t===6&&s.pose.yaw===0'),
  'd.quality(0)','d.seek(12)','d.quality(1)','d.seek(25.5)','d.quality(2)','d.seek(45)',
  'd.effects(false)','d.effects(true)','d.fill(false)',
  step('aspect','s.width===270&&s.height===480&&s.q===2&&s.mode==="replay"'),
  '#portrait','d.fill(true)','d.seek(23.5)','#full',
  'd.view({cam:[-3.68,1.4,-1,0,4],floor:10})','#stair'
]);
await run('missing','floor=0&door=9&cam=1,,2.4,NaN&q=invalid&lift=Infinity',[
  step('defaults','s.floor===10&&s.lift.floor===10&&s.pose.yaw===0&&s.lift.door===1'),
  '#default','d.seek(NaN)','d.quality("none")',
  step('finite','s.t===0&&Number.isFinite(s.q)&&Object.values(s.pose).every(Number.isFinite)')
]);
await run('walk','explore=1&floor=B2&inside=1&door=.4&freeze=1&hud=1&q=0&lang=zh',[
  step('aboard','s.riding&&s.frozen&&s.floor===-2&&s.q===0&&s.lift.doorSpeed>0'),
  '#boarding','d.advance(2)',step('fully open','s.lift.door===1'),
  '#entered','d.advance(1.9,{forward:1})',step('park','!s.riding&&s.floor===-2'),
  '#exited','d.title()','d.explore({freeze:true})',
  step('reset','s.t===0&&s.frozen&&s.floor===10&&s.lift.display===1')
]);
// Deliberately evict the renderer while a free-standing replay picture
// is paused. Some systems do this to background tabs under memory pressure.
if(process.argv.includes('--restore')){
  function restore() {
    const e=document.querySelector('canvas');
    const ext=e.getContext('webgl2').getExtension('WEBGL_lose_context');
    if(!ext)throw Error('Context loss extension unavailable on this browser');
    e.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),210),{once:true});
    e.addEventListener('webglcontextrestored',()=>window.restored=true,{once:true});
    ext.loseContext();
  }
  const shot=name=>({shot:dir+'/'+name+'.png'});
  const log=await host({url:prefix+'t=25&freeze=1&fill=1',size:[576,1024],steps:[
    shot('before-loss'),'('+restore+')()',{waitFor:'window.restored'},350,shot('restored'),
    step('still paused','s.t===25&&s.frozen&&s.q===2'),'game.debug.seek(49.5)',shot('after-loss')
  ]},dir+'/loss.json');
  const files=log.shots.map(f=>fs.readFileSync(f));
  assert.ok(files[0].equals(files[1]),'paused frame changed after restore');
  assert.ok(!files[1].equals(files[2]),'unable to seek after restore');
}
console.log('All launch and session checks passed.');
