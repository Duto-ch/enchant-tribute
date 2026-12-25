const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(1500);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]');
  const r = await p.evaluate(() => { const a = game.floor[0].id, b = game.floor[1].id; room.onPlace(a); room.onPlace(b); return {altar: game.altar.id === b, backOnFloor: game.floor.some(x => x.id === a), log: game.log.slice(-1)[0]}; });
  console.log(JSON.stringify(r));
  await p.waitForTimeout(3600);
  console.log('pLog', await p.$eval('#pLog', e => e.className));
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
