//! The game's rules: a port of sim/sim.py v0.7c, with each step chosen by the player instead of a bot.
//! Keep the numbers in step with the sim; the sim is the balance source.
//! v0.8: Diablo-style options from options.json; each option shows its value and its tier's [min ~ max] band.
//! Differences from the sim (the bot's automatic choices become the player's): 축복 주문서, 지정 주문서, 응축된 마나,
//! 망각의 가루, 정화, 정화의 촛불, 문장 덧칠, 면죄부 and 슬롯 확장 주문서 are used by hand. 보호 두루마리 and 안정의 물약
//! still fire on their own. A forgiven stage (유예) still opens the merchant. Hard mode's trials are the sim's DEBUFFS (v0.7b).
use crate::data::{CONS, GATES, RELICS, REV, TARGETS, TRIALS};
use crate::host::{r, r_pick, r_uni, r_wpick, shop_cons};
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashSet};
use std::sync::OnceLock;

const ITEM_BASE: f64 = 300.;
const PRICE_R: f64 = 2.35;
const N_SETS: f64 = 5.;
const SET_NAME: [&str; 5] = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ"]; // placeholder set names until the designer names them
const TYPE_NAME: [(&str, &str, &str); 8] = [
    ("근접", "근접 무기", "melee"), ("원거리", "원거리 무기", "ranged"), ("마법", "마법 무기", "magic"), ("갑옷", "갑옷", "armor"),
    ("투구", "투구", "helmet"), ("부츠", "부츠", "boots"), ("반지", "반지", "ring"), ("목걸이", "목걸이", "necklace"),
];
const GROW: [&str; 2] = ["탐식의 석상", "파멸의 성배"];
const MULT_FROM: i64 = 6; // the merchant offers value-multiplying relics from this stage
const GROW_W: f64 = 4.;
const ELEM_UP: i64 = 2;
const OPT_EQUIP: f64 = 0.10;
const GHOST_REROLLS: i64 = 2; // the ghost merchant's rerolls per visit; each costs 7% of the stage target more than the last (7%, 14%)
const GHOST_REROLL_PCT: f64 = 7.;
// per stage: revelation rerolls (paid), the jailer's wares and his paid rerolls; prices in % of this stage's target
const REV_REROLLS: i64 = 2;
const JAIL_N: usize = 3;
const JAIL_REROLLS: i64 = 1;
const JAIL_PCT: f64 = 6.;
const JAIL_REROLL_PCT: f64 = 3.;
const REV_GRADE_W: [(&str, f64); 3] = [("일반", 70.), ("희귀", 22.), ("저주", 8.)];

fn price_base(kind: &str) -> f64 {
    match kind { "소모품" => 4., "장비" => 8., "장비+옵션" => 15., "일반" => 10., "희귀" => 20., "성장" => 30., "전설" => 40., k => panic!("no price: {k}") }
}
fn is_mult_relic(n: &str) -> bool { GROW.contains(&n) || n == "순수의 결정" || n.starts_with("원소 숭배:") }
fn relic_grade(n: &str) -> &'static str { RELICS.iter().find(|x| x.0 == n).expect("relic").1 }
fn rev_of(n: &str) -> &'static (&'static str, &'static str, i64, i64, &'static str) { REV.iter().find(|x| x.0 == n).expect("revelation") }

pub fn tier_floor(s: i64) -> i64 { 1 + 3 * (s - 1) / 4 }
pub fn tier_cap(s: i64) -> i64 { tier_floor(s) + 3 }

/// rounded as Math.round does
fn round(x: f64) -> f64 { (x + 0.5).floor() }

/// 2 significant digits, a tie rounds up (as toPrecision does; Rust's own formatting rounds ties to even)
fn round2(x: f64) -> f64 {
    let s = format!("{x:.60e}"); // the exact decimal value: "d.ddd…e±x"
    let (m, e) = s.split_once('e').unwrap();
    let d = |i: usize| (m.as_bytes()[i] - b'0') as i64;
    format!("{}e{}", d(0) * 10 + d(2) + (d(3) >= 5) as i64, e.parse::<i64>().unwrap() - 1).parse().unwrap()
}
/// base% of the stage target, x1.3 per merchant visit after the first, rounded to 2 significant digits; x2 per repeat
fn shop_price(base: f64, stage: i64, bought: i64, target: f64, disc: f64) -> f64 {
    round2(base / 100. * target * 1.3f64.powf((stage / 3 - 1) as f64)) * 2f64.powi(bought as i32) * disc
}

/// Korean subject particle after w
fn iga(w: &str) -> &'static str {
    let c = w.chars().last().map_or(0, |c| c as i64);
    if (c - 0xAC00) % 28 != 0 { "이" } else { "가" }
}

/// the most common; the lowest of those on a tie
fn mode(xs: &[i64]) -> i64 {
    let mut c = BTreeMap::new();
    for x in xs { *c.entry(*x).or_insert(0) += 1; }
    c.into_iter().reduce(|a, b| if b.1 > a.1 { b } else { a }).expect("mode of nothing").0
}

// ---------------------------------------------------------------- data tables
#[derive(Deserialize, Serialize)]
pub struct Opt { c: f64, fam: String, el: Option<String>, per: f64, dec: usize, unit: String, pre: String, suf: String }
#[derive(Deserialize)]
struct Type { cat: String, pool: IndexMap<String, f64>, noun: String }
#[derive(Deserialize)]
pub struct Tables { options: IndexMap<String, Opt>, types: IndexMap<String, Type> }

impl Opt {
    fn step(&self) -> f64 { 10f64.powf(-(self.dec as f64)) }
    fn n_vals(&self) -> i64 { round(self.per / self.step()) as i64 }
}

