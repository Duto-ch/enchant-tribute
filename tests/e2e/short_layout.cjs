const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
const sizes = (process.argv[2] || '1440x900,1280x720,1024x640,800x600,700x500,640x360,568x320').split(',').map(s => s.split('x').map(Number));
const tag = process.argv[3] || 'short';
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  for (const [w, h] of sizes) {
    const p = await b.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1, hasTouch: h < 400});
    const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(2500);
    await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1500);
    await p.evaluate(() => { game.cons['축복 주문서'] = 1; game.belt.push('축복 주문서'); room.onPlace(game.floor[0].id); __d.hero.position.set(0, __d.hero.position.y, 1.6); });
    await p.waitForTimeout(300);
    await p.keyboard.press('Space'); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => {
      const v = document.getElementById('view'), g = document.getElementById('gItem'), a = document.getElementById('act');
      const R = e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
      const kids = [...g.children].filter(e => e.offsetParent).map(e => (e.id || e.className) + ':' + Math.round(e.getBoundingClientRect().height));
      return {cls: v.className, view: [v.clientWidth, v.clientHeight], viewTop: Math.round(v.getBoundingClientRect().top), gItem: R(g), client: g.clientHeight, scroll: g.scrollHeight, act: R(a), kids};
    });
    console.log(`${w}x${h}`, JSON.stringify(r), errs.join(' '));
    await p.screenshot({path: SP + `${tag}_${w}x${h}.png`});
    await p.close();
  }
  await b.close();
})();
