// Сравнение «монтаж / оригинал» для Shorts, TikTok, Reels: кадр 1080x1920, одно видео над другим,
// подпись над каждым, скруглённые карточки на чёрном. Видео идут синхронно с нуля, длина — по верхнему.
// usage:
//   node compare.cjs <верх.mp4> <низ.mp4> <out.mp4> [--top "Монтаж от Claude"] [--bottom "Оригинал"]
//                    [--icon claude|<файл.png/svg>] [--accent "Claude"] [--audio top|bottom] [--reencode-audio]
// --icon          значок перед верхней подписью: claude — терракотовый знак Claude, или свой файл
// --accent        часть верхней подписи, которую красим градиентом (по умолчанию «Claude», если оно есть в подписи и нет значка)
// --audio         чей звук взять (top по умолчанию); звук копируется без перекодирования, --reencode-audio -> AAC 256k
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');

const args = process.argv.slice(2);
const [top, bottom, out] = args;
if (!top || !bottom || !out || [top, bottom, out].some(a => a.startsWith('--'))) {
  console.error('usage: node compare.cjs <верх.mp4> <низ.mp4> <out.mp4> [--top ...] [--bottom ...] [--accent ...] [--audio top|bottom]'); process.exit(2); }
const opt = (n, d) => { const i = args.indexOf(n); return i > 2 ? args[i + 1] : d; };
const topLabel = opt('--top', 'Монтаж от Claude'), botLabel = opt('--bottom', 'Оригинал');
const icon = opt('--icon', '');
const accent = opt('--accent', !icon && topLabel.includes('Claude') ? 'Claude' : '');
// знак Claude: терракотовая «искра» из 12 лучей разной длины, сужающихся к центру
const CLAUDE = (() => { const L = [46, 38, 44, 36, 45, 40, 47, 37, 43, 39, 45, 36], J = [0, 4, -3, 2, -4, 3, -2, 4, -3, 1, -4, 2], w0 = 4, w1 = 11;
  const rays = L.map((l, i) => `<path transform="rotate(${i * 30 + J[i]})" d="M${-w0 / 2} 0L${-w1 / 2} ${-(l - w1 / 2)}A${w1 / 2} ${w1 / 2} 0 0 1 ${w1 / 2} ${-(l - w1 / 2)}L${w0 / 2} 0Z"/>`).join('');
  return `<svg class="ic" viewBox="-50 -50 100 100" fill="#D97757">${rays}<circle r="9"/></svg>`; })();
const audioFrom = opt('--audio', 'top') === 'bottom' ? 1 : 0;

const probe = (f) => {
  const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:stream_side_data=rotation:format=duration', '-of', 'json', f]));
  const v = j.streams.find(s => s.codec_type === 'video'); if (!v) throw new Error('нет видео в ' + f);
  const rot = Math.abs(+(v.side_data_list || []).find(x => x.rotation != null)?.rotation || 0) % 180 === 90;
  const [a, b] = v.r_frame_rate.split('/').map(Number);
  return { w: rot ? v.height : v.width, h: rot ? v.width : v.height, fps: b ? a / b : 30, d: +j.format.duration, audio: j.streams.some(s => s.codec_type === 'audio') };
};
const A = probe(top), B = probe(bottom);
const W = 1080, H = 1920, LB = 118, GAP = 56, R = 36;
let cw = W - 48;
const hOf = (p, w) => Math.round(w * p.h / p.w / 2) * 2;
let h1 = hOf(A, cw), h2 = hOf(B, cw);
const room = H * .86 - 2 * LB - GAP;                       // вертикальные исходники: ужимаем, чтобы влезли оба
if (h1 + h2 > room) { cw = Math.floor(cw * room / (h1 + h2) / 2) * 2; h1 = hOf(A, cw); h2 = hOf(B, cw); }
const X = Math.round((W - cw) / 2);
const total = LB + h1 + GAP + LB + h2;
const y0 = Math.round((H - total) / 2 - 40);               // чуть выше центра: снизу у TikTok/Shorts подпись ролика
const V1 = y0 + LB, V2 = V1 + h1 + GAP + LB;
const fps = Math.round(A.fps) || 30, D = A.d;

