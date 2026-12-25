// game/sfx.js: every sound plays without a page error once the first click wakes the audio, and the Esc menu's volume/mute settings survive a reload.
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.addInitScript(() => {   // log fades and new gain nodes, to see critEnd cut the 대성공 BGM
    const st = AudioParam.prototype.setTargetAtTime; window.__fade = 0; AudioParam.prototype.setTargetAtTime = function (v, t, tc) { if (v === 0 && tc === .04) window.__fade++; return st.call(this, v, t, tc); };
    const cg = BaseAudioContext.prototype.createGain; window.__gains = 0; BaseAudioContext.prototype.createGain = function () { window.__gains++; if (this instanceof AudioContext) window.__ac = this; return cg.call(this); };
  });
  await p.goto('http://localhost:8765/', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(1500);
  await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(300);
  const names = ['opt', 'crit', 'gore', 'critBgm', 'click', 'open', 'close', 'step', 'pick', 'drop', 'place', 'toss', 'swing', 'ok', 'up', 'fail', 'saved', 'break', 'tribute', 'untribute', 'store', 'pass', 'forgiven', 'rumble', 'crash', 'blood', 'card', 'cardPick', 'buy', 'tick', 'win', 'squeak', 'scurry', 'drip', 'unknown'];
  console.log('played', await p.evaluate(async ns => { for (let t = 1; t <= 20; t++) { sfx('opt', {t, isNew: t % 2 === 0}); await new Promise(r => setTimeout(r, 50)); }   // every tier, past the T18 cap too
    for (const n of ns) { sfx(n); await new Promise(r => setTimeout(r, 30)); } return ns.length; }, names));
  console.log('crit bgm', await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), r = [];
    await w(9100); let g = __gains; sfx('critBgm'); r.push(__gains > g); g = __gains; sfx('critBgm'); r.push(__gains === g);   // plays; a second inside 9 s does not
    sfx('critEnd'); r.push(__fade === 1); g = __gains; await w(60); sfx('critBgm'); r.push(__gains > g); sfx('critEnd'); return r.join(); }));   // cut at the window's end; the next 대성공 starts it again
  await p.waitForFunction(() => window.sfx.amb, null, {timeout: 120000}); console.log('amb ready');
  await p.waitForFunction(() => window.sfx.music, null, {timeout: 60000}); console.log('music ready');   // the guitar loop fetched, decoded and started   // the wind loop rendered offline and started
  const state = () => p.waitForTimeout(300).then(() => p.evaluate(() => __ac.state)), focus = on => p.evaluate(on => { document.hasFocus = () => on; dispatchEvent(new Event(on ? 'focus' : 'blur')); }, on);
  const before = await state(); await focus(false); const off = await state(); await focus(true); console.log('window left and back:', before, off, await state());
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.click('#mute'); await p.fill('#sfxVol', '30');
  await p.reload({waitUntil: 'networkidle'}); await p.waitForTimeout(1000);
  console.log('restored', await p.evaluate(() => [sfxVol.value, mute.getAttribute('aria-pressed')].join()));
  console.log('ERRORS:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})();
