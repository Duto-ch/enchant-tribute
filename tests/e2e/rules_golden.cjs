// rules only, no browser: a seeded bot plays 12 games; each game's result and log must match expect/rules_golden.txt,
// recorded from the JavaScript rules the Rust ones (rules/) replaced. After a deliberate rule change, copy the new output there
(async () => {
  const {Game, CONS, rng, itemName, optText} = await import(process.env.RULES || '../../game/rules.js');
  const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(16); };
  for (let seed = 1; seed <= 12; seed++) {
    const g = new Game(seed), r = rng(seed * 101), pick = xs => xs[Math.floor(r() * xs.length)], lines = [];
    let t = 1e6; g.clock = () => t; const say = g.say; g.say = function (x) { lines.push(x); say.call(this, x); };
    for (let i = 0; i < 400 && !['over', 'win'].includes(g.phase); i++) {
      t += 700; g.G += g.baseTarget * .1; const x = r();
      if (g.phase === 'rev') { x < .2 ? g.reroll() : g.chooseRev(pick(g.offers)); continue; }
      if (x < .7) { if (!g.altar && g.floor.length) g.place(g.floor[0].id); g.enchant(); }
      else if (x < .75) { g.sel = g.altar ? pick(Object.keys(g.altar.opts)) ?? null : null; g.use(pick(Object.keys(CONS))); }
      else if (x < .8) g.jailBuy(Math.floor(r() * 3)); else if (x < .85) g.buy(Math.floor(r() * 6));
      else if (x < .87) g.store(null); else if (x < .89) g.take(g.storage[0]?.id);
      else if (x < .95) g.tribute(null);
      else { while (g.tribute(g.altar ? null : g.floor[0]?.id)); g.target = Math.min(g.target, g.total() * .9); g.confirm(); }
      if (g.altar) lines.push(itemName(g.altar), ...Object.keys(g.altar.opts).map(o => optText(g.altar, o)), g.value(g.altar).toPrecision(10));
    }
    console.log(`seed ${seed}: stage ${g.stage} ${g.phase} G ${Math.round(g.G)} lines ${lines.length} ${hash(lines.join('\n'))}`);
  }
})();