impl Tables {
    /// options (Diablo-style, 64) and item types: game/options.json, shared with the sim
    pub fn get() -> &'static Tables {
        static T: OnceLock<Tables> = OnceLock::new();
        T.get_or_init(|| serde_json::from_str(include_str!("../../game/options.json")).expect("options.json"))
    }
    fn opt(&self, o: &str) -> &Opt { self.options.get(o).unwrap_or_else(|| panic!("option {o}")) }
    fn pool(&self, ty: &str) -> &IndexMap<String, f64> { &self.types[ty].pool }
    fn pool_names(&self, ty: &str) -> Vec<&str> { self.pool(ty).keys().map(String::as_str).collect() }

    /// 0 .. 1 in the band
    pub fn roll_pos(&self, it: &Item, o: &str) -> f64 { it.roll.get(o).map_or(0.5, |r| *r as f64 / (self.opt(o).n_vals() - 1) as f64) }
    /// e.g. "공격력 +27 [25 ~ 28]". An option's tier T has the value band [per*T ~ per*(T+1) - step]
    pub fn opt_text(&self, it: &Item, o: &str) -> String {
        let d = self.opt(o);
        let f = |x: f64| {
            let s = format!("{x:.*}", d.dec);
            let (whole, frac) = s.split_at(s.find('.').unwrap_or(s.len()));
            let grouped: Vec<&str> = whole.as_bytes().rchunks(3).rev().map(|c| std::str::from_utf8(c).unwrap()).collect();
            format!("{}{frac}{}", grouped.join(","), d.unit)
        };
        let lo = d.per * it.opts[o] as f64;
        let v = lo + it.roll.get(o).copied().unwrap_or(d.n_vals() / 2) as f64 * d.step();
        format!("{o} +{} [{} ~ {}]", f(v), f(lo), f(lo + d.per - d.step()))
    }
    fn opt_base(&self, it: &Item, o: &str) -> f64 {
        self.opt(o).c * self.pool(&it.ty)[o] * PRICE_R.powf((it.opts[o] - 1) as f64) * (0.8 + 0.4 * self.roll_pos(it, o))
    }
    /// Diablo-style: prefix of the priciest option + suffix of the second + type noun ("잔혹한 고래의 검")
    pub fn item_name(&self, it: &Item) -> String {
        let mut ks: Vec<(&str, f64)> = it.opts.keys().map(|o| (o.as_str(), self.opt_base(it, o))).collect();
        ks.sort_by(|x, y| y.1.total_cmp(&x.1));
        let mut w = vec![];
        if let Some((a, _)) = ks.first() { w.push(self.opt(a).pre.clone()); }
        if let Some((b, _)) = ks.get(1) { w.push(format!("{}의", self.opt(b).suf)); }
        w.push(self.types[&it.ty].noun.clone());
        w.join(" ")
    }

    /// what the page shows: the same shapes rules.js always exported
    pub fn export(&self) -> Value {
        let map = |xs: Vec<(&str, Value)>| Value::Object(xs.into_iter().map(|(k, v)| (k.to_string(), v)).collect());
        json!({
            "OPT": self.options,
            "TYPES": map(self.types.iter().map(|(k, t)| (k.as_str(), json!([t.cat, t.pool]))).collect()),
            "TYPE_NAME": map(TYPE_NAME.iter().map(|x| (x.0, json!(x.1))).collect()),
            "TYPE_ICON": map(TYPE_NAME.iter().map(|x| (x.0, json!(x.2))).collect()),
            "SET_NAME": SET_NAME,
            "RELICS": map(RELICS.iter().map(|x| (x.0, json!([x.1, x.2]))).collect()),
            "CONS": map(CONS.iter().map(|x| (x.0, json!([x.1, x.2]))).collect()),
            "REV": map(REV.iter().map(|x| (x.0, json!([x.1, x.2, x.3, x.4]))).collect()),
            "TRIALS": map(TRIALS.iter().map(|x| (x.0, json!([x.1, x.2, x.3]))).collect()),
            "ENCH": Ench::default(),
        })
    }
}

/// enchant numbers in one place; the tuning page (tune.html) changes them live, so they come in with every call
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Ench {
    crit_start: f64, crit_up: f64, crit_ms: f64, // 대성공: starting chance, +chance per success that misses, window length (ms)
    sr_base: f64, sr_tier: f64, sr_min: f64, sr_max: f64, // success rate: base − per tier (sum of the item's tiers), floor, ceiling
    bless_add: f64, // 축복 주문서: + success rate
    p_ok: [f64; 2], p_fail: [f64; 2], // destruction chance added (%) on a success / a failure: uniform in [lo, hi]
    gain: [f64; 3], // a full item's success raises an option +1 / +2 / +3 with these weights
    // at the stage's tier cap the same option again re-rolls its value inside a window around the current one (reW × the band's width,
    // reUp of it above, the rest below: it can come out lower); at the band's top it breaks through instead, up to breakUp tiers over the cap
    break_up: f64, re_w: f64, re_up: f64,
}
impl Default for Ench {
    fn default() -> Self {
        Ench {
            crit_start: 0.03, crit_up: 0.01, crit_ms: 2000., sr_base: 0.90, sr_tier: 0.02, sr_min: 0.25, sr_max: 0.95, bless_add: 0.25,
            p_ok: [2., 5.], p_fail: [10., 20.], gain: [70., 25., 5.], break_up: 1., re_w: 1., re_up: 0.7,
        }
    }
}

// ---------------------------------------------------------------- state (the fields of the JS Game object)
#[derive(Deserialize, Serialize, Clone, PartialEq)]
#[serde(untagged)]
pub enum Special { Unique(String), Set(String, i64) }

/// an option's tier is in `opts`; `roll` = which value in the tier's band (0 = bottom)
#[derive(Deserialize, Serialize, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Item {
    id: i64,
    art: i64, // picks the item's picture among its type's variants (play.js), kept when a shop copy gets a new id
    #[serde(rename = "type")]
    ty: String,
    cat: String,
    opts: IndexMap<String, i64>,
    slots: i64,
    special: Option<Special>,
    p: f64,
    n: i64,
    q: f64,
    roll: IndexMap<String, i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    must_enchant: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    aim: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    blessed: Option<bool>,
}
impl Item {
    fn blessed(&self) -> bool { self.blessed == Some(true) }
    fn set_id(&self) -> Option<i64> { if let Some(Special::Set(_, s)) = &self.special { Some(*s) } else { None } }
}

#[derive(Deserialize, Serialize, Clone)]
#[serde(untagged)]
enum Good { Name(String), Equip(Box<Item>) }
#[derive(Deserialize, Serialize, Clone)]
pub struct Ware {
    kind: String,
    x: Good,
    #[serde(skip_serializing_if = "Option::is_none")]
    base: Option<f64>, // the ghost merchant's wares only
    max: i64,
    n: i64,
}

type Counts = IndexMap<String, i64>;

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    #[serde(skip_serializing)]
    ench: Ench,
    #[serde(skip_serializing)]
    now: f64, // ms
    #[serde(skip_serializing, default)]
    sr: Option<f64>, // a success rate forced from outside (tests, tuning page)
    #[serde(skip_deserializing)]
    said: Vec<String>, // log lines of this call
    next_id: i64,

    #[serde(rename = "G")]
    g: f64,
    relics: Vec<String>,
    rev: Counts,
    cons: Counts,
    belt: Vec<String>, // the consumable kinds in the slots, in order; the rest wait in the 시약 탁자's drawer
    grow: Counts,
    storage: Vec<Item>,
    floor: Vec<Item>,
    tmult: f64,
    forgive: i64,
    hunger: bool,
    free_relic: i64,
    crit_p: f64, // 대성공: chance, and when its window closes (ms)
    crit_until: f64,
    stage: i64,
    // set by the first start_stage / begin_play
    #[serde(default)]
    base_target: f64,
    #[serde(default)]
    target: f64,
    #[serde(default)]
    rerolls: i64,
    #[serde(default)]
    pardoned: bool,
    #[serde(default)]
    phase: String,
    #[serde(default)]
    offers: Vec<String>,
    #[serde(default)]
    guard_used: bool,
    #[serde(default)]
    ember: f64,
    #[serde(default)]
    pub pile: Vec<Item>,
    #[serde(default)]
    altar: Option<Item>,
    #[serde(default)]
    sel: Option<String>,
    #[serde(default)]
    jail: Option<Vec<Ware>>,
    #[serde(default)]
    jail_rerolls: i64,
    #[serde(default)]
    slots: Option<Vec<Ware>>,
    #[serde(default)]
    ghost_rerolls: i64,
    // hard mode: this stage's trials, the relic 잠든 유물 put to sleep, the enchants done this stage (정해진 손길)
    #[serde(default)]
    hard: bool,
    #[serde(default)]
    trials: Vec<String>,
    #[serde(default)]
    asleep: Option<String>,
    #[serde(default)]
    count: i64,
}

