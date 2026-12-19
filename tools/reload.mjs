// node tools/reload.mjs [--all] [--archive]
// Each request gets an independent page. The seek recorded in the URL is
// the first view it draws. No debug seek, pre-roll or screenshot resizing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { host } from './host.mjs';

const dir='.work/reload';
fs.mkdirSync(dir,{recursive:true});
const times=process.argv.includes('--all')?[0,8,23.5,26.5,28.5,35,44,47,49.5]:[23.5];
const compareArchive=process.argv.includes('--archive');
for(const t of times){
  const url='/dist/index.html?replay=1&t='+t+'&freeze=1';
  const name='f_'+String(2*t+1).padStart(3,'0');
  const file=i=>dir+'/'+name+'-'+i+'.png';
  for(let i=0;i<2;i++){
    const log=await host({url,size:[720,1280],steps:[
      {waitFor:'window.game?.ready'},
      i===0?80:360,
      'game.debug.state()',
      {shot:file(i)}
    ]});
    const state=log.steps[2].result;
    assert.equal(state.t,t);
    assert.equal(state.mode,'replay');
    assert.equal(state.frozen,true);
    assert.equal(state.q,2);
  }
  const first=fs.readFileSync(file(0));
  assert(first.equals(fs.readFileSync(file(1))),'Two page loads differ at '+t);
  if(compareArchive) {
    const single=fs.readFileSync('out/studies/final/'+name+'.png');
    assert(first.equals(single),'URL differs from saved sequence at '+t);
  }
  console.log(t+' s',first.length+' bytes','match on both loads'+(compareArchive?' and archived seek':''));
}
