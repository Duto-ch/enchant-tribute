// enchant: an option reaching T4+ lights its slot border in the tier colour, by band (flash, a light running round 1-4 times, rainbow at T20)
const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000}); await p.waitForTimeout(2000);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1200);
  await p.evaluate(() => { room.onPlace(game.floor[0].id); for (let i = 0; i < 40 && !Object.keys(game.altar.opts).length; i++) { game.altar.p = 0; game.enchant(); } dispatchEvent(new Event('room-sel')); __d.hero.position.set(0, __d.hero.position.y, 1.6); });
  await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(2500);
  for (const t of [3, 5, 8, 11, 14, 18, 20]) {
    await p.evaluate(t => { const o = Object.keys(game.altar.opts)[0]; game.enchant = () => { game.altar.opts[o] = t; return 'success'; }; }, t);   // a sure success that lands this tier
    await p.click('[data-a=enchant] >> visible=true'); await p.waitForTimeout(250);
    console.log(`T${t}:`, JSON.stringify(await p.evaluate(() => { const b = document.querySelector('#gItem .gOpts li>button.tb'); return {border: b ? [...b.classList].find(c => /^tb\d$/.test(c)) : null, col: b?.style.getPropertyValue('--tc') || null, anim: b ? getComputedStyle(b, '::after').animationName : null}; })));
    if (t === 14 || t === 20) await p.screenshot({path: `${SP}tierfx_${t}.png`});
    await p.waitForTimeout(2200);
  }
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
