import DATA from './options.json' with {type: 'json'};

// Game rules for the playable build: a port of sim/sim.py v0.7c (normal mode), with each step chosen by the player
// instead of a bot. Keep the numbers in step with the sim; the sim is the balance source.
// v0.8: Diablo-style options from options.json; each option shows its value and its tier's [min ~ max] band.
// Differences from the sim (the bot's automatic choices become the player's): 축복 주문서, 지정 주문서, 응축된 마나,
// 망각의 가루, 정화, 정화의 촛불, 문장 덧칠, 면죄부 and 슬롯 확장 주문서 are used by hand. 보호 두루마리 and 안정의 물약
// still fire on their own. A forgiven stage (유예) still opens the merchant. Hard mode is not in this build.

// ---------------------------------------------------------------- data (sim: OPT, TYPES, ...)
// options (Diablo-style, 64): game/options.json, shared with the sim. option: {c: base price, fam, el, per, dec, unit}
export const OPT = DATA.options;
export const TYPES = Object.fromEntries(Object.entries(DATA.types).map(([t, d]) => [t, [d.cat, d.pool]]));   // item type: [category, {option: slot coefficient}]
// an option's tier T has the value band [per*T ~ per*(T+1) - step]; it.roll[o] = which value in the band (0 = bottom)
// enchant numbers in one place, so the tuning page (tune.html) can change them live; the defaults are the game's
export const ENCH = {
  critStart: .03, critUp: .01, critMs: 2000,          // 대성공: starting chance, +chance per success that misses, window length (ms)
  srBase: .90, srTier: .02, srMin: .25, srMax: .95,   // success rate: base − per tier (sum of the item's tiers), floor, ceiling
  blessAdd: .25,                                      // 축복 주문서: + success rate
  pOk: [2, 5], pFail: [10, 20],                       // destruction chance added (%) on a success / a failure: uniform in [lo, hi]
  gain: [70, 25, 5],                                  // a full item's success raises an option +1 / +2 / +3 with these weights
  // at the stage's tier cap the same option again re-rolls its value inside a window around the current one (reW × the band's width,
  // reUp of it above, the rest below: it can come out lower); at the band's top it breaks through instead, up to breakUp tiers over the cap
  breakUp: 1, reW: 1, reUp: .7,
};
const step = o => 10 ** -OPT[o].dec, nVals = o => Math.round(OPT[o].per / step(o));
export const rollPos = (it, o) => it.roll?.[o] == null ? .5 : it.roll[o] / (nVals(o) - 1);   // 0 .. 1 in the band
export function optText(it, o) {   // e.g. "공격력 +27 [25 ~ 28]"
  const d = OPT[o], t = it.opts[o], f = x => x.toLocaleString('ko-KR', {minimumFractionDigits: d.dec, maximumFractionDigits: d.dec}) + d.unit;
  const lo = d.per * t, hi = lo + d.per - step(o), v = lo + (it.roll?.[o] ?? Math.floor(nVals(o) / 2)) * step(o);
  return `${o} +${f(v)} [${f(lo)} ~ ${f(hi)}]`;
}
export const TYPE_NAME = {'근접': '근접 무기', '원거리': '원거리 무기', '마법': '마법 무기', '갑옷': '갑옷', '투구': '투구', '부츠': '부츠', '반지': '반지', '목걸이': '목걸이'};
export const TYPE_ICON = {'근접': 'melee', '원거리': 'ranged', '마법': 'magic', '갑옷': 'armor', '투구': 'helmet', '부츠': 'boots', '반지': 'ring', '목걸이': 'necklace'};
const ITEM_BASE = 1500, PRICE_R = 2.35, N_SETS = 5;
// item names, Diablo-style: prefix of the priciest option + suffix of the second + type noun ("잔혹한 고래의 검")
const optBase = (it, o) => OPT[o].c * TYPES[it.type][1][o] * PRICE_R ** (it.opts[o] - 1) * (.8 + .4 * rollPos(it, o));
export function itemName(it) {
  const [a, b] = Object.keys(it.opts).sort((x, y) => optBase(it, y) - optBase(it, x));
  return [a && OPT[a].pre, b && OPT[b].suf + '의', DATA.types[it.type].noun].filter(Boolean).join(' ');
}
export const SET_NAME = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ'];   // placeholder set names until the designer names them
export const TARGETS = [3000, 4830, 9600, 19300, 39400, 66100, 171000, 362000, 779000, 1910000, 3200000, 7200000, 16000000, 42000000, 68000000, 239000000, 572000000, 1940000000, 3400000000, 10000000000];
export const tierFloor = s => 1 + Math.floor(3 * (s - 1) / 4);
export const tierCap = s => tierFloor(s) + 3;

