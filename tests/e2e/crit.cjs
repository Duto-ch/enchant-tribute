// 대성공: 3% to start (ENCH.critStart), +1%p per success that misses (an item's first enchant always succeeds and rolls no 대성공); on a hit, a window (ENCH.critMs) in which every option granted gets its band's top value; then back to the start
const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000}); await p.waitForTimeout(2000);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1200);
  await p.evaluate(() => { room.onPlace(game.floor[0].id); dispatchEvent(new Event('room-sel')); __d.hero.position.set(0, __d.hero.position.y, 1.6); game.successRate = () => 1; });
  await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(2500);
  const badge = () => p.evaluate(() => [...document.querySelectorAll('#pRate>span')].map(e => e.className + ' ' + e.textContent).join(' | ') + ` (chance ${+(game.critP * 100).toFixed(1)}%)`);
  console.log('start:', await badge());
  const fix = x => p.evaluate(x => { const r = game.R0 ||= game.R; game.R = Object.assign(() => x, {uni: r.uni, pick: r.pick, wpick: r.wpick}); }, x);   // every roll = x (success rate is 1)
  const tops = () => p.evaluate(async () => { const {rollPos} = await import('./rules.js'), it = game.altar; return Object.keys(it.opts).map(o => rollPos(it, o).toFixed(2)).join(','); });
  await fix(.5);   // mid: above the 2% chance, values land mid-band
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { game.altar.p = 0; }); await p.click('[data-a=enchant] >> visible=true'); await p.waitForTimeout(700); }
  console.log('after 2 plain successes:', await badge());
  await p.evaluate(() => { game.critP = 1; game.altar.p = 0; }); await fix(.5);
  await p.click('[data-a=enchant] >> visible=true'); await p.waitForTimeout(500);
  console.log('hit:', JSON.stringify(await p.evaluate(() => ({on: game.crit(), log: game.log.at(-1), cls: document.getElementById('pRate').className}))), (await badge()).replace(/[\d.]+초/, 'N초').replace(/[\d.]+%/g, 'N%'), 'values:', await tops());
  await p.evaluate(() => { game.critUntil = game.clock() + 60000; });   // the screenshot can outlast 5 s in software GL
  const rr = await p.evaluate(() => { const r = document.getElementById('pRate').getBoundingClientRect(); return [r.left, r.top, r.width]; });
  await p.screenshot({path: SP + 'crit.png', clip: {x: rr[0] - 30, y: rr[1] - 40, width: rr[2] + 60, height: 300}});
  console.log('in window, success rate 0, destruction 100%:', await p.evaluate(() => { game.successRate = () => 0; game.altar.p = 1; return game.enchant(); }), await badge());
  await p.evaluate(() => { game.successRate = () => 1; });
  const got = [];
  for (let i = 0; i < 3; i++) {
    const before = await p.evaluate(() => ({...game.altar.opts, ...Object.fromEntries(Object.entries(game.altar.roll).map(([o, r]) => ['r:' + o, r]))}));
    await p.evaluate(() => { game.altar.p = 0; }); await p.click('[data-a=enchant] >> visible=true'); await p.waitForTimeout(300);
    got.push(await p.evaluate(async b => { const {rollPos} = await import('./rules.js'), it = game.altar, o = Object.keys(it.opts).find(k => it.opts[k] !== b[k] || it.roll[k] !== b['r:' + k]); return o ? rollPos(it, o).toFixed(2) : game.log.at(-1).endsWith('(최고 수치)') ? 'same' : 'plain'; }, before));
  }
  console.log('in window, granted options (1 = top):', got.join(','));
  await p.evaluate(() => { game.critUntil = game.clock() - 1; }); await p.waitForTimeout(400);
  console.log('after window:', JSON.stringify(await p.evaluate(() => ({on: game.crit(), p: game.critP, cls: document.getElementById('pRate').className}))), await badge());
  const btn = () => p.evaluate(() => { const r = document.querySelector('#gItem [data-a=enchant]').getBoundingClientRect(); return [r.x, r.y]; }), b0 = await btn();
  await p.evaluate(() => room.critFx(1500)); let far = 0; for (let i = 0; i < 12; i++) { const c = await btn(); far = Math.max(far, Math.abs(c[0] - b0[0]), Math.abs(c[1] - b0[1])); await p.waitForTimeout(60); }
  const went = await p.evaluate(() => document.getElementById('view').classList.contains('critgo')); await p.waitForTimeout(2500);
  console.log('crit show: ran', went, '| button within 2 px', far > 0 && far <= 2.01, '| over', await p.evaluate(() => !document.getElementById('view').classList.contains('critgo')));
  console.log('price 9,870 to 10,200 stays between:', await p.evaluate(async () => {
    let v = 9870, bad = ''; const real = game.value, set = x => { v = x; dispatchEvent(new Event('room-sel')); }, wait = ms => new Promise(r => setTimeout(r, ms)); game.value = () => v; set(9870); await wait(1500); set(10200);
    for (const t = performance.now(); performance.now() - t < 1500; await new Promise(requestAnimationFrame)) { const s = document.querySelector('#pAVal b').textContent, n = parseFloat(s.replace(/,/g, '')); if (n < 9870 || n > 10200) bad ||= s; }
    game.value = real; return bad || document.querySelector('#pAVal b').textContent; }));
  // phone: mashing 부여 through a 대성공 (options wrap, the camera punches in) must not move the button from under the finger
  const q = await b.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true}); q.on('pageerror', e => console.log('PAGEERR ' + e.message));
  await q.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle'}); await (await q.waitForSelector('[data-a=begin]')).evaluate(e => e.click()); await q.evaluate(() => document.querySelector('[data-a=mode]').click()); await q.waitForTimeout(400);
  await q.evaluate(() => { room.onPlace(game.floor[0].id); dispatchEvent(new Event('room-sel')); __d.hero.position.set(0, __d.hero.position.y, 1.6); }); await q.waitForTimeout(300); await q.keyboard.press('Space'); await q.waitForTimeout(2000);
  const o = await q.evaluate(() => {
    const at = () => { const r = document.querySelector('#gItem [data-a=enchant]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, o = at(), go = game.enchant.bind(game);
    game.successRate = () => 1; window.N = window.far = 0; game.enchant = () => { N++; game.altar.p = 0; return go(); };
    const f = () => { const c = at(); far = Math.max(far, Math.abs(c[0] - o[0]), Math.abs(c[1] - o[1])); requestAnimationFrame(f); }; f();
    game.critUntil = game.clock() + 15000; room.critFx(15000); return o;   // outlasts the ten taps, which can take over 6 s on a slow machine
  });
  for (let i = 0; i < 10; i++) { await q.touchscreen.tap(...o); await q.waitForTimeout(330); }
  console.log('phone mash:', await q.evaluate(() => `${N}/10 taps enchanted | button within 3 px ${far <= 3}`), '| foil', await q.evaluate(() => getComputedStyle(document.querySelector('#gItem [data-a=enchant]'), '::after').animationName), '| word', await q.locator('#critWord').count());
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
