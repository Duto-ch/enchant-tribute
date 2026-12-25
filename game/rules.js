// Game rules. The rules themselves are Rust (rules/src, built by rules/build.sh into rules.wasm); this file loads them and keeps
// the state on a plain JS object, because the page, tune.html and the tests read and change it directly.
const url = new URL('./rules.wasm', import.meta.url);
const bytes = url.protocol === 'file:' ? (await import('node:fs')).readFileSync(url)   // node: the rules-only tests
  : await fetch(url).then(r => { if (!r.ok) throw Error(`rules.wasm: ${r.status}`); return r.arrayBuffer(); });

let R;   // the calling game's random numbers
const enc = new TextEncoder(), dec = new TextDecoder(), mem = (p, n) => new Uint8Array(W.memory.buffer, p, n);
const W = (await WebAssembly.instantiate(bytes, {host: {
  rand: () => R(), uni: (a, b) => R.uni(a, b),
  pick: (p, n) => { const xs = JSON.parse(dec.decode(mem(p, n))); return xs.indexOf(R.pick(xs)); },
  wpick: (p, n) => { const w = [...new Float64Array(W.memory.buffer, p, n)]; return R.wpick(w, w); },
}})).instance.exports;
function call(m, a, s) {
  const req = enc.encode(JSON.stringify({m, a, s})), p = W.alloc(req.length); mem(p, req.length).set(req);
  const out = BigInt.asUintN(64, W.call(p, req.length)), q = Number(out >> 32n), n = Number(out & 0xffffffffn);
  const res = JSON.parse(dec.decode(mem(q, n))); W.dealloc(q, n);
  if (res.err) throw Error(`rules ${m}: ${res.err}`);
  return res;
}

// ENCH: the enchant numbers; tune.html changes them live, so they go along with every call
export const {OPT, TYPES, TYPE_NAME, TYPE_ICON, SET_NAME, RELICS, CONS, REV, TRIALS, ENCH} = call('tables', []).r;
export const rollPos = (it, o) => call('rollPos', [it, o]).r;   // 0 .. 1 in the band
export const optText = (it, o) => call('optText', [it, o]).r;   // e.g. "공격력 +27 [25 ~ 28]"
export const itemName = it => call('itemName', [it]).r;

export function rng(seed = (Math.random() * 2 ** 32) >>> 0) {   // mulberry32
  const r = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.uni = (a, b) => a + (b - a) * r();
  r.pick = xs => xs[Math.floor(r() * xs.length)];
  r.wpick = (xs, w) => { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < xs.length; i++) if ((x -= w[i]) < 0) return i; return xs.length - 1; };
  return r;
}

const STATE = ['G', 'relics', 'rev', 'cons', 'belt', 'grow', 'storage', 'floor', 'tmult', 'forgive', 'hunger', 'freeRelic', 'critP', 'critUntil', 'stage', 'baseTarget', 'target',
  'rerolls', 'pardoned', 'phase', 'offers', 'guardUsed', 'ember', 'pile', 'altar', 'sel', 'jail', 'jailRerolls', 'slots', 'ghostRerolls', 'hard', 'trials', 'asleep', 'count'];
let nextId = 1;
const patch = (it, x) => { for (const k of ['mustEnchant', 'aim', 'blessed']) if (!(k in x)) delete it[k]; return Object.assign(it, x); };   // the same object lives on, so a reference to an item stays good

export class Game {
  constructor(seed, hard = false) {
    this.R = rng(seed);
    this.relics = new Set(); this.rev = {}; this.cons = {}; this.belt = []; this.storage = []; this.floor = [];
    this.G = 0; this.tmult = 1; this.forgive = 0; this.hunger = false; this.freeRelic = 0; this.grow = {};
    this.critP = ENCH.critStart; this.critUntil = 0; this.clock = () => Date.now();
    this.stage = 0; this.log = []; this.hard = hard; this.trials = []; this.asleep = null; this.count = 0; this.startStage(1);
  }
  save() { const s = {nextId}; for (const k of STATE) s[k] = this[k]; s.relics = [...this.relics]; return s; }
  // a run from save()'s data, or an error if these rules cannot read it
  static load(s) {
    if (!['play', 'rev'].includes(s.phase) || !Number.isInteger(s.nextId)) throw Error('not a run in progress');
    const g = new Game(); for (const k of STATE) if (k in s) g[k] = s[k];
    g.relics = new Set(s.relics); g.total(); nextId = Math.max(nextId, s.nextId);
    return g;
  }
  say(t) { this.log.push(t); if (this.log.length > 60) this.log.shift(); }
  setT(it, o, t) { patch(it, this.run('setT', [it, o, t])); }
  groups(items = this.pile) { return this.run('groups', [items]).map(g => g.map(i => items[i])); }
  run(m, a) {
    const s = {ench: ENCH, now: this.clock(), ...this.save()};
    if (m === 'enchant' && Object.hasOwn(this, 'successRate')) s.sr = this.successRate(this.altar);   // forced by a test or the tuning page
    R = this.R; const {r, s: n} = call(m, a, s);
    if (!n) return r;   // a question: nothing changed
    nextId = n.nextId;
    const had = new Map([...this.storage, ...this.floor, ...(this.pile || []), ...(this.slots || []).map(c => c.x), this.altar].filter(x => x?.id).map(x => [x.id, x]));
    const keep = x => x?.id && had.has(x.id) ? patch(had.get(x.id), x) : x;
    for (const k of ['storage', 'floor', 'pile']) n[k] = n[k].map(keep);
    n.altar = keep(n.altar); n.slots?.forEach(c => { c.x = keep(c.x); });
    for (const x of n.relics) this.relics.add(x);   // relics are only ever gained
    for (const k of STATE) if (k !== 'relics') this[k] = n[k];
    n.said.forEach(t => this.say(t));
    return r;
  }
}
for (const m of ['crit', 'storageCap', 'newItem', 'value', 'setMult', 'cap', 'successRate', 'maxed', 'total', 'startStage', 'chooseRev', 'reroll', 'addCons', 'consCap', 'gainCons',
  'canSlot', 'slotCons', 'unslotCons', 'moveCons', 'beginPlay', 'place', 'lift', 'take', 'canTribute', 'tribute', 'untribute', 'canStore', 'store', 'canEnchant', 'enchant', 'fee', 'left', 'canUse', 'use',
  'canConfirm', 'confirm', 'jailCost', 'jailRerollCost', 'jailBuy', 'jailReroll', 'openShop', 'ghostRerollCost', 'ghostReroll', 'price', 'buy'])
  Game.prototype[m] = function (...a) { return this.run(m, a); };
