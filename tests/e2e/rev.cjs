// stage 1 confirmed at the tribute window → revelation cards → picking one leaves the close-up by itself, stage 2 starts, its items are tossed out
const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(2500);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(2000);
  await p.evaluate(() => { game.floor = []; game.altar = null; game.target = 0; __d.hero.position.x = 0; __d.hero.position.z = -3.9; dispatchEvent(new Event('room-sel')); });
  await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(1200);
  await p.click('#pStation [data-a=confirm]'); await p.waitForSelector('#pModal:not([hidden]) [data-a=rev]', {timeout: 10000});
  console.log('rev shown:', JSON.stringify(await p.evaluate(() => ({close: room.state.close, phase: game.phase, stage: game.stage}))));
  await p.screenshot({path: SP + 'rev_cards.png'});
  await p.click('[data-a=rev] >> nth=0'); await p.waitForTimeout(1000);
  console.log('after pick:', JSON.stringify(await p.evaluate(() => ({close: room.state.close, phase: game.phase, stage: game.stage, floor: game.floor.length, modal: !document.getElementById('pModal').hidden}))));
  await p.waitForTimeout(500); await p.screenshot({path: SP + 'rev_throw.png'});
  await p.waitForTimeout(2500); await p.screenshot({path: SP + 'rev_landed.png'});
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