fn at(xs: &[Item], id: Option<i64>) -> Option<usize> { id.and_then(|id| xs.iter().position(|x| x.id == id)) }

impl Game {
    fn t(&self) -> &'static Tables { Tables::get() }
    fn owns(&self, relic: &str) -> bool { self.relics.iter().any(|x| x == relic) }
    /// owned and awake
    fn has(&self, relic: &str) -> bool { self.owns(relic) && self.asleep.as_deref() != Some(relic) }
    /// one of hard mode's trials is on
    fn on(&self, trial: &str) -> bool { self.trials.iter().any(|x| x == trial) }
    /// 1 with the relic, 0 without
    fn hasf(&self, relic: &str) -> f64 { self.has(relic) as i64 as f64 }
    /// how many of a revelation, as a number to multiply with
    fn revs(&self, n: &str) -> f64 { self.rev.get(n).copied().unwrap_or(0) as f64 }
    fn playing(&self) -> bool { self.phase == "play" }
    fn say(&mut self, t: impl Into<String>) { self.said.push(t.into()); }

    /// 대성공 window open? Once it has run out the chance goes back to the start
    pub fn crit(&mut self) -> bool {
        if self.crit_until != 0. && self.now >= self.crit_until { self.crit_until = 0.; self.crit_p = self.ench.crit_start; }
        self.crit_until > 0.
    }

    // ----- item and price (sim: new_item, value, item_mult, set_mult, storage_cap)
    pub fn storage_cap(&self) -> i64 {
        (6. + 2. * self.hasf("유령의 가방") + self.revs("빈 선반") - 2. * self.hasf("유령 계약서") - self.revs("공허 계약")).max(0.) as i64
    }
    pub fn new_item(&mut self) -> Item {
        let types: Vec<&str> = self.t().types.keys().map(String::as_str).collect();
        let ty = r_pick(&types);
        let cat = &self.t().types[ty].cat;
        let id = self.next_id;
        self.next_id += 1;
        Item {
            id, art: id, ty: ty.into(), cat: cat.clone(), q: r_uni(0.9, 1.1),
            slots: 3 + self.has("확장의 룬") as i64 + self.has(&format!("무기고 열쇠:{cat}")) as i64,
            ..Item::default()
        }
    }
    pub fn value(&self, it: &Item) -> f64 {
        let mut s = 0.;
        for (o, t) in &it.opts {
            let mut v = self.t().opt_base(it, o) * (1. + 0.2 * self.revs(&format!("계열:{}", self.t().opt(o).fam)));
            if *t >= 10 && self.has("대마법사의 인장") { v *= 1.5; }
            s += v;
        }
        let mut add = 0.15 * self.revs(&format!("부위:{}", it.ty)) + 0.2 * self.revs("탐욕") + 0.3 * self.hasf("유령 계약서");
        if it.opts.len() >= 3 && it.opts.values().all(|t| *t >= 3) { add += 0.25 * self.revs("조화"); }
        (ITEM_BASE + s) * it.q * (1. + add) * self.item_mult(it)
    }
    fn item_mult(&self, it: &Item) -> f64 {
        let (mut fams, mut els) = (Counts::new(), HashSet::new());
        for (o, t) in &it.opts {
            let d = self.t().opt(o);
            *fams.entry(d.fam.clone()).or_insert(0) += 1;
            if let Some(el) = &d.el { if *t >= tier_floor(self.stage) + ELEM_UP { els.insert(el); } }
        }
        let mut m = 1.25f64.powf(self.revs("증폭")) * if matches!(it.special, Some(Special::Unique(_))) { 5. } else { 1. };
        if it.opts.len() == 1 && self.revs("순수") > 0. { m *= 1.6; }
        for e in els { if self.has(&format!("원소 숭배:{e}")) { m *= 2.5; } }
        if let (true, Some(most)) = (self.has("순수의 결정"), fams.values().max()) { m *= 1. + 0.4 * (most - 1) as f64; }
        let k = 1. + 0.5 * self.revs("공명");
        let grown = |n: &str| if self.asleep.as_deref() == Some(n) { 0. } else { self.grow.get(n).copied().unwrap_or(0) as f64 };
        m * (1. + 0.10 * k * grown("탐식의 석상")) * (1. + 0.15 * k * grown("파멸의 성배"))
    }
    pub fn set_mult(&self, items: &[&Item]) -> f64 {
        let n = items.len();
        if n < 2 { return 1.; }
        let m = if n == 2 { 1.8 } else if items.iter().map(|i| &i.cat).collect::<HashSet<_>>().len() == 3 { 4. } else { 3. };
        (m + self.hasf("수집가의 문장") + 0.3 * self.revs("혈맹")) * 1.5f64.powf(self.revs("결속"))
    }
    /// set an option's tier; a changed tier rolls a new value in its band (sim: set_t)
    pub fn set_t(&self, it: &mut Item, o: &str, t: i64) {
        if t <= 0 { it.opts.shift_remove(o); it.roll.shift_remove(o); return; }
        if it.opts.get(o) != Some(&t) { it.roll.insert(o.into(), (r() * self.t().opt(o).n_vals() as f64) as i64); }
        it.opts.insert(o.into(), t);
    }
    pub fn cap(&self) -> i64 { tier_cap(self.stage) + self.revs("피의 계약") as i64 }
    pub fn success_rate(&self, it: &Item) -> f64 {
        if it.n == 0 { return 1.; } // an item's first enchant always succeeds
        let e = &self.ench;
        let tiers: i64 = it.opts.values().sum();
        let sr = ((e.sr_base - e.sr_tier * tiers as f64).max(if self.on("무거운 공기") { 0.10 } else { e.sr_min })
            + 0.03 * self.revs("집중") + 0.08 * self.hasf("축복의 성배") + 0.10 * self.revs("무모함") + self.ember
            - if self.on("떨리는 손") { 0.10 } else { 0. }).min(e.sr_max);
        let sr = if it.blessed() { (sr + e.bless_add).min(e.sr_max) } else { sr };
        if self.on("세 번째 저주") && (it.n + 1) % 3 == 0 { sr.min(0.5) } else { sr }
    }
    /// a tier at which an option can no longer rise, even by a breakthrough
    fn top_tier(&self) -> f64 { self.cap() as f64 + self.ench.break_up }
    pub fn maxed(&self, it: &Item) -> bool { it.opts.len() as i64 >= it.slots && it.opts.values().all(|t| *t as f64 >= self.top_tier()) }

