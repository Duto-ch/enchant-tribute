const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(2500);
  await p.evaluate(() => localStorage.removeItem('tutSeen'));   // a first run: it has the tutorial, the run after it has none
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); console.log('first run tutorial:', await p.waitForSelector('#pGuide:not([hidden])').then(() => true)); await p.waitForTimeout(2000);
  const at = (x, z) => p.evaluate(([x, z]) => { __d.hero.position.x = x; __d.hero.position.z = z; }, [x, z]);
  await p.evaluate(() => { game.floor = []; game.altar = null; dispatchEvent(new Event('room-sel')); });
  await at(0, -3.9); await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(1200);
  console.log('close before:', await p.evaluate(() => room.state.close));
  await p.evaluate(() => { let id = 900; for (const type in rules.TYPES) { const o = Object.keys(rules.TYPES[type][1])[0]; game.made.set(++id, {id, type, opts: {[o]: 5}, slots: 3, special: null, p: 0, n: 1, q: 1, roll: {[o]: 3}}); } });   // one enchanted item of each kind for the credits
  const t0 = Date.now();
  await p.click('#pStation [data-a=confirm]');
  for (const ms of [300, 1300, 2000, 2600, 3200, 4000, 5800, 8000]) {
    await p.waitForTimeout(ms - (Date.now() - t0));
    const s = await p.evaluate(() => ({close: room.state.close, dead: !!__d.dead, hero: __d.hero.visible, cy: +__d.cy.toFixed(2), pool: __d.pool.visible ? +__d.pool.scale.x.toFixed(2) : 0, over: !document.getElementById('over').hidden, modal: !document.getElementById('pModal').hidden}));
    console.log(String(ms).padStart(5), JSON.stringify(s));
    await p.screenshot({path: SP + `death_${ms}.png`});
  }
  await p.waitForSelector('#roll', {timeout: 10000});
  console.log('credits:', JSON.stringify(await p.evaluate(() => { const l = [...document.querySelectorAll('#roll p')]; return {lines: l.length, named: l.every(e => e.querySelector('.iname')?.textContent), broken: l.some(e => /[{}]|undefined/.test(e.textContent)), modal: !document.getElementById('pModal').hidden}; })));
  await p.click('#roll', {position: {x: 200, y: 200}}); console.log('credits skipped by a click:', await p.$('#roll') === null);
  console.log('modal shown:', await p.waitForSelector('#pModal:not([hidden])', {timeout: 10000}).then(() => true, () => false));   // waits: the samples above are timing-dependent on a slow machine
  await p.click('[data-a=again]'); await p.click('[data-a=mode]'); await p.waitForTimeout(600);
  console.log('after again:', JSON.stringify(await p.evaluate(() => ({dead: !!__d.dead, pool: __d.pool.visible, phase: game.phase, stage: game.stage, title: document.getElementById('view').classList.contains('intro'), tutorial: !document.getElementById('pGuide').hidden}))));
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
