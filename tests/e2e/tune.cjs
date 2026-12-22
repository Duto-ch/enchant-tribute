// tune.html (the altar tuning page): the game loads in its frame, a changed number reaches the game's rules, forced results work, the simulation runs
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1600, height: 900}});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/tune.html', {waitUntil: 'networkidle', timeout: 90000});
  await p.waitForFunction(() => document.querySelector('#params .row') && document.getElementById('game').contentWindow.game?.altar, null, {timeout: 60000});
  const G = f => p.evaluate(f);
  console.log('rows', await p.locator('#params .row').count(), 'altar item', await G(() => !!document.getElementById('game').contentWindow.game.altar));
  await p.fill('#n0', '10'); await p.dispatchEvent('#n0', 'change');
  console.log('critStart in game', await G(() => document.getElementById('game').contentWindow.rules.ENCH.critStart));
  await p.selectOption('#force', 'crit'); await p.click('#enchant'); await p.waitForTimeout(500);
  console.log('forced crit', await G(() => document.getElementById('game').contentWindow.game.crit()), 'force', JSON.stringify(await p.inputValue('#force')));
  await p.selectOption('#force', 'die'); await p.click('#enchant'); await p.waitForTimeout(500);
  console.log('forced die', await G(() => !document.getElementById('game').contentWindow.game.altar));
  // option slots: a new item gets them, the item on the altar changes at once, out-of-range numbers are clamped, never fewer than its options
  const slots = async n => { await p.fill('#nSlot', n); await p.dispatchEvent('#nSlot', 'change'); return p.evaluate(() => document.getElementById('game').contentWindow.game.altar.slots); };
  await p.fill('#nSlot', '5'); await p.fill('#nOpt', '3'); await p.click('#newItem'); await p.waitForTimeout(500);
  console.log('slots: new item', await G(() => document.getElementById('game').contentWindow.game.altar.slots), '| 6 >', await slots('6'), '| 99 >', await slots('99'), '| 1 with 3 options >', await slots('1'));
  await p.fill('#nSlot', ''); await p.dispatchEvent('#nSlot', 'change');
  await p.fill('#mN', '300'); await p.click('#run');
  await p.waitForFunction(() => document.querySelector('#mOut table'), null, {timeout: 60000});
  console.log('sim rows', await p.locator('#mOut tr').count());
  await p.click('#copy'); console.log('copy', (await p.inputValue('#copyBox')).split('\n')[1]);
  await p.click('#reset'); console.log('reset', await G(() => document.getElementById('game').contentWindow.rules.ENCH.critStart));
  // phone: the panel starts hidden, its tab opens it, a push to the right hides it, an up-down drag does not
  const q = await b.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true}); q.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await q.goto('http://localhost:8765/tune.html', {waitUntil: 'networkidle', timeout: 90000}); const c = await q.context().newCDPSession(q);
  const st = async () => { await q.waitForTimeout(200); await q.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => 0)))); return q.evaluate(() => { const r = document.getElementById('side').getBoundingClientRect(), t = document.getElementById('tab').getBoundingClientRect(); return `${r.left >= innerWidth ? 'hidden' : r.right <= innerWidth + 1 ? 'open' : 'between'} tab ${t.left >= 0 && t.right <= innerWidth + 1 ? 'on screen' : 'LOST'}`; }); };
  const swipe = async (x0, y0, x1, y1) => { const T = (type, x, y) => c.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]}); await T('touchStart', x0, y0); for (let i = 1; i <= 6; i++) await T('touchMove', x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6); await T('touchEnd'); };
  const seen = [await st()]; await q.tap('#tab'); seen.push(await st()); await q.screenshot({path: __dirname + '/out/tune_phone_open.png'});
  await swipe(200, 600, 205, 300); seen.push(await st()); await swipe(120, 60, 330, 70); seen.push(await st()); await q.screenshot({path: __dirname + '/out/tune_phone_hidden.png'});
  await swipe(375, 345, 120, 350); seen.push(await st()); await q.tap('#tab'); seen.push(await st());
  console.log('phone panel:', seen.join(' > '), '| game width', await q.evaluate(() => document.getElementById('game').offsetWidth));
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
