// the jailer behind the sealed door (every stage, 3 consumables, one paid reroll) and the wandering ghost merchant (stage 3, 6, ..)
const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(2500);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1500);
  const go = async (x, z) => { if (await p.evaluate(() => room.state.close)) await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.evaluate(([x, z]) => { __d.hero.position.x = x; __d.hero.position.z = z; dispatchEvent(new Event('room-sel')); }, [x, z]); await p.waitForFunction(() => room.state.near, null, {timeout: 5000}).catch(() => {}); await p.keyboard.press('Space'); await p.waitForTimeout(1500); };
  await p.evaluate(() => { game.G = 1e6; });
  await go(3.9, -4.0);
  const st = () => p.evaluate(() => ({close: room.state.close, rows: document.querySelectorAll('#pStation [data-a=jbuy],#pStation [data-a=buy]').length, open: document.querySelectorAll('#pStation [data-a=jbuy]:not([disabled]),#pStation [data-a=buy]:not([disabled])').length, cons: Object.values(game.cons).reduce((a, n) => a + n, 0), G: game.G}));
  console.log('door:', JSON.stringify(await st()));
  await p.screenshot({path: SP + 'shops_door.png'});
  await p.click('#pStation [data-a=jbuy] >> nth=0'); await p.waitForTimeout(400);
  console.log('bought:', JSON.stringify(await st()));
  const before = await p.evaluate(() => game.jail.map(c => c.x).join());
  await p.click('#pStation [data-a=jreroll]'); await p.waitForTimeout(400);
  console.log('reroll:', JSON.stringify({...await st(), left: await p.evaluate(() => game.jailRerolls), again: await p.evaluate(() => document.querySelector('#pStation [data-a=jreroll]').disabled)}));
  const ghost = async () => {   // Space opens the nearest station, and she may stand right before another one: then say where, and walk up to her again
    for (let i = 0; i < 4; i++) {
      const [x, z] = await p.evaluate(() => __d.CU.ghost.near); await go(x, z + .1);
      const at = await p.evaluate(() => ({open: room.state.close, hero: [__d.hero.position.x, __d.hero.position.z], ghost: __d.CU.ghost.near}));
      if (at.open === 'ghost') return; console.log('not her:', JSON.stringify(at)); await p.waitForTimeout(3000);
    }
  };
  const clear = () => p.evaluate(() => { const [x, z] = __d.CU.ghost.near, [gx] = __d.scr(x, 1.25, z), r = document.querySelector('#pStation').getBoundingClientRect(), v = view.getBoundingClientRect(), [, gy] = __d.scr(x, 2.07, z); return gy > v.top && gy < r.top && Math.abs(gx - (v.left + v.width / 2)) < v.width * .1; });   // she stands centred, her head above the panel
  console.log('ghost stage 1:', await p.evaluate(() => !!game.slots));   // no merchant until stage 3
  await p.evaluate(() => { game.startStage(3); game.chooseRev(null); game.G = 1e9; dispatchEvent(new Event('room-sel')); }); await p.waitForTimeout(800);   // the new stage's log and throws settle first
  await ghost();
  console.log('ghost stage 3:', JSON.stringify({...await st(), clear: await clear(), kinds: await p.evaluate(() => game.slots.map(c => c.kind).filter(k => k === '소모품').length)}));
  await p.screenshot({path: SP + 'shops_ghost.png'});
  const n0 = await p.evaluate(() => game.floor.length), i = await p.evaluate(() => game.slots.findIndex(c => c.kind === '장비'));
  await p.click(`#pStation [data-a=buy][data-i="${i}"]`); await p.waitForTimeout(400);
  console.log('equipment to floor:', await p.evaluate(n0 => game.floor.length - n0, n0));
  // the ghost merchant's rerolls: 2 a visit, 7% then 14% of the stage target
  const gr = () => p.evaluate(() => ({left: game.ghostRerolls, cost: Math.round(game.ghostRerollCost() / game.baseTarget * 100), wares: game.slots.map(c => typeof c.x === 'string' ? c.x : c.x.id).join(','), off: document.querySelector('#pStation [data-a=greroll]')?.disabled}));
  const g0 = await gr(), G0 = await p.evaluate(() => game.G);
  await p.click('#pStation [data-a=greroll]'); await p.waitForTimeout(400); const g1 = await gr(), paid1 = Math.round((G0 - await p.evaluate(() => game.G)) / await p.evaluate(() => game.baseTarget) * 100);
  await p.click('#pStation [data-a=greroll]'); await p.waitForTimeout(400); const g2 = await gr();
  console.log('ghost reroll:', JSON.stringify({before: [g0.left, g0.cost, g0.off], paid1, after1: [g1.left, g1.cost, g1.wares !== g0.wares], after2: [g2.left, g2.off, g2.wares !== g1.wares]}));
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
