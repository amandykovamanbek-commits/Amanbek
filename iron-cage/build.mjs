// Builds the game into ONE self-contained HTML file: IronCage.html
// (all code, the 3D fighter model and the animations are inlined; only online play needs the network).
import {build} from 'esbuild';
import {readFileSync, writeFileSync, statSync} from 'node:fs';

const dev = process.argv.includes('--dev');
const res = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: !dev,
  sourcemap: false,
  legalComments: 'eof',
  define: {'process.env.NODE_ENV': '"production"'},
  write: false,
  logLevel: 'warning',
});
let js = new TextDecoder().decode(res.outputFiles[0].contents);
js = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const html = readFileSync('src/index.html', 'utf8');
if (!html.includes('/*__BUNDLE__*/')) throw new Error('bundle placeholder missing in src/index.html');
const out = html.replace('/*__BUNDLE__*/', () => js);
writeFileSync('IronCage.html', out);
console.log(`IronCage.html: ${(statSync('IronCage.html').size / 1048576).toFixed(2)} MB`);
