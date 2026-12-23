// enchant panel: the odds bar (success / fail / destruction) at the top, the price big over the option slots, the hint one line under 부여, and the camera holding still as options land
const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000}); await p.waitForTimeout(2000);
  await p.click('[data-a=begin]'); await p.waitForTimeout(1200);
  await p.evaluate(() => { room.onPlace(game.floor[0].id); game.altar.p = .1; dispatchEvent(new Event('room-sel')); __d.hero.position.set(0, __d.hero.position.y, 1.6); });
  await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(3000);
  const look = () => p.evaluate(() => { const q = s => document.querySelector(s), r = s => q(s).getBoundingClientRect(), v = view.getBoundingClientRect(), bar = r('#pRate'), btn = r('#gItem .gAct button'), note = r('#pANote p'), val = r('#pAVal .val'), opt = r('#gItem .gOpts li');
    return {cam: __d.camera.position.toArray().map(x => x.toFixed(3)).join(','), bar: [...q('#pRate').querySelectorAll('span')].map(s => s.className + ' ' + s.textContent).join(' | '),
      barTop: bar.top - v.top > 10 && bar.top - v.top < 45 && Math.abs(bar.left + bar.width / 2 - (v.left + v.width / 2)) < 2, val: q('#pAVal .val').textContent, valBeside: val.right <= opt.left, valBig: parseFloat(getComputedStyle(q('#pAVal .val')).fontSize) >= 22,
      noteBelow: note.top >= btn.bottom, noteOneLine: note.height < 24, sub: q('#gItem .gSub').innerText, count: /부여 \d+회|상한/.test(q('#gItem').innerText)}; });
  const a = await look(); console.log('open:', JSON.stringify(a));
  await p.evaluate(() => { game.successRate = () => 1; });
  for (let i = 1; i <= 3; i++) {
    await p.evaluate(() => { game.altar.p = 0; }); await p.click('[data-a=enchant] >> visible=true'); await p.waitForTimeout(1800);
    const c = await look(); console.log(`enchant ${i}: opts ${await p.evaluate(() => Object.keys(game.altar.opts).length)} camera ${c.cam === a.cam ? 'still' : 'moved ' + a.cam + ' -> ' + c.cam} bar ${c.bar}`);
  }
  await p.screenshot({path: SP + 'enchant_ui.png'});
  const made = () => p.evaluate(() => [...game.made.values()].length), kept = await made();   // the game-over credits name the items enchanted in this run, not the ones that broke
  await p.evaluate(() => { game.successRate = () => 0; game.altar.p = 1; game.critUntil = 0; }); await p.click('[data-a=enchant] >> visible=true'); await p.waitForTimeout(400);
  console.log('items for the credits:', kept, '-> after it broke:', await made(), 'altar empty:', await p.evaluate(() => !game.altar));
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
