const {chromium} = require('playwright');
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const errs = [];
  const p = await b.newPage({viewport: {width: 1440, height: 900}});
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000}); await p.waitForTimeout(2000);
  console.log('nav visible before begin:', await p.isVisible('#menu'), 'frame h', await p.evaluate(() => document.getElementById('frame').clientHeight), 'view', await p.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(); return [r.width, r.height]; }));
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1200);
  // zoom all the way in
  await p.mouse.move(720, 450); for (let i = 0; i < 20; i++) await p.mouse.wheel(0, -200); await p.waitForTimeout(1500);
  console.log('zoom', (await p.evaluate(() => __d.zoom)).toFixed(3));
  for (const [x, z, n] of [[0, 4.4, 'front'], [-3, -4.2, 'back'], [3, 2.5, 'right-front']]) {
    await p.evaluate(([x, z]) => { __d.hero.position.x = x; __d.hero.position.z = z; }, [x, z]); await p.waitForTimeout(1800);
    for (let k = 0, was = ''; k < 12; k++) { const now = await p.evaluate(() => __d.ndc().map(v => (+v).toFixed(2)) + ''); if (now === was) break; was = now; await p.waitForTimeout(500); }   // on a slow machine the camera is still on its way
    console.log(n.padEnd(12), 'hero ndc', JSON.stringify(await p.evaluate(() => __d.ndc())), 'scale', (await p.evaluate(() => __d.hero.scale.y)).toFixed(3));
    await p.screenshot({path: `${SP}cam_${n}.png`});
  }
  // zoomed out: unchanged framing
  for (let i = 0; i < 20; i++) await p.mouse.wheel(0, 200); await p.waitForTimeout(1500);
  console.log('zoom out', (await p.evaluate(() => __d.zoom)).toFixed(3), 'cam', await p.evaluate(() => __d.camera.position.toArray().map(v => +v.toFixed(2))));
  // Esc menu
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  console.log('esc -> menu', await p.isVisible('#menu'));
  await p.screenshot({path: SP + 'menu_desk.png'});
  await p.selectOption('#char', {index: 3}); await p.waitForTimeout(200);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  console.log('esc with select focused -> menu', await p.isVisible('#menu'));
  await p.keyboard.press('Escape'); await p.click('#crtB'); await p.waitForTimeout(200);
  console.log('crt toggled on:', await p.evaluate(() => document.getElementById('view').classList.contains('crt')));   // CRT starts off now
  await p.click('#menuX'); await p.waitForTimeout(200); console.log('계속하기 -> menu', await p.isVisible('#menu'));
  // close-up: Esc goes back, no menu
  await p.evaluate(() => { __d.hero.position.set(0, 0, 1.6); }); await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(1200);
  console.log('close-up', await p.evaluate(() => __d.state.close));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  console.log('esc in close-up -> close', await p.evaluate(() => __d.state.close), 'menu', await p.isVisible('#menu'));
  await p.close();
  const q = await b.newPage({viewport: {width: 390, height: 844}, deviceScaleFactor: 3, hasTouch: true, isMobile: true});
  q.on('pageerror', e => errs.push('PAGEERR(phone) ' + e.message));
  await q.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000}); await q.waitForTimeout(2000);
  await q.tap('[data-a=begin]'); await q.tap('[data-a=mode]'); await q.waitForTimeout(1000);
  console.log('phone menu button', await q.isVisible('#menuB'), await q.evaluate(() => ['view', 'menuB', 'tAct', 'gCons'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return `${id}:${r.left | 0},${r.top | 0}-${r.right | 0},${r.bottom | 0}`; }).join(' ')));
  await q.screenshot({path: SP + 'phone_btn.png'});
  await q.tap('#menuB'); await q.waitForTimeout(300); console.log('tap -> menu', await q.isVisible('#menu'));
  await q.screenshot({path: SP + 'phone_menu.png'});
  await q.tap('#menuX'); await q.waitForTimeout(300); console.log('계속하기 -> menu', await q.isVisible('#menu'));
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
