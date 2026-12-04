// Match flow test: round break -> knockout -> slow-motion replay -> result -> rematch -> judges' decision.
// usage: node dev/flow.cjs <url> <outdir>
const {chromium} = require('playwright');
const path = require('path');
(async () => {
  const [url, outdir] = process.argv.slice(2);
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1});
  p.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text()); });
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.addInitScript(() => { localStorage.setItem('ic_quality', '1'); localStorage.setItem('ic_voice', '0'); localStorage.setItem('ic_ai', '0'); });
  await p.goto(url);
  await p.waitForFunction(() => window.__ready === true, {timeout: 180000});
  const shot = n => p.screenshot({path: path.join(outdir, n)});
  const phase = (ph, t = 120000) => p.waitForFunction(x => window.__game.state.m.phase === x, ph, {timeout: t});
  await p.click('[data-act=cpu]');
  await p.click('#selGo');
  await phase(1);
  console.log('round 1 started');
  await p.evaluate(() => { window.__game.state.m.time = 90; });
  await phase(3);
  await p.waitForTimeout(2500);
  await shot('f-1-break.png');
  console.log('break screen');
  await phase(1, 180000);
  console.log('round', await p.evaluate(() => window.__game.state.m.round), 'started');
  // finish the opponent: almost no head health left, fighters in range
  await p.evaluate(() => { const s = window.__game.state; s.f[1].hpH = 0.3; s.f[0].x = -0.45; s.f[1].x = 0.45; s.f[0].z = s.f[1].z = 0; });
  for (let i = 0; i < 60; i++) {
    const ph = await p.evaluate(() => window.__game.state.m.phase);
    if (ph === 4) break;
    await p.keyboard.down(i % 2 ? 'KeyK' : 'KeyJ'); await p.waitForTimeout(50); await p.keyboard.up(i % 2 ? 'KeyK' : 'KeyJ');
    await p.waitForTimeout(250);
    await p.evaluate(() => { const s = window.__game.state; if (s.m.phase === 1) { s.f[1].hpH = Math.min(s.f[1].hpH, 0.3); } });
  }
  console.log('phase after attacks', await p.evaluate(() => window.__game.state.m.phase));
  await p.waitForTimeout(700);
  await shot('f-2-ko.png');
  await p.waitForFunction(() => document.querySelector('#letterbox').classList.contains('on'), null, {timeout: 30000}).then(() => console.log('replay started')).catch(() => console.log('NO replay'));
  await p.waitForTimeout(3500);
  await shot('f-3-replay.png');
  await p.waitForFunction(() => !document.querySelector('#result').classList.contains('hidden'), null, {timeout: 90000});
  await p.waitForTimeout(500);
  await shot('f-4-result-ko.png');
  console.log('result:', (await p.textContent('#resBody .method')).trim(), '|', (await p.textContent('#resBody .winner')).trim());
  await p.click('#resAgain');
  await phase(1, 180000);
  console.log('rematch started');
  await p.evaluate(() => { const m = window.__game.state.m; m.round = m.rounds; m.time = 60; });
  await p.waitForFunction(() => !document.querySelector('#result').classList.contains('hidden'), null, {timeout: 180000});
  await p.waitForTimeout(500);
  await shot('f-5-result-decision.png');
  console.log('result:', (await p.textContent('#resBody .method')).trim(), '|', (await p.textContent('#resBody .winner')).trim());
  await b.close();
})();