const esc = (s) => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const font = 'file://' + path.resolve(__dirname, '..', 'assets', 'fonts', 'Inter.ttf');
const topText = accent && topLabel.includes(accent) ? esc(topLabel).replace(esc(accent), `<span class="gr">${esc(accent)}</span>`) : esc(topLabel);
const iconHtml = !icon ? '' : icon === 'claude' ? CLAUDE : `<img class="ic" src="file://${path.resolve(icon)}">`;
const topHtml = `<span class="row">${iconHtml}<span>${topText}</span></span>`;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'InterV'; src: url('${font}'); font-weight: 100 900; }
html, body { margin: 0; width: ${W}px; height: ${H}px; background: transparent; overflow: hidden; }
canvas { position: absolute; left: 0; top: 0; }
.lb { position: absolute; left: 0; right: 0; text-align: center; font-family: 'InterV'; font-weight: 700; font-size: 62px;
  letter-spacing: -0.035em; line-height: 1; color: #fff; white-space: nowrap; }
.lb.m { color: rgba(255,255,255,.72); }
.row { display: inline-flex; align-items: center; gap: 20px; }
.ic { height: 1.15em; width: auto; display: block; flex: none; }
.gr { display: inline-block; background: linear-gradient(90deg,#0894FF 0%,#C959DD 36%,#FF2E54 70%,#FF9004 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 0 24px rgba(201,89,221,.38)); }
</style></head><body><canvas id="c" width="${W}" height="${H}"></canvas>
<div class="lb" style="top:${V1 - 92}px">${topHtml}</div>
<div class="lb m" style="top:${V2 - 92}px">${esc(botLabel)}</div>
<script>
const c = document.getElementById('c').getContext('2d'), rects = [[${X}, ${V1}, ${cw}, ${h1}], [${X}, ${V2}, ${cw}, ${h2}]];
c.fillStyle = '#000'; c.fillRect(0, 0, ${W}, ${H});
c.globalCompositeOperation = 'destination-out';                       // окна под видео со скруглёнными углами
for (const [x, y, w, h] of rects) { c.beginPath(); c.roundRect(x, y, w, h, ${R}); c.fill(); }
c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2;
for (const [x, y, w, h] of rects) { c.beginPath(); c.roundRect(x + 1, y + 1, w - 2, h - 2, ${R - 1}); c.stroke(); }
</script></body></html>`;

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-'));
  const htmlF = path.join(tmp, 'overlay.html'), png = path.join(tmp, 'overlay.png');
  fs.writeFileSync(htmlF, html);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto('file://' + htmlF); await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: png, omitBackground: true }); await browser.close();

  const fc = [`color=c=black:s=${W}x${H}:r=${fps}:d=${D.toFixed(3)}[bg]`,
    `[0:v]fps=${fps},scale=${cw}:${h1}:flags=lanczos,setsar=1[a]`,
    `[1:v]fps=${fps},scale=${cw}:${h2}:flags=lanczos,setsar=1[b]`,
    `[bg][a]overlay=${X}:${V1}[t1]`, `[t1][b]overlay=${X}:${V2}[t2]`,
    `[t2][2:v]overlay=0:0:shortest=1,format=yuv420p[v]`].join(';');
  const src = [A, B][audioFrom];
  const aud = src.audio ? ['-map', `${audioFrom}:a:0`, ...(args.includes('--reencode-audio') ? ['-c:a', 'aac', '-b:a', '256k'] : ['-c:a', 'copy'])] : [];
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', top, '-i', bottom, '-loop', '1', '-framerate', String(fps), '-i', png,
    '-filter_complex', fc, '-map', '[v]', ...aud, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(fps),
    '-t', D.toFixed(3), '-movflags', '+faststart', out], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`-> ${out}  ${W}x${H}, ${D.toFixed(2)}s, карточки ${cw}x${h1} / ${cw}x${h2}, звук: ${src.audio ? (audioFrom ? 'низ' : 'верх') : 'нет'}`);
})().catch(e => { console.error(e); process.exit(1); });
