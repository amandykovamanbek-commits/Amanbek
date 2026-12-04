// Phone layout check (landscape, touch). usage: node dev/mobile.cjs <url> <outdir>
const {chromium, devices} = require('playwright');
const path = require('path');
(async () => {
  const [url, outdir] = process.argv.slice(2);
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const ctx = await b.newContext({...devices['Pixel 7 landscape'], deviceScaleFactor: 1});
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.addInitScript(() => { localStorage.setItem('ic_quality', '0'); localStorage.setItem('ic_voice', '0'); });
  await p.goto(url);
  await p.waitForFunction(() => window.__ready === true, null, {timeout: 180000});
  await p.waitForTimeout(1500);
  await p.screenshot({path: path.join(outdir, 'm-1-menu.png')});
  await p.tap('[data-act=cpu]');
  await p.waitForTimeout(600);
  await p.screenshot({path: path.join(outdir, 'm-2-select.png')});
  await p.evaluate(() => document.querySelector('#selGo').scrollIntoView());
  await p.tap('#selGo');
  await p.waitForFunction(() => window.__game.state.m.phase === 1, null, {timeout: 120000});
  await p.waitForTimeout(1500);
  await p.screenshot({path: path.join(outdir, 'm-3-fight.png')});
  await p.tap('.touch .pz');
  await p.waitForTimeout(500);
  console.log('paused:', await p.evaluate(() => window.__game.paused));
  await p.screenshot({path: path.join(outdir, 'm-4-pause.png')});
  await b.close();
})();
