// Puts the broadcast camera right behind a cage post to check that the post dissolves. usage: node dev/occlusion.cjs <url> <out.png>
const {chromium} = require('playwright');
(async () => {
  const [url, out] = process.argv.slice(2);
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1});
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.addInitScript(() => { localStorage.setItem('ic_quality', '1'); localStorage.setItem('ic_voice', '0'); });
  await p.goto(url);
  await p.waitForFunction(() => window.__ready === true, null, {timeout: 180000});
  await p.click('[data-act=cpu]');
  await p.click('#selGo');
  await p.waitForFunction(() => window.__game.state.m.phase === 1, null, {timeout: 120000});
  await p.evaluate(() => {
    const g = window.__game;
    // corner posts are the cylinders of radius 0.12 in the arena
    let post = null;
    g.scene.traverse(o => { if (!post && o.isMesh && o.geometry.type === 'CylinderGeometry' && Math.abs(o.geometry.parameters.radiusTop - 0.12) < 1e-6) post = o; });
    const px = post.position.x, pz = post.position.z, l = Math.hypot(px, pz);
    const ax = pz / l, az = -px / l; // camera looks from the post side
    g.paused = true;
    const [a, c] = g.state.f;
    a.x = -ax * 0.6; a.z = -az * 0.6; c.x = ax * 0.6; c.z = az * 0.6;
    a.fx = ax; a.fz = az; c.fx = -ax; c.fz = -az;
    g.prev[0].x = a.x; g.prev[0].z = a.z; g.prev[1].x = c.x; g.prev[1].z = c.z;
    window.__post = [px.toFixed(2), pz.toFixed(2)];
  });
  await p.waitForTimeout(6000);
  console.log('post at', await p.evaluate(() => window.__post), 'camera', await p.evaluate(() => { const c = window.__game.R.camera.position; return [c.x.toFixed(2), c.y.toFixed(2), c.z.toFixed(2)]; }));
  await p.screenshot({path: out});
  await b.close();
})();
