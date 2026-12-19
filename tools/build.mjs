// Production build without child processes (Node cannot spawn in the sandbox, so no Vite / esbuild):
// bundles src/main.js with Rollup (in-process), minifies with terser, writes one self-contained dist/index.html.
// usage: node tools/build.mjs [--no-minify]
import { rollup } from 'rollup';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import { minify } from 'terser';
import fs from 'node:fs';

const t0 = Date.now();
// import shader/text files as strings:  import frag from './sky.frag';
const text = { name: 'text', transform(code, id) { return /\.(glsl|vert|frag|txt)$/.test(id) ? { code: `export default ${JSON.stringify(code)};`, map: null } : null; } };
const bundle = await rollup({ input: 'src/main.js', plugins: [text, nodeResolve()], onwarn(w, warn) { if (w.code !== 'CIRCULAR_DEPENDENCY') warn(w); } });
const { output } = await bundle.generate({ format: 'es', inlineDynamicImports: true });
let js = output[0].code;
if (!process.argv.includes('--no-minify')) js = (await minify(js, { module: true, compress: { passes: 2 }, mangle: true })).code;
js = js.replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync('index.html', 'utf8');
html = html.replace(/<link rel="stylesheet" href="\/(src\/[\w.-]+\.css)">/g,
  (_, file) => '<style>\n' + fs.readFileSync(file, 'utf8').trim() + '\n</style>');
html = html.replace(/\s*<!-- dev only[\s\S]*?-->/, '').replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '');
const tag = /<script type="module" src="\/src\/main\.js"><\/script>/;
if (!tag.test(html)) throw new Error('index.html must contain <script type="module" src="/src/main.js"></script>');
// Keep the full Three.js notice with the single-file distribution.
const notice = fs.readFileSync('node_modules/three/LICENSE', 'utf8').trim().replace(/\r\n/g, '\n');
html = html.replace(tag, () => `<!-- Three.js\n${notice}\n-->\n<script type="module">\n${js}\n</script>`);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log(`dist/index.html ${fs.statSync('dist/index.html').size} bytes in ${Date.now() - t0} ms`);
