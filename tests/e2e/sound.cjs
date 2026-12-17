// game/sfx.js: every sound plays without a page error once the first click wakes the audio, and the Esc menu's volume/mute settings survive a reload.
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(1500);
  await p.click('[data-a=begin]'); await p.waitForTimeout(300);
  const names = ['opt', 'crit', 'critBgm', 'click', 'open', 'close', 'step', 'pick', 'drop', 'place', 'toss', 'swing', 'ok', 'up', 'fail', 'saved', 'break', 'tribute', 'untribute', 'store', 'pass', 'forgiven', 'rumble', 'crash', 'blood', 'card', 'cardPick', 'buy', 'tick', 'win', 'squeak', 'scurry', 'drip', 'unknown'];
  console.log('played', await p.evaluate(async ns => { for (let t = 1; t <= 20; t++) { sfx('opt', {t, isNew: t % 2 === 0}); await new Promise(r => setTimeout(r, 50)); }   // every tier, past the T18 cap too
    for (const n of ns) { sfx(n); await new Promise(r => setTimeout(r, 30)); } return ns.length; }, names));
  await p.waitForFunction(() => window.sfx.amb, null, {timeout: 120000}); console.log('amb ready');   // the wind loop rendered offline and started
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.click('#mute'); await p.fill('#sfxVol', '30');
  await p.reload({waitUntil: 'networkidle'}); await p.waitForTimeout(1000);
  console.log('restored', await p.evaluate(() => [sfxVol.value, mute.getAttribute('aria-pressed')].join()));
  console.log('ERRORS:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})();