    // ----- tribute pile: set items group by set (distinct types, 3 at most), the rest stand alone
    /// groups of indices into `items`
    pub fn groups(&self, items: &[Item]) -> Vec<Vec<usize>> {
        let (mut out, mut by_set) = (vec![], BTreeMap::<i64, Vec<usize>>::new());
        for (i, it) in items.iter().enumerate() {
            match it.set_id() { Some(s) => by_set.entry(s).or_default().push(i), None => out.push(vec![i]) }
        }
        for mut left in by_set.into_values() {
            while !left.is_empty() {
                let mut g: Vec<usize> = vec![];
                left.retain(|&i| {
                    let take = g.len() < 3 && !g.iter().any(|&j| items[j].ty == items[i].ty);
                    if take { g.push(i); }
                    !take
                });
                out.push(g);
            }
        }
        out
    }
    pub fn total(&self, items: &[Item]) -> f64 {
        let s = self.groups(items).iter().fold(0., |a, g| {
            let g: Vec<&Item> = g.iter().map(|&i| &items[i]).collect();
            a + g.iter().fold(0., |b, x| b + self.value(x)) * self.set_mult(&g)
        });
        s * if items.len() >= 3 { 1. + 0.1 * self.revs("의식") } else { 1. }
    }

    // ----- stage flow
    pub fn start_stage(&mut self, s: i64) {
        self.stage = s;
        self.base_target = TARGETS[s as usize - 1] as f64;
        self.rerolls = REV_REROLLS;
        self.pardoned = false;
        let up = if s > 1 { tier_floor(s) - tier_floor(s - 1) } else { 0 };
        if up > 0 { // resonance: stored items keep pace with the rising floor
            for x in &mut self.storage { for t in x.opts.values_mut() { *t = (*t).max(tier_cap(s).min(*t + up)); } } // a broken-through tier is kept
            self.say(format!("방의 마력이 올랐다: 새 옵션 T{}~T{}", tier_floor(s), tier_cap(s)));
        }
        self.roll_trials(); // before the revelation, so that one can be picked against them
        let n = self.revs("이자");
        if n > 0. {
            let g = (0.1 * n * self.g).min(0.05 * n * self.base_target);
            self.g += g;
            if g != 0. { self.say(format!("이자 +{}G", round(g))); }
        }
        if s >= 2 { self.phase = "rev".into(); self.offers = self.roll_offers(); } else { self.begin_play(); }
    }
    /// sim: pick_debuffs. Hard mode only: 1 trial a stage from stage 2, 2 from stage 11, a strong one at each gate, no two of one category
    fn roll_trials(&mut self) {
        self.trials.clear();
        self.asleep = None;
        if !self.hard || self.stage < 2 { return; }
        let n = if self.stage >= 11 { 2 } else { 1 };
        while self.trials.len() < n {
            let strong = self.trials.is_empty() && GATES.contains(&self.stage);
            let taken: Vec<&str> = TRIALS.iter().filter(|t| self.on(t.0)).map(|t| t.1).collect();
            // a trial about a relic waits until there is one
            let idle = |t: &str| t == "잠든 유물" && self.relics.is_empty() || t == "잠든 부적" && !self.owns("수호의 부적");
            let c: Vec<&str> = TRIALS.iter().filter(|t| t.2 == strong && !taken.contains(&t.1) && !idle(t.0)).map(|t| t.0).collect();
            self.trials.push(r_pick(&c).into());
        }
        if self.on("잠든 유물") {
            let c: Vec<&str> = self.relics.iter().map(String::as_str).collect();
            self.asleep = Some(r_pick(&c).into());
        }
        if self.on("부식") {
            let mut xs = std::mem::take(&mut self.storage);
            for x in &mut xs { self.wear_top(x, 1); }
            self.storage = xs;
        }
        self.say(format!("시련: {}", self.trials.join(", ")));
    }
    /// the item's highest option loses `n` tiers
    fn wear_top(&self, it: &mut Item, n: i64) {
        if let Some((o, t)) = it.opts.iter().reduce(|a, b| if b.1 > a.1 { b } else { a }).map(|(o, t)| (o.clone(), *t)) { self.set_t(it, &o, t - n); }
    }
    /// sim: pick_revelation (3 offers, at least one 일반)
    fn roll_offers(&self) -> Vec<String> {
        let avail: Vec<_> = REV.iter().filter(|v| self.stage >= v.2 && self.revs(v.0) < v.3 as f64).collect();
        let mut offers: Vec<&str> = vec![];
        while offers.len() < 3 {
            let need_common = offers.len() == 2 && !offers.iter().any(|o| rev_of(o).1 == "일반");
            let grades: Vec<_> = REV_GRADE_W.iter().filter(|g| if need_common { g.0 == "일반" } else { avail.iter().any(|v| v.1 == g.0) }).collect();
            let g = grades[r_wpick(&grades.iter().map(|g| g.1).collect::<Vec<_>>())].0;
            let c: Vec<&str> = avail.iter().filter(|v| v.1 == g && !offers.contains(&v.0)).map(|v| v.0).collect();
            if !c.is_empty() { offers.push(r_pick(&c)); }
        }
        offers.into_iter().map(String::from).collect()
    }
    /// None: skip it, for gold
    pub fn choose_rev(&mut self, n: Option<&str>) {
        if self.phase != "rev" { return; }
        let t = self.base_target * self.tmult;
        let Some(n) = n else {
            self.g += 0.05 * t;
            self.say(format!("계시를 건너뛰었다: +{}G", round(0.05 * t)));
            return self.begin_play();
        };
        if !self.offers.iter().any(|o| o == n) { return; }
        *self.rev.entry(n.into()).or_insert(0) += 1;
        self.say(format!("계시: {n}"));
        match n {
            "탐욕" => self.tmult *= 1.1,
            "유예" => { self.forgive += 1; self.tmult *= 1.15; }
            "굶주림" => self.hunger = true,
            "공허 계약" => self.free_relic += 1,
            "공물" => self.g += 0.15 * t,
            "석상의 선물" => self.add_cons(r_pick(&shop_cons())),
            "정화" => self.add_cons("정화"),
            _ => {}
        }
        self.begin_play();
    }
    pub fn reroll(&mut self) -> bool {
        let fee = 0.05 * self.base_target * self.tmult;
        if self.phase != "rev" || self.rerolls == 0 || self.g < fee { return false; }
        self.g -= fee;
        self.rerolls -= 1;
        self.offers = self.roll_offers();
        self.say(format!("계시를 다시 굴렸다: −{}G", round(fee)));
        true
    }

