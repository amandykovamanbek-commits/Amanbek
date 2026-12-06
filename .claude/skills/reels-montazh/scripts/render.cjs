// Рендер монтажа: кадр исходника + HTML-слой (субтитры, карточки, вставки, камера) -> MP4.
// usage:
//   node render.cjs <project> stills 0.5,3.2,10 [outdir]   -> PNG-кадры для проверки (по умолчанию <project>/preview)
//   node render.cjs <project> sfx                          -> <project>/work/sfx.json (список звуков + длительность)
//   node render.cjs <project> video [out.mp4] [--workers 3] [--from 0 --to 5 --workers 1]  -> финал (звук: work/mix.wav, иначе звук из cut.mov)
//        --audio <файл>   взять звук из этого файла (например исходник src/clean.mp4, если ролик не резали: cut.py --keep-all)
//        --audio-copy     не перекодировать звук (поток копируется бит в бит; нужен AAC/MP3 в исходнике), иначе AAC 256k
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const [proj, mode, arg1, arg2] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? +process.argv[i + 1] : d; };
const sflag = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const P = path.resolve(proj);
const src = path.join(P, 'work', 'cut.mov');
const hasSrc = fs.existsSync(src);
const audioSrc = () => { const a = sflag('--audio'); if (a) { const f = path.resolve(a); if (!fs.existsSync(f)) throw new Error('нет файла ' + f); return f; }
  const mix = path.join(P, 'work', 'mix.wav'); return fs.existsSync(mix) ? mix : hasSrc ? src : null; };
const ACODEC = process.argv.includes('--audio-copy') ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '256k'];

const grabFrame = (t) => execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', src, '-frames:v', '1', '-q:v', '2', '-f', 'mjpeg', '-'], { maxBuffer: 64e6 });
const dataUrl = (buf) => 'data:image/jpeg;base64,' + buf.toString('base64');

// поток кадров исходника: mjpeg из ffmpeg, режем по маркерам SOI/EOI
function frameStream(t0, fps) {
  const ff = spawn('ffmpeg', ['-v', 'error', '-ss', String(t0), '-i', src, '-vf', `fps=${fps}`, '-q:v', '2', '-f', 'image2pipe', '-c:v', 'mjpeg', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = Buffer.alloc(0), done = false; const q = [], waiters = [];
  ff.stdout.on('data', (d) => { buf = Buffer.concat([buf, d]); let e;
    while ((e = buf.indexOf(Buffer.from([0xff, 0xd9]))) >= 0) { const s = buf.indexOf(Buffer.from([0xff, 0xd8]));
      const fr = buf.subarray(s, e + 2); buf = buf.subarray(e + 2); (waiters.shift() || ((x) => q.push(x)))(Buffer.from(fr));
      if (q.length > 30) ff.stdout.pause(); } });
  ff.on('close', () => { done = true; while (waiters.length) waiters.shift()(null); });
  return { next: () => q.length ? (ff.stdout.resume(), Promise.resolve(q.shift())) : done ? Promise.resolve(null) : new Promise(r => waiters.push(r)), kill: () => { ff.stdout.destroy(); ff.kill('SIGKILL'); } };
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('PAGE ERROR', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.goto('file://' + path.join(P, 'index.html'));
  await page.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
  const dims = await page.evaluate(() => [window.PLAN.width || 1080, window.PLAN.height || 1920]);
  await page.setViewportSize({ width: dims[0], height: dims[1] });
  const duration = await page.evaluate(() => window.DURATION);
  const fps = await page.evaluate(() => window.PLAN.fps || 30);

  if (mode === 'stills') {
    const out = arg2 || path.join(P, 'preview'); fs.mkdirSync(out, { recursive: true });
    for (const t of arg1.split(',').map(Number)) {
      if (hasSrc) await page.evaluate(u => setFrame(u), dataUrl(grabFrame(t)));
      await page.evaluate(t => renderAt(t), t);
      const f = path.join(out, `t_${t.toFixed(2)}.png`); await page.screenshot({ path: f }); console.log(f);
    }
  } else if (mode === 'sfx') {
    const ev = await page.evaluate(() => getSfx());
    fs.writeFileSync(path.join(P, 'work', 'sfx.json'), JSON.stringify({ duration, events: ev }, null, 1));
    console.log('sfx events', ev.length);
  } else if (mode === 'video' && !process.argv.includes('--part') && flag('--workers', 3) > 1) {
    // параллельный рендер: N процессов по кускам -> склейка без перекодирования -> звук
    await browser.close();
    const out = arg1 && !arg1.startsWith('--') ? path.resolve(arg1) : path.join(P, 'out', 'final.mp4');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const N = flag('--workers', 3), total = Math.round(duration * fps), tmp = path.join(P, 'work', 'parts');
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    const parts = [...Array(N)].map((_, k) => [Math.round(total * k / N), Math.round(total * (k + 1) / N)]);
    await Promise.all(parts.map(([a, b], k) => new Promise((res, rej) => {
      const c = spawn('node', [__filename, P, 'video', path.join(tmp, `p${k}.mp4`), '--from', String(a / fps), '--to', String(b / fps), '--part'], { stdio: ['ignore', 'inherit', 'inherit'] });
      c.on('close', code => code === 0 ? res() : rej(new Error('worker ' + k + ' failed'))); })));
    fs.writeFileSync(path.join(tmp, 'list.txt'), parts.map((_, k) => `file 'p${k}.mp4'`).join('\n'));
    const af = audioSrc(), aud = af ? ['-i', af] : [];
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), ...aud, '-map', '0:v',
      ...(aud.length ? ['-map', '1:a:0?', ...ACODEC] : []), '-c:v', 'copy', '-t', String(duration), '-movflags', '+faststart', out], { stdio: 'inherit' });
    if (af) console.log('audio:', path.relative(P, af), ACODEC.includes('copy') ? '(copy)' : '(aac 256k)');
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log('->', out, 'duration', duration); return;
  } else if (mode === 'video') {
    const out = arg1 && !arg1.startsWith('--') ? path.resolve(arg1) : path.join(P, 'out', 'final.mp4');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const from = flag('--from', 0), to = Math.min(flag('--to', duration), duration);
    const n = Math.round((to - from) * fps);  // в --part границы кратны кадру
    const af = process.argv.includes('--part') ? null : audioSrc();
    const audioIn = af ? ['-ss', String(from), '-i', af] : [];
    const args = ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', ...audioIn,
      '-map', '0:v', ...(audioIn.length ? ['-map', '1:a:0?', ...ACODEC] : []),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps),
      '-t', String(to - from), '-movflags', '+faststart', out];
    const enc = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
    const fr = hasSrc ? frameStream(from, fps) : null; const t0 = Date.now(); let last = null;
    for (let i = 0; i < n; i++) {
      const t = from + i / fps;
      if (fr) { const b = await fr.next(); if (b) last = b; if (last) await page.evaluate(u => setFrame(u), dataUrl(last)); }
      await page.evaluate(t => renderAt(t), t);
      const shot = await page.screenshot({ type: 'jpeg', quality: 94 });
      if (!enc.stdin.write(shot)) await new Promise(r => enc.stdin.once('drain', r));
      if (i % 150 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    fr?.kill(); enc.stdin.end(); await new Promise(r => enc.on('close', r));
    console.log('->', out);
  }
  console.log('duration', duration);
  await browser.close();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
