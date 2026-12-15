// Checks game/rules.js against the sim's _selfcheck numbers, then plays many games with a plain bot to catch errors.
// Run: node sim/rules_check.mjs
import assert from 'node:assert/strict';
import {Game, shopPrice, tierFloor, tierCap, CONS, TYPES, OPT, optText, itemName} from '../game/rules.js';

const g = new Game(1); g.stage = 1;
const it = {type: '근접', cat: '무기', opts: {'공격력': 3}, slots: 3, special: null, p: 0, n: 0, q: 1};
const b = 1500 + 750 * TYPES['근접'][1]['공격력'] * 2.35 ** 2, near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6 * Math.max(1, y), `${x} != ${y}`);
near(g.value(it), b);
// value rolls: bottom of the band x.8, top x1.2; 공격력 per 4 -> T3 band [12 ~ 15]
it.roll = {'공격력': 0}; near(g.value(it), 1500 + (b - 1500) * .8); assert.equal(optText(it, '공격력'), '공격력 +12 [12 ~ 15]');
it.roll = {'공격력': 3}; near(g.value(it), 1500 + (b - 1500) * 1.2); assert.equal(optText(it, '공격력'), '공격력 +15 [12 ~ 15]');
assert.equal(optText({opts: {'치명타 확률': 2}, roll: {'치명타 확률': 4}}, '치명타 확률'), '치명타 확률 +2.4% [2.0% ~ 2.9%]');
g.setT(it, '공격력', 3); assert.equal(it.roll['공격력'], 3);     // same tier keeps the roll
g.setT(it, '공격력', 4); assert.ok(it.roll['공격력'] >= 0 && it.roll['공격력'] <= 3);
g.setT(it, '공격력', 0); assert.ok(!('공격력' in it.opts) && !('공격력' in it.roll));
it.opts = {'공격력': 3}; delete it.roll;
assert.equal(Object.keys(OPT).length, 64);
// names: prefix of the priciest option, suffix of the second, type noun
assert.equal(itemName({type: '근접', opts: {}}), '검');
assert.equal(itemName({type: '근접', opts: {'체력': 6}}), '강인한 검');
assert.equal(itemName({type: '근접', opts: {'체력': 6, '공격력 증가': 8}}), '잔혹한 고래의 검');
it.special = 'unique'; near(g.value(it), 5 * b);
assert.equal(g.setMult([it, it]), 1.8);
assert.deepEqual([tierFloor(1), tierCap(1), tierFloor(20), tierCap(20)], [1, 4, 15, 18]);
it.special = null; g.rev['부위:근접'] = 2; g.rev['탐욕'] = 1; near(g.value(it), b * 1.5);
g.relics.add('탐식의 석상'); g.relics.add('순수의 결정'); g.grow['탐식의 석상'] = 8; g.rev['증폭'] = 2;
near(g.value(it), b * 1.5 * 1.8 * 1.5625);
it.opts = {'공격력': 1, '출혈': 1, '화염 피해': 2}; g.relics.add('원소 숭배:화염');
near(g.itemMult(it), 1.8 * 1.5625 * 1.4);
it.opts['화염 피해'] = 3; near(g.itemMult(it), 1.8 * 1.5625 * 1.4 * 2.5);
assert.equal(shopPrice(15, 3, 0, 9430), 1400);
near(shopPrice(8, 18, 2, 2.63e9, .9), 7.8e8 * 4 * .9);

// set grouping: two of set 1 (distinct types) + a third of the same type stand apart
const h = new Game(2), mk = (type, cat, s) => ({type, cat, opts: {}, slots: 3, special: s, p: 0, n: 0, q: 1});
const gs = h.groups([mk('근접', '무기', ['set', 1]), mk('갑옷', '방어구', ['set', 1]), mk('근접', '무기', ['set', 1]), mk('반지', '악세사리', null)]);
assert.deepEqual(gs.map(x => x.length).sort(), [1, 1, 2]);

// smoke: a plain bot (enchant until the item's share of the target or 35% destroy chance, then tribute) plays 3000 games
const reached = Array(21).fill(0);
for (let seed = 1; seed <= 3000; seed++) {
  const G = new Game(seed); let guard = 0, shopped = 0;
  while (!['over', 'win'].includes(G.phase)) {
    assert.ok(++guard < 5000, 'stuck');
    if (G.phase === 'rev') { G.chooseRev(G.offers[0]); continue; }
    if (shopped !== G.stage) {   // stage start: the merchant (3, 6, ..), then the jailer, his one reroll, the jailer again
      shopped = G.stage; assert.equal(!!G.slots, G.stage === 1 || G.stage % 3 === 0 && G.stage < 20); assert.equal(new Set(G.jail.map(c => c.x)).size, 3);
      G.slots?.forEach((_, i) => G.buy(i)); { const g0 = G.G, rc = G.jailRerollCost(); assert.ok(G.jailReroll() === (g0 >= rc)); if (g0 >= rc) assert.ok(G.G === g0 - rc && !G.jailReroll()); } G.jail.forEach((_, i) => G.jailBuy(i));
    }
    if (G.floor.length) {
      G.place(G.floor[0].id); const left = G.floor.length + 1, want = 1.25 * Math.max(0, G.target - G.total()) / left;
      for (const c of Object.keys(CONS)) if (CONS[c][0] === 'item' && G.canUse(c)) G.use(c);
      while (G.altar && G.canEnchant() && (G.value(G.altar) < want || G.altar.mustEnchant) && G.altar.p < .35) G.enchant();
      if (G.altar) G.tribute();
      continue;
    }
    if (G.storage.length && G.total() < G.target) { G.place(G.storage[0].id); G.enchant(); if (G.altar) G.tribute(); continue; }
    G.confirm();
  }
  reached[G.phase === 'win' ? 20 : G.stage - 1]++;
  for (const x of [...G.storage, ...G.pile]) assert.ok(Object.values(x.opts).every(t => t >= 1));
  assert.ok(Number.isFinite(G.G) && G.G >= 0);
}
const surv = s => reached.slice(s).reduce((a, c) => a + c, 0) / 3000;
console.log('ok. plain bot survival (stage end):', [1, 3, 5, 7, 10, 15, 20].map(s => `${s}:${Math.round(surv(s) * 100)}%`).join(' '));
