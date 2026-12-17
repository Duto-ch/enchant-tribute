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
  await p.waitForTimeout(1500); await p.click('[data-a=begin]'); await p.waitForTimeout(500);
  await p.evaluate(() => { for (const c of ['축복 주문서', '망각의 가루', '보호 두루마리', '정화']) game.addCons(c); room.open('bench'); });
  await p.waitForTimeout(1500);
  const ui = () => p.evaluate(() => ({slots: document.querySelectorAll('#gConsS .slot img').length, unslot: document.querySelectorAll('#pStation [data-a=unslot]').length, slot: [...document.querySelectorAll('#pStation [data-a=slot]')].map(b => b.disabled)}));
  console.log('bench full', JSON.stringify(await ui()));
  await p.click('#pStation [data-a=unslot]'); await p.waitForTimeout(300);
  await p.click('#pStation [data-a=slot][data-c="정화"]'); await p.waitForTimeout(300);
  console.log('after swap', JSON.stringify(await ui()), await p.evaluate(() => game.belt.includes('정화')));
  await p.screenshot({path: __dirname + '/out/cons_bench.png'});
  console.log('ERRORS:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})();
