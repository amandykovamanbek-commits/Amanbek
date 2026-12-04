// Two-browser online test against a local PeerServer (see README: node dev/peer-server.cjs).
// usage: node dev/online.cjs <game url> <outdir>
const {chromium} = require('playwright');
const path = require('path');
(async () => {
  const [base, outdir] = process.argv.slice(2);
  const url = base + (base.includes('?') ? '&' : '?') + 'peerhost=127.0.0.1&peerport=9000&peerpath=/ic';
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection']});
  const mk = async (name) => {
    const ctx = await b.newContext({viewport: {width: 800, height: 450}, deviceScaleFactor: 1});
    const p = await ctx.newPage();
    p.on('console', m => { if (m.type() === 'error') console.log(`[${name} console]`, m.text()); });
    p.on('pageerror', e => console.log(`[${name} pageerror]`, e.message));
    await p.addInitScript(() => { localStorage.setItem('ic_quality', '0'); localStorage.setItem('ic_voice', '0'); localStorage.setItem('ic_music', '0'); });
    await p.goto(url);
    await p.waitForFunction(() => window.__ready === true, {timeout: 180000});
    return p;
  };
  const A = await mk('host'), B = await mk('guest');
  await A.click('[data-act=online]');
  await A.click('#onHost');
  await A.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.querySelector('#onCodeShow').textContent), {timeout: 30000});
  const code = await A.textContent('#onCodeShow');
  console.log('room code', code);
  await A.screenshot({path: path.join(outdir, 'on-1-host.png')});
  await B.click('[data-act=online]');
  await B.fill('#onCode', code);
  await B.click('#onJoin');
  await Promise.all([A, B].map(p => p.waitForFunction(() => !document.querySelector('#select').classList.contains('hidden'), {timeout: 40000})));
  console.log('both in fighter select');
  await A.click('#grid .card:nth-child(3)');
  await B.click('#grid .card:nth-child(6)');
  await A.waitForTimeout(600);
  await B.screenshot({path: path.join(outdir, 'on-2-select-guest.png')});
  await A.click('#selGo');
  await B.click('#selGo');
  await Promise.all([A, B].map(p => p.waitForFunction(() => window.__game.mode === 'online' && window.__game.state.m.phase === 1, {timeout: 120000})));
  console.log('fight started on both');
  const t0 = Date.now();
  const hit = async (p, keys) => { for (const k of keys) { await p.keyboard.down(k); await p.waitForTimeout(40); await p.keyboard.up(k); await p.waitForTimeout(120); } };
  await A.keyboard.down('KeyD'); await B.keyboard.down('KeyD');
  await A.waitForTimeout(900);
  await A.keyboard.up('KeyD'); await B.keyboard.up('KeyD');
  while (Date.now() - t0 < 25000) {
    await Promise.all([hit(A, ['KeyJ', 'KeyK', 'KeyL']), hit(B, ['KeyK', 'KeyO', 'KeyU'])]);
  }
  await A.screenshot({path: path.join(outdir, 'on-3-host-fight.png')});
  await B.screenshot({path: path.join(outdir, 'on-4-guest-fight.png')});
  const stat = p => p.evaluate(() => {
    const g = window.__game, rb = g.rb;
    const common = [...rb.checks.keys()].filter(k => rb.remoteChecks.has(k));
    return {local: rb.local, frame: rb.frame, remoteKnown: rb.remoteKnown, rollbacks: rb.rollbacks, maxRoll: rb.maxRoll, stalls: rb.stalls,
      checks: rb.checks.size, compared: common.length, mismatched: common.filter(k => rb.checks.get(k) !== rb.remoteChecks.get(k)).length,
      desync: rb.desync, rtt: Math.round(g.net.rtt), hp: g.state.f.map(f => [Math.round(f.hpH), f.thrown, f.landed])};
  });
  console.log('host ', JSON.stringify(await stat(A)));
  console.log('guest', JSON.stringify(await stat(B)));
  // the guest leaves: the host must be told and return to the menu
  await B.click('body'); await B.keyboard.press('Escape'); await B.waitForTimeout(300);
  await B.click('#pause [data-act=quit]');
  await A.waitForFunction(() => window.__game.mode === 'demo', {timeout: 15000}).then(() => console.log('host saw the guest leave: back in menu')).catch(() => console.log('host did NOT notice the guest leaving'));
  await b.close();
})();
