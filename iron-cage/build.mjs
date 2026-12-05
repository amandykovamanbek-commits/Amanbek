// Builds the game into ONE self-contained HTML file, IronCage.html
// (all code, the 3D fighter model, the animations and the headline font are inlined; only online play needs the network),
// and the website into site/: the landing page, the game as play.html (installable as an app),
// pictures, icons and the offline worker. SITE_URL sets the address used in link previews.
import {build} from 'esbuild';
import {readFileSync, writeFileSync, statSync, rmSync, mkdirSync, cpSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ROSTER} from './src/roster.js';

const dev = process.argv.includes('--dev');
const SITE_URL = (process.env.SITE_URL || 'https://iron-cage.onrender.com').replace(/\/+$/, '');

// ---------- the game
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

// Oswald (SIL Open Font License, web/fonts/OFL.txt), the same files the website uses
const CYR = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116';
const LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const face = (file, range) => `@font-face{font-family:Oswald;font-style:normal;font-weight:400 700;font-display:swap;` +
  `src:url(data:font/woff2;base64,${readFileSync('web/fonts/' + file).toString('base64')}) format('woff2');unicode-range:${range}}`;

const html = readFileSync('src/index.html', 'utf8');
for (const k of ['/*__BUNDLE__*/', '/*__FONTS__*/']) if (!html.includes(k)) throw new Error(`placeholder ${k} missing in src/index.html`);
const game = html.replace('/*__FONTS__*/', () => face('oswald-cyr.woff2', CYR) + face('oswald-lat.woff2', LAT)).replace('/*__BUNDLE__*/', () => js);
writeFileSync('IronCage.html', game);
const mb = f => statSync(f).size / 1048576;
console.log(`IronCage.html: ${mb('IronCage.html').toFixed(2)} MB`);

// ---------- the website
const SITE = 'site';
rmSync(SITE, {recursive: true, force: true});
mkdirSync(SITE);
for (const d of ['img', 'icons', 'fonts']) cpSync(`web/${d}`, `${SITE}/${d}`, {recursive: true});
for (const f of ['manifest.webmanifest', 'og.jpg', 'robots.txt']) cpSync(`web/${f}`, `${SITE}/${f}`);

// play.html: the game, installable on a phone's home screen and playable offline
const PWA = `<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#07080b">
<link rel="icon" href="icons/favicon-48.png" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="IRON CAGE">
`;
const SW = `<script>if('serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname)))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));</script>
`;
const headEnd = game.indexOf('</head>'), bodyEnd = game.lastIndexOf('</body>');
const play = game.slice(0, headEnd) + PWA + game.slice(headEnd, bodyEnd) + SW + game.slice(bodyEnd);
writeFileSync(`${SITE}/play.html`, play);

// the landing page, with the fight card drawn from the roster
const COUNTRY = {KZ: 'Казахстан', MX: 'Мексика', US: 'США', JP: 'Япония', NG: 'Нигерия', RU: 'Россия', MN: 'Монголия', NO: 'Норвегия'};
const STATS = [['power', 'Сила'], ['speed', 'Скорость'], ['chin', 'Подбородок'], ['cardio', 'Кардио'], ['kicks', 'Ноги'], ['defense', 'Защита']];
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const card = r => `      <article class="f">
        <span class="stripe" style="background:linear-gradient(90deg,${r.look.shorts} 0 60%,${r.look.shorts2} 60%)"></span>
        <figure><img src="img/f-${r.id}.jpg" alt="${esc(r.name)}" width="480" height="600" loading="lazy">
          <div class="nm"><h3>${esc(r.name)}</h3><p class="nk">«${esc(r.nick)}»</p></div></figure>
        <p class="meta"><span>${r.flag} ${COUNTRY[r.country] || r.country}</span><span>рост ${Math.round(r.look.height * 100)} см</span></p>
        <dl>${STATS.map(([k, n]) => `
          <dt>${n}</dt><dd class="bar" aria-hidden="true"><i style="width:${r.stats[k] * 10}%"></i></dd><dd class="v">${r.stats[k]}</dd>`).join('')}
        </dl>
      </article>`;
for (const r of ROSTER) statSync(`web/img/f-${r.id}.jpg`);  // every fighter needs a portrait
const size = mb(`${SITE}/play.html`).toFixed(1).replace('.', ',');
let page = readFileSync('web/index.html', 'utf8');
for (const k of ['<!--ROSTER-->', '__SITE__', '__SIZE__']) if (!page.includes(k)) throw new Error(`placeholder ${k} missing in web/index.html`);
page = page.replace('<!--ROSTER-->', () => ROSTER.map(card).join('\n')).replaceAll('__SITE__', SITE_URL).replaceAll('__SIZE__', size);
writeFileSync(`${SITE}/index.html`, page);

// the offline worker, versioned by everything it serves so a new build replaces the old cache
const hash = createHash('sha256');
const walk = d => readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))
  .forEach(e => { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else { hash.update(p); hash.update(readFileSync(p)); } });
walk(SITE);
const worker = readFileSync('web/sw.js', 'utf8');
hash.update(worker);
const version = hash.digest('hex').slice(0, 12);
writeFileSync(`${SITE}/sw.js`, worker.replace('__VERSION__', version));
console.log(`site/: landing page, play.html ${size} MB, offline cache ${version}, link previews for ${SITE_URL}`);
