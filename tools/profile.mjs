// node tools/profile.mjs [speed=1] [quality=2] [tag] [--dev] [--portrait|--wide] [--person=a|b]
import {host} from './host.mjs';
const [speed='1',quality='2',tag='test']=process.argv.slice(2);
if(!(+speed>=.5 && +speed<=20 && [0,1,2].includes(+quality)) || !/^[-_a-z0-9]+$/i.test(tag)) throw Error('speed, quality, tag');
const base=process.argv.includes('--dev')?'/index.html':'/dist/index.html';
const person=process.argv.find(a=>/^--person=[ab]$/.test(a))?.slice(9);
for(const [w,h] of [[1920,1080],[720,1280]]) {
  if(w>h ? process.argv.includes('--portrait') : process.argv.includes('--wide'))continue;
  const file=(+speed===1?'out/':'.work/')+'perf-'+tag+'-'+w+'x'+h+'.json';
  const log=await host({
    url:base+'?replay=1&freeze=1&hud=0&fill=1&q='+quality+(person?'&person='+person:''),
    size:[w,h],timeoutMs:180000,steps:[
      {waitFor:'window.game && game.ready'+(person?' && window.__personReady':'')},
      'game.debug.measure('+Number(speed)+')',
      // The host applies a 20 second cap to each condition check.
      Math.max(100,Math.round(47000/Number(speed))),
      {waitFor:'game.debug.report() !== null'},
      'game.debug.report()'
    ]
  }, file);
  const report=log.steps.at(-1)?.result;
  if(!report)throw Error('Missing performance results. See '+file);
  console.log(file,report.gpu,report.overall);
}
