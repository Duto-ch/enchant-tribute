// The hero runs with her own six frames and stands still again after; a character without run frames keeps the hop.
const SP = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(SP, {recursive: true});
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport: {width: 1488, height: 837}});
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:8765/dbg.html', {waitUntil: 'networkidle', timeout: 60000});
  await p.waitForTimeout(1500); await p.click('[data-a=begin]'); await p.click('[data-a=mode]'); await p.waitForTimeout(1500);
  const sample = () => p.evaluate(() => new Promise(ok => { const f = [], y = []; const go = () => { f.push(__d.heroFrame(performance.now())); y.push(__d.hero.position.y); f.length < 24 ? requestAnimationFrame(go) : ok({f, hop: Math.max(...y) > .01}); }; go(); }));
  const run = async shot => {
    await p.evaluate(() => { __d.hero.position.x = -3; __d.hero.position.z = 3; });
    await p.keyboard.down('KeyD'); await p.waitForTimeout(150); const s = await sample(); if (shot) for (let i = 0; i < 4; i++) await p.screenshot({path: SP + `run_${i}.png`}); await p.keyboard.up('KeyD'); await p.waitForTimeout(900); return s;
  };
  const a = await run(true), still = await sample();
  console.log('greta runs:', JSON.stringify({frames: [...new Set(a.f)].filter(x => x > 62).sort(), other: a.f.some(x => x < 63), hop: a.hop}));
  console.log('greta stands:', still.f.every(x => [0, 61, 62].includes(x)) && !still.hop);
  await p.evaluate(() => { const c = document.querySelector('#char'); c.value = 'adel'; c.dispatchEvent(new Event('change')); });
  const o = await run(); console.log('adel hops:', o.hop && o.f.every(x => x < 28));
  await b.close();
})();
