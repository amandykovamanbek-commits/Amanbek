// Draws the website's icons (the cage emblem from the octagon floor), its link preview picture (from img/hero.jpg)
// and the phone controls picture: a phone frame around a screenshot from dev/capture.cjs.
// usage: node dev/site-art.cjs <web dir> <phone screenshot>
const {chromium} = require('playwright');
const fs = require('fs');
const path = require('path');

const [web, phonePath] = process.argv.slice(2);
const b64 = f => fs.readFileSync(f).toString('base64');
const FONTS = `
@font-face{font-family:Oswald;font-weight:400 700;src:url(data:font/woff2;base64,${b64(path.join(web, 'fonts/oswald-lat.woff2'))}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:Oswald;font-weight:400 700;src:url(data:font/woff2;base64,${b64(path.join(web, 'fonts/oswald-cyr.woff2'))}) format('woff2');unicode-range:U+0400-045F}`;

const DEFS = `<defs>
  <radialGradient id="face" cx="50%" cy="38%" r="68%"><stop offset="0" stop-color="#262a34"/><stop offset="1" stop-color="#0b0c10"/></radialGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3348"/><stop offset="1" stop-color="#a00b23"/></linearGradient>
  <linearGradient id="bolt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4a5c"/><stop offset=".55" stop-color="#e0163a"/><stop offset="1" stop-color="#a50c24"/></linearGradient>
  <radialGradient id="bg" cx="50%" cy="42%" r="72%"><stop offset="0" stop-color="#2a1117"/><stop offset=".6" stop-color="#0d0e13"/><stop offset="1" stop-color="#07080b"/></radialGradient>
</defs>`;

// the emblem: dark octagon with a red rim, a thin light ring and a red bolt; A is the octagon's apothem
function emblem(cx, cy, A) {
  const pt = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
  const oct = k => {
    const R = A * k / Math.cos(Math.PI / 8);
    return Array.from({length: 8}, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4; return pt(cx + Math.cos(a) * R, cy + Math.sin(a) * R); }).join(' ');
  };
  const b = A * 0.6;
  const bolt = [[-0.25, -1.05], [0.55, -1.05], [0.1, -0.25], [0.6, -0.25], [-0.45, 1.0], [-0.05, 0.05], [-0.55, 0.05]]
    .map(([x, y]) => pt(cx + (x - 0.025) * b, cy + (y + 0.025) * b)).join(' ');
  return `<polygon points="${oct(1)}" fill="url(#face)"/>
  <polygon points="${oct(0.95)}" fill="none" stroke="url(#rim)" stroke-width="${(A * 0.1).toFixed(2)}" stroke-linejoin="miter"/>
  <polygon points="${oct(0.8)}" fill="none" stroke="#d9dce2" stroke-width="${(A * 0.03).toFixed(2)}" stroke-linejoin="round"/>
  <polygon points="${bolt}" fill="url(#bolt)" stroke="#3d0610" stroke-width="${(A * 0.015).toFixed(2)}" stroke-linejoin="round"/>`;
}

const icon = (size, A, bg) => `<!DOCTYPE html><html><body style="margin:0;background:transparent">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="display:block">${DEFS}
${bg ? `<rect width="${size}" height="${size}" fill="url(#bg)"/>` : ''}${emblem(size / 2, size / 2, A)}</svg></body></html>`;

