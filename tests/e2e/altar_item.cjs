// altar close-up on several screen sizes and option counts: the floating panel must not cover the item on the altar
const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
const cases = [[1440, 900, 3], [1024, 640, 5], [800, 600, 3], [800, 600, 4], [700, 500, 3], [640, 360, 3], [568, 320, 3]];
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const errs = [];
  for (const [w, h, n] of cases) {
    const p = await b.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1});
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(2000);
    await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1200);
    await p.evaluate(n => { room.onPlace(game.floor[0].id); game.altar.slots = n; for (let i = 0; i < 40 && Object.keys(game.altar.opts).length < n; i++) { game.altar.p = 0; game.enchant(); } dispatchEvent(new Event('room-sel')); __d.hero.position.set(0, __d.hero.position.y, 1.6); }, n);
    await p.waitForTimeout(300);
    await p.keyboard.press('Space'); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => {
      const it = __d.item, v = document.getElementById('view').getBoundingClientRect(), g = document.getElementById('gItem').getBoundingClientRect();
      const y = yy => { const q = it.position.clone(); q.y = yy; q.project(__d.camera); return v.top + (1 - q.y) / 2 * v.height; };
      const x = k => { const q = it.position.clone(); q.x += k * it.scale.x / 2; q.project(__d.camera); return v.left + (q.x + 1) / 2 * v.width; };
      const bot = it.position.y - it.scale.y * it.center.y;   // sprite bottom (world), then its top
      return {view: Math.round(v.height), itemTop: Math.round(y(bot + it.scale.y)), itemBot: Math.round(y(bot)), panelTop: Math.round(Math.min(v.bottom, ...[...document.getElementById('gItem').children].filter(e => { const r = e.getBoundingClientRect(); return e.offsetParent && r.height && r.right > x(-1) && r.left < x(1); }).map(e => e.getBoundingClientRect().top))),   // the highest of the altar's boxes that stand in the item's own columns (wide screens set some left and right of it)
         scroll: document.getElementById('gItem').scrollHeight > document.getElementById('gItem').clientHeight + 1};
    });
    // the bottom third of the item may tuck behind the panel's first row (it stands on the slab, which the panel sits under)
    const clear = r.panelTop >= r.itemBot - (r.itemBot - r.itemTop) / 3;
    console.log(`${w}x${h} opts ${n}: item ${r.itemTop}-${r.itemBot} panel top ${r.panelTop} view h ${r.view} -> ${clear ? 'clear' : 'COVERED'}${r.scroll ? ' SCROLL' : ''}`);
    await p.screenshot({path: `${SP}altar_item_${w}x${h}_${n}.png`});
    await p.close();
  }
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
