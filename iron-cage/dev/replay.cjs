// Focused check of the knockout replay timing. usage: node dev/replay.cjs <url> <outdir>
const {chromium} = require('playwright');
const path = require('path');
(async () => {
  const [url, outdir] = process.argv.slice(2);
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1});
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.addInitScript(() => { localStorage.setItem('ic_quality', '1'); localStorage.setItem('ic_voice', '0'); localStorage.setItem('ic_ai', '0'); });
  await p.goto(url);
  await p.waitForFunction(() => window.__ready === true, null, {timeout: 180000});
  await p.click('[data-act=cpu]');
  await p.click('#selGo');
  await p.waitForFunction(() => window.__game.state.m.phase === 1, null, {timeout: 120000});
  await p.waitForTimeout(4000);
  await p.evaluate(() => { const s = window.__game.state; s.f[1].hpH = 0.3; s.f[0].x = -0.45; s.f[1].x = 0.45; s.f[0].z = s.f[1].z = 0; });
  for (let i = 0; i < 60; i++) {
    if (await p.evaluate(() => window.__game.state.m.phase) === 4) break;
    await p.keyboard.press(i % 2 ? 'KeyK' : 'KeyJ');
    await p.waitForTimeout(250);
    await p.evaluate(() => { const s = window.__game.state; if (s.m.phase === 1) s.f[1].hpH = Math.min(s.f[1].hpH, 0.3); });
  }
  let shots = 0;
  for (let t = 0; t < 40; t++) {
    const st = await p.evaluate(() => { const g = window.__game; return {frame: g.state.m.frame, ko: g.koInfo && g.koInfo.frame, rep: g.replay ? [Math.round(g.replay.f), g.replay.end] : null, done: !!g.replayDone, cam: g.cd.mode, lb: document.querySelector('#letterbox').classList.contains('on')}; });
    console.log(JSON.stringify(st));
    if (st.rep && shots < 2 && st.rep[0] > st.ko - 30 + shots * 25) { await p.screenshot({path: path.join(outdir, `r-${++shots}.png`)}); }
    if (st.done && !st.rep) { await p.waitForTimeout(1000); await p.screenshot({path: path.join(outdir, 'r-3-kocam.png')}); break; }
    await p.waitForTimeout(500);
  }
  await b.close();
})();
