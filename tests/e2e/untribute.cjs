// a tributed item can be taken back out of the tribute pile (into the hands) until the tribute is confirmed
const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(2500);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(3000);
  const id = await p.evaluate(() => { const id = game.floor[0].id; game.tribute(id); __d.hero.position.x = 0; __d.hero.position.z = -3.9; dispatchEvent(new Event('room-sel')); return id; });
  await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(1200);
  console.log('tributed:', JSON.stringify(await p.evaluate(() => ({close: room.state.close, pile: game.pile.length, floor: game.floor.length, buttons: document.querySelectorAll('#pStation [data-a=untribute]:not([disabled])').length}))));
  await p.screenshot({path: SP + 'untribute_pile.png'});
  await p.click('#pStation [data-a=untribute]'); await p.waitForTimeout(600);
  console.log('taken back:', JSON.stringify(await p.evaluate(id => ({pile: game.pile.length, floor: game.floor.length, held: room.held() === id, again: document.querySelectorAll('#pStation [data-a=untribute]').length}), id)));
  await p.screenshot({path: SP + 'untribute_held.png'});
  await p.click('#pStation [data-a=tribute]'); await p.waitForTimeout(600);
  console.log('tributed again:', JSON.stringify(await p.evaluate(() => ({pile: game.pile.length, held: room.held()}))));
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
