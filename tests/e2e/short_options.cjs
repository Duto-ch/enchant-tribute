const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
const sizes = (process.argv[2] || '800x600,568x320,1440x900').split(',').map(s => s.split('x').map(Number));
const N = +(process.argv[3] || 5);
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  for (const [w, h] of sizes) {
    const p = await b.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1});
    const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(2500);
    await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1500);
    await p.evaluate(n => { game.cons['축복 주문서'] = 1; game.belt.push('축복 주문서'); room.onPlace(game.floor[0].id); game.altar.slots = n; for (let i = 0; i < 40 && Object.keys(game.altar.opts).length < n; i++) { game.altar.p = 0; game.enchant(); } __d.hero.position.set(0, __d.hero.position.y, 1.6); }, N);
    await p.waitForTimeout(300);
    await p.keyboard.press('Space'); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => { const g = document.getElementById('gItem'); return {opts: Object.keys(game.altar.opts).length, client: g.clientHeight, scroll: g.scrollHeight, top: Math.round(g.getBoundingClientRect().top), viewTop: Math.round(document.getElementById('view').getBoundingClientRect().top)}; });
    console.log(`${w}x${h}`, JSON.stringify(r), errs.join(' '));
    await p.screenshot({path: SP + `short5_${w}x${h}.png`});
    await p.close();
  }
  await b.close();
})();
