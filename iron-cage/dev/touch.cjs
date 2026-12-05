// Phone controls test: floating joystick, taps, finger slides between buttons, multi-touch,
// pause, layout editor (drag, left-hand mirror, reset), fighter select layout and the rotate prompt.
// usage: node dev/touch.cjs <url> <outdir> [device]   (device: a Playwright device name, default "Pixel 7 landscape")
const {chromium, devices} = require('playwright');
const path = require('path');
(async () => {
  const [url, outdir, devName = 'Pixel 7 landscape'] = process.argv.slice(2);
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const ctx = await b.newContext({...devices[devName], deviceScaleFactor: 1});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
  p.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text()); });
  await p.addInitScript(() => { localStorage.setItem('ic_quality', '0'); localStorage.setItem('ic_voice', '0'); localStorage.setItem('ic_ai', '0'); });
  await p.goto(url);
  await p.waitForFunction(() => window.__ready === true, null, {timeout: 180000});
  const shot = n => p.screenshot({path: path.join(outdir, n)});
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: pts.map(([x, y, id]) => ({x, y, id, radiusX: 6, radiusY: 6, force: 1}))});
  const wait = ms => p.waitForTimeout(ms);
  const btn = id => p.evaluate(id => { const b = window.__game.touch.btn.find(x => x.id === id); return [Math.round(b.cx), Math.round(b.cy)]; }, id);
  const thrown = () => p.evaluate(() => window.__game.state.f[window.__game.local].thrown);
  // strikes only start from a free stance: wait for it, and keep the computer opponent still
  const idle = () => p.waitForFunction(() => { const g = window.__game, f = g.state.f[g.local]; return f.st === 0 && (f.pin & ~15) === 0; }, null, {timeout: 10000});
  let fails = 0;
  const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };

  await wait(800);
  await shot('t-1-menu.png');
  await p.tap('[data-act=cpu]');
  await wait(500);
  await shot('t-2-select.png');
  const goVisible = await p.evaluate(() => { const r = document.querySelector('#selGo').getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; });
  check(goVisible, 'fight button visible on the select screen without scrolling');
  await p.tap('#selGo');
  await p.waitForFunction(() => window.__game.state.m.phase === 1, null, {timeout: 120000});
  await p.evaluate(() => { window.__game.ai.think = () => 0; });
  await wait(1200);
  await shot('t-3-fight.png');
  check(await p.evaluate(() => !window.__game.touch.el.classList.contains('hidden')), 'controls shown in the fight');

  // joystick: touch the left half, push right -> fighter walks forward
  const gap0 = await p.evaluate(() => { const f = window.__game.state.f; return Math.hypot(f[0].x - f[1].x, f[0].z - f[1].z); });
  await touch('touchStart', [[160, 250, 1]]);
  await touch('touchMove', [[200, 250, 1]]);
  await touch('touchMove', [[240, 252, 1]]);
  const dir = await p.evaluate(() => window.__game.input.touchDir);
  check(dir.x === 1 && dir.y === 0, `joystick right -> forward (${JSON.stringify(dir)})`);
  await wait(700);
  await shot('t-4-joystick.png');
  // second finger taps jab while the first keeps steering
  await idle();
  const t0 = await thrown();
  const [jx, jy] = await btn('jab');
  await touch('touchStart', [[240, 252, 1], [jx, jy, 2]]);
  await wait(60);
  await touch('touchMove', [[240, 252, 1]]);
  await wait(400);
  check(await thrown() === t0 + 1, 'jab tapped with a second finger while steering');
  const gap1 = await p.evaluate(() => { const f = window.__game.state.f; return Math.hypot(f[0].x - f[1].x, f[0].z - f[1].z); });
  check(gap1 < gap0 - 0.2, `walked forward (gap ${gap0.toFixed(2)} -> ${gap1.toFixed(2)})`);
  await touch('touchEnd', []);
  await wait(100);
  check(await p.evaluate(() => window.__game.input.touchDir.x === 0 && window.__game.input.touchBits === 0), 'everything released after lifting the fingers');

  // slide one finger jab -> cross -> mid kick: three strikes
  await idle();
  const t1 = await thrown();
  const [cx, cy] = await btn('cross');
  const [hx, hy] = await btn('kick');
  await touch('touchStart', [[jx, jy, 3]]);
  await wait(380);
  for (let i = 1; i <= 5; i++) await touch('touchMove', [[jx + (cx - jx) * i / 5, jy + (cy - jy) * i / 5, 3]]);
  await wait(420);
  for (let i = 1; i <= 5; i++) await touch('touchMove', [[cx + (hx - cx) * i / 5, cy + (hy - cy) * i / 5, 3]]);
  await wait(500);
  await touch('touchEnd', []);
  await wait(300);
  check(await thrown() === t1 + 3, `slide jab -> cross -> mid kick threw 3 strikes (${(await thrown()) - t1})`);

  // a touch between two buttons goes to the nearer one
  await idle();
  const t2 = await thrown();
  await touch('touchStart', [[Math.round((jx + cx) / 2) + 6, Math.round((jy + cy) / 2), 4]]);
  await wait(50);
  await touch('touchEnd', []);
  await wait(400);
  check(await thrown() === t2 + 1, 'touch in the gap between jab and cross still throws');

  // special ring follows the meter
  await p.evaluate(() => { window.__game.state.f[window.__game.local].spec = 100; });
  await wait(200);
  check(await p.evaluate(() => window.__game.touch.btnEls.spec.classList.contains('ready')), 'special button lights up when the meter is full');
  await shot('t-5-special-ready.png');

  // pause
  await p.tap('.touch .pz');
  await wait(300);
  check(await p.evaluate(() => window.__game.paused), 'pause button pauses');

  // layout editor from the pause menu
  await p.tap('#pause [data-act=settings]');
  await wait(300);
  await shot('t-6-settings.png');
  await p.tap('#optLayout');
  await wait(300);
  check(await p.evaluate(() => window.__game.touch.editing), 'editor open');
  const [bx, by] = await btn('block');
  await touch('touchStart', [[bx, by, 5]]);
  for (let i = 1; i <= 6; i++) await touch('touchMove', [[bx - 40 * i, by - 8 * i, 5]]);
  await touch('touchEnd', []);
  await wait(200);
  const [nbx, nby] = await btn('block');
  check(Math.abs(nbx - (bx - 240)) < 3 && Math.abs(nby - (by - 48)) < 3, `block dragged to a new place (${bx},${by} -> ${nbx},${nby})`);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('ic_touch')));
  check(saved && saved.pos && saved.pos.block, 'new place saved');
  await p.evaluate(() => { const i = document.querySelector('.tedit input[data-k=size]'); i.value = 1.2; i.dispatchEvent(new Event('input')); });
  await wait(200);
  await shot('t-7-editor.png');
  await p.tap('.tedit [data-e=done]');
  await wait(300);
  check(await p.evaluate(() => !document.querySelector('#settings').classList.contains('hidden') && !window.__game.touch.editing), 'editor closed back to settings');
  // left hand: the arc mirrors to the left edge
  await p.tap('#optHand [data-v=true]');
  await wait(200);
  const [mx] = await btn('cross');
  const W = await p.evaluate(() => innerWidth);
  check(mx < W / 2, `left-hand layout puts the buttons on the left (cross x=${mx})`);
  await p.tap('[data-back]:visible');
  await wait(200);
  await p.tap('#pause [data-act=resume]');
  await wait(400);
  await shot('t-8-lefthand.png');
  // reset back to defaults for the next screenshots
  await p.evaluate(() => { localStorage.removeItem('ic_touch'); });

  // rotate prompt in portrait, and the local fight pauses itself
  await p.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await wait(300);
  const vp = p.viewportSize();
  await p.setViewportSize({width: vp.height, height: vp.width});
  await wait(600);
  check(await p.evaluate(() => getComputedStyle(document.querySelector('#rotate')).display === 'flex'), 'rotate prompt shown in portrait');
  check(await p.evaluate(() => window.__game.paused), 'fight paused while upright');
  await shot('t-9-portrait.png');
  await p.setViewportSize(vp);
  await wait(400);
  check(await p.evaluate(() => getComputedStyle(document.querySelector('#rotate')).display === 'none'), 'rotate prompt gone in landscape');

  check(errors.length === 0, `no page errors (${errors.length})`);
  console.log(fails ? `${fails} FAILED` : 'ALL OK');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
