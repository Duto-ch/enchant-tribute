const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
const W = {altar: [0, 1, .4], statue: [0, 1.2, -4.6], shelf: [-5.7, 1.5, -.8], bench: [5.2, 1, .9], door: [3.9, 2, -4.8], relic: [-3.9, 1.5, -4.7], ghost: null};   // the merchant wanders: her spot is read live
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const errs = [];
  // ---- desktop mouse
  {
    const p = await b.newPage({viewport: {width: 1440, height: 900}});
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => m.type() === 'error' && !m.text().includes('404') && errs.push('CONSOLE ' + m.text()));
    await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000}); await p.waitForTimeout(2000);
    await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1500);
    console.log('touch class on desktop:', await p.evaluate(() => document.getElementById('view').classList.contains('touch')), 'interact button visible:', await p.isVisible('#tAct'));
    for (const id of Object.keys(W)) {
      let got;   // the merchant walks between random spots and can pass behind furniture: try her a few times
      if (!W[id]) { await p.evaluate(() => { game.startStage(3); game.chooseRev(null); dispatchEvent(new Event('room-sel')); }); await p.waitForTimeout(800); }   // the merchant comes on stage 3
      for (let k = 0; k < (W[id] ? 1 : 6) && got !== id; k++) {
        if (k) await p.waitForTimeout(1500);
        const [x, y] = await p.evaluate(a => __d.scr(...(a || [__d.CU.ghost.near[0], 1.25, __d.CU.ghost.near[1]])), W[id]);
        await p.mouse.move(x, y); await p.waitForTimeout(150); got = await p.evaluate(() => __d.sel());
      }
      console.log('hover', id.padEnd(7), '->', got);
    }
    const [sx, sy] = await p.evaluate(a => __d.scr(...a), W.shelf);
    await p.mouse.move(sx, sy); await p.waitForTimeout(200);
    await p.screenshot({path: SP + 'hover_shelf.png'});
    await p.mouse.move(700, 600); await p.waitForTimeout(150);
    console.log('hover floor ->', await p.evaluate(() => __d.sel()));
    // click a station: walks there and opens it
    await p.mouse.click(sx, sy); await p.waitForTimeout(100);
    console.log('after click: goal', await p.evaluate(() => __d.goal), 'close', await p.evaluate(() => __d.state.close));
    await p.waitForFunction(() => __d.state.close, null, {timeout: 6000}).catch(() => {});
    console.log('arrived: close', await p.evaluate(() => __d.state.close), 'hero', await p.evaluate(() => [__d.hero.position.x.toFixed(2), __d.hero.position.z.toFixed(2)]));
    await p.waitForTimeout(1200); await p.screenshot({path: SP + 'click_shelf.png'});
    await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
    // the altar from the far side of the room
    for (let k = 0; k < 4; k++) {   // the wandering merchant can stand in front of the altar on screen: again after she moves on, from where the altar is by then
      if (k) { console.log('not the altar:', await p.evaluate(() => __d.state.close)); await p.keyboard.press('Escape'); await p.waitForTimeout(2500); }
      const [ax, ay] = await p.evaluate(a => __d.scr(...a), W.altar);
      await p.mouse.click(ax, ay); await p.waitForFunction(() => __d.state.close, null, {timeout: 6000}).catch(() => {});
      if (await p.evaluate(() => __d.state.close) === 'altar') break;
    }
    console.log('altar click: close', await p.evaluate(() => __d.state.close), 'hero', await p.evaluate(() => [__d.hero.position.x.toFixed(2), __d.hero.position.z.toFixed(2)]));
    await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
    // floor click still walks, no close-up
    await p.mouse.click(900, 650); await p.waitForTimeout(1500);
    console.log('floor click: close', await p.evaluate(() => __d.state.close), 'hero', await p.evaluate(() => [__d.hero.position.x.toFixed(2), __d.hero.position.z.toFixed(2)]));
    // click a station then press a key: walk cancelled
    const [dx, dy] = await p.evaluate(a => __d.scr(...a), W.bench);   // the debris pile is scenery now
    await p.mouse.click(dx, dy); await p.waitForTimeout(150); await p.keyboard.down('KeyD'); await p.waitForTimeout(200); await p.keyboard.up('KeyD'); await p.waitForTimeout(2500);
    console.log('click then key: goal', await p.evaluate(() => __d.goal), 'close', await p.evaluate(() => __d.state.close));
    await p.close();
  }
  // ---- phone touch
  {
    const p = await b.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
    p.on('pageerror', e => errs.push('PAGEERR(phone) ' + e.message));
    await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000}); await p.waitForTimeout(2000);
    await p.tap('[data-a=begin]'); await p.tap('[data-a=mode]'); await p.waitForTimeout(1500);
    console.log('phone: touch class', await p.evaluate(() => document.getElementById('view').classList.contains('touch')), 'interact button visible', await p.isVisible('#tAct'), 'pad gone', !(await p.$('#pad')));
    const hz = () => p.evaluate(() => [__d.hero.position.x, __d.hero.position.z]), moved = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(2);
    const h0 = await hz(); await p.touchscreen.tap(195, 120); await p.waitForTimeout(1200);   // upper half: no walking
    const h1 = await hz(); console.log('upper-half tap moved hero:', moved(h0, h1));
    {   // a drag from anywhere (here the upper half, below the log panel) steers like a stick; left 80 px for .7 s
      const c = await p.context().newCDPSession(p), T = (type, x) => c.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y: 360}]});
      const a = await hz(); await T('touchStart', 195); for (let i = 1; i <= 8; i++) { await T('touchMove', 195 - i * 10); await p.waitForTimeout(16); }
      await p.waitForTimeout(700); const vis = await p.isVisible('#stick'); await T('touchEnd'); await p.waitForTimeout(300);
      const b2 = await hz(); console.log('drag stick: shown', vis, 'moved left', b2[0] < a[0] - .8, 'hidden after', !(await p.isVisible('#stick')), 'still after release', moved(b2, await hz()));
      await p.evaluate(([x, z]) => { __d.hero.position.x = x; __d.hero.position.z = z; }, a); await p.waitForTimeout(1200);   // back where it was, so the taps below see the same view
    }
    const [fx, fy] = await p.evaluate(() => __d.scr(2, 0, 1.5));   // towards the statue's side, so it stays on screen for the taps below
    await p.touchscreen.tap(fx, fy); await p.waitForTimeout(1500);
    console.log('lower-half floor tap: below middle', fy > 422, 'moved hero', +moved(h1, await hz()) > .5);
    const [tx, ty] = await p.evaluate(a => __d.scr(...a), W.statue);
    await p.evaluate(() => { const seen = window.__seen = []; (function f() { seen.push([__d.sel(), __d.goal]); if (seen.length < 300) requestAnimationFrame(f); })(); });   // every frame: the flash lasts 350 ms, a check from outside can come too late on a busy machine
    await p.touchscreen.tap(tx, ty); await p.waitForTimeout(400);
    console.log('statue tap: flash outline', ...await p.evaluate(() => { const [o, g] = __seen.find(([o]) => o === 'statue') || [null, __d.goal]; return [o, 'goal', g]; }));
    await p.screenshot({path: SP + 'tap_flash.png'});
    await p.waitForTimeout(500);
    console.log('after 560ms outline', await p.evaluate(() => __d.sel()));
    await p.waitForFunction(() => __d.state.close, null, {timeout: 6000}).catch(() => {});
    console.log('statue tap: close', await p.evaluate(() => __d.state.close), 'interact button in close-up', await p.isVisible('#tAct'));
    await p.evaluate(() => __d.closeUp ? __d.closeUp(null) : dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape'}))); await p.waitForTimeout(1500);
    console.log('back out: close', await p.evaluate(() => __d.state.close), 'near', await p.evaluate(() => __d.state.near), 'button enabled', await p.evaluate(() => !document.getElementById('tAct').disabled));
    await p.tap('#tAct'); await p.waitForFunction(() => __d.state.close, null, {timeout: 4000}).catch(() => {});
    console.log('interact button:', await p.evaluate(() => __d.state.close === 'statue' ? 'close statue' : room.held() != null ? 'picked up' : 'nothing'));   // the prompt's own default: F (pick up) when it offers that, else a close look
    await p.waitForTimeout(1200); await p.screenshot({path: SP + 'tap_statue.png'});
    await p.close();
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
