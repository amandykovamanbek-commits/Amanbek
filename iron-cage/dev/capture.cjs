// Captures the website's pictures from the running game: fight scenes, fighter portraits,
// a knockout replay and the phone controls. usage: node dev/capture.cjs <game url> <outdir> [hero|wide|portraits|ko|phone ...]
const {chromium, devices} = require('playwright');
const path = require('path');
const fs = require('fs');

const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const HIDE = '#hud,#banner,.pops,#toast,#fps,#replay{display:none!important}';

async function open(b, url, ctxOpts, quality) {
  const ctx = await b.newContext(ctxOpts);
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.addInitScript(q => {
    localStorage.setItem('ic_quality', String(q)); localStorage.setItem('ic_voice', '0'); localStorage.setItem('ic_music', '0'); localStorage.setItem('ic_ai', '1');
  }, quality);
  await p.goto(url);
  await p.waitForFunction(() => window.__ready === true, null, {timeout: 240000});
  await p.evaluate(() => { window.__game.lowFps = -1e9; });
  return p;
}

// local fight between two fighters, the computer opponent standing still in guard
async function standoff(p, a, b) {
  await p.evaluate(([a, b]) => {
    const g = window.__game;
    g.hideAll();
    g.opts.p0 = a; g.opts.p1 = b;
    g.startLocal();
    g.ai.think = () => 0;
    g.lowFps = -1e9;
  }, [a, b]);
  await p.waitForFunction(() => window.__game.state.m.phase === 1, null, {timeout: 120000});
  await p.evaluate(() => { const s = window.__game.state; s.f[0].x = -0.9; s.f[1].x = 0.9; s.f[0].z = s.f[1].z = 0; });
  await p.waitForTimeout(2500);
}

(async () => {
  const [url, outdir, ...what] = process.argv.slice(2);
  const want = k => !what.length || what.includes(k);
  fs.mkdirSync(outdir, {recursive: true});
  const b = await chromium.launch({args: ARGS});

  if (want('hero')) {
    // AI vs AI behind the menu, menu hidden: a run of frames to pick from
    const p = await open(b, url, {viewport: {width: 1600, height: 900}, deviceScaleFactor: 1}, 3);
    await p.addStyleTag({content: HIDE});
    await p.evaluate(() => window.__game.hideAll());
    for (let i = 0; i < 18; i++) {
      await p.waitForTimeout(1400);
      await p.screenshot({path: path.join(outdir, `hero-${String(i).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 92});
    }
    console.log('hero frames done');
    await p.context().close();
  }

  if (want('wide')) {
    // the site's hero: AI vs AI in the cage, the picture shifted right to leave the left third for the headline
    const p = await open(b, url, {viewport: {width: 1920, height: 1080}, deviceScaleFactor: 1}, 3);
    await p.addStyleTag({content: HIDE});
    await p.evaluate(() => {
      const g = window.__game, W = innerWidth, H = innerHeight;
      g.hideAll();
      g.R.camera.setViewOffset(W, H, -Math.round(W * 0.17), 0, W, H);
    });
    for (let i = 0; i < 28; i++) {
      await p.waitForTimeout(1100);
      await p.screenshot({path: path.join(outdir, `wide-${String(i).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 92});
    }
    console.log('wide frames done');
    await p.context().close();
  }

  if (want('portraits')) {
    const p = await open(b, url, {viewport: {width: 720, height: 900}, deviceScaleFactor: 1}, 3);
    await p.addStyleTag({content: HIDE});
    for (const [a, c] of [[0, 1], [2, 3], [4, 5], [6, 7]]) {
      await standoff(p, a, c);
      for (const who of [0, 1]) {
        await p.evaluate(who => {
          const g = window.__game, V = g.R.camera.position.constructor;
          const head = new V();
          g.cd.update = function () {
            g.views[who].boneWorld('head', head);
            const f = g.state.f[who], o = g.state.f[1 - who];
            let ux = o.x - f.x, uz = o.z - f.z; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
            const ang = who ? -0.55 : 0.55;  // three-quarter view from the open side
            const cx = ux * Math.cos(ang) - uz * Math.sin(ang), cz = ux * Math.sin(ang) + uz * Math.cos(ang);
            this.cam.position.set(head.x + cx * 1.9, head.y + 0.05, head.z + cz * 1.9);
            this.cam.lookAt(head.x, head.y - 0.2, head.z);
            this.cam.fov = 30; this.cam.updateProjectionMatrix();
          };
        }, who);
        await p.waitForTimeout(1500);
        const ri = await p.evaluate(who => window.__game.state.f[who].ri, who);
        await p.screenshot({path: path.join(outdir, `portrait-${ri}.jpg`), type: 'jpeg', quality: 92});
      }
      await p.evaluate(() => { const g = window.__game; delete g.cd.update; g.quitToMenu(); });
      await p.waitForTimeout(500);
    }
    console.log('portraits done');
    await p.context().close();
  }

  if (want('ko')) {
    const p = await open(b, url, {viewport: {width: 1600, height: 900}, deviceScaleFactor: 1}, 3);
    await p.addStyleTag({content: '#hud,#toast,#fps{display:none!important}'});
    await standoff(p, 0, 4);
    await p.evaluate(() => { const s = window.__game.state; s.f[1].hpH = 0.3; s.f[0].x = -0.45; s.f[1].x = 0.45; });
    for (let i = 0; i < 40; i++) {
      if (await p.evaluate(() => window.__game.state.m.phase === 4)) break;
      await p.keyboard.down(i % 2 ? 'KeyK' : 'KeyO'); await p.waitForTimeout(60); await p.keyboard.up(i % 2 ? 'KeyK' : 'KeyO');
      await p.waitForTimeout(300);
      await p.evaluate(() => { const s = window.__game.state; if (s.m.phase === 1) s.f[1].hpH = Math.min(s.f[1].hpH, 0.3); });
    }
    await p.waitForFunction(() => document.querySelector('#letterbox').classList.contains('on'), null, {timeout: 60000}).catch(() => console.log('no replay'));
    for (let i = 0; i < 8; i++) {
      await p.waitForTimeout(900);
      await p.screenshot({path: path.join(outdir, `ko-${i}.jpg`), type: 'jpeg', quality: 92});
    }
    console.log('ko frames done');
    await p.context().close();
  }

  if (want('phone')) {
    const p = await open(b, url, {...devices['Pixel 7 landscape'], deviceScaleFactor: 2}, 3);
    await p.tap('[data-act=cpu]');
    await p.tap('#selGo');
    await p.waitForFunction(() => window.__game.state.m.phase === 1, null, {timeout: 120000});
    await p.evaluate(() => { const g = window.__game; g.ai.think = () => 0; g.lowFps = -1e9; const s = g.state; s.f[g.local].spec = 100; s.f[0].x = -0.75; s.f[1].x = 0.75; s.f[0].z = s.f[1].z = 0; });
    await p.waitForTimeout(3500);
    const cdp = await p.context().newCDPSession(p);
    const [jx, jy] = await p.evaluate(() => { const b = window.__game.touch.btn.find(x => x.id === 'cross'); return [b.cx, b.cy]; });
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: 170, y: 250, id: 1}, {x: jx, y: jy, id: 2}]});
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: 205, y: 238, id: 1}, {x: jx, y: jy, id: 2}]});
    await p.waitForTimeout(250);
    await p.screenshot({path: path.join(outdir, 'phone.jpg'), type: 'jpeg', quality: 90});
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    console.log('phone done');
    await p.context().close();
  }
  await b.close();
})();
