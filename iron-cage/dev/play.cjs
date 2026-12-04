// Smoke test of the built game: menu -> fighter select -> fight vs CPU, with screenshots.
// usage: node dev/play.cjs <url> <outdir> [quality]
const {chromium} = require('playwright');
const path = require('path');
(async () => {
  const [url, outdir, q] = process.argv.slice(2);
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1});
  const errors = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { console.log('[console]', m.type(), m.text()); if (m.type() === 'error') errors.push(m.text()); } });
  p.on('pageerror', e => { console.log('[pageerror]', e.message); errors.push(e.message); });
  await p.addInitScript(qq => { localStorage.setItem('ic_quality', qq); localStorage.setItem('ic_voice', '0'); }, q || '1');
  const t0 = Date.now();
  await p.goto(url);
  await p.waitForFunction(() => window.__ready === true, {timeout: 180000});
  console.log('ready in', Date.now() - t0, 'ms');
  await p.waitForTimeout(2500);
  await p.screenshot({path: path.join(outdir, '1-menu.png')});
  await p.click('[data-act=cpu]');
  await p.waitForTimeout(800);
  await p.screenshot({path: path.join(outdir, '2-select.png')});
  await p.click('#selGo');
  await p.waitForTimeout(2500);
  await p.screenshot({path: path.join(outdir, '3-intro.png')});
  // fast-forward the intro: wait until the fight phase
  await p.waitForFunction(() => window.__game.state.m.phase === 1, {timeout: 120000});
  const press = async (k, ms = 60) => { await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k); };
  await p.keyboard.down('KeyD');
  await p.waitForTimeout(1200);
  await p.keyboard.up('KeyD');
  for (let i = 0; i < 6; i++) { await press('KeyJ'); await p.waitForTimeout(150); await press('KeyK'); await p.waitForTimeout(250); }
  await p.screenshot({path: path.join(outdir, '4-fight.png')});
  for (let i = 0; i < 6; i++) { await press('KeyL'); await p.waitForTimeout(350); await press('KeyO'); await p.waitForTimeout(400); }
  await p.screenshot({path: path.join(outdir, '5-fight2.png')});
  const info = await p.evaluate(() => {
    const g = window.__game, s = g.state;
    return {frame: s.m.frame, phase: s.m.phase, round: s.m.round, time: s.m.time,
      f: s.f.map(f => ({x: +f.x.toFixed(2), z: +f.z.toFixed(2), st: f.st, hpH: +f.hpH.toFixed(1), hpB: +f.hpB.toFixed(1), sta: +f.sta.toFixed(1), thrown: f.thrown, landed: f.landed}))};
  });
  console.log(JSON.stringify(info));
  // pause menu
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
  await p.screenshot({path: path.join(outdir, '6-pause.png')});
  console.log('errors:', errors.length);
  await b.close();
})();
