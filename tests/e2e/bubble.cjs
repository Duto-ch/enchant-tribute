// The character grumbles: about 15 s into play a speech bubble with a line shows over the head, then fades; none while a close-up is open.
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(1500);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]');
  await p.waitForFunction(() => document.getElementById('bubble')?.classList.contains('on'), null, {timeout: 40000});
  const s = await p.evaluate(() => { const e = document.getElementById('bubble'), r = e.getBoundingClientRect(); return {text: e.textContent.length > 3, inView: r.top > 0 && r.left > 0 && r.right < innerWidth}; });
  console.log('shown:', JSON.stringify(s));
  await p.screenshot({path: __dirname + '/out/bubble.png'}); { const r = await p.evaluate(() => { const r = bubble.getBoundingClientRect(); return {x: r.x + r.width / 2 - 170, y: r.y - 30, width: 340, height: 190}; }); await p.screenshot({path: __dirname + '/out/bubble_zoom.png', clip: r}); }
  await p.waitForFunction(() => !document.getElementById('bubble').classList.contains('on'), null, {timeout: 15000});
  console.log('hidden again: true');
  console.log('ERRORS:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})();
