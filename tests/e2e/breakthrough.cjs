// tier cap breakthrough (rules.js ENCH.breakUp / reW / reUp), rules only, no browser:
// at the cap the same option re-rolls its value in a 7:3 window (can come out lower), at the band's top it breaks one tier over the cap, then never higher
(async () => {
  const {Game, ENCH, TYPES, rollPos} = await import('../../game/rules.js');
  const g = new Game(5); g.stage = 5; g.successRate = () => 1; g.critP = 0; let t = 0; g.clock = () => t;
  const cap = g.cap(), it = g.newItem(); it.slots = 3; g.altar = it; g.phase = 'play';
  const o = Object.keys(TYPES[it.type][1])[0];
  g.setT(it, o, cap);
  let x = .5; const r0 = g.R; g.R = Object.assign(() => x, {uni: r0.uni, pick: a => a.includes(o) ? o : a[0], wpick: r0.wpick});
  const hit = v => { x = v; it.p = 0; g.critP = 0; return g.enchant(); };
  // value window: from mid-band, x=0 gives the window's low end (below), x=.99 its high end (above)
  const n = Math.round(1 / rollPos({roll: {[o]: 1}}, o)) + 1;   // values in the band
  it.roll[o] = Math.floor(n / 2); const mid = it.roll[o];
  hit(0); const low = it.roll[o]; it.roll[o] = mid; hit(.99); const high = it.roll[o];
  console.log('window from mid: low below', low < mid, 'high above', high > mid, 'tier stays at cap', it.opts[o] === cap);
  it.roll[o] = n - 1; hit(.5);
  console.log('at the top: broke through', it.opts[o] === cap + 1, g.log.at(-1).includes('돌파!'));
  it.roll[o] = n - 1; for (let i = 0; i < 5; i++) hit(.99);
  console.log('over the cap: no higher', it.opts[o] === cap + 1);
  // a full item: an option at the cap is a candidate; options broken through are not; maxed only when all are over the cap
  const f = g.newItem(); f.slots = 2; g.altar = f; const ks = Object.keys(TYPES[f.type][1]).slice(0, 2);
  g.setT(f, ks[0], cap + 1); g.setT(f, ks[1], cap); f.roll[ks[1]] = 0;
  g.R = Object.assign(() => .5, {uni: r0.uni, pick: a => a[0], wpick: r0.wpick});
  const before = f.roll[ks[1]]; f.p = 0; g.enchant();
  console.log('full item: cap option re-rolled', f.roll[ks[1]] !== before && f.opts[ks[1]] === cap, 'broken one untouched', f.opts[ks[0]] === cap + 1, 'maxed', g.maxed(f));
  f.opts[ks[1]] = cap + 1; console.log('all over the cap: maxed', g.maxed(f));
  // stage change keeps a broken-through tier
  g.storage = [f]; g.startStage(6); console.log('resonance keeps it', Object.values(f.opts).every(t => t >= cap + 1));
  // off switch: breakUp 0 = the old rule (no breakthrough)
  ENCH.breakUp = 0; it.opts[o] = cap; it.roll[o] = n - 1; g.stage = 5; g.altar = it; g.phase = 'play'; g.R = Object.assign(() => .5, {uni: r0.uni, pick: a => a.includes(o) ? o : a[0], wpick: r0.wpick}); hit(.5);
  console.log('breakUp 0: no breakthrough', it.opts[o] === cap);
})();
