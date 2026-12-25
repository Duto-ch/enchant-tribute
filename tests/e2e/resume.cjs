// a run goes on after the tab is closed (hard mode, a changed item, G), a lost run does not, and a broken save is ignored
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']}), p = await b.newPage({viewport: {width: 1000, height: 600}}); p.setDefaultTimeout(15000);
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  const open = async () => { await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'load'}); await p.waitForSelector('[data-a=begin]'); return p.$$eval('#pModal button', xs => xs.map(x => x.dataset.a).join()); };
  const look = () => p.evaluate(() => JSON.stringify({stage: game.stage, hard: game.hard, red: __d.state.hard, phase: game.phase, G: game.G, trials: game.trials, floor: game.floor.map(x => [x.id, x.n, x.opts]), altar: game.altar?.opts, made: game.made.size}));
  console.log('first visit:', await open());
  await p.click('[data-a=begin]'); console.log('mode screen:', await p.evaluate(() => [getComputedStyle(document.getElementById('pModal')).backgroundColor, document.querySelectorAll('[data-a=mode]').length, document.getElementById('pModal').getBoundingClientRect().height === document.getElementById('gui').getBoundingClientRect().height].join(' ')));
  await p.click('[data-hard]'); await p.waitForTimeout(500);
  await p.evaluate(() => { game.G = 777; game.startStage(2); dispatchEvent(new Event('room-sel')); }); console.log('trial shown with the revelation:', await p.$$eval('#pModal .trials li', x => x.length)); await p.click('[data-a=skip]'); await p.waitForFunction(() => game.phase === 'play');
  await p.evaluate(() => { game.place(game.floor[0].id); game.enchant(); game.made.set(game.altar.id, game.altar); dispatchEvent(new Event('room-sel')); });
  const was = await look(); console.log('second visit:', await open()); await p.click('[data-a=resume]'); await p.waitForTimeout(400); const now = await look();
  console.log('same run:', was === now, was === now ? '' : was + ' / ' + now); console.log('trial in the top panel:', await p.$$eval('#gTrials:not([hidden]) li', x => x.length));
  await p.evaluate(() => { game.phase = 'over'; dispatchEvent(new Event('room-sel')); }); console.log('after a death:', await open());
  await p.evaluate(() => localStorage.setItem('run', '{"stage":3,"phase":"play"}')); console.log('broken save:', await open());
  await b.close();
})().catch(e => { console.error('PAGEERR', e.message); process.exit(1); });
