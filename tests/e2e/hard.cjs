// rules only, no browser: hard mode's trials (when they come, what they do) and a run saved and loaded again
const assert = require('node:assert');
(async () => {
  const {Game, TRIALS} = await import('../../game/rules.js');
  const GATES = [6, 10, 14, 18], seen = new Set();
  const at = (stage, trials, setup) => { const g = new Game(7, true); g.stage = stage; g.G = 1e6; setup?.(g); g.trials = trials; g.beginPlay(); g.place(g.floor[0].id); return g; };
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game(seed, true), easy = new Game(seed); g.relics.add('수호의 부적'); assert.equal(g.trials.length, 0);
    for (let s = 2; s <= 20; s++) {
      g.startStage(s); easy.startStage(s); assert.equal(easy.trials.length, 0);
      assert.equal(g.trials.length, s < 11 ? 1 : 2); g.trials.forEach(t => seen.add(t));
      assert.equal(new Set(g.trials.map(t => TRIALS[t][0])).size, g.trials.length);   // no two of one category
      assert.equal(g.trials.filter(t => TRIALS[t][1]).length, GATES.includes(s) ? 1 : 0);
      assert.equal(g.asleep, g.trials.includes('잠든 유물') ? '수호의 부적' : null);
    }
  }
  assert.equal(seen.size, Object.keys(TRIALS).length); console.log('trials drawn:', seen.size);
  const it = {n: 1, opts: {x: 5}}, sr = (t, x = it) => +at(2, t).successRate(x).toFixed(3);
  assert.equal(sr(['떨리는 손']), +(sr([]) - .1).toFixed(3));
  assert.equal(sr([], {n: 1, opts: {x: 99}}), .25); assert.equal(sr(['무거운 공기'], {n: 1, opts: {x: 99}}), .1);
  assert.equal(sr(['세 번째 저주'], {n: 2, opts: {}}), .5); assert.equal(sr(['세 번째 저주'], {n: 1, opts: {}}), sr([], {n: 1, opts: {}}));
  assert.equal(at(2, ['금 간 마법진']).altar.p, .02); assert.equal(at(2, ['봉인된 슬롯']).altar.slots, at(2, []).altar.slots - 1);
  { const g = at(6, ['정해진 손길']); g.altar.p = 0; g.count = 11; g.enchant(); assert.equal(g.left(), 0); assert(!g.canEnchant() && g.canTribute(null)); }
  { const g = at(2, ['인장세']); g.altar.n = 3; const G = g.G; g.enchant(); assert.equal(G - g.G, g.target * .01); g.altar && (g.altar.n = 3); g.G = 0; assert(!g.canEnchant()); }
  { const g = at(6, ['연쇄 붕괴']); g.altar.n = 1; g.altar.p = 1; const p = g.floor.map(x => x.p); assert.equal(g.enchant(), 'destroyed'); g.floor.forEach((x, i) => assert.equal(x.p, p[i] + .1)); }
  { const g = at(2, ['잠든 부적'], g => g.relics.add('수호의 부적')); g.altar.n = 1; g.altar.p = 1; assert.equal(g.enchant(), 'destroyed'); }
  { const g = at(2, ['얇은 두루마리']); g.gainCons('보호 두루마리'); Object.assign(g.altar, {n: 1, p: 1, opts: {}}); g.enchant(); }
  { const g = at(2, ['녹슨 자물쇠']); g.store(null); const p = g.storage[0].p; g.take(g.storage[0].id); assert.equal(g.floor.at(-1).p, p + .15); }
  { const g = at(2, ['깎여 나가는 실패']); g.successRate = () => 0; g.enchant(); const o = Object.keys(g.altar.opts)[0]; g.setT(g.altar, o, 4); g.altar.p = 0; g.enchant(); assert.equal(g.altar.opts[o], 2); }
  { const g = at(2, ['바래는 광채']); g.altar.n = 5; g.altar.p = 0; const q = g.altar.q; g.enchant(); assert.equal(g.altar.q, q * .95); }
  console.log('trial effects ok');
  // saved and loaded: the same run, and nextId goes on, so no two items share an id
  const g = at(7, ['잠든 유물'], g => { g.relics.add('축복의 성배'); g.asleep = '축복의 성배'; }); g.enchant();
  const text = JSON.stringify(g.save()), h = Game.load(JSON.parse(text)); assert.equal(JSON.stringify({...h.save(), nextId: g.save().nextId}), JSON.stringify(g.save()));
  assert(h.newItem().id >= JSON.parse(text).nextId); h.enchant();
  assert.throws(() => Game.load({...JSON.parse(text), phase: 'over'})); assert.throws(() => Game.load({...JSON.parse(text), floor: 'x'})); assert.throws(() => Game.load({})); new Game();   // a refused save leaves the rules working
  console.log('save round trip ok');
})().catch(e => { console.error(e); process.exit(1); });