    // ----- consumables: only the ones in a slot can be used (or work by themselves); 3 slots, more only from a revelation.
    // A new kind goes into a free slot; with the slots full it waits in the 시약 탁자's drawer until the player slots it there
    pub fn add_cons(&mut self, c: &str) {
        let note = if self.gain_cons(c) { "" } else { " (슬롯이 차서 시약 탁자에 보관)" };
        self.say(format!("소모품: {c}{note}"));
    }
    pub fn cons_cap(&self) -> usize { 3 + self.revs("시약 주머니") as usize }
    fn owned(&self, c: &str) -> bool { self.cons.get(c).is_some_and(|n| *n > 0) }
    fn slot_of(&self, c: &str) -> Option<usize> { self.belt.iter().position(|x| x == c) }
    pub fn gain_cons(&mut self, c: &str) -> bool {
        *self.cons.entry(c.into()).or_insert(0) += 1;
        if self.slot_of(c).is_none() && self.belt.len() < self.cons_cap() { self.belt.push(c.into()); }
        self.slot_of(c).is_some()
    }
    fn ready(&self, c: &str) -> bool { self.slot_of(c).is_some() && self.owned(c) }
    fn spend(&mut self, c: &str) {
        let n = self.cons.get_mut(c).expect("spent a consumable that is not there");
        *n -= 1;
        if *n <= 0 { self.cons.shift_remove(c); self.belt.retain(|x| x != c); }
    }
    pub fn can_slot(&self, c: &str) -> bool { self.playing() && self.owned(c) && self.slot_of(c).is_none() && self.belt.len() < self.cons_cap() }
    pub fn slot_cons(&mut self, c: &str) -> bool {
        let ok = self.can_slot(c);
        if ok { self.belt.push(c.into()); }
        ok
    }
    pub fn unslot_cons(&mut self, c: &str) -> bool {
        if !self.playing() || self.slot_of(c).is_none() { return false; }
        self.belt.retain(|x| x != c);
        true
    }
    /// a drag on the 시약 탁자: i = slot index (what sits there goes back to the drawer, or swaps places if c was slotted), -1 = into the drawer
    pub fn move_cons(&mut self, c: &str, i: i64) -> bool {
        if !self.playing() || !self.owned(c) { return false; }
        if i < 0 { return self.unslot_cons(c); }
        let (i, cap, len) = (i as usize, self.cons_cap(), self.belt.len());
        if i >= cap { return false; }
        if let Some(j) = self.slot_of(c) {
            if i < len { self.belt.swap(i, j); }
            return i != j && i < len;
        }
        if i < len { self.belt[i] = c.into(); } else if len < cap { self.belt.push(c.into()); } else { return false; }
        true
    }
    pub fn begin_play(&mut self) {
        self.target = self.base_target * self.tmult;
        let mut n = 3;
        if self.hunger { self.hunger = false; self.target *= 0.65; n = 2; }
        self.guard_used = self.on("잠든 부적");
        self.count = 0;
        self.ember = 0.;
        self.pile.clear();
        self.altar = None;
        self.sel = None;
        self.floor = (0..n).map(|_| self.new_item()).collect();
        let (cracked, sealed) = (self.on("금 간 마법진"), self.on("봉인된 슬롯"));
        for x in &mut self.floor {
            if cracked { x.p = 0.02; }
            if sealed { x.slots -= 1; }
        }
        self.phase = "play".into();
        self.say(format!("스테이지 {}: 목표 {}G, 아이템 {n}개", self.stage, round(self.target)));
        self.jail = Some(self.roll_jail());
        self.jail_rerolls = JAIL_REROLLS;
        if self.stage % 3 == 0 && self.stage < 20 { self.open_shop(false); }
    }

    // ----- play: move items between floor, altar, storage and the tribute pile
    /// floor or storage -> altar; a floor item placed on a full altar knocks the old one back to the floor
    pub fn place(&mut self, id: Option<i64>) -> bool {
        if !self.playing() { return false; }
        if let Some(i) = at(&self.floor, id) {
            let it = self.floor.remove(i);
            if let Some(old) = self.altar.replace(it) {
                let n = self.t().item_name(&old);
                self.floor.push(old);
                self.say(format!("{n}{} 제단에서 떨어졌다", iga(&n)));
            }
        } else if let (None, Some(i)) = (&self.altar, at(&self.storage, id)) {
            let it = self.unshelve(i);
            self.altar = Some(it);
        } else {
            return false;
        }
        self.sel = None;
        true
    }
    fn unshelve(&mut self, i: usize) -> Item {
        let mut it = self.storage.remove(i);
        it.must_enchant = Some(true);
        if self.on("녹슨 자물쇠") { it.p = (it.p + 0.15).min(1.); }
        it
    }
    /// altar -> floor: the character takes the item back up to carry it to the shelf or the tribute window
    pub fn lift(&mut self) -> Option<i64> {
        if !self.playing() { return None; }
        let it = self.altar.take()?;
        let id = it.id;
        self.sel = None;
        self.floor.push(it);
        Some(id)
    }
    /// storage -> floor, in the character's hands; it must be enchanted once before it can be tributed
    pub fn take(&mut self, id: Option<i64>) -> bool {
        let Some(i) = at(&self.storage, id).filter(|_| self.playing()) else { return false };
        let it = self.unshelve(i);
        self.floor.push(it);
        true
    }
    /// no id: the altar's item; else a carried floor item
    fn held(&self, id: Option<i64>) -> Option<&Item> { if id.is_none() { self.altar.as_ref() } else { at(&self.floor, id).map(|i| &self.floor[i]) } }
    fn unhold(&mut self, id: Option<i64>) -> Item {
        match at(&self.floor, id) { Some(i) => self.floor.remove(i), None => self.altar.take().expect("nothing held") }
    }
    pub fn can_tribute(&self, id: Option<i64>) -> bool { self.playing() && self.held(id).is_some_and(|it| it.must_enchant != Some(true) || !self.allowed(it)) }
    pub fn tribute(&mut self, id: Option<i64>) -> bool {
        if !self.can_tribute(id) { return false; }
        let it = self.unhold(id);
        self.say(format!("상납: {} {}G", self.t().item_name(&it), round(self.value(&it))));
        self.pile.push(it);
        true
    }
    /// tribute pile -> floor, in the character's hands: until the tribute is confirmed an item can be taken back
    pub fn untribute(&mut self, id: Option<i64>) -> bool {
        let Some(i) = at(&self.pile, id).filter(|_| self.playing()) else { return false };
        let it = self.pile.remove(i);
        self.say(format!("회수: {}", self.t().item_name(&it)));
        self.floor.push(it);
        true
    }
    pub fn can_store(&self, id: Option<i64>) -> bool { self.playing() && self.held(id).is_some() && (self.storage.len() as i64) < self.storage_cap() }
    pub fn store(&mut self, id: Option<i64>) -> bool {
        if !self.can_store(id) { return false; }
        let it = Item { must_enchant: None, aim: None, blessed: None, ..self.unhold(id) };
        self.storage.push(it);
        true
    }
    /// 인장세: what the next enchant of this item costs
    pub fn fee(&self, it: &Item) -> f64 { if self.on("인장세") && it.n >= 3 { 0.01 * self.target } else { 0. } }
    /// 정해진 손길: enchants left this stage
    pub fn left(&self) -> Option<i64> { self.on("정해진 손길").then(|| (12 - self.count).max(0)) }
    /// no trial stands in the way of enchanting this item (if one does, an item off the shelf may be tributed as it is: nothing else could be done with it)
    fn allowed(&self, it: &Item) -> bool { self.left() != Some(0) && self.g >= self.fee(it) }
    pub fn can_enchant(&self) -> bool { self.playing() && self.altar.as_ref().is_some_and(|it| !self.maxed(it) && self.allowed(it)) }

