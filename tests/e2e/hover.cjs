const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
const W = {altar: [0, 1, .4], statue: [4.1, 1.2, -4.6], shelf: [-5.7, 1.5, -.8], bench: [5.2, 1, .9], door: [0, 2, -4.8], relic: [-3.9, 1.5, -4.7], ghost: null};   // the merchant wanders: her spot is read live
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const errs = [];
  // ---- desktop mouse
  {
    const p = await b.newPage({viewport: {width: 1440, height: 900}});
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => m.type() === 'error' && !m.text().includes('404') && errs.push('CONSOLE ' + m.text()));
    await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000}); await p.waitForTimeout(2000);
    await p.click('[data-a=begin]'); await p.waitForTimeout(1500);
    console.log('touch class on desktop:', await p.evaluate(() => document.getElementById('view').classList.contains('touch')), 'pad visible:', await p.isVisible('#pad'));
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
    const [ax, ay] = await p.evaluate(a => __d.scr(...a), W.altar);
    await p.mouse.click(ax, ay); await p.waitForFunction(() => __d.state.close, null, {timeout: 6000}).catch(() => {});
    if (await p.evaluate(() => __d.state.close) !== 'altar') {   // the wandering merchant can stand in front of the altar on screen: once more after she moves on
      await p.keyboard.press('Escape'); await p.waitForTimeout(2500); await p.mouse.click(ax, ay); await p.waitForFunction(() => __d.state.close, null, {timeout: 6000}).catch(() => {});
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
    await p.tap('[data-a=begin]'); await p.waitForTimeout(1500);
    console.log('phone: touch class', await p.evaluate(() => document.getElementById('view').classList.contains('touch')), 'pad visible', await p.isVisible('#pad'));
    const h0 = await p.evaluate(() => [__d.hero.position.x, __d.hero.position.z]);
    const [fx, fy] = await p.evaluate(() => __d.scr(-2, 0, 2.5));
    await p.touchscreen.tap(fx, fy); await p.waitForTimeout(1200);
    const h1 = await p.evaluate(() => [__d.hero.position.x, __d.hero.position.z]);
    console.log('floor tap moved hero:', Math.hypot(h1[0] - h0[0], h1[1] - h0[1]).toFixed(3));
    const pr = await p.evaluate(() => { const r = document.getElementById('pad').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; });
    const c = await p.context().newCDPSession(p);
    const T = (type, x, y) => c.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y, id: 1}]});
    await T('touchStart', pr[0], pr[1]); await T('touchMove', pr[0], pr[1] + pr[2] * .45); await p.waitForTimeout(100);
    console.log('pad held down: padV', JSON.stringify(await p.evaluate(() => __d.padV)));
    await p.screenshot({path: SP + 'pad_held.png'});
    await p.waitForTimeout(500);
    const h2 = await p.evaluate(() => [__d.hero.position.x, __d.hero.position.z]);
    await T('touchEnd'); await p.waitForTimeout(200);
    console.log('pad moved hero dx:', (h2[0] - h1[0]).toFixed(2), 'dz:', (h2[1] - h1[1]).toFixed(2), 'padV after release', await p.evaluate(() => __d.padV));
    const [tx, ty] = await p.evaluate(a => __d.scr(...a), W.statue);
    await p.touchscreen.tap(tx, ty); await p.waitForTimeout(60);
    console.log('statue tap: flash outline', await p.evaluate(() => __d.sel()), 'goal', await p.evaluate(() => __d.goal));
    await p.screenshot({path: SP + 'tap_flash.png'});
    await p.waitForTimeout(500);
    console.log('after 560ms outline', await p.evaluate(() => __d.sel()));
    await p.waitForFunction(() => __d.state.close, null, {timeout: 6000}).catch(() => {});
    console.log('statue tap: close', await p.evaluate(() => __d.state.close), 'pad visible in close-up', await p.isVisible('#pad'));
    await p.waitForTimeout(1200); await p.screenshot({path: SP + 'tap_statue.png'});
    await p.close();
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
