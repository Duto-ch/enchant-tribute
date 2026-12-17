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
  await p.fill('#mN', '300'); await p.click('#run');
  await p.waitForFunction(() => document.querySelector('#mOut table'), null, {timeout: 60000});
  console.log('sim rows', await p.locator('#mOut tr').count());
  await p.click('#copy'); console.log('copy', (await p.inputValue('#copyBox')).split('\n')[1]);
  await p.click('#reset'); console.log('reset', await G(() => document.getElementById('game').contentWindow.rules.ENCH.critStart));
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