// relics: name -> [grade, description]
export const RELICS = {
  '수호의 부적': ['전설', '스테이지마다 파괴를 한 번 막는다'],
  '확장의 룬': ['전설', '새로 나오는 장비의 옵션 칸 +1'],
  '축복의 성배': ['희귀', '성공률 +8%p'],
  '고요한 마법진': ['희귀', '성공할 때 쌓이는 파괴 확률 −1.5%p'],
  '견습생의 마법서': ['일반', '아이템마다 처음 3번의 부여는 파괴되지 않는다'],
  '무기고 열쇠:무기': ['희귀', '새로 나오는 무기의 옵션 칸 +1'],
  '무기고 열쇠:방어구': ['희귀', '새로 나오는 방어구의 옵션 칸 +1'],
  '무기고 열쇠:악세사리': ['희귀', '새로 나오는 악세사리의 옵션 칸 +1'],
  '대마법사의 인장': ['전설', 'T10 이상 옵션의 값 ×1.5'],
  '수전노의 동전': ['일반', '초과 상납으로 받는 G +50%'],
  '매듭 부적': ['일반', '실패해도 30% 확률로 티어가 내려가지 않는다'],
  '수집가의 문장': ['희귀', '세트 배수 +1'],
  '혈통서': ['전설', '새 세트 문장이 50% 확률로 보관 중인 세트와 같아진다'],
  '유령의 가방': ['희귀', '보관함 +2칸'],
  '이른 각성': ['희귀', '세트·고유 판정이 T6 대신 T4부터'],
  '원소 숭배:화염': ['희귀', '화염 피해가 이번 스테이지 하한 +2 티어 이상이면 아이템 값 ×2.5'],
  '원소 숭배:냉기': ['희귀', '냉기 피해가 이번 스테이지 하한 +2 티어 이상이면 아이템 값 ×2.5'],
  '원소 숭배:번개': ['희귀', '번개 피해가 이번 스테이지 하한 +2 티어 이상이면 아이템 값 ×2.5'],
  '원소 숭배:독': ['희귀', '독 피해가 이번 스테이지 하한 +2 티어 이상이면 아이템 값 ×2.5'],
  '고물상의 저울': ['일반', '파괴된 아이템 값의 10%를 G로 건진다'],
  '별똥별 파편': ['전설', '고유 확률 ×3'],
  '광기의 수정구': ['전설', '티어 상승 +1, 쌓이는 파괴 확률 ×1.5'],
  '유령 계약서': ['희귀', '모든 아이템 값 +30%(합산), 보관함 −2칸'],
  '탐식의 석상': ['성장', '가진 뒤 상납한 아이템 하나마다 아이템 값 배수 +0.1'],
  '파멸의 성배': ['성장', '가진 뒤 파괴된 아이템 하나마다 아이템 값 배수 +0.15'],
  '순수의 결정': ['전설', '같은 계열 옵션이 하나 더 있을 때마다 아이템 값 ×(1+0.4)'],
};
const GROW = new Set(['탐식의 석상', '파멸의 성배']);
const MULT_RELICS = new Set([...GROW, '순수의 결정', ...['화염', '냉기', '번개', '독'].map(e => '원소 숭배:' + e)]);
const MULT_FROM = 6, GROW_W = 4, ELEM_UP = 2, OPT_EQUIP = .10;
const PRICE = {'소모품': 4, '장비': 8, '장비+옵션': 15, '일반': 10, '희귀': 20, '성장': 30, '전설': 40};
// gold: base% of the stage target, x1.3 per merchant visit after the first, rounded to 2 significant digits; x2 per repeat
export const shopPrice = (base, stage, bought, target, disc = 1) => +(base / 100 * target * 1.3 ** (Math.floor(stage / 3) - 1)).toPrecision(2) * 2 ** bought * disc;

// consumables: name -> [use, description]. use: auto = fires by itself, item = on the altar item, opt = on a chosen option, stage = this stage
export const CONS = {
  '슬롯 확장 주문서': ['item', '제단 아이템의 옵션 칸 +1'],
  '정화의 촛불': ['opt', '고른 옵션을 지워 칸을 비운다'],
  '보호 두루마리': ['auto', '파괴를 한 번 막는다 (자동)'],
  '안정의 물약': ['auto', '실패할 때 티어 하락을 한 번 막는다 (자동)'],
  '축복 주문서': ['item', '다음 성공까지 성공률 +25%p'],
  '지정 주문서': ['opt', '다음 성공 때 고른 옵션의 티어가 오른다 (칸이 다 찼을 때)'],
  '응축된 마나': ['opt', '고른 옵션 +1티어 (판정 없음)'],
  '망각의 가루': ['item', '제단 아이템의 파괴 확률 절반'],
  '문장 덧칠': ['item', '제단 아이템의 세트 문장을 다시 굴린다'],
  '면죄부': ['stage', '이번 스테이지 목표액 −15%'],
  '정화': ['item', '제단 아이템의 파괴 확률을 0으로'],
};
const SHOP_CONS = Object.keys(CONS).filter(c => c !== '정화');   // 정화 comes only from the revelation
export const GHOST_REROLLS = 2, GHOST_REROLL_PCT = 7;   // the ghost merchant's rerolls per visit; each costs 7% of the stage target more than the last (7%, 14%)
export const REV_REROLLS = 2, JAIL_N = 3, JAIL_REROLLS = 1, JAIL_PCT = 6, JAIL_REROLL_PCT = 3;   // per stage: revelation rerolls (paid), the jailer's wares and his paid rerolls; prices in % of this stage's target
export const jailPrice = (target, disc = 1, pct = JAIL_PCT) => +(pct / 100 * target).toPrecision(2) * disc;   // a consumable: 6% of this stage's target, a reroll 3%

