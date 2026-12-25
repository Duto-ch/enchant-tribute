const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
const sizes = (process.argv[2] || '541x686,1440x900,390x844,800x600,1024x640,360x640,700x500').split(',').map(s => s.split('x').map(Number));
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  for (const [w, h] of sizes) {
    const p = await b.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1, hasTouch: w < 500});
    const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(2500);
    await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1500);
    await p.evaluate(() => { room.onPlace(game.floor[0].id); __d.hero.position.set(0, __d.hero.position.y, 1.6); });
    await p.waitForTimeout(300);
    await p.keyboard.press('Space'); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => {
      const box = id => { const e = document.getElementById(id); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
      const o = {cls: document.getElementById('view').className, gItem: box('gItem'), gCons: box('gCons'), act: box('act'), hint: box('hint'), top: box('top')};
      const ov = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
      o.overlap = ['gCons', 'act', 'hint', 'top'].filter(k => ov(o.gItem, o[k]));
      const gi = document.getElementById('gItem'); o.scroll = gi.scrollHeight > gi.clientHeight + 1;
      return o;
    });
    console.log(`${w}x${h}`, JSON.stringify(r), errs.join(' ') || '');
    await p.screenshot({path: SP + `altarui_${w}x${h}.png`});
    await p.close();
  }
  await b.close();
})();
