// node tools/offline-test.mjs
// Check the exact production document with a temporary additional policy
// that permits only inline scripts and styles. No imported assets can load.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {host} from './host.mjs';

const html=fs.readFileSync('dist/index.html','utf8');
assert.deepEqual(fs.readdirSync('dist'),['index.html']);
assert.deepEqual(html.match(/<(?:script|link|img|style|source|video)\b[^<>]*>/gi),
  ['<style>','<script type="module">']);
assert.doesNotMatch(html,/sourceMappingURL|data:(image|video|audio)\/|reference\/|\/src\/main\.js|node_modules\/|\bfetch\(/i);
const notice=fs.readFileSync('node_modules/three/LICENSE','utf8').trim().replace(/\r\n/g,'\n');
assert(html.includes(notice));
const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">';
const isolated=html.replace('<head>','<head>'+policy);
assert(isolated.includes(policy));
fs.mkdirSync('.work',{recursive:true});
fs.writeFileSync('.work/offline-check.html',isolated);
const result=await host({url:'/.work/offline-check.html?lang=zh&mute=0',size:[390,844],steps:[
  {waitFor:'window.game?.ready'},
  "document.getElementById('replay').click()",
  "window.d=game.debug;d.seek(23.5);d.seek(26.5);d.seek(48);d.play()",300,
  "({t:d.state().t,mode:d.state().mode,sound:d.audio()})",
  "document.getElementById('home').click();document.getElementById('explore').click()",
  {press:'KeyE'},150,
  "({lift:d.state().lift.target,mode:d.state().mode,requests:performance.getEntriesByType('resource').map(v=>v.name)})"
]});
const a=result.steps[4].result,b=result.steps[8].result;
console.log(Buffer.byteLength(html),'bytes.',a,b);
assert.deepEqual(result.console,[]);
assert.deepEqual(b.requests,[]);
assert.equal(a.mode,'replay');
assert.equal(a.sound.state,'running');
assert(a.t>48);
assert.equal(b.mode,'explore');
assert.equal(b.lift,10);
console.log('Both modes and sound work with all subresource requests denied.');
