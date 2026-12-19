// node tools/timeline.mjs
// Keep the stills beside the output. All metadata goes into one offline page.
import { readFile, readdir, writeFile } from 'node:fs/promises';

const folder = new URL('../out/timeline/',import.meta.url);
const template = await readFile(new URL('./timeline.html',import.meta.url),'utf8');
const files = new Set(await readdir(folder));
const captions = files.has('captions.json')
  ? JSON.parse((await readFile(new URL('captions.json',folder),'utf8')).replace(/^\uFEFF/,''))
  : {};

const views = [
  [0,'Office'],[9,'Call button'],[23.5,'Doors opening'],[35,'Inside the lift'],[48,'Street']
].map(([time, name]) => ({time, name, suffix:'_f'+String(1+2*time).padStart(3,'0')+'.png'}));

const groups = new Set();
for (const file of files) {
  const match = /^((?:[01]\d|2[0-3])[0-5]\d_[\w-]+)_f\d{3}\.png$/.exec(file);
  if (match) groups.add(match[1]);
}
const builds = [];
for (const id of [...groups].sort()) {
  const missing = views.filter(v=>!files.has(id+v.suffix));
  if (missing.length) {
    console.warn('Skipping an incomplete set',id,missing.map(v=>v.time+' s').join(', '));
    continue;
  }
  const fallback = id.slice(5).replace(/[-_]+/g,' ').replace(/^./,c=>c.toUpperCase());
  const text = captions?.[id];
  const caption = (typeof text==='string' && text.trim()) || fallback;
  builds.push({id, clock:id.slice(0,2)+':'+id.slice(2,4), caption});
}
if (!builds.length) throw new Error('No complete five-frame milestones in out/timeline');

// Captions can contain punctuation, HTML characters or replacement patterns.
const data = JSON.stringify({views,builds}).replaceAll('<','\\u003c');
const html = template
  .replace('<!--icon-->', '<link rel="icon" href="'+builds.at(-1).id+views[2].suffix+'">')
  .replace('<!--timeline-->',()=>data);
await writeFile(new URL('index.html',folder),html);
console.log('out/timeline/index.html · '+builds.length+' milestones · '+builds.length*views.length+' local stills');