const og = hero => `<!DOCTYPE html><html><head><style>${FONTS}
body{margin:0;width:1200px;height:630px;overflow:hidden;background:#07080b;font-family:Oswald,sans-serif}
.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:70% 45%}
.sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(7,8,11,.95) 0%,rgba(7,8,11,.78) 36%,rgba(7,8,11,0) 62%),linear-gradient(0deg,rgba(7,8,11,.7),rgba(7,8,11,0) 40%)}
.t{position:absolute;left:72px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center}
.k{font-weight:500;font-size:24px;letter-spacing:.24em;color:#d8a73a;text-transform:uppercase}
.l{font-weight:700;font-size:150px;line-height:.86;margin-top:18px;background:linear-gradient(180deg,#fff 0%,#d6d9df 46%,#8b8f99 52%,#f2f3f5 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 6px 0 #000) drop-shadow(0 0 30px rgba(200,16,46,.55))}
.s{font-weight:600;font-size:36px;letter-spacing:.5em;color:#ff2e45;margin-top:14px}
.d{font-family:"Segoe UI",Roboto,Arial,sans-serif;font-size:27px;line-height:1.35;color:#e4e6eb;margin-top:30px;max-width:520px}
svg{position:absolute;right:40px;top:36px}
</style></head><body>
<img class="bg" src="data:image/jpeg;base64,${hero}"><div class="sh"></div>
<div class="t"><div class="k">ММА-файтинг в браузере</div><div class="l">IRON<br>CAGE</div><div class="s">MMA 3D</div>
<div class="d">Бои в октагоне против компьютера или друга онлайн. Бесплатно, на компьютере и телефоне.</div></div>
<svg width="84" height="84" viewBox="0 0 84 84">${DEFS}${emblem(42, 42, 40)}</svg>
</body></html>`;

// sized in vw so the same page renders the full picture and the small one
const phone = shot => `<!DOCTYPE html><html><head><style>
body{margin:0;width:100vw;height:100vh;overflow:hidden;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(110% 85% at 50% 42%,#2b1218 0%,#101117 52%,#07080b 100%)}
.ph{position:relative;width:91vw;padding:1.5vw;border-radius:5.2vw;background:linear-gradient(160deg,#30333c,#121318 45%,#1b1d23);
  box-shadow:0 3.2vw 7vw rgba(0,0,0,.75),0 0 0 .22vw #464a55,inset 0 0 0 .22vw #0a0a0d}
.scr{border-radius:3.6vw;overflow:hidden;background:#000;line-height:0}
.scr img{width:100%;display:block}
.cam{position:absolute;left:.55vw;top:50%;width:.55vw;height:.55vw;margin-top:-.27vw;border-radius:50%;background:#0b0c10;box-shadow:0 0 0 .08vw #2b2e36}
</style></head><body><div class="ph"><div class="scr"><img src="data:image/jpeg;base64,${shot}"></div><span class="cam"></span></div></body></html>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const out = f => path.join(web, f);
  fs.mkdirSync(out('icons'), {recursive: true});
  const shoot = async (html, w, h, file, opts = {}) => {
    await p.setViewportSize({width: w, height: h});
    await p.setContent(html);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({path: file, ...opts});
    console.log(path.relative(web, file));
  };
  // "any" icons: the octagon alone on transparency; maskable and Apple icons: full-bleed, emblem inside the safe circle
  await shoot(icon(512, 248, false), 512, 512, out('icons/icon-512.png'), {omitBackground: true});
  await shoot(icon(192, 93, false), 192, 192, out('icons/icon-192.png'), {omitBackground: true});
  await shoot(icon(48, 23.2, false), 48, 48, out('icons/favicon-48.png'), {omitBackground: true});
  await shoot(icon(512, 178, true), 512, 512, out('icons/icon-maskable-512.png'));
  await shoot(icon(180, 70, true), 180, 180, out('icons/apple-touch-icon.png'));
  await shoot(og(b64(out('img/hero.jpg'))), 1200, 630, out('og.jpg'), {type: 'jpeg', quality: 86});
  await shoot(phone(b64(phonePath)), 1200, 675, out('img/phone.jpg'), {type: 'jpeg', quality: 82});
  await shoot(phone(b64(phonePath)), 640, 360, out('img/phone-640.jpg'), {type: 'jpeg', quality: 80});
  await b.close();
  // the browser writes plain PNGs: re-save them losslessly, about half the size
  require('child_process').execFileSync('python3', ['-c', `import sys
from PIL import Image
for f in sys.argv[1:]: Image.open(f).save(f, 'PNG', optimize=True)`, ...fs.readdirSync(out('icons')).map(f => out('icons/' + f))], {stdio: 'inherit'});
})();
