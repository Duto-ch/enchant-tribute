const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('CONSOLE ' + m.text()));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(2500);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]');
  await p.waitForTimeout(2500);
  const at = (x, z) => p.evaluate(([x, z]) => { __d.hero.position.x = x; __d.hero.position.z = z; }, [x, z]);
  const st = () => p.evaluate(() => ({altar: game.altar?.id ?? null, held: room.held(), floor: game.floor.map(x => x.id), storage: game.storage.map(x => x.id), pile: game.pile.length, act: document.getElementById('act').hidden ? '' : document.getElementById('act').textContent, station: document.getElementById('pStation').hidden ? null : document.getElementById('pStation').innerText.replace(/\s+/g, ' ').slice(0, 140)}));
  const log = async t => console.log(t.padEnd(14), JSON.stringify(await st()));
  await p.waitForFunction(() => [...__d.floorItems.values()].some(o => o.b >= 1), null, {timeout: 8000});
  const [fx, fy] = await p.evaluate(() => { const o = [...__d.floorItems.values()].find(o => o.b >= 1); __d.hero.position.set(0, 0, 3); return __d.scr(o.s.position.x + .8 * o.s.scale.x, o.s.position.y, o.s.position.z); });   // beside the half-size picture, inside its full-size tap area
  const dots = t => p.evaluate(() => { const z = o => -o.position.clone().applyMatrix4(__d.camera.matrixWorldInverse).z, o = [...__d.floorItems.values()].find(o => o.b >= 1 && (room.held() == null || o === __d.floorItems.get(room.held()))).s; return (o.scale.y / o.material.map.image.height / z(o) / (__d.hero.scale.y / 40 / z(__d.hero))).toFixed(2); }).then(v => console.log(t, 'dot / hero dot', v));
  await p.waitForTimeout(1500); await dots('on the floor');
  await p.mouse.click(fx, fy);   // a click on a floor item: walk there and pick it up
  await p.waitForFunction(() => room.held() != null, null, {timeout: 6000}).catch(() => {}); await log('clicked item');
  await p.waitForTimeout(500); await dots('in the hands');
  await p.keyboard.press('KeyF'); await p.waitForTimeout(200);
  const id0 = await p.evaluate(() => { const id = game.floor[0].id; room.onPlace(id); return id; });
  await at(0, 1.6); await p.waitForTimeout(300); await log('on altar');
  await p.keyboard.press('KeyF'); await p.waitForTimeout(200); await log('lifted');
  await at(-5.2, -.8); await p.waitForTimeout(300); await log('at shelf');
  await p.keyboard.press('Space'); await p.waitForTimeout(1500); await log('shelf UI');
  await p.screenshot({path: SP + 'carry_shelf1.png'});
  await p.click('#pStation [data-a=store]'); await p.waitForTimeout(300); await log('stored');
  await p.click('#pStation [data-a=take]'); await p.waitForTimeout(300); await log('taken');
  await p.click('#pStation [data-a=store]'); await p.click('#pStation [data-a=take]'); await p.waitForTimeout(800);
  await p.screenshot({path: SP + 'carry_shelf2.png'});
  await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
  await at(0, -3.9); await p.waitForTimeout(300); await log('at statue');
  await p.keyboard.press('Space'); await p.waitForTimeout(1500); await log('statue UI');
  console.log('tribute btn disabled (mustEnchant):', await p.$eval('#pStation [data-a=tribute]', e => e.disabled));
  await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
  await at(0, 1.6); await p.waitForTimeout(300); await log('at altar held');   // no F 올려놓기 prompt: the altar's own Space places it
  await p.keyboard.press('Space'); await p.waitForTimeout(1500); await log('placed back');
  await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
  await p.evaluate(() => { delete game.altar.mustEnchant; });
  await p.keyboard.press('KeyF'); await p.waitForTimeout(200);
  await at(2.5, 3); await p.waitForTimeout(300);   // carrying, away from the altar: a click on the altar walks there, places it and opens the altar
  const [ax, ay] = await p.evaluate(() => __d.scr(0, 1, .4)); await p.mouse.click(ax, ay);
  await p.waitForFunction(() => __d.state.close, null, {timeout: 6000}).catch(() => {}); await p.waitForTimeout(300); await log('clicked altar');
  await p.keyboard.press('Escape'); await p.waitForTimeout(1200); await p.keyboard.press('KeyF'); await p.waitForTimeout(200);
  await at(0, -3.9); await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(1500);
  await p.click('#pStation [data-a=tribute]'); await p.waitForTimeout(300); await log('tributed');
  console.log('confirm disabled while floor has items:', await p.$eval('#pStation [data-a=confirm]', e => e.disabled));
  await p.evaluate(() => { for (const x of [...game.floor]) { game.place(x.id); game.tribute(); } game.target = 1; dispatchEvent(new Event('room-sel')); });   // target 1: plain items no longer clear stage 1 by themselves, and this test is about the flow
  await p.waitForTimeout(500);
  await p.screenshot({path: SP + 'carry_statue.png'});
  console.log('confirm disabled after clearing:', await p.$eval('#pStation [data-a=confirm]', e => e.disabled), 'bottom confirm gone:', !(await p.$('#pConfirm')), 'storage panel gone:', !(await p.$('#pStore')));
  const s0 = await p.evaluate(() => game.stage);
  await p.click('#pStation [data-a=confirm]'); await p.waitForTimeout(600);
  console.log('stage', s0, '->', await p.evaluate(() => game.stage), 'phase', await p.evaluate(() => game.phase), await p.evaluate(() => game.log.slice(-2)));
  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
})();
