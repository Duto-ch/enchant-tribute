// consumable slots: 3 (more only from the 시약 주머니 revelation); a 4th kind waits in the 시약 탁자's drawer, unusable until slotted there.
// Rules first (no browser), then the 시약 탁자 close-up's slot / unslot buttons.
const {chromium} = require('playwright');
(async () => {
  const {Game} = await import('../../game/rules.js');
  const g = new Game(3); g.phase = 'play'; g.altar = g.newItem();
  for (const c of ['축복 주문서', '망각의 가루', '보호 두루마리', '정화']) g.gainCons(c);
  console.log('belt', g.belt.length, 'drawer has 정화', !g.belt.includes('정화'), 'use from drawer', g.canUse('정화'));
  console.log('slot when full', g.slotCons('정화'), '| unslot then slot', g.unslotCons('망각의 가루'), g.slotCons('정화'), g.belt.join());
  g.altar.p = .5; g.use('정화'); console.log('spent last frees the slot', g.belt.length, !('정화' in g.cons));
  g.rev['시약 주머니'] = 1; console.log('revelation cap', g.consCap());
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(1500); await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(500);
  await p.evaluate(() => { for (const c of ['축복 주문서', '망각의 가루', '보호 두루마리', '정화']) game.addCons(c); room.open('bench'); });
  await p.waitForTimeout(1500);
  const ui = () => p.evaluate(() => ({slots: document.querySelectorAll('#gConsS .slot img').length, belt: [...document.querySelectorAll('#pStation .inv.belt .cell')].map(c => c.dataset.c || '-').join(), drawer: [...document.querySelectorAll('#pStation .inv:not(.belt) .cell[data-c]')].map(c => c.dataset.c).join()}));
  console.log('bench full', JSON.stringify(await ui()));
  const drag = async (from, to) => { const a = await p.locator(from).boundingBox(), z = await p.locator(to).boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(z.x + 10, z.y + 10, {steps: 5}); await p.mouse.up(); await p.waitForTimeout(300); };
  await drag('#pStation .cell[data-c="정화"]', '#pStation .inv.belt .cell[data-i="1"]');   // drawer -> occupied slot: swaps
  console.log('drop on slot 2', JSON.stringify(await ui()));
  await drag('#pStation .inv.belt .cell[data-i="0"]', '#pStation .inv:not(.belt) .cell:last-child');   // slot -> drawer
  console.log('back to drawer', JSON.stringify(await ui()));
  await drag('#pStation .inv.belt .cell[data-i="0"]', '#pStation .inv.belt .cell[data-i="1"]');   // reorder inside the slot row
  console.log('reorder', JSON.stringify(await ui()));
  await p.mouse.move(0, 0); const c = await p.locator('#pStation .cell[data-c="축복 주문서"]').boundingBox(); await p.mouse.move(c.x + 20, c.y + 20); await p.mouse.move(c.x + 24, c.y + 24); await p.waitForTimeout(200);
  console.log('tooltip', await p.evaluate(() => !document.getElementById('tip').hidden && document.getElementById('tip').textContent.split('\n')[0]));
  await p.screenshot({path: __dirname + '/out/cons_bench.png'});
  console.log('ERRORS:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})();