    /// sim: the loop body of enchant_item. "success" | "fail" | "saved" | "destroyed"
    pub fn enchant(&mut self) -> Option<&'static str> {
        if !self.can_enchant() { return None; }
        let mut it = self.altar.take()?;
        let res = self.enchant_item(&mut it);
        if res != "destroyed" { self.altar = Some(it); }
        Some(res)
    }
    fn enchant_item(&mut self, it: &mut Item) -> &'static str {
        let sr = self.sr.unwrap_or_else(|| self.success_rate(it));
        self.g -= self.fee(it);
        self.count += 1;
        it.must_enchant = None;
        let safe = self.has("견습생의 마법서") && it.n < 3;
        let first = it.n == 0; // the first enchant: no destruction, no failure, no 대성공
        let mut crit = self.crit();
        if !safe && !first && !crit && r() < it.p { // nothing breaks while the 대성공 window is open
            if self.has("수호의 부적") && !self.guard_used { self.guard_used = true; self.say("수호의 부적이 파괴를 막았다"); return "saved"; }
            if self.ready("보호 두루마리") {
                self.spend("보호 두루마리");
                self.say("보호 두루마리가 파괴를 막았다");
                if self.on("얇은 두루마리") { self.wear_top(it, 2); }
                return "saved";
            }
            let (name, price) = (self.t().item_name(it), self.value(it));
            let share = 0.10 * self.revs("고물 줍기") + 0.10 * self.hasf("고물상의 저울");
            self.g += share * price;
            self.sel = None;
            if self.has("파멸의 성배") { *self.grow.entry("파멸의 성배".into()).or_insert(0) += 1; }
            if self.revs("잔불") > 0. { self.ember = 0.15; }
            if self.on("연쇄 붕괴") { for x in self.floor.iter_mut().chain(&mut self.pile) { x.p = (x.p + 0.10).min(1.); } }
            let scrap = if share > 0. { format!(" (+{}G)", round(share * price)) } else { String::new() };
            self.say(format!("{name}{} 부서졌다{scrap}", iga(&name)));
            return "destroyed";
        }
        let full = it.opts.len() as i64 >= it.slots;
        it.n += 1;
        if self.on("바래는 광채") && it.n >= 6 { it.q *= 0.95; }
        let (p_ok, p_fail) = if self.on("갈라진 제단") { ([4., 8.], [15., 25.]) } else { (self.ench.p_ok, self.ench.p_fail) };
        let no_acc = self.revs("첫 숨") > 0. && it.n == 1;
        let orb = self.has("광기의 수정구");
        let k = if orb { 1.5 } else { 1. };
        let ok = first || crit || r() < sr; // no failure while the 대성공 window is open
        if !ok {
            if !no_acc { it.p += (r_uni(p_fail[0], p_fail[1]) - 2. * self.revs("침착") + self.revs("피의 계약")).max(1.) * k / 100.; }
            let msg = self.drop_tier(it);
            it.p = it.p.min(1.);
            self.say(msg);
            return "fail";
        }
        it.blessed = Some(false);
        // 대성공: rolled on a success outside the window; a miss adds 1%p. In the window every option granted gets its band's top value
        let mut started = false;
        if !crit && !first {
            if r() < self.crit_p { self.crit_until = self.now + self.ench.crit_ms; crit = true; started = true; }
            else { self.crit_p = (self.crit_p + self.ench.crit_up).min(1.); }
        }
        if !no_acc {
            it.p += (r_uni(p_ok[0], p_ok[1]) - 0.5 * self.revs("굳은 손") - 1.5 * self.hasf("고요한 마법진") + self.revs("피의 계약")).max(0.5) * k / 100.;
        }
        let mut msg = if full { self.raise_option(it, crit, orb) } else { self.fill_slot(it, crit) };
        msg += &self.roll_special(it);
        let (head, tail) = (if started { "대성공! " } else { "성공: " }, if crit { " (최고 수치)" } else { "" });
        self.say(format!("{head}{msg}{tail}"));
        it.p = it.p.min(1.);
        "success"
    }
    /// a success with a free slot: a random option of the type's pool, new or one tier up
    fn fill_slot(&self, it: &mut Item, crit: bool) -> String {
        let pool = self.t().pool_names(&it.ty);
        let worth = |x: &str| self.t().opt(x).c * self.t().pool(&it.ty)[x];
        let mut o = r_pick(&pool);
        if self.revs("갈림길") > 0. { let o2 = r_pick(&pool); if worth(o2) > worth(o) { o = o2; } }
        let low = self.on("낮은 출발") && r() < 0.2;
        let t0 = (tier_floor(self.stage) - low as i64).max(1) + (r() < 0.25 * self.revs("선명한 문양")) as i64;
        let had = it.opts.get(o).copied();
        let pre = self.grant(it, o, had.map_or(t0, |t| t + 1), crit);
        format!("{pre}{}{} (T{})", if had.is_some() { "" } else { "새 옵션 " }, self.t().opt_text(it, o), it.opts[o])
    }
    /// a success on a full item: one of its options rises
    fn raise_option(&mut self, it: &mut Item, crit: bool, orb: bool) -> String {
        let cands: Vec<String> = it.opts.iter().filter(|(_, t)| (**t as f64) < self.top_tier()).map(|(o, _)| o.clone()).collect();
        let names: Vec<&str> = cands.iter().map(String::as_str).collect();
        let aimed = it.aim.clone().filter(|a| names.contains(&a.as_str()) && self.ready("지정 주문서"));
        let o = if let Some(a) = aimed { self.spend("지정 주문서"); it.aim = None; Some(a) }
            else if names.is_empty() { None }
            else if r() < 0.2 * self.revs("편애") { names.iter().copied().reduce(|a, b| if it.opts[b] > it.opts[a] { b } else { a }).map(String::from) }
            else { Some(r_pick(&names).to_string()) };
        let (d, w) = (self.revs("도약") * 5., if self.on("흐린 문양") { [90., 9., 1.] } else { self.ench.gain });
        let gain = r_wpick(&[w[0] - d, w[1] + d, w[2]]) as i64 + 1 + orb as i64;
        let Some(o) = o else { return "더 오를 옵션이 없다".into() };
        let pre = self.grant(it, &o, it.opts[&o] + gain, crit);
        format!("{pre}{} (T{})", self.t().opt_text(it, &o), it.opts[&o])
    }
    /// raise option o to tier t (the cap at most); an option already at (or over) the cap breaks through from the band's top,
    /// else gets a new value in the window (ENCH.reW / reUp). In the 대성공 window the value is the band's top. Returns "돌파! " or ""
    fn grant(&self, it: &mut Item, o: &str, t: i64, crit: bool) -> &'static str {
        let (cap, n) = (self.cap(), self.t().opt(o).n_vals());
        let cur = it.opts.get(o).copied().unwrap_or(0);
        let mut pre = "";
        if cur < cap { self.set_t(it, o, cap.min(t)); }
        else {
            let c = it.roll.get(o).copied().unwrap_or(n / 2);
            if c >= n - 1 && (cur as f64) < self.top_tier() { self.set_t(it, o, cur + 1); pre = "돌파! "; }
            else if !crit {
                let w = self.ench.re_w * (n - 1) as f64;
                let (lo, hi) = (c as f64 - (1. - self.ench.re_up) * w, c as f64 + self.ench.re_up * w);
                it.roll.insert(o.into(), (round(lo + r() * (hi - lo)) as i64).min(n - 1).max(0));
            }
        }
        if crit { it.roll.insert(o.into(), n - 1); }
        pre
    }
    /// special roll (set 5% / unique 0.2%) once the item has a T6+ option (T4+ with 이른 각성)
    fn roll_special(&self, it: &mut Item) -> String {
        if it.special.is_some() || it.opts.values().max().is_none_or(|t| *t < if self.has("이른 각성") { 4 } else { 6 }) { return String::new(); }
        let pu = 0.002 * if self.has("별똥별 파편") { 3. } else { 1. } + 0.001 * self.revs("별의 속삭임");
        let ps = 0.05 + 0.015 * self.revs("문장의 메아리");
        let x = r();
        if x < pu { it.special = Some(Special::Unique("unique".into())); return " · 고유 아이템이 되었다!".into(); }
        if x >= pu + ps { return String::new(); }
        let mut sid = (r() * N_SETS) as i64;
        let held: Vec<i64> = self.storage.iter().filter_map(Item::set_id).collect();
        if !held.is_empty() && self.has("혈통서") && r() < 0.5 { sid = mode(&held); }
        it.special = Some(Special::Set("set".into(), sid));
        format!(" · 세트 문장 {} 새김!", SET_NAME[sid as usize])
    }
    /// a failure: an option loses a tier, unless something saves it
    fn drop_tier(&mut self, it: &mut Item) -> String {
        let keys: Vec<String> = it.opts.keys().cloned().collect();
        let keys: Vec<&str> = keys.iter().map(String::as_str).collect();
        if keys.is_empty() { return "실패".into(); }
        if self.ready("안정의 물약") { self.spend("안정의 물약"); return "실패 · 안정의 물약이 티어 하락을 막았다".into(); }
        if self.has("매듭 부적") && r() < 0.3 { return "실패 · 매듭 부적이 티어 하락을 막았다".into(); }
        let o = if self.revs("희생양") > 0. { keys.into_iter().reduce(|a, b| if it.opts[b] < it.opts[a] { b } else { a }).unwrap() } else { r_pick(&keys) };
        self.set_t(it, o, it.opts[o] - if self.revs("무모함") > 0. || self.on("깎여 나가는 실패") { 2 } else { 1 });
        if let Some(t) = it.opts.get(o) { return format!("실패 · {} (T{t})", self.t().opt_text(it, o)); }
        if it.aim.as_deref() == Some(o) { it.aim = None; }
        format!("실패 · {o}{} 사라졌다", iga(o))
    }

    // ----- consumables used by hand
    pub fn can_use(&self, c: &str) -> bool {
        if !self.playing() || !self.ready(c) { return false; }
        let kind = CONS.iter().find(|x| x.0 == c).expect("consumable").1;
        if kind == "auto" { return false; }
        if kind == "stage" { return !self.pardoned; }
        let Some(it) = &self.altar else { return false };
        if kind == "opt" {
            let Some(o) = self.sel.as_deref().filter(|o| it.opts.contains_key(*o)) else { return false };
            return match c { "응축된 마나" => it.opts[o] < self.cap(), "지정 주문서" => it.aim.as_deref() != Some(o), _ => true };
        }
        match c { "축복 주문서" => !it.blessed(), "망각의 가루" | "정화" => it.p > 0., "문장 덧칠" => it.set_id().is_some(), _ => true }
    }
    pub fn use_cons(&mut self, c: &str) -> bool {
        if !self.can_use(c) { return false; }
        if c != "지정 주문서" { self.spend(c); } // 지정 주문서 is spent when it takes effect
        if c == "면죄부" { self.pardoned = true; self.target *= 0.85; }
        else {
            let mut it = self.altar.take().expect("can_use checked the altar");
            let o = self.sel.clone().unwrap_or_default();
            match c {
                "슬롯 확장 주문서" => it.slots += 1,
                "축복 주문서" => it.blessed = Some(true),
                "망각의 가루" => it.p /= 2.,
                "정화" => it.p = 0.,
                "문장 덧칠" => it.special = Some(Special::Set("set".into(), (r() * N_SETS) as i64)),
                "정화의 촛불" => { self.set_t(&mut it, &o, 0); if it.aim.as_deref() == Some(&o) { it.aim = None; } self.sel = None; }
                "응축된 마나" => { let t = it.opts[&o] + 1; self.set_t(&mut it, &o, t); }
                "지정 주문서" => it.aim = Some(o),
                c => panic!("no use for {c}"),
            }
            self.altar = Some(it);
        }
        self.say(format!("{c} 사용"));
        true
    }

    // ----- confirm the stage
    pub fn can_confirm(&self) -> bool { self.playing() && self.altar.is_none() && self.floor.is_empty() }
    pub fn confirm(&mut self) -> Option<&'static str> {
        if !self.can_confirm() { return None; }
        let (paid, n) = (self.total(&self.pile), self.pile.len() as i64);
        if paid < self.target {
            if self.forgive > 0 { self.forgive -= 1; self.say("목표 미달, 유예로 넘어갔다"); self.after_stage(); return Some("forgiven"); }
            self.phase = "over".into();
            self.say("목표 미달: 가시 천장이 떨어졌다");
            return Some("fail");
        }
        if self.has("탐식의 석상") { *self.grow.entry("탐식의 석상".into()).or_insert(0) += n; }
        let g = 0.25 * (paid - self.target) * (1. + 0.5 * self.hasf("수전노의 동전") + 0.2 * self.revs("넘치는 잔"));
        self.g += g;
        self.say(format!("상납 성공: {}G / {}G, +{}G", round(paid), round(self.target), round(g)));
        self.after_stage();
        Some("pass")
    }
    fn after_stage(&mut self) {
        self.pile.clear();
        self.slots = None; // the merchant and the jailer's wares last one stage
        self.jail = None;
        if self.stage == 20 { self.phase = "win".into(); self.say("봉인이 모두 풀렸다. 해방!"); return; }
        self.start_stage(self.stage + 1);
    }

    // ----- the jailer: behind the sealed door, every stage, 3 consumables smuggled in, one of each
    fn roll_jail(&self) -> Vec<Ware> {
        let mut xs = shop_cons();
        (0..JAIL_N).map(|_| Ware { kind: "소모품".into(), x: Good::Name(xs.remove((r() * xs.len() as f64) as usize).into()), base: None, n: 0, max: 1 }).collect()
    }
    fn discount(&self) -> f64 { (1. - 0.1 * self.revs("흥정")).max(0.4) }
    /// a consumable: 6% of this stage's target
    pub fn jail_cost(&self, pct: Option<f64>) -> f64 { round2(pct.unwrap_or(JAIL_PCT) / 100. * self.base_target) * self.discount() }
    pub fn jail_reroll_cost(&self) -> f64 { self.jail_cost(Some(JAIL_REROLL_PCT)) }
    pub fn jail_buy(&mut self, i: Option<i64>) -> bool {
        let p = self.jail_cost(None);
        let (playing, gold) = (self.playing(), self.g);
        let Some(c) = i.and_then(|i| self.jail.as_mut()?.get_mut(i as usize)).filter(|c| playing && c.n < c.max && gold >= p) else { return false };
        c.n += 1;
        let Good::Name(x) = c.x.clone() else { unreachable!("the jailer sells consumables only") };
        self.g -= p;
        let note = if self.gain_cons(&x) { "" } else { " (슬롯이 차서 시약 탁자에 보관)" };
        self.say(format!("간수에게서 샀다: {x} −{}G{note}", round(p)));
        true
    }
    pub fn jail_reroll(&mut self) -> bool {
        let p = self.jail_reroll_cost();
        if !self.playing() || self.jail.is_none() || self.jail_rerolls == 0 || self.g < p { return false; }
        self.g -= p;
        self.jail_rerolls -= 1;
        self.jail = Some(self.roll_jail());
        self.say(format!("간수가 다른 물건을 꺼냈다 −{}G", round(p)));
        true
    }

    // ----- the ghost merchant (sim: shop)
    /// again: a reroll, same visit
    pub fn open_shop(&mut self, again: bool) {
        let kinds = ["유물", "유물", "소모품", "장비", r_pick(&["유물", "장비"]), r_pick(&["유물", "장비"])]; // one consumable slot only: the jailer sells the rest
        let mut pool: Vec<&str> = RELICS.iter().map(|x| x.0).filter(|x| !self.owns(x) && (self.stage >= MULT_FROM || !is_mult_relic(x))).collect();
        let mut slots = vec![];
        for k in kinds {
            let (x, base, max) = match k {
                "소모품" => (Good::Name(r_pick(&shop_cons()).into()), price_base(k), 3),
                "장비" => {
                    let mut it = self.new_item();
                    let opt = r() < OPT_EQUIP;
                    if opt { let o = r_pick(&self.t().pool_names(&it.ty)); self.set_t(&mut it, o, tier_floor(self.stage)); }
                    (Good::Equip(Box::new(it)), price_base(if opt { "장비+옵션" } else { k }), 3)
                }
                _ if pool.is_empty() => continue,
                _ => {
                    let x = pool.remove(r_wpick(&pool.iter().map(|x| if GROW.contains(x) { GROW_W } else { 1. }).collect::<Vec<_>>()));
                    (Good::Name(x.into()), price_base(relic_grade(x)), 1)
                }
            };
            slots.push(Ware { kind: k.into(), x, base: Some(base), max, n: 0 });
        }
        self.slots = Some(slots);
        if !again { self.ghost_rerolls = GHOST_REROLLS; self.say("유령 상인이 나타났다"); }
    }
    pub fn ghost_reroll_cost(&self) -> f64 { self.jail_cost(Some(GHOST_REROLL_PCT * (GHOST_REROLLS - self.ghost_rerolls + 1) as f64)) }
    pub fn ghost_reroll(&mut self) -> bool {
        let p = self.ghost_reroll_cost();
        if !self.playing() || self.slots.is_none() || self.ghost_rerolls == 0 || self.g < p { return false; }
        self.g -= p;
        self.ghost_rerolls -= 1;
        self.open_shop(true);
        self.say(format!("유령 상인이 다른 물건을 꺼냈다 −{}G", round(p)));
        true
    }
    pub fn price(&self, c: &Ware) -> f64 {
        if c.kind == "유물" && self.free_relic > 0 { return 0.; }
        shop_price(c.base.expect("a merchant's ware"), self.stage, c.n, self.base_target, self.discount())
    }
    pub fn buy(&mut self, i: Option<i64>) -> bool {
        let Some(i) = i.map(|i| i as usize) else { return false };
        let Some(c) = self.slots.as_ref().and_then(|s| s.get(i)).cloned() else { return false };
        let p = self.price(&c);
        if !self.playing() || c.n >= c.max || self.g < p { return false; }
        if c.kind == "유물" && self.free_relic > 0 { self.free_relic -= 1; } else { self.g -= p; }
        self.slots.as_mut().unwrap()[i].n += 1;
        let name = match c.x {
            Good::Equip(mut it) => { // bought equipment lands on the floor at once
                it.id = self.next_id;
                self.next_id += 1;
                let n = self.t().item_name(&it);
                self.floor.push(*it);
                n
            }
            Good::Name(x) if c.kind == "유물" => { self.relics.push(x.clone()); x }
            Good::Name(x) => { if !self.gain_cons(&x) { self.say(format!("{x}: 슬롯이 차서 시약 탁자에 보관")); } x }
        };
        let cost = if p > 0. { format!(" −{}G", round(p)) } else { " (무료)".into() };
        self.say(format!("구매: {name}{cost}"));
        true
    }
}
