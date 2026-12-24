// How tense are the first stages? Two simple bots play the real rules (game/rules.wasm). Run: node sim/early.mjs
import {readFileSync} from 'node:fs';
import assert from 'node:assert';
globalThis.fetch = async u => new Response(readFileSync(new URL(u)), {headers: {'content-type': 'application/wasm'}});
const {Game} = await import('../game/rules.js');
const N = 1200, S = 5;
// lazy: two enchants an item, whatever happens. wary: each item up to its share of the target, stopping at a 35% destruction chance (the last item goes on)
function play(wary) {
  const st = Array.from({length: S + 1}, () => ({n: 0, ok: 0, enchants: 0, broken: 0, peak: 0}));
  for (let seed = 1; seed <= N; seed++) {
    const g = new Game(seed); let t = 1e6, q; g.clock = () => t;
    while (g.phase !== 'over' && g.stage <= S) {
      if (g.phase === 'rev') { g.chooseRev(g.offers[0]); continue; }
      q = st[g.stage]; q.n++; let peak = 0;
      while (g.floor.length) {
        g.place(g.floor[0].id);
        const last = !g.floor.length, want = (g.target - g.total()) / (g.floor.length + 1);
        for (let k = 0; g.canEnchant(); k++) {
          const it = g.altar;
          if (!it.mustEnchant && !g.crit() && (wary ? g.value(it) >= want || it.p >= .35 && !last : k >= 2)) break;
          if (!wary && k >= 8) break;
          if (!g.crit()) peak = Math.max(peak, it.p);
          q.enchants++; t += 1500; if (g.enchant() === 'destroyed') q.broken++;
        }
        if (g.altar) g.tribute();
      }
      q.peak += peak; if (g.confirm() !== 'fail') q.ok++;
    }
  }
  return st.slice(1).map(q => ({pass: q.ok / q.n, enchants: q.enchants / q.n, broken: q.broken / q.n, peak: q.peak / q.n}));
}
const lazy = play(false), wary = play(true), p = x => Math.round(x * 100) + '%';
wary.forEach((q, i) => console.log(`stage ${i + 1}: lazy ${p(lazy[i].pass)} · wary ${p(q.pass)}, ${q.enchants.toFixed(1)} enchants, ${q.broken.toFixed(2)} broken, peak destruction ${p(q.peak)}`));
assert(lazy[0].pass < .65, 'stage 1 must not fall to two quick enchants an item');
assert(wary[0].pass > .85 && wary.every(q => q.pass > .75), 'the first stages must stay winnable');
