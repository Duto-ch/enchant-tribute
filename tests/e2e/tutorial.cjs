// The tutorial played through with real input on a PC and on a phone screen: every lesson shows up in order, and it can be closed for good
const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const run = async (n, o) => {
    const c = await b.newContext(o), p = await c.newPage(), touch = !!o.hasTouch; p.setDefaultTimeout(12000);
    p.on('pageerror', e => console.log('PAGEERR', n, e.message));
    await p.goto('http://localhost:8765/dbg.html?tut', {waitUntil: 'load', timeout: 60000}); await p.waitForSelector('[data-a=begin]');
    const shot = s => p.screenshot({path: `${SP}tut_${n}_${s}.png`});
    let step = 0;
    const hint = async rx => { await p.waitForFunction(r => new RegExp(r).test(document.getElementById('pGuide').innerText.replace(/\s+/g, ' ')), rx).catch(async e => { console.log(n, 'STUCK waiting for', rx, await p.evaluate(() => JSON.stringify({hint: document.getElementById('pGuide').innerText, close: __d.state.close, near: __d.state.near, held: room.held(), stage: game.stage, phase: game.phase}))); await shot('stuck'); throw e; }); console.log(n, ++step, await p.$eval('#pGuide h3', e => e.textContent)); if ([3, 5, 8, 13, 15].includes(step)) { await p.waitForTimeout(700); await shot(step); } };
    const tap = (x, y) => touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y);
    const hit = q => touch ? p.tap(q) : p.click(q);   // p.click is a mouse event: it would turn the touch layout off
    const press = async k => touch ? p.tap('#tAct') : p.keyboard.press(k);
    const leave = async () => { await hit('#act.back'); await p.waitForFunction(() => !__d.state.close); await p.waitForTimeout(900); };
    const go = async (x, z) => { await p.evaluate(([x, z]) => __d.hero.position.set(x, __d.hero.position.y, z), [x, z]); await p.waitForTimeout(400); };
    const enchant = async () => { await hit('#gItem [data-a=enchant]'); await p.waitForTimeout(400); };
    await p.waitForTimeout(800); await hit('[data-a=begin]'); await hit('[data-a=mode]');
    await hint('^1/6 .*(WASD|드래그)');
    if (touch) await tap(o.viewport.width * .85, o.viewport.height * .8); else await p.keyboard.down('KeyA'); await p.waitForFunction(() => /바닥의 장비/.test(document.getElementById('pGuide').innerText)); await p.keyboard.up('KeyA'); await hint('^1/6 .*바닥의 장비');
    await p.waitForFunction(() => [...__d.floorItems.values()].every(o => o.b >= 1) && !__d.moveTo); await p.waitForTimeout(1000);   // walk over, camera settled: the item stays where it is tapped
    const [x, y] = await p.evaluate(() => { const o = __d.floorItems.get(game.floor[0].id); return __d.scr(o.s.position.x, o.s.position.y, o.s.position.z); });
    await tap(x, y); await hint('^2/6 .*장비를 든 채');
    await go(0, 1.6); await press('Space'); await hint('^2/6 .*첫 부여는');
    await enchant(); await hint('^2/6 .*다음 부여의 확률'); await hit('[data-f=risk]'); await hint('^2/6 .*쯤이 목표');
    await leave(); await go(0, 1.6); await press('KeyF'); await hint('^3/6 .*상납 창구로 가져가');
    await go(0, -3.7); await press('Space'); await hint('^3/6 .*상납하기'); await hit('#pStation [data-a=tribute]'); await hint('^3/6 .*남은 장비도');
    await leave(); await p.evaluate(() => { game.pile.push(...game.floor.splice(0)); dispatchEvent(new Event('room-sel')); }); await hint('^3/6 .*상납 창구를 여세요');
    await go(0, -3.7); await press('Space'); await hint('^3/6 .*(모자랍니다|채웠습니다)');
    await p.evaluate(() => { game.target = 1; dispatchEvent(new Event('room-sel')); }); await hint('^3/6 .*채웠습니다'); await hit('[data-a=confirm]');
    await hint('^4/6 '); await hit('[data-a=skip]');
    // no station answers until the camera is back from the window: wait for the door before Space
    await hint('^5/6 .*간수가'); await go(3.9, -4.2); await p.waitForFunction(() => __d.state.near === 'door'); await press('Space'); await hint('^5/6 .*시약 탁자'); await leave();
    await hint('^5/6 .*보관 선반'); await hit('[data-f=shelf]'); await p.waitForFunction(() => document.getElementById('pGuide').hidden);
    await p.evaluate(() => { game.stage = 3; game.slots = []; dispatchEvent(new Event('room-sel')); }); await hint('^6/6 .*유령 상인');
    await hit('[data-f=ghost]'); await hint('^6/6 .*여기까지'); await hit('[data-f=end]');
    await p.waitForFunction(() => document.getElementById('pGuide').hidden);
    await p.reload({waitUntil: 'load'}); await p.waitForSelector('[data-a=resume]');
    console.log(n, 'done; first button next time:', await p.$eval('#pModal .mAct button', e => e.dataset.a));
    await hit('[data-a=resume]'); await p.waitForTimeout(500); console.log(n, 'plain start hides it:', await p.$eval('#pGuide', e => e.hidden));
  };
  await Promise.all([run('pc', {viewport: {width: 1280, height: 800}}), run('ph', {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true})]);
  await b.close();
})();