// revelations: name -> [grade, first stage, max stacks, description]
const TYPE_KEYS = Object.keys(TYPES);
export const REV = {
  '굳은 손': ['일반', 2, 3, '성공할 때 쌓이는 파괴 확률 −0.5%p'], '침착': ['일반', 2, 3, '실패할 때 쌓이는 파괴 확률 −2%p'],
  '첫 숨': ['일반', 2, 1, '아이템의 첫 부여는 파괴 확률이 쌓이지 않는다'], '집중': ['일반', 2, 5, '성공률 +3%p'],
  '희생양': ['희귀', 2, 1, '실패하면 가장 낮은 옵션의 티어가 내려간다'], '잔불': ['일반', 2, 1, '아이템이 파괴되면 이번 스테이지 성공률 +15%p'],
  '도약': ['일반', 2, 3, '티어 +2 확률 +5%p'], '선명한 문양': ['일반', 2, 2, '새 옵션이 25% 확률로 한 티어 위에서 시작'],
  '편애': ['희귀', 4, 2, '20% 확률로 가장 높은 옵션의 티어가 오른다'], '갈림길': ['희귀', 4, 1, '새 옵션 후보 둘 중 값이 큰 쪽이 붙는다'],
  ...Object.fromEntries(TYPE_KEYS.map(t => [`부위:${t}`, ['일반', 2, 99, `${TYPE_NAME[t]} 값 +15%(합산)`]])),
  ...Object.fromEntries(['공격', '방어', '마법'].map(f => [`계열:${f}`, ['일반', 2, 99, `${f} 계열 옵션 값 +20%`]])),
  '조화': ['희귀', 4, 2, '옵션 3개 이상이 모두 T3 이상이면 값 +25%(합산)'], '순수': ['희귀', 7, 1, '옵션이 하나뿐인 아이템 값 ×1.6'],
  '의식': ['일반', 2, 2, '한 스테이지에 3개 이상 상납하면 합계 +10%'],
  '이자': ['일반', 2, 2, '스테이지 시작 때 보유 G의 10% (목표액의 5%까지)'], '고물 줍기': ['일반', 2, 2, '파괴된 아이템 값의 10%를 G로'],
  '흥정': ['일반', 2, 3, '상인 가격 −10%'], '넘치는 잔': ['희귀', 4, 2, '초과 상납으로 받는 G +20%'],
  '문장의 메아리': ['희귀', 4, 3, '세트 확률 +1.5%p'], '별의 속삭임': ['희귀', 4, 2, '고유 확률 +0.1%p'],
  '혈맹': ['희귀', 4, 2, '세트 배수 +0.3'], '빈 선반': ['희귀', 4, 2, '보관함 +1칸'], '시약 주머니': ['희귀', 4, 2, '소모품 슬롯 +1칸'],
  '피의 계약': ['저주', 4, 99, '티어 상한 +1, 부여할 때마다 파괴 확률 +1%p 더'], '탐욕': ['저주', 4, 99, '아이템 값 +20%(합산), 목표액 ×1.1 (계속)'],
  '무모함': ['저주', 4, 1, '성공률 +10%p, 실패하면 티어가 2 내려간다'], '공허 계약': ['저주', 4, 99, '다음 상인의 유물 하나가 무료, 보관함 −1칸'],
  '유예': ['저주', 4, 1, '목표 미달을 한 번 봐준다, 목표액 ×1.15 (계속)'], '굶주림': ['저주', 4, 99, '이번 스테이지 아이템 2개, 목표액 ×0.65'],
  '공물': ['일반', 2, 99, '목표액의 15%를 G로 받는다'], '석상의 선물': ['일반', 2, 99, '무작위 소모품 하나'], '정화': ['일반', 4, 99, '소모품 "정화" 하나 (파괴 확률을 0으로)'],
  '증폭': ['희귀', 7, 3, '아이템 값 ×1.25'], '공명': ['희귀', 7, 2, '성장 유물 효과 +50%'], '결속': ['희귀', 7, 2, '세트 배수 ×1.5'],
};
const REV_GRADE_W = {'일반': 70, '희귀': 22, '저주': 8};

// ---------------------------------------------------------------- rng
export function rng(seed = (Math.random() * 2 ** 32) >>> 0) {   // mulberry32
  const r = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.uni = (a, b) => a + (b - a) * r();
  r.pick = xs => xs[Math.floor(r() * xs.length)];
  r.wpick = (xs, w) => { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < xs.length; i++) if ((x -= w[i]) < 0) return i; return xs.length - 1; };
  return r;
}
const count = (o, k) => o[k] || 0;
const iga = w => (w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '이' : '가';   // Korean subject particle after w

// ---------------------------------------------------------------- the game
let nextId = 1;
export class Game {
  constructor(seed) {
    this.R = rng(seed);
    this.relics = new Set(); this.rev = {}; this.cons = {}; this.belt = []; this.storage = []; this.floor = [];   // belt: the consumable kinds in the slots, in order; the rest wait in the 시약 탁자's drawer
    this.G = 0; this.tmult = 1; this.forgive = 0; this.hunger = false; this.freeRelic = 0; this.grow = {};
    this.critP = ENCH.critStart; this.critUntil = 0; this.clock = () => Date.now();   // 대성공: chance, and when its window closes (ms)
    this.stage = 0; this.log = []; this.startStage(1);
  }
  // 대성공 window open? Once it has run out the chance goes back to the start
  crit() { if (this.critUntil && this.clock() >= this.critUntil) { this.critUntil = 0; this.critP = ENCH.critStart; } return this.critUntil > 0; }
  say(t) { this.log.push(t); if (this.log.length > 60) this.log.shift(); }

  // ----- item and price (sim: new_item, value, item_mult, set_mult, storage_cap)
  storageCap() { return Math.max(0, 6 + 2 * this.relics.has('유령의 가방') + count(this.rev, '빈 선반') - 2 * this.relics.has('유령 계약서') - count(this.rev, '공허 계약')); }
  newItem() {
    const t = this.R.pick(TYPE_KEYS), cat = TYPES[t][0];
    const id = nextId++;   // art: picks the item's picture among its type's variants (play.js), kept when a shop copy gets a new id
    return {id, art: id, type: t, cat, opts: {}, slots: 3 + this.relics.has('확장의 룬') + this.relics.has('무기고 열쇠:' + cat), special: null, p: 0, n: 0, q: this.R.uni(.9, 1.1), roll: {}};
  }
  value(it) {
    let s = 0;
    for (const [o, t] of Object.entries(it.opts)) {
      let v = optBase(it, o) * (1 + .2 * count(this.rev, '계열:' + OPT[o].fam));
      if (t >= 10 && this.relics.has('대마법사의 인장')) v *= 1.5;
      s += v;
    }
    let add = .15 * count(this.rev, '부위:' + it.type) + .2 * count(this.rev, '탐욕') + .3 * this.relics.has('유령 계약서');
    const ts = Object.values(it.opts);
    if (ts.length >= 3 && Math.min(...ts) >= 3) add += .25 * count(this.rev, '조화');
    return (ITEM_BASE + s) * it.q * (1 + add) * this.itemMult(it);
  }
  itemMult(it) {
    const fams = {}, els = new Set();
    for (const [o, t] of Object.entries(it.opts)) { fams[OPT[o].fam] = (fams[OPT[o].fam] || 0) + 1; if (OPT[o].el && t >= tierFloor(this.stage) + ELEM_UP) els.add(OPT[o].el); }
    let m = 1.25 ** count(this.rev, '증폭') * (it.special === 'unique' ? 5 : 1);
    if (Object.keys(it.opts).length === 1 && count(this.rev, '순수')) m *= 1.6;
    for (const e of els) if (this.relics.has('원소 숭배:' + e)) m *= 2.5;
    const fv = Object.values(fams);
    if (this.relics.has('순수의 결정') && fv.length) m *= 1 + .4 * (Math.max(...fv) - 1);
    const k = 1 + .5 * count(this.rev, '공명');
    return m * (1 + .10 * k * count(this.grow, '탐식의 석상')) * (1 + .15 * k * count(this.grow, '파멸의 성배'));
  }
  setMult(items) {
    const n = items.length; if (n < 2) return 1;
    const m = n === 2 ? 1.8 : (new Set(items.map(i => i.cat)).size === 3 ? 4 : 3);
    return (m + this.relics.has('수집가의 문장') + .3 * count(this.rev, '혈맹')) * 1.5 ** count(this.rev, '결속');
  }
  setT(it, o, t) {   // set an option's tier; a changed tier rolls a new value in its band (sim: set_t)
    if (t <= 0) { delete it.opts[o]; delete it.roll[o]; return; }
    if (it.opts[o] !== t) it.roll[o] = Math.floor(this.R() * nVals(o));
    it.opts[o] = t;
  }
  cap() { return tierCap(this.stage) + count(this.rev, '피의 계약'); }
  successRate(it) {
    if (!it.n) return 1;   // an item's first enchant always succeeds
    const tiers = Object.values(it.opts).reduce((a, b) => a + b, 0);
    let sr = Math.min(ENCH.srMax, Math.max(ENCH.srMin, ENCH.srBase - ENCH.srTier * tiers) + .03 * count(this.rev, '집중') + .08 * this.relics.has('축복의 성배') + .10 * count(this.rev, '무모함') + this.ember);
    if (it.blessed) sr = Math.min(ENCH.srMax, sr + ENCH.blessAdd);
    return sr;
  }
  maxed(it) { return Object.keys(it.opts).length >= it.slots && Object.values(it.opts).every(t => t >= this.cap() + ENCH.breakUp); }

  // ----- tribute pile: set items group by set (distinct types, 3 at most), the rest stand alone
  groups(items = this.pile) {
    const out = [], bySet = {};
    for (const it of items) Array.isArray(it.special) ? (bySet[it.special[1]] ||= []).push(it) : out.push([it]);
    for (const xs of Object.values(bySet)) {
      const left = [...xs];
      while (left.length) {
        const g = [], types = new Set();
        for (const x of [...left]) if (g.length < 3 && !types.has(x.type)) { g.push(x); types.add(x.type); left.splice(left.indexOf(x), 1); }
        out.push(g);
      }
    }
    return out;
  }
  total(items = this.pile) {
    const s = this.groups(items).reduce((a, g) => a + g.reduce((b, x) => b + this.value(x), 0) * this.setMult(g), 0);
    return s * (items.length >= 3 ? 1 + .1 * count(this.rev, '의식') : 1);
  }

  // ----- stage flow
  startStage(s) {
    this.stage = s; this.baseTarget = TARGETS[s - 1]; this.rerolls = REV_REROLLS; this.pardoned = false;
    if (s > 1) {   // resonance: stored items keep pace with the rising floor
      const up = tierFloor(s) - tierFloor(s - 1);
      if (up) for (const x of this.storage) for (const o in x.opts) x.opts[o] = Math.max(x.opts[o], Math.min(tierCap(s), x.opts[o] + up));   // a broken-through tier is kept
      if (up) this.say(`방의 마력이 올랐다: 새 옵션 T${tierFloor(s)}~T${tierCap(s)}`);
    }
    if (count(this.rev, '이자')) { const g = Math.min(.1 * this.rev['이자'] * this.G, .05 * this.rev['이자'] * this.baseTarget); this.G += g; if (g) this.say(`이자 +${Math.round(g)}G`); }
    if (s >= 2) { this.phase = 'rev'; this.offers = this.rollOffers(); }
    else this.beginPlay();
  }
  rollOffers() {   // sim: pick_revelation (3 offers, at least one 일반)
    const avail = Object.keys(REV).filter(n => this.stage >= REV[n][1] && count(this.rev, n) < REV[n][2]), offers = [];
    while (offers.length < 3) {
      const needCommon = offers.length === 2 && !offers.some(o => REV[o][0] === '일반');
      const grades = needCommon ? ['일반'] : Object.keys(REV_GRADE_W).filter(g => avail.some(n => REV[n][0] === g));
      const g = grades[this.R.wpick(grades, grades.map(x => REV_GRADE_W[x]))];
      const c = avail.filter(n => REV[n][0] === g && !offers.includes(n));
      if (c.length) offers.push(this.R.pick(c));
    }
    return offers;
  }
  chooseRev(n) {
    if (this.phase !== 'rev') return;
    const t = this.baseTarget * this.tmult;
    if (n === null) { this.G += .05 * t; this.say(`계시를 건너뛰었다: +${Math.round(.05 * t)}G`); return this.beginPlay(); }
    if (!this.offers.includes(n)) return;
    this.rev[n] = count(this.rev, n) + 1; this.say(`계시: ${n}`);
    if (n === '탐욕') this.tmult *= 1.1;
    else if (n === '유예') { this.forgive++; this.tmult *= 1.15; }
    else if (n === '굶주림') this.hunger = true;
    else if (n === '공허 계약') this.freeRelic++;
    else if (n === '공물') this.G += .15 * t;
    else if (n === '석상의 선물') this.addCons(this.R.pick(SHOP_CONS));
    else if (n === '정화') this.addCons('정화');
    this.beginPlay();
  }
  reroll() {
    const fee = .05 * this.baseTarget * this.tmult;
    if (this.phase !== 'rev' || !this.rerolls || this.G < fee) return false;
    this.G -= fee; this.rerolls--; this.offers = this.rollOffers(); this.say(`계시를 다시 굴렸다: −${Math.round(fee)}G`); return true;
  }
  addCons(c) { this.say(`소모품: ${c}${this.gainCons(c) ? '' : ' (슬롯이 차서 시약 탁자에 보관)'}`); }
  // consumables: only the ones in a slot can be used (or work by themselves); 3 slots, more only from a revelation.
  // A new kind goes into a free slot; with the slots full it waits in the 시약 탁자's drawer until the player slots it there
  consCap() { return 3 + count(this.rev, '시약 주머니'); }
  gainCons(c) { this.cons[c] = count(this.cons, c) + 1; if (!this.belt.includes(c) && this.belt.length < this.consCap()) this.belt.push(c); return this.belt.includes(c); }
  ready(c) { return this.belt.includes(c) && count(this.cons, c) > 0; }
  spend(c) { if (--this.cons[c] <= 0) { delete this.cons[c]; this.belt = this.belt.filter(x => x !== c); } }
  canSlot(c) { return this.phase === 'play' && count(this.cons, c) > 0 && !this.belt.includes(c) && this.belt.length < this.consCap(); }
  slotCons(c) { if (!this.canSlot(c)) return false; this.belt.push(c); return true; }
  unslotCons(c) { if (this.phase !== 'play' || !this.belt.includes(c)) return false; this.belt = this.belt.filter(x => x !== c); return true; }
  moveCons(c, i) {   // a drag on the 시약 탁자: i = slot index (what sits there goes back to the drawer, or swaps places if c was slotted), -1 = into the drawer
    if (this.phase !== 'play' || !(count(this.cons, c) > 0)) return false;
    if (i < 0) return this.unslotCons(c);
    const j = this.belt.indexOf(c), cap = this.consCap();
    if (i >= cap) return false;
    if (j >= 0) { if (i < this.belt.length) [this.belt[i], this.belt[j]] = [this.belt[j], this.belt[i]]; return i !== j && i < this.belt.length; }
    if (i < this.belt.length) this.belt[i] = c; else if (this.belt.length < cap) this.belt.push(c); else return false;
    return true;
  }
  beginPlay() {
    this.target = this.baseTarget * this.tmult; let n = 3;
    if (this.hunger) { this.hunger = false; this.target *= .65; n = 2; }
    this.guardUsed = false; this.ember = 0; this.pile = []; this.altar = null; this.sel = null;
    this.floor = Array.from({length: n}, () => this.newItem());
    this.phase = 'play'; this.say(`스테이지 ${this.stage}: 목표 ${Math.round(this.target)}G, 아이템 ${this.floor.length}개`);
    this.jail = this.rollJail(); this.jailRerolls = JAIL_REROLLS;
    if (this.stage === 1 || this.stage % 3 === 0 && this.stage < 20) this.openShop();   // stage 1: shortcut: a preview so the designer can see the merchant, drop it once checked (index.html apply too)
  }

  // ----- play: move items between floor, altar, storage and the tribute pile
  place(id) {   // floor or storage -> altar; a floor item placed on a full altar knocks the old one back to the floor
    if (this.phase !== 'play') return false;
    let i = this.floor.findIndex(x => x.id === id);
    if (i >= 0) {
      const it = this.floor.splice(i, 1)[0];
      if (this.altar) { const n = itemName(this.altar); this.floor.push(this.altar); this.say(`${n}${iga(n)} 제단에서 떨어졌다`); }
      this.altar = it;
    }
    else if (!this.altar && (i = this.storage.findIndex(x => x.id === id)) >= 0) { this.altar = this.storage.splice(i, 1)[0]; this.altar.mustEnchant = true; }
    else return false;
    this.sel = null; return true;
  }
  lift() {   // altar -> floor: the character takes the item back up to carry it to the shelf or the tribute window
    if (this.phase !== 'play' || !this.altar) return null;
    const it = this.altar; this.altar = null; this.sel = null; this.floor.push(it); return it.id;
  }
  take(id) {   // storage -> floor, in the character's hands; it must be enchanted once before it can be tributed
    const i = this.phase === 'play' ? this.storage.findIndex(x => x.id === id) : -1;
    if (i < 0) return false;
    const it = this.storage.splice(i, 1)[0]; it.mustEnchant = true; this.floor.push(it); return true;
  }
  held(id) { return id == null ? this.altar : this.floor.find(x => x.id === id); }   // no id: the altar's item; else a carried floor item
  unhold(it) { if (it === this.altar) this.altar = null; else this.floor.splice(this.floor.indexOf(it), 1); }
  canTribute(id) { const it = this.held(id); return this.phase === 'play' && !!it && !it.mustEnchant; }
  tribute(id) {
    if (!this.canTribute(id)) return false;
    const it = this.held(id); this.pile.push(it); this.say(`상납: ${itemName(it)} ${Math.round(this.value(it))}G`); this.unhold(it); return true;
  }
  untribute(id) {   // tribute pile -> floor, in the character's hands: until the tribute is confirmed an item can be taken back
    const i = this.phase === 'play' ? this.pile.findIndex(x => x.id === id) : -1;
    if (i < 0) return false;
    const it = this.pile.splice(i, 1)[0]; this.floor.push(it); this.say(`회수: ${itemName(it)}`); return true;
  }
  canStore(id) { return this.phase === 'play' && !!this.held(id) && this.storage.length < this.storageCap(); }
  store(id) {
    if (!this.canStore(id)) return false;
    const it = this.held(id); delete it.mustEnchant; delete it.aim; delete it.blessed;
    this.storage.push(it); this.unhold(it); return true;
  }
  canEnchant() { return this.phase === 'play' && this.altar && !this.maxed(this.altar); }

  // sim: the loop body of enchant_item. Returns 'success' | 'fail' | 'saved' | 'destroyed'
  enchant() {
    if (!this.canEnchant()) return null;
    const it = this.altar, R = this.R, opts = it.opts, cap = this.cap(), full = Object.keys(opts).length >= it.slots;
    const price = this.value(it), sr = this.successRate(it), name = itemName(it);
    delete it.mustEnchant;
    const safe = this.relics.has('견습생의 마법서') && it.n < 3;
    const first = !it.n;   // the first enchant: no destruction, no failure, no 대성공
    if (!safe && !first && !this.crit() && R() < it.p) {   // nothing breaks while the 대성공 window is open
      if (this.relics.has('수호의 부적') && !this.guardUsed) { this.guardUsed = true; this.say('수호의 부적이 파괴를 막았다'); return 'saved'; }
      if (this.ready('보호 두루마리')) { this.spend('보호 두루마리'); this.say('보호 두루마리가 파괴를 막았다'); return 'saved'; }
      const share = .10 * count(this.rev, '고물 줍기') + .10 * this.relics.has('고물상의 저울');
      this.G += share * price; this.altar = null; this.sel = null;
      if (this.relics.has('파멸의 성배')) this.grow['파멸의 성배'] = count(this.grow, '파멸의 성배') + 1;
      if (count(this.rev, '잔불')) this.ember = .15;
      this.say(`${name}${iga(name)} 부서졌다${share ? ` (+${Math.round(share * price)}G)` : ''}`); return 'destroyed';
    }
    it.n++;
    const noAcc = count(this.rev, '첫 숨') && it.n === 1, k = this.relics.has('광기의 수정구') ? 1.5 : 1;
    if (first || this.crit() || R() < sr) {   // no failure while the 대성공 window is open
      it.blessed = false;
      // 대성공: rolled on a success outside the window; a miss adds 1%p. In the window every option granted gets its band's top value
      let crit = this.crit(), started = false;
      if (!crit && !first) { if (R() < this.critP) { this.critUntil = this.clock() + ENCH.critMs; crit = started = true; } else this.critP = Math.min(1, this.critP + ENCH.critUp); }
      const maxRoll = o => { if (crit && o) it.roll[o] = nVals(o) - 1; };
      const capHit = o => {   // the option is at (or over) the cap: break through from the band's top, else a new value in the window (ENCH.reW / reUp)
        const n = nVals(o), c = it.roll[o] ?? Math.floor(n / 2);
        if (c >= n - 1 && opts[o] < cap + ENCH.breakUp) { this.setT(it, o, opts[o] + 1); maxRoll(o); return '돌파! '; }
        if (crit) { maxRoll(o); return ''; }
        const w = ENCH.reW * (n - 1), lo = c - (1 - ENCH.reUp) * w, hi = c + ENCH.reUp * w;
        it.roll[o] = Math.max(0, Math.min(n - 1, Math.round(lo + R() * (hi - lo)))); return '';
      };
      if (!noAcc) it.p += Math.max(.5, R.uni(...ENCH.pOk) - .5 * count(this.rev, '굳은 손') - 1.5 * this.relics.has('고요한 마법진') + count(this.rev, '피의 계약')) * k / 100;
      let msg;
      if (!full) {
        const pool = Object.keys(TYPES[it.type][1]), w = x => OPT[x].c * TYPES[it.type][1][x];
        let o = R.pick(pool);
        if (count(this.rev, '갈림길')) { const o2 = R.pick(pool); if (w(o2) > w(o)) o = o2; }
        const t0 = tierFloor(this.stage) + (R() < .25 * count(this.rev, '선명한 문양'));
        const had = o in opts; let pre = '';
        if (had && opts[o] >= cap) pre = capHit(o); else { this.setT(it, o, Math.min(cap, had ? opts[o] + 1 : t0)); maxRoll(o); }
        msg = `${pre}${had ? '' : '새 옵션 '}${optText(it, o)} (T${opts[o]})`;
      } else {
        const cands = Object.keys(opts).filter(o => opts[o] < cap + ENCH.breakUp), top = () => cands.reduce((a, b) => opts[b] > opts[a] ? b : a);
        let o = null;
        if (cands.includes(it.aim) && this.ready('지정 주문서')) { this.spend('지정 주문서'); o = it.aim; delete it.aim; }
        else if (cands.length && R() < .2 * count(this.rev, '편애')) o = top();
        else if (cands.length) o = R.pick(cands);
        const d = count(this.rev, '도약') * 5, gain = [1, 2, 3][R.wpick([1, 2, 3], [ENCH.gain[0] - d, ENCH.gain[1] + d, ENCH.gain[2]])] + this.relics.has('광기의 수정구');
        let pre = '';
        if (o && opts[o] >= cap) pre = capHit(o); else if (o) { this.setT(it, o, Math.min(cap, opts[o] + gain)); maxRoll(o); }
        msg = o ? `${pre}${optText(it, o)} (T${opts[o]})` : '더 오를 옵션이 없다';
      }
      // special roll (set 5% / unique 0.2%) once the item has a T6+ option (T4+ with 이른 각성)
      if (it.special === null && Math.max(...Object.values(opts)) >= (this.relics.has('이른 각성') ? 4 : 6)) {
        const pu = .002 * (this.relics.has('별똥별 파편') ? 3 : 1) + .001 * count(this.rev, '별의 속삭임'), ps = .05 + .015 * count(this.rev, '문장의 메아리'), x = R();
        if (x < pu) { it.special = 'unique'; msg += ' · 고유 아이템이 되었다!'; }
        else if (x < pu + ps) {
          let sid = Math.floor(R() * N_SETS);
          const held = this.storage.filter(i => Array.isArray(i.special)).map(i => i.special[1]);
          if (held.length && this.relics.has('혈통서') && R() < .5) sid = mode(held);
          it.special = ['set', sid]; msg += ` · 세트 문장 ${SET_NAME[sid]} 새김!`;
        }
      }
      this.say(`${started ? '대성공! ' : '성공: '}${msg}${crit ? ' (최고 수치)' : ''}`); it.p = Math.min(it.p, 1); return 'success';
    }
    if (!noAcc) it.p += Math.max(1, R.uni(...ENCH.pFail) - 2 * count(this.rev, '침착') + count(this.rev, '피의 계약')) * k / 100;
    let msg = '실패';
    const keys = Object.keys(opts);
    if (keys.length) {
      if (this.ready('안정의 물약')) { this.spend('안정의 물약'); msg += ' · 안정의 물약이 티어 하락을 막았다'; }
      else if (this.relics.has('매듭 부적') && R() < .3) msg += ' · 매듭 부적이 티어 하락을 막았다';
      else {
        const o = count(this.rev, '희생양') ? keys.reduce((a, b) => opts[b] < opts[a] ? b : a) : R.pick(keys);
        this.setT(it, o, opts[o] - (count(this.rev, '무모함') ? 2 : 1));
        if (!(o in opts)) { msg += ` · ${o}${iga(o)} 사라졌다`; if (it.aim === o) delete it.aim; }
        else msg += ` · ${optText(it, o)} (T${opts[o]})`;
      }
    }
    it.p = Math.min(it.p, 1); this.say(msg); return 'fail';
  }

  // ----- consumables used by hand
  canUse(c) {
    if (this.phase !== 'play' || !this.ready(c)) return false;
    const [use] = CONS[c], it = this.altar;
    if (use === 'auto') return false;
    if (use === 'stage') return !this.pardoned;
    if (!it) return false;
    if (use === 'opt') {
      if (!(this.sel in it.opts)) return false;
      if (c === '응축된 마나') return it.opts[this.sel] < this.cap();
      if (c === '지정 주문서') return it.aim !== this.sel;
      return true;
    }
    if (c === '축복 주문서') return !it.blessed;
    if (c === '망각의 가루' || c === '정화') return it.p > 0;
    if (c === '문장 덧칠') return Array.isArray(it.special);
    return true;
  }
  use(c) {
    if (!this.canUse(c)) return false;
    const it = this.altar, o = this.sel;
    if (c !== '지정 주문서') this.spend(c);   // 지정 주문서 is spent when it takes effect
    if (c === '면죄부') { this.pardoned = true; this.target *= .85; }
    else if (c === '슬롯 확장 주문서') it.slots++;
    else if (c === '축복 주문서') it.blessed = true;
    else if (c === '망각의 가루') it.p /= 2;
    else if (c === '정화') it.p = 0;
    else if (c === '문장 덧칠') it.special = ['set', Math.floor(this.R() * N_SETS)];
    else if (c === '정화의 촛불') { this.setT(it, o, 0); if (it.aim === o) delete it.aim; this.sel = null; }
    else if (c === '응축된 마나') this.setT(it, o, it.opts[o] + 1);
    else if (c === '지정 주문서') it.aim = o;
    this.say(`${c} 사용`); return true;
  }

  // ----- confirm the stage
  canConfirm() { return this.phase === 'play' && !this.altar && !this.floor.length; }
  confirm() {
    if (!this.canConfirm()) return null;
    const paid = this.total(), n = this.pile.length;
    if (paid < this.target) {
      if (this.forgive) { this.forgive--; this.say('목표 미달, 유예로 넘어갔다'); this.afterStage(); return 'forgiven'; }
      this.phase = 'over'; this.say('목표 미달: 가시 천장이 떨어졌다'); return 'fail';
    }
    if (this.relics.has('탐식의 석상')) this.grow['탐식의 석상'] = count(this.grow, '탐식의 석상') + n;
    const g = .25 * (paid - this.target) * (1 + .5 * this.relics.has('수전노의 동전') + .2 * count(this.rev, '넘치는 잔'));
    this.G += g; this.say(`상납 성공: ${Math.round(paid)}G / ${Math.round(this.target)}G, +${Math.round(g)}G`);
    this.afterStage(); return 'pass';
  }
  afterStage() {
    this.pile = []; this.slots = null; this.jail = null;   // the merchant and the jailer's wares last one stage
    if (this.stage === 20) { this.phase = 'win'; this.say('봉인이 모두 풀렸다. 해방!'); return; }
    this.startStage(this.stage + 1);
  }

  // ----- the jailer: behind the sealed door, every stage, 3 consumables smuggled in, one of each
  rollJail() { const xs = [...SHOP_CONS]; return Array.from({length: JAIL_N}, () => ({kind: '소모품', x: xs.splice(Math.floor(this.R() * xs.length), 1)[0], n: 0, max: 1})); }
  jailCost(pct) { return jailPrice(this.baseTarget, Math.max(.4, 1 - .1 * count(this.rev, '흥정')), pct); }
  jailRerollCost() { return this.jailCost(JAIL_REROLL_PCT); }
  jailBuy(i) {
    const c = this.jail?.[i];
    if (this.phase !== 'play' || !c || c.n >= c.max) return false;
    const p = this.jailCost(); if (this.G < p) return false;
    this.G -= p; c.n++; const slotted = this.gainCons(c.x); this.say(`간수에게서 샀다: ${c.x} −${Math.round(p)}G${slotted ? '' : ' (슬롯이 차서 시약 탁자에 보관)'}`); return true;
  }
  jailReroll() {
    const p = this.jailRerollCost();
    if (this.phase !== 'play' || !this.jail || !this.jailRerolls || this.G < p) return false;
    this.G -= p; this.jailRerolls--; this.jail = this.rollJail(); this.say(`간수가 다른 물건을 꺼냈다 −${Math.round(p)}G`); return true;
  }

  // ----- the ghost merchant (sim: shop)
  openShop(again = false) {   // again: a reroll, same visit
    const R = this.R, kinds = ['유물', '유물', '소모품', '장비', R.pick(['유물', '장비']), R.pick(['유물', '장비'])];   // one consumable slot only: the jailer sells the rest
    const pool = Object.keys(RELICS).filter(x => !this.relics.has(x) && (this.stage >= MULT_FROM || !MULT_RELICS.has(x)));
    const w = pool.map(x => GROW.has(x) ? GROW_W : 1);
    this.slots = [];
    for (const k of kinds) {
      if (k === '유물' && pool.length) { const i = R.wpick(pool, w), x = pool.splice(i, 1)[0]; w.splice(i, 1); this.slots.push({kind: k, x, base: PRICE[RELICS[x][0]], max: 1, n: 0}); }
      else if (k === '소모품') this.slots.push({kind: k, x: R.pick(SHOP_CONS), base: PRICE[k], max: 3, n: 0});
      else if (k === '장비') {
        const it = this.newItem(), opt = R() < OPT_EQUIP;
        if (opt) this.setT(it, R.pick(Object.keys(TYPES[it.type][1])), tierFloor(this.stage));
        this.slots.push({kind: k, x: it, base: PRICE[opt ? '장비+옵션' : '장비'], max: 3, n: 0});
      }
    }
    if (!again) { this.ghostRerolls = GHOST_REROLLS; this.say('유령 상인이 나타났다'); }
  }
  ghostRerollCost() { return this.jailCost(GHOST_REROLL_PCT * (GHOST_REROLLS - this.ghostRerolls + 1)); }
  ghostReroll() {
    const p = this.ghostRerollCost();
    if (this.phase !== 'play' || !this.slots || !this.ghostRerolls || this.G < p) return false;
    this.G -= p; this.ghostRerolls--; this.openShop(true); this.say(`유령 상인이 다른 물건을 꺼냈다 −${Math.round(p)}G`); return true;
  }
  price(c) {
    if (c.kind === '유물' && this.freeRelic) return 0;
    return shopPrice(c.base, this.stage, c.n, this.baseTarget, Math.max(.4, 1 - .1 * count(this.rev, '흥정')));
  }
  buy(i) {
    const c = this.slots?.[i];
    if (this.phase !== 'play' || !c || c.n >= c.max) return false;
    const p = this.price(c); if (this.G < p) return false;
    if (c.kind === '유물' && this.freeRelic) this.freeRelic--; else this.G -= p;
    c.n++;
    if (c.kind === '유물') this.relics.add(c.x);
    else if (c.kind === '소모품') { if (!this.gainCons(c.x)) this.say(`${c.x}: 슬롯이 차서 시약 탁자에 보관`); }
    else this.floor.push({...structuredClone(c.x), id: nextId++});   // bought equipment lands on the floor at once
    this.say(`구매: ${c.kind === '장비' ? itemName(c.x) : c.x}${p ? ` −${Math.round(p)}G` : ' (무료)'}`); return true;
  }
}
const mode = xs => { const c = {}; for (const x of xs) c[x] = (c[x] || 0) + 1; return +Object.keys(c).reduce((a, b) => c[b] > c[a] ? b : a); };
