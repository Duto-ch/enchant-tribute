"""Balance sim v0.5 for the enchant-and-tribute roguelike: 20 stages, revelations, ghost merchant, sets, uniques,
and the multiplier explosion (additive vs multiplicative buckets, growing relics, combos; no G cap since v0.4). v0.2 is sim_v02.py, v0.3 is sim_v03.py, v0.4c is sim_v04c.py.
v0.4 applies the designer's checklist decisions of 2026-12-11. v0.5 adds the designer's ghost merchant: 6 slots (relics >= 2,
consumable >= 1, equipment >= 1, 2 random), up to 3 consumables/equipment per slot at x2 per purchase, fixed G prices x1.3 per
visit, bought equipment lands on the floor for the next stage; G = 25% of the excess with the stage target counted as 100G.
v0.6 (designer's plan B, 2026-12-12): stage 1 target 3000, stage 20 = 100억. Item base and option prices x75, option tier curve
steeper (PRICE_R), multipliers unchanged. v0.5b is sim_v05.py.
v0.6b (designer, 2026-12-12): gold and G are one currency. G = 25% of the excess in gold; merchant prices are a % of the target of
the stage the merchant appears on (x1.3 per visit kept), rounded to 2 significant digits; 공물/이자/scrap are in gold too.
v0.6c (designer, 2026-12-12): gate bump capped at x GATE_MAX = 1.4 (stage 18 was x5.27 then x1.13; now x3.39 then x1.75, like gate 14).
v0.8 (designer, 2026-12-12): Diablo-style options. 64 options from game/options.json (per-type mean price kept); each option
rolls a value in its tier's [min ~ max] band whenever its tier changes, and the roll scales its price x.8 .. x1.2 (mean x1).
v0.7c (designer, 2026-12-12): names follow docs/naming.md (enchanting words, no forge words); hard-mode draws reshuffle with the new names.
v0.7b (designer, 2026-12-12): targets kept; 세 번째 저주·낮은 출발·금 간 마법진 softened (CURSE_SR, LOW_START, CRACK_P).
v0.7 (2026-12-12): hard-mode debuffs (docs/hard_mode_debuffs.md), the assistant's pick of 18 of the 25 drafted; bots with "hard" get them.

Run:  python3 sim.py            (calibrate target curve, then validate with several bots)
Every rule here is a draft from the design chat; assumptions not confirmed by the designer are marked ASSUMPTION.
"""
import copy, json, math, os, random, statistics as st, sys
from collections import Counter

# ---------------------------------------------------------------- data
# v0.8: options live in game/options.json, shared with the game (Diablo-style list, 64 options; per-type pools keep the old mean price)
_D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "game", "options.json"), encoding="utf-8"))
OPT = {o: (d["c"], d["fam"], d["el"]) for o, d in _D["options"].items()}   # option: (base price, family, element)
TYPES = {t: (d["cat"], d["pool"]) for t, d in _D["types"].items()}         # item type: (category, {option: slot coefficient})
def n_vals(o): d = _D["options"][o]; return round(d["per"] * 10 ** d["dec"])   # values in one tier band (tier T: per*T .. per*(T+1) - step)
def set_t(it, o, t, rng):
    """v0.8: set an option's tier; a changed tier rolls a new value in its band (price x .8 at the band's bottom .. x1.2 at the top)"""
    if t <= 0: it["opts"].pop(o, None); it["roll"].pop(o, None); return
    if it["opts"].get(o) != t: it["roll"][o] = rng.randrange(n_vals(o))
    it["opts"][o] = t
ITEM_BASE, PRICE_R, N_SETS = 1500, 2.35, 5   # v0.6: x75 money scale (stage 1 = 3000); tier curve 2.0 -> 2.35 lands stage 20 at ~100억

BAND = True   # v0.2b: new options start at a stage floor tier; False = v0.2a (always T1, cap +2 every 3 stages)
def tier_floor(stage): return 1 + (3 * (stage - 1)) // 4 if BAND else 1   # s1:T1 s4:T3 s10:T7 s20:T15
def tier_cap(stage): return tier_floor(stage) + 3 if BAND else 4 + 2 * ((stage - 1) // 3)

# relics: name -> (grade, bot priority; lower = buys first)
RELICS = {
    "수호의 부적": ("전설", 1), "확장의 룬": ("전설", 2), "축복의 성배": ("희귀", 3), "고요한 마법진": ("희귀", 4),
    "견습생의 마법서": ("일반", 5), "무기고 열쇠:무기": ("희귀", 6), "무기고 열쇠:방어구": ("희귀", 6), "무기고 열쇠:악세사리": ("희귀", 6),
    "대마법사의 인장": ("전설", 7), "수전노의 동전": ("일반", 8), "매듭 부적": ("일반", 9), "수집가의 문장": ("희귀", 10),
    "혈통서": ("전설", 11), "유령의 가방": ("희귀", 12), "이른 각성": ("희귀", 13),
    "원소 숭배:화염": ("희귀", 14), "원소 숭배:냉기": ("희귀", 14), "원소 숭배:번개": ("희귀", 14), "원소 숭배:독": ("희귀", 14),
    "고물상의 저울": ("일반", 15), "별똥별 파편": ("전설", 16), "광기의 수정구": ("전설", 17), "유령 계약서": ("희귀", 18),
    # v0.3 multiplier relics: growing engines + combo pieces (fixed-priority bot buys them last)
    "탐식의 석상": ("성장", 19), "파멸의 성배": ("성장", 21), "순수의 결정": ("전설", 22),
}
GROW = {"탐식의 석상", "파멸의 성배"}
MULT_RELICS = GROW | {"순수의 결정"} | {f"원소 숭배:{e}" for e in ("화염", "냉기", "번개", "독")}
MULT_FROM = 6       # multiplier relics are sold from the 2nd merchant on (no early inflation), mixed into the normal slots
GROW_W = 4          # ASSUMPTION (decision 11-C): a growing relic is 4x as likely as another relic to fill a shop slot
ELEM_UP = 2         # ASSUMPTION (decision 4-B): 원소 숭배 needs that element option at tier >= this stage's floor + 2
COMBO_PRI = {"탐식의 석상": 0, "파멸의 성배": .3, "순수의 결정": .5, **{f"원소 숭배:{e}": .8 for e in ("화염", "냉기", "번개", "독")}}
# v0.6b: price at the 1st visit as % of the merchant stage's target (assistant's draft table)
PRICE = {"소모품": 4, "장비": 8, "장비+옵션": 15, "일반": 10, "희귀": 20, "성장": 30, "전설": 40}   # about half of v0.6: gold earned 2 stages back and gold left over are worth less now
OPT_EQUIP = .10     # ASSUMPTION ("낮은 확률"): chance that a sold equipment item comes with 1 option
def shop_price(base, stage, bought, target, disc=1.0):
    """gold: base% of the stage target, x1.3 per merchant visit after the first (compounding), shown rounded to 2 significant
    digits; x2 per purchase from the same slot"""
    return float(f"{base / 100 * target * 1.3 ** (stage // 3 - 1):.2g}") * 2 ** bought * disc
CONS = ["슬롯 확장 주문서", "정화의 촛불", "보호 두루마리", "안정의 물약", "축복 주문서", "지정 주문서",
        "응축된 마나", "망각의 가루", "문장 덧칠", "면죄부"]
CONS_PRIORITY = ["보호 두루마리", "망각의 가루", "면죄부", "축복 주문서", "응축된 마나", "슬롯 확장 주문서",
                 "안정의 물약", "지정 주문서", "문장 덧칠"]   # bot never buys 정화의 촛불 (no use without slot-clearing logic)
# v0.9 (designer, 2026-12-15): the jailer behind the sealed door sells 3 random consumables every stage from its start (one of each,
# 1 free reroll); the ghost merchant is open from the START of stages 3, 6, .. 18 with exactly 1 consumable slot; 2 revelation rerolls.
# v0.10 (designer, 2026-12-15): the jailer charges 6% of the target per ware and 3% for his one reroll; stages 11-15 eased.
# JAIL = False plays the v0.8 shops (merchant after stages 3, 6, .. , no jailer, no rerolls) for comparison.
JAIL = True
JAIL_N, JAIL_REROLLS, REV_REROLLS, JAIL_PCT, JAIL_REROLL_PCT = 3, 1, 2, 6, 3
JAIL_BUY = CONS_PRIORITY[:5]   # ASSUMPTION: bots buy only the five strongest consumables from the jailer, rerolling once if none is offered
def jail_price(target, disc=1.0, pct=JAIL_PCT): return float(f"{pct / 100 * target:.2g}") * disc   # 6% of this stage's target (a reroll 3%), rounded to 2 digits
REV_REROLL_BELOW = 6   # ASSUMPTION: combo bots pay the 5% fee to reroll revelations while the best offer scores under 6

# revelations: name -> (grade, first stage, max stacks, bot score)
REV = {
    "굳은 손": ("일반", 2, 3, 8), "침착": ("일반", 2, 3, 8), "첫 숨": ("일반", 2, 1, 7), "집중": ("일반", 2, 5, 9),
    "희생양": ("희귀", 2, 1, 7), "잔불": ("일반", 2, 1, 3),
    "도약": ("일반", 2, 3, 6), "선명한 문양": ("일반", 2, 2, 6), "편애": ("희귀", 4, 2, 6), "갈림길": ("희귀", 4, 1, 5),
    **{f"부위:{t}": ("일반", 2, 99, 4) for t in TYPES}, **{f"계열:{f}": ("일반", 2, 99, 7) for f in ("공격", "방어", "마법")},
    "조화": ("희귀", 4, 2, 5), "순수": ("희귀", 7, 1, 1), "의식": ("일반", 2, 2, 6),
    "이자": ("일반", 2, 2, 3), "고물 줍기": ("일반", 2, 2, 3), "흥정": ("일반", 2, 3, 4), "넘치는 잔": ("희귀", 4, 2, 4),
    "문장의 메아리": ("희귀", 4, 3, 5), "별의 속삭임": ("희귀", 4, 2, 3), "혈맹": ("희귀", 4, 2, 5), "빈 선반": ("희귀", 4, 2, 4),
    "피의 계약": ("저주", 4, 99, 6), "탐욕": ("저주", 4, 99, 2), "무모함": ("저주", 4, 1, 5), "공허 계약": ("저주", 4, 99, 4),
    "유예": ("저주", 4, 1, 8), "굶주림": ("저주", 4, 99, 3),
    "공물": ("일반", 2, 99, 4), "석상의 선물": ("일반", 2, 99, 4), "정화": ("일반", 4, 99, 4),
    # v0.3 multiplicative revelations, only from stage 7 (early ones are all additive)
    "증폭": ("희귀", 7, 3, 6), "공명": ("희귀", 7, 2, 3), "결속": ("희귀", 7, 2, 4),
}
REV_GRADE_W = {"일반": 70, "희귀": 22, "저주": 8}

# v0.7 hard-mode debuffs: name -> (category, strength). Assistant's pick of 18 of the 25 in docs/hard_mode_debuffs.md.
# Left out: 과열된 마력 (bots work one item at a time, so it would be a flat -5%p a turn), 빗나간 손길·잡음 (minor),
# 저주받은 슬롯 (needs slot-clearing play the bots lack), 메마른 주머니·묽어진 주문 (touch every consumable), 잠긴 보관함.
DEBUFFS = {
    "떨리는 손": ("성공률", "약"), "무거운 공기": ("성공률", "중"), "세 번째 저주": ("성공률", "중"),
    "금 간 마법진": ("파괴", "약"), "갈라진 제단": ("파괴", "중"), "잠든 부적": ("파괴", "중"), "얇은 두루마리": ("파괴", "중"),
    "연쇄 붕괴": ("파괴", "강"),
    "흐린 문양": ("결과", "약"), "깎여 나가는 실패": ("결과", "중"), "낮은 출발": ("결과", "약"), "봉인된 슬롯": ("결과", "중"),
    "인장세": ("횟수", "중"), "정해진 손길": ("횟수", "강"), "바래는 광채": ("횟수", "중"),
    "잠든 유물": ("유물", "강"),
    "녹슨 자물쇠": ("보관", "약"), "부식": ("보관", "중"),
}
# v0.7b (designer: keep targets, soften these three): tuned so their stage fail rate (combo bot, hard) matches the others,
# 약 ~11%, 중 ~12%; the drafts gave 26% / 26% / 19%
CURSE_SR = .5      # 세 번째 저주: each 3rd enchant of an item has success rate at most 50% (draft: always fails)
LOW_START = .2     # 낮은 출발: a new option has a 20% chance to start 1 tier below the stage floor (draft: always)
CRACK_P = .02      # 금 간 마법진: items start the stage at 2% destroy chance (draft: 10%)
def pick_debuffs(stage, rng):
    """draft rules: 1 a stage from stage 2, 2 from stage 11, one 강 at each gate, no two of one category.
    ASSUMPTION: 강 debuffs appear only at gates, so the gates (not the target curve) carry the spikes."""
    if stage < 2: return set()
    out = [rng.choice(sorted(d for d, (_, k) in DEBUFFS.items() if k == "강"))] if stage in GATES else []
    while len(out) < (2 if stage >= 11 else 1):
        cats = {DEBUFFS[d][0] for d in out}
        out.append(rng.choice(sorted(d for d, (c, k) in DEBUFFS.items() if k != "강" and c not in cats)))
    return set(out)

# ---------------------------------------------------------------- run state
class Run:
    def __init__(self):
        self.relics, self.rev, self.cons = set(), Counter(), Counter()
        self.storage, self.G, self.tmult = [], 0.0, 1.0
        self.forgive = 0; self.hunger = False; self.free_relic = 0; self.stage = 1
        self.floor = []   # equipment bought from the merchant, handled with the next stage's 3 items
        self.alive, self.reached = True, 0
        self.log = Counter()  # stats: sets2, sets3, uniques, destroyed, items ...
        self.deb, self.asleep = set(), None   # v0.7: this stage's hard-mode debuffs, the relic 잠든 유물 put to sleep
        self.grow = Counter(); self.mults = {}   # stage -> median item multiplier of what was tributed  # growing relics' counters, counted only while the relic is owned

def storage_cap(r):
    return max(0, 6 + 2 * ("유령의 가방" in r.relics) + r.rev["빈 선반"] - 2 * ("유령 계약서" in r.relics) - r.rev["공허 계약"])

def new_item(r, rng):
    t = rng.choice(list(TYPES)); cat = TYPES[t][0]
    slots = 3 + ("확장의 룬" in r.relics) + (f"무기고 열쇠:{cat}" in r.relics)
    return {"type": t, "cat": cat, "opts": {}, "slots": slots, "special": None, "p": 0.0, "n": 0, "q": rng.uniform(.9, 1.1), "roll": {}}

def value(r, it):
    """price = (base + options) x quality x (1 + additive bucket) x multiplicative bucket"""
    pool = TYPES[it["type"]][1]; s = 0.0
    for o, t in it["opts"].items():
        c, fam, el = OPT[o]
        k = it.get("roll", {}).get(o); pos = .5 if k is None else k / (n_vals(o) - 1)
        v = c * pool[o] * PRICE_R ** (t - 1) * (1 + .2 * r.rev[f"계열:{fam}"]) * (.8 + .4 * pos)
        if t >= 10 and "대마법사의 인장" in r.relics: v *= 1.5
        s += v
    add = .15 * r.rev[f"부위:{it['type']}"] + .2 * r.rev["탐욕"] + .3 * ("유령 계약서" in r.relics)
    if len(it["opts"]) >= 3 and min(it["opts"].values()) >= 3: add += .25 * r.rev["조화"]
    return (ITEM_BASE + s) * it["q"] * (1 + add) * item_mult(r, it)

def item_mult(r, it):
    """the multiplicative bucket: every factor here multiplies the others"""
    fams = Counter(OPT[o][1] for o in it["opts"])
    els = {OPT[o][2] for o, t in it["opts"].items() if t >= tier_floor(r.stage) + ELEM_UP} - {None}
    m = 1.25 ** r.rev["증폭"] * (5 if it["special"] == "unique" else 1)
    if len(it["opts"]) == 1 and r.rev["순수"]: m *= 1.6
    m *= 2.5 ** sum(f"원소 숭배:{e}" in r.relics for e in els)
    if "순수의 결정" in r.relics and fams: m *= 1 + .4 * (max(fams.values()) - 1)
    k = 1 + .5 * r.rev["공명"]
    return m * (1 + .10 * k * r.grow["탐식의 석상"]) * (1 + .15 * k * r.grow["파멸의 성배"])

def set_mult(r, items):
    n = len(items)
    if n < 2: return 1.0
    m = 1.8 if n == 2 else (4.0 if len({i["cat"] for i in items}) == 3 else 3.0)
    return (m + ("수집가의 문장" in r.relics) * 1.0 + .3 * r.rev["혈맹"]) * 1.5 ** r.rev["결속"]

# ---------------------------------------------------------------- enchanting
def enchant_item(r, it, stage, desire, bot, ctx, rng, force=0):
    """Bot works one item. Returns the item, or None if destroyed. The first `force` enchants happen whatever the risk."""
    cap = tier_cap(stage) + r.rev["피의 계약"]; D = r.deb
    if force and "녹슨 자물쇠" in D: it["p"] = min(1.0, it["p"] + .15)   # force = taken out of storage
    it["p"] = min(1.0, it["p"] + ctx["chain"])                              # 연쇄 붕괴
    if r.cons["슬롯 확장 주문서"] and bot["shop"] and not force:
        r.cons["슬롯 확장 주문서"] -= 1; it["slots"] += 1
    blessed = False
    while True:
        opts = it["opts"]; full = len(opts) >= it["slots"]
        price = value(r, it)
        if force: force -= 1
        else:
            if full and all(t >= cap for t in opts.values()): break
            if price >= desire and it["p"] >= .10: break
            limit = bot["limit"] + (.15 if (r.cons["보호 두루마리"] or "수호의 부적" in r.relics and not ctx["guard_used"]) else 0)
            if it["p"] >= limit:
                if price < desire and r.cons["정화"]: r.cons["정화"] -= 1; it["p"] = 0; continue
                if price < desire and r.cons["망각의 가루"]: r.cons["망각의 가루"] -= 1; it["p"] /= 2; continue
                break
        if "정해진 손길" in D and ctx["count"] >= 12: break
        if "인장세" in D and it["n"] >= 3:
            fee = .01 * ctx["target"]
            if r.G < fee: break
            r.G -= fee
        ctx["count"] += 1
        base_sr = max(.10 if "무거운 공기" in D else .25, .90 - .02 * sum(opts.values()))
        sr = min(.95, base_sr + .03 * r.rev["집중"] + .08 * ("축복의 성배" in r.relics) + .10 * r.rev["무모함"] + ctx["ember"]
                 - .10 * ("떨리는 손" in D))
        if sr < .6 and r.cons["축복 주문서"] and price < desire and not blessed:
            r.cons["축복 주문서"] -= 1; blessed = True
        if blessed: sr = min(.95, sr + .25)
        if "세 번째 저주" in D and (it["n"] + 1) % 3 == 0: sr = min(sr, CURSE_SR)
        # destroy roll on every enchant
        safe = "견습생의 마법서" in r.relics and it["n"] < 3
        if not safe and rng.random() < it["p"]:
            if "수호의 부적" in r.relics and not ctx["guard_used"]: ctx["guard_used"] = True
            elif r.cons["보호 두루마리"]:
                r.cons["보호 두루마리"] -= 1   # ASSUMPTION: scroll is spent only when it actually blocks
                if "얇은 두루마리" in D and opts:
                    o = max(opts, key=opts.get); set_t(it, o, opts[o] - 2, rng)
            else:
                share = .10 * r.rev["고물 줍기"] + .10 * ("고물상의 저울" in r.relics)   # v0.5: 10% / 10%
                r.G += share * price; r.log["destroyed"] += 1; r.grow["파멸의 성배"] += "파멸의 성배" in r.relics
                if r.rev["잔불"]: ctx["ember"] = .15
                if "연쇄 붕괴" in D: ctx["chain"] += .10
                return None
        it["n"] += 1
        if "바래는 광채" in D and it["n"] >= 6: it["q"] *= .95
        no_acc = r.rev["첫 숨"] and it["n"] == 1
        k = (1.5 if "광기의 수정구" in r.relics else 1)
        if rng.random() < sr:
            blessed = False
            if not no_acc:
                inc = rng.uniform(*((4, 8) if "갈라진 제단" in D else (2, 5))) - .5 * r.rev["굳은 손"] - 1.5 * ("고요한 마법진" in r.relics) + r.rev["피의 계약"]
                it["p"] += max(.5, inc) * k / 100
            if not full:
                pool = list(TYPES[it["type"]][1])
                o = rng.choice(pool)
                if r.rev["갈림길"]:
                    o2 = rng.choice(pool); w = lambda x: OPT[x][0] * TYPES[it["type"]][1][x]
                    o = max(o, o2, key=w)
                t0 = max(1, tier_floor(stage) - ("낮은 출발" in D and rng.random() < LOW_START)) + (rng.random() < .25 * r.rev["선명한 문양"])
                set_t(it, o, min(cap, opts[o] + 1 if o in opts else t0), rng)
            else:
                cands = [o for o, t in opts.items() if t < cap]
                # aimed upgrades go to a worshipped element first (combo bot), else to the highest option
                aim = lambda: max(cands, key=lambda o: (bool(bot.get("combo")) and f"원소 숭배:{OPT[o][2]}" in r.relics, opts[o]))
                if not cands: o = None
                elif r.cons["지정 주문서"] and price < desire:
                    r.cons["지정 주문서"] -= 1; o = aim()
                elif rng.random() < .2 * r.rev["편애"]: o = aim()
                else: o = rng.choice(cands)
                d = r.rev["도약"] * 5
                gain = rng.choices([1, 2, 3], [90 - d, 9 + d, 1] if "흐린 문양" in D else [70 - d, 25 + d, 5])[0] + ("광기의 수정구" in r.relics)
                if o: set_t(it, o, min(cap, opts[o] + gain), rng)
            # special roll (set 5% / unique 0.2%) once the item has a T6+ option (T4+ with 이른 각성)
            if it["special"] is None and max(opts.values()) >= (4 if "이른 각성" in r.relics else 6):
                pu = .002 * (3 if "별똥별 파편" in r.relics else 1) + .001 * r.rev["별의 속삭임"]
                ps = .05 + .015 * r.rev["문장의 메아리"]
                x = rng.random()
                if x < pu: it["special"] = "unique"; r.log["uniques"] += 1
                elif x < pu + ps:
                    sid = rng.randrange(N_SETS)
                    held = Counter(i["special"][1] for i in r.storage if isinstance(i["special"], tuple))
                    if held and "혈통서" in r.relics and rng.random() < .5: sid = held.most_common(1)[0][0]
                    if held and r.cons["문장 덧칠"] and sid not in held:
                        r.cons["문장 덧칠"] -= 1; sid = rng.randrange(N_SETS)
                    it["special"] = ("set", sid); r.log["set_items"] += 1
        else:
            if not no_acc:
                inc = rng.uniform(*((15, 25) if "갈라진 제단" in D else (10, 20))) - 2 * r.rev["침착"] + r.rev["피의 계약"]
                it["p"] += max(1, inc) * k / 100
            if opts:
                if r.cons["안정의 물약"]: r.cons["안정의 물약"] -= 1
                elif "매듭 부적" in r.relics and rng.random() < .3: pass
                else:
                    o = min(opts, key=opts.get) if r.rev["희생양"] else rng.choice(list(opts))
                    set_t(it, o, opts[o] - (2 if r.rev["무모함"] or "깎여 나가는 실패" in D else 1), rng)
        it["p"] = min(it["p"], 1.0)
    if r.cons["응축된 마나"] and it["opts"] and value(r, it) < desire:
        o = max(it["opts"], key=it["opts"].get)
        if it["opts"][o] < cap: r.cons["응축된 마나"] -= 1; set_t(it, o, it["opts"][o] + 1, rng)
    return it

# ---------------------------------------------------------------- stage
def pick_revelation(r, stage, rng, bot, target=0.0):
    avail = [n for n, (g, s0, mx, _) in REV.items() if stage >= s0 and r.rev[n] < mx]
    def roll():
        offers = []
        while len(offers) < 3:
            need_common = len(offers) == 2 and not any(REV[o][0] == "일반" for o in offers)
            grades = ["일반"] if need_common else [g for g in REV_GRADE_W if any(REV[n][0] == g for n in avail)]
            g = rng.choices(grades, [REV_GRADE_W[x] for x in grades])[0]
            cands = [n for n in avail if REV[n][0] == g and n not in offers]
            if cands: offers.append(rng.choice(cands))
        return offers
    def score(n):
        if not bot.get("combo"): return REV[n][3]
        return {"증폭": 12, "공명": 10 if GROW & r.relics else 2,
                "결속": 9 if any(isinstance(x["special"], tuple) for x in r.storage) else 2}.get(n, REV[n][3])
    offers = roll()
    for _ in range(REV_REROLLS if JAIL and bot.get("combo") else 0):   # v0.9: paid rerolls, 5% of the target each
        if max(map(score, offers)) >= REV_REROLL_BELOW or r.G < .05 * target: break
        r.G -= .05 * target; r.log["rev_reroll"] += 1; offers = roll()
    return max(offers, key=lambda n: (score(n), rng.random()))

def apply_revelation(r, n, target, rng):
    r.rev[n] += 1; r.log["rev:" + n] += 1
    if n == "탐욕": r.tmult *= 1.1
    elif n == "유예": r.forgive += 1; r.tmult *= 1.15
    elif n == "굶주림": r.hunger = True
    elif n == "공허 계약": r.free_relic += 1
    elif n == "공물": r.G += .15 * target   # 15% of the target, in gold
    elif n == "석상의 선물": r.cons[rng.choice(CONS)] += 1
    elif n == "정화": r.cons["정화"] += 1

def shop(r, stage, bot, rng, target):
    kinds = ["유물", "유물", "소모품", "장비"] + [rng.choice(("유물", "장비") if JAIL else ("유물", "소모품", "장비")) for _ in range(2)]   # ASSUMPTION: random slots pick a kind uniformly; v0.9: 1 consumable slot only
    pool = [x for x in RELICS if x not in r.relics and x != r.asleep and (stage >= MULT_FROM or x not in MULT_RELICS)]
    w, slots = [GROW_W if x in GROW else 1 for x in pool], []
    for k in kinds:
        if k == "유물" and pool:   # weighted draw without replacement; a relic slot sells 1
            i = rng.choices(range(len(pool)), w)[0]; x = pool.pop(i); w.pop(i)
            slots.append({"kind": k, "x": x, "base": PRICE[RELICS[x][0]], "max": 1, "n": 0})
        elif k == "소모품": slots.append({"kind": k, "x": rng.choice(CONS), "base": PRICE[k], "max": 3, "n": 0})
        elif k == "장비":
            it = new_item(r, rng); opt = rng.random() < OPT_EQUIP
            if opt: set_t(it, rng.choice(list(TYPES[it["type"]][1])), tier_floor(stage if JAIL else stage + 1), rng)   # v0.9: used this very stage
            slots.append({"kind": k, "x": it, "base": PRICE["장비+옵션" if opt else "장비"], "max": 3, "n": 0})
    disc = max(.4, 1 - .1 * r.rev["흥정"])
    rpri = (lambda x: COMBO_PRI.get(x, 1 + RELICS[x][1])) if bot.get("combo") else (lambda x: RELICS[x][1])
    # shortcut: bots spend greedily (all first copies before any repeat; relics, then equipment, then consumables), never save G
    key = lambda c: (c["n"], 0, rpri(c["x"])) if c["kind"] == "유물" else (c["n"], 1, 0) if c["kind"] == "장비" else (c["n"], 2, CONS_PRIORITY.index(c["x"]))
    for c in sorted((c for c in slots if c["kind"] == "유물"), key=key)[:r.free_relic]:
        r.free_relic -= 1; c["n"] = 1; r.relics.add(c["x"]); r.log["relic:" + c["x"]] += 1
    while True:
        can = [c for c in slots if c["n"] < c["max"] and (c["kind"] != "소모품" or c["x"] in CONS_PRIORITY)
               and r.G >= shop_price(c["base"], stage, c["n"], target, disc)]
        if not can: break
        c = min(can, key=key); r.G -= shop_price(c["base"], stage, c["n"], target, disc); c["n"] += 1
        if c["kind"] == "유물": r.relics.add(c["x"]); r.log["relic:" + c["x"]] += 1
        elif c["kind"] == "소모품": r.cons[c["x"]] += 1; r.log["buy_cons"] += 1
        else: r.floor.append(copy.deepcopy(c["x"])); r.log["buy_equip"] += 1

def jailer(r, stage, bot, rng, target):
    disc = max(.4, 1 - .1 * r.rev["흥정"])
    offers = rng.sample(CONS, JAIL_N)
    for _ in range(JAIL_REROLLS):
        p = jail_price(target, disc, JAIL_REROLL_PCT)
        if any(c in JAIL_BUY for c in offers) or r.G < p + jail_price(target, disc): break   # pays to reroll only if it can still buy one
        r.G -= p; r.log["jail_reroll"] += 1; offers = rng.sample(CONS, JAIL_N)
    for c in sorted((c for c in offers if c in JAIL_BUY), key=JAIL_BUY.index):
        p = jail_price(target, disc)
        if r.G >= p: r.G -= p; r.cons[c] += 1; r.log["buy_cons"] += 1; r.log["jail_cons"] += 1

def play_stage(r, stage, base_target, bot, rng):
    """Mutates r. Returns (cleared, tribute/target). v0.7: draws hard-mode debuffs first (bots don't adapt their picks to them)."""
    r.deb = pick_debuffs(stage, rng) if bot.get("hard") else set()
    if "부식" in r.deb:
        for x in r.storage:
            if x["opts"]:
                o = max(x["opts"], key=x["opts"].get); set_t(x, o, x["opts"][o] - 1, rng)
    r.asleep = rng.choice(sorted(r.relics)) if "잠든 유물" in r.deb and r.relics else None
    r.relics.discard(r.asleep)
    try: return _play_stage(r, stage, base_target, bot, rng)
    finally:
        if r.asleep: r.relics.add(r.asleep); r.asleep = None

def _play_stage(r, stage, base_target, bot, rng):
    r.stage = stage; target = base_target * r.tmult
    if BAND and stage > 1:   # resonance: stored set items keep pace with the rising floor
        up = tier_floor(stage) - tier_floor(stage - 1)
        for x in r.storage:
            for o in x["opts"]: x["opts"][o] = min(tier_cap(stage), x["opts"][o] + up)
    if bot["rev"] and r.rev["이자"]: r.G += min(.1 * r.rev["이자"] * r.G, .05 * r.rev["이자"] * base_target)   # cap 5% of the target per stack
    if bot["rev"] and stage >= 2: apply_revelation(r, pick_revelation(r, stage, rng, bot, target), target, rng)
    target = base_target * r.tmult
    if bot["shop"] and JAIL:   # v0.9: both shops open at the stage start; the merchant's equipment joins this stage's floor
        if stage % 3 == 0 and stage < 20: shop(r, stage, bot, rng, base_target)
        jailer(r, stage, bot, rng, base_target)
    n_items = 3
    if r.hunger: r.hunger = False; target *= .65; n_items = 2
    ctx = {"guard_used": "잠든 부적" in r.deb, "ember": 0.0, "target": target, "chain": 0.0, "count": 0}
    greed = bot["greed"]
    # rules 18-20: a stored item counts only if it is taken out and enchanted again this stage; that enchant can destroy it
    rework = lambda xs: [y for y in (enchant_item(r, x, stage, 0.0, bot, ctx, rng, force=1) for x in xs) if y]
    tribute, committed = [], 0.0
    hand = r.floor + [new_item(r, rng) for _ in range(n_items)]; r.floor = []   # the floor must be cleared: tribute or store
    for it in hand:
        if "금 간 마법진" in r.deb: it["p"] = max(it["p"], CRACK_P)
        if "봉인된 슬롯" in r.deb: it["slots"] = max(1, it["slots"] - 1)   # 3 base slots -> 2
    for i, it in enumerate(hand):
        r.log["items"] += 1
        desire = max(0.0, target * greed - committed) / (len(hand) - i)
        it = enchant_item(r, it, stage, desire, bot, ctx, rng)
        if it is None: continue
        if isinstance(it["special"], tuple) and stage < 20:
            same = [x for x in r.storage if x["special"] == it["special"] and x["type"] != it["type"]]
            if len(r.storage) < storage_cap(r) or same:
                if len(r.storage) >= storage_cap(r):          # make room: tribute the stored item with no partner
                    lone = [x for x in r.storage if sum(y["special"] == x["special"] for y in r.storage) == 1 and x["special"] != it["special"]]
                    if not lone: tribute.append(it); committed += value(r, it); continue
                    r.storage.remove(lone[0]); tribute += rework(lone[:1]); committed = sum(value(r, x) for x in tribute)
                r.storage.append(it); continue
        tribute.append(it); committed += value(r, it)
    groups = [[i] for i in tribute]
    # complete 3-piece sets leave storage at once
    for sid in {x["special"] for x in r.storage}:
        mem = {}
        for x in r.storage:
            if x["special"] == sid: mem.setdefault(x["type"], x)
        if len(mem) >= 3:
            g = list(mem.values())[:3]
            for x in g: r.storage.remove(x)
            g = rework(g)
            if g: groups.append(g); r.log["sets3"] += len(g) == 3
    total = lambda gs: sum(sum(value(r, x) for x in g) * set_mult(r, g) for g in gs) * (1 + .1 * r.rev["의식"] if sum(map(len, gs)) >= 3 else 1)
    # short? pull stored pairs, then stored singles (best first). On the last stage dump everything.
    while (total(groups) < target or stage == 20) and r.storage:
        pairs = {}
        for x in r.storage: pairs.setdefault(x["special"], {}).setdefault(x["type"], x)
        best = max(pairs.values(), key=lambda m: sum(value(r, x) for x in m.values()) * set_mult(r, list(m.values())))
        g = list(best.values())[:3]
        for x in g: r.storage.remove(x)
        g = rework(g)
        if g: groups.append(g); r.log["sets2" if len(g) == 2 else ("sets3" if len(g) == 3 else "set_single")] += 1
    paid = total(groups)
    if paid < target and r.cons["면죄부"]: r.cons["면죄부"] -= 1; target *= .85
    if paid < target:
        if r.forgive: r.forgive -= 1; r.log["forgiven"] += 1; return True, paid / target
        r.alive = False; return False, paid / target
    r.mults[stage] = st.median([item_mult(r, x) for g in groups for x in g]) if groups else 1.0
    if "탐식의 석상" in r.relics: r.grow["탐식의 석상"] += sum(map(len, groups))
    r.G += .25 * (paid - target) * (1 + .5 * ("수전노의 동전" in r.relics) + .2 * r.rev["넘치는 잔"])   # 25% of the excess, in gold; no cap (7-B)
    if bot["shop"] and not JAIL and stage % 3 == 0 and stage < 20: shop(r, stage, bot, rng, base_target)
    r.reached = stage
    return True, paid / target

# ---------------------------------------------------------------- calibration & runs
def stage_rng(seed, i, s): return random.Random(seed * 1_000_003 + i * 97 + s)

def calibrate(bot, goals, N=1500, seed=1):
    runs, targets = [Run() for _ in range(N)], []
    for s in range(1, 21):
        alive = [(i, r) for i, r in enumerate(runs) if r.alive]
        def rate(t):
            return sum(play_stage(copy.deepcopy(r), s, t, bot, stage_rng(seed, i, s))[0] for i, r in alive) / len(alive)
        lo = targets[-1] * .5 if targets else 1000.0
        hi = lo * 8
        while rate(lo) < goals[s - 1]: lo, hi = lo / 4, lo
        while rate(hi) > goals[s - 1]: lo, hi = hi, hi * 4
        for _ in range(11):
            mid = math.sqrt(lo * hi)
            lo, hi = (mid, hi) if rate(mid) > goals[s - 1] else (lo, mid)
        targets.append(round(math.sqrt(lo * hi)))
        for i, r in alive: play_stage(r, s, targets[-1], bot, stage_rng(seed, i, s))
        print(f"  stage {s:2d} target {targets[-1]:>14,}  alive {len(alive)}", file=sys.stderr)
    return targets

def run_many(targets, bot, N, seed):
    runs, ratios = [], {s: [] for s in range(1, 21)}
    gshop = {s: [] for s in (3, 6, 9, 12, 15, 18)}
    for i in range(N):
        r = Run()
        for s in range(1, 21):
            ok, ratio = play_stage(r, s, targets[s - 1], bot, stage_rng(seed, i, s))
            if ok: ratios[s].append(ratio)
            for d in r.deb: r.log["deb:" + d] += 1; r.log["debfail:" + d] += not ok
            if not ok: break
            if s in gshop: gshop[s].append(r.G)
            if s == 9: r.log["grow9"] = bool(GROW & r.relics)
        runs.append(r)
    return runs, ratios, gshop

COMBO = {"greed": 1.25, "limit": .35, "shop": True, "rev": True, "combo": True}
BOTS = {
    "조합형 (배수 유물·계시를 노림, 위험 35%까지)": COMBO,
    "고정 우선순위 (조합 무시, v0.2의 숙련 봇)": {"greed": 1.25, "limit": .35, "shop": True, "rev": True},
    "신중 조합형 (위험 12%에서 멈춤)": {**COMBO, "greed": 1.0, "limit": .12},
    "욕심 조합형 (목표 3배를 노리고 60%까지)": {**COMBO, "greed": 3.0, "limit": .60},
    "상점·계시 안 씀": {"greed": 1.25, "limit": .35, "shop": False, "rev": False},
}
GATES = {6: .85, 10: .80, 14: .75, 18: .70}   # decision 9: stages where the tier floor does not rise become deeper gates
# decisions 10-A / 12-B: stage 1 stays easy, the rest is harder than v0.3 (combo bot pass rate per stage; ASSUMPTION values)
STAGE1 = 3000   # decision 10-A: stage 1 stays easy; v0.6: the designer's 3000G start (was 42)
STAGE20 = 10 ** 10   # v0.6: the designer's final target, 100억 (PRICE_R is tuned so the fitted curve ends near it by itself)
GATE_MAX = 1.4   # v0.6c: deepest gate bump above the smooth curve (was uncapped, x2.2 at stage 18)
GOALS = [.98] + [.95] * 4 + [GATES.get(s, .91) for s in range(6, 21)]

def quadfit(xs, ys):
    """least squares y = a + b x + c x^2, via Cramer's rule on the normal equations"""
    A = [[sum(x ** (i + j) for x in xs) for j in range(3)] for i in range(3)]
    v = [sum(y * x ** i for x, y in zip(xs, ys)) for i in range(3)]
    det = lambda m: (m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
                     + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]))
    return [det([[v[r] if c == k else A[r][c] for c in range(3)] for r in range(3)]) / det(A) for k in range(3)]

def smooth(targets, bot, goal, N=2000, seed=7):
    """Smooth curve: stage 1 and stage 20 pinned (decision 10-A, v0.6); log(target) of the other non-gate stages fitted by a quadratic,
    gate stages a bump above that curve that grows in a straight line with the stage (fitted to the calibrated gate heights), then one scale on stages 2-19 chosen
    by bisection so the bot fully clears `goal` of runs. Rounded to 3 significant digits."""
    xs = [x for x in range(2, 21) if x not in GATES]
    a, b, c = quadfit(xs, [math.log(targets[x - 1]) for x in xs])
    f = lambda x: a + b * x + c * x * x
    gx = sorted(GATES); gr = [math.log(targets[x - 1]) - f(x) for x in gx]; mx, mr = sum(gx) / len(gx), sum(gr) / len(gr)
    beta = sum((x - mx) * (y - mr) for x, y in zip(gx, gr)) / sum((x - mx) ** 2 for x in gx)
    # gate 6 shallow, gate 18 deep (calibrated heights rise ~x0.9 -> x1.9); v0.6c: capped at x GATE_MAX so 17->18 doesn't jump x5.3 and 18->19 crawl x1.13
    bump = lambda x: min(mr + beta * (x - mx), math.log(GATE_MAX))
    shape = [math.exp(f(x) + (bump(x) if x in GATES else 0)) for x in range(1, 21)]
    for i in range(2, 20): shape[i] = max(shape[i], shape[i - 1] * 1.1)   # a target never drops after a deep gate (v0.5: 19 fell below 18)
    curve = lambda k: [STAGE1] + [t * k for t in shape[1:19]] + [STAGE20]
    lo, hi = .25, 4.0
    for _ in range(10):
        k = math.sqrt(lo * hi); runs = run_many(curve(k), bot, N, seed)[0]
        lo, hi = (k, hi) if sum(r.reached >= 20 for r in runs) / N > goal else (lo, k)
    print("gate bump", {x: round(math.exp(bump(x)), 2) for x in gx}, file=sys.stderr)
    return [int(float(f"{t:.3g}")) for t in curve(math.sqrt(lo * hi))]

def kr(n):   # 만/억/조/경 notation
    for u, d in (("경", 1e16), ("조", 1e12), ("억", 1e8), ("만", 1e4)):
        if n >= d: return f"{n / d:,.0f}{u}" if n >= 100 * d else f"{n / d:.3g}{u}"
    return f"{n:,.0f}"

def _selfcheck():
    r = Run(); it = {"type": "근접", "cat": "무기", "opts": {"공격력": 3}, "slots": 3, "special": None, "p": 0, "n": 0, "q": 1.0}
    b = 1500 + 750 * TYPES["근접"][1]["공격력"] * PRICE_R ** 2          # base 1500 + 공격력 750 x slot coef x R^(3-1), no roll = middle
    assert abs(value(r, it) - b) < 1e-6
    it["roll"] = {"공격력": 0}; assert abs(value(r, it) - (1500 + (b - 1500) * .8)) < 1e-6                    # v0.8: bottom roll x.8
    it["roll"] = {"공격력": n_vals("공격력") - 1}; assert abs(value(r, it) - (1500 + (b - 1500) * 1.2)) < 1e-6  # top roll x1.2
    del it["roll"]
    it["special"] = "unique"; assert abs(value(r, it) - 5 * b) < 1e-6
    assert set_mult(r, [it, it]) == 1.8
    if BAND: assert (tier_floor(1), tier_cap(1), tier_floor(20), tier_cap(20)) == (1, 4, 15, 18)
    # buckets: additive effects add, multiplicative ones multiply
    it["special"] = None; r.rev["부위:근접"] = 2; r.rev["탐욕"] = 1                       # add .3 + .2
    assert abs(value(r, it) - b * 1.5) < 1e-6
    r.relics |= {"탐식의 석상", "순수의 결정"}; r.grow["탐식의 석상"] = 8; r.rev["증폭"] = 2    # x1.8 x1.5625, purity 1 option = x1
    assert abs(value(r, it) - b * 1.5 * 1.8 * 1.5625) < 1e-6
    it["opts"] = {"공격력": 1, "출혈": 1, "화염 피해": 2}; r.relics.add("원소 숭배:화염")      # 2 attack options -> x1.4
    assert abs(item_mult(r, it) - 1.8 * 1.5625 * 1.4) < 1e-9                               # fire T2 < floor 1 + 2: no x2.5
    it["opts"]["화염 피해"] = 3; assert abs(item_mult(r, it) - 1.8 * 1.5625 * 1.4 * 2.5) < 1e-9
    assert shop_price(15, 3, 0, 9430) == 1400 and shop_price(8, 18, 2, 2.63e9, .9) == 7.8e8 * 4 * .9   # 15% of 9,430 = 1,414 -> 1,400; 8% of 26.3억 x 1.3^5 = 7.81억 -> 7.8억, 3rd copy x4, 흥정 x.9
    assert (kr(59), kr(28172950), kr(2.8e8)) == ("59", "2,817만", "2.8억")
    assert jail_price(9600) == 580 and jail_price(9600, .9) == 580 * .9 and jail_price(9600, 1, 3) == 290   # 6% of 9,600 = 576 -> 580
    for st_ in range(1, 21):
        ds = pick_debuffs(st_, random.Random(st_))
        assert len(ds) == (0 if st_ < 2 else 2 if st_ >= 11 else 1) and len({DEBUFFS[d][0] for d in ds}) == len(ds)
        assert any(DEBUFFS[d][1] == "강" for d in ds) == (st_ in GATES)
    a, b, c = quadfit([1, 2, 3, 4], [1 + 2 * x + 3 * x * x for x in (1, 2, 3, 4)]); assert max(abs(a - 1), abs(b - 2), abs(c - 3)) < 1e-6

def compare(N=4000, seed=99):
    """v0.9: the game's current targets (rules/src/data.rs TARGETS), played under the v0.8 shops and under the v0.9 jailer rules"""
    global JAIL
    import re
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "rules", "src", "data.rs"), encoding="utf-8").read()
    targets = json.loads(re.search(r"TARGETS: \[u64; 20\] = (\[[^\]]*\])", src)[1])
    print("목표액(게임 현재):", " ".join(f"{s}:{kr(t)}" for s, t in enumerate(targets, 1)))
    for hard in (False, True):
        print(f"\n# {'하드 모드' if hard else '일반 모드'}: 스테이지별 통과율 (그 스테이지에 도달한 런 중 통과한 비율)")
        for name, bot in list(BOTS.items())[:4] + ([] if hard else list(BOTS.items())[4:]):
            rows = {}
            for JAIL in (False, True):
                runs = run_many(targets, {**bot, "hard": hard}, N, seed)[0]
                surv = [sum(r.reached >= s for r in runs) / N for s in range(1, 21)]
                clear = [surv[0]] + [surv[s] / surv[s - 1] if surv[s - 1] else 0 for s in range(1, 20)]
                tot = Counter()
                for r in runs: tot.update(r.log)
                rows[JAIL] = (clear, surv, tot)
            print(f"\n## {name}")
            for j, label in ((False, "v0.8 (간수 없음)"), (True, "v0.10 (간수 6%·리롤 유료)")):
                clear, surv, tot = rows[j]
                print(f"  {label}")
                print("    통과율:", " ".join(f"{s}:{clear[s-1]:.0%}" for s in range(1, 21)))
                print("    생존:  ", " ".join(f"{s}:{surv[s-1]:.0%}" for s in (1, 3, 5, 7, 10, 15, 20)))
                print(f"    런당 산 소모품 {tot['buy_cons'] / N:.1f} (간수 {tot['jail_cons'] / N:.1f}, 간수 리롤 {tot['jail_reroll'] / N:.2f}), 산 장비 {tot['buy_equip'] / N:.1f}, 계시 리롤 {tot['rev_reroll'] / N:.2f}")
    JAIL = True

if __name__ == "__main__":
    _selfcheck()
    if sys.argv[1:] == ["compare"]: compare(); sys.exit()
    raw = calibrate(COMBO, GOALS)
    print("보정값(들쭉날쭉)", raw)
    targets = smooth(raw, COMBO, goal=math.prod(GOALS))
    print(f"목표 통과율 곱(끝까지 클리어 목표) {math.prod(GOALS):.1%}")
    print("TARGETS", targets)
    print("목표액:", " ".join(f"{s}:{kr(t)}" for s, t in enumerate(targets, 1)))
    print("상점 가격(첫 구매, 골드):")
    for s in range(3, 19, 3): print(f"  {s:2d}스테이지 상인:", " ".join(f"{c} {kr(shop_price(p, s, 0, targets[s - 1]))}" for c, p in PRICE.items()))
    print("스테이지당 배율:", " ".join(f"{s}:x{targets[s-1]/targets[s-2]:.2f}" for s in range(2, 21)))
    for name, bot in BOTS.items():
        runs, ratios, gshop = run_many(targets, bot, 4000, seed=99)
        surv = [sum(r.reached >= s for r in runs) / len(runs) for s in range(1, 21)]
        n = len(runs)
        print(f"\n## {name}")
        print("  생존(스테이지 끝까지):", " ".join(f"{s}:{surv[s-1]:.0%}" for s in (1, 3, 5, 7, 10, 15, 20)))
        def mq(s, f):
            x = sorted(r.mults[s] for r in runs if s in r.mults)
            return x[int(f * (len(x) - 1))] if x else float("nan")
        print("  상납 아이템 배수 중앙(상위10%):", " ".join(f"{s}:x{mq(s, .5):.1f}({mq(s, .9):.0f})" for s in (3, 6, 9, 12, 15, 18, 20)))
        clear = [surv[0]] + [surv[s] / surv[s - 1] if surv[s - 1] else 0 for s in range(1, 20)]
        print("  스테이지별 통과율:", " ".join(f"{s}:{clear[s-1]:.0%}" for s in range(1, 21)))
        if bot is not COMBO: continue
        for s in (1, 3, 6, 7, 9, 12, 15, 18, 20):
            x = sorted(ratios[s]); q = lambda f: x[int(f * (len(x) - 1))]
            print(f"  stage {s:2d}: 상납/목표 중앙 {q(.5):.2f}  상위1% {q(.99):.2f}")
        print("  상점 직후 남은 골드 중앙(목표 대비):", " ".join(f"{s}:{kr(m)}({m / targets[s - 1]:.0%})" for s, g in gshop.items() if g for m in [sorted(g)[len(g) // 2]]))
        tot = Counter()
        for r in runs: tot.update(r.log)
        print("  런당: 아이템 %.1f 파괴 %.1f 세트아이템 %.2f 2세트상납 %.2f 3세트상납 %.2f 유니크 %.3f 유예사용 %.2f 산 장비 %.1f 산 소모품 %.1f" % tuple(
            tot[k] / n for k in ("items", "destroyed", "set_items", "sets2", "sets3", "uniques", "forgiven", "buy_equip", "buy_cons")))
        at9 = [r for r in runs if r.reached >= 9]
        for has in (True, False):
            g = [r for r in at9 if r.log["grow9"] == has]
            if g: print(f"  9스테이지까지 성장 유물 {'있음' if has else '없음'}: {len(g)/len(at9):.0%}, 그중 20스테이지 클리어 {sum(r.reached >= 20 for r in g)/len(g):.0%}")
        print("  계시 TOP:", ", ".join(f"{k[4:]} {v/n:.2f}" for k, v in sorted(((k, v) for k, v in tot.items() if k.startswith("rev:")), key=lambda kv: -kv[1])[:10]))
        print("  유물 TOP:", ", ".join(f"{k[6:]} {v/n:.2f}" for k, v in sorted(((k, v) for k, v in tot.items() if k.startswith("relic:")), key=lambda kv: -kv[1])[:12]))
    # v0.7: hard mode = the same targets plus debuffs (a separate hard target curve is not set yet)
    print("\n# 하드 모드 (같은 목표액 + 디버프)")
    for name, bot in list(BOTS.items())[:4]:
        runs = run_many(targets, {**bot, "hard": True}, 4000, seed=99)[0]
        surv = [sum(r.reached >= s for r in runs) / len(runs) for s in range(1, 21)]
        clear = [surv[0]] + [surv[s] / surv[s - 1] if surv[s - 1] else 0 for s in range(1, 20)]
        print(f"\n## {name} [하드]")
        print("  생존(스테이지 끝까지):", " ".join(f"{s}:{surv[s-1]:.0%}" for s in (1, 3, 5, 7, 10, 15, 20)))
        print("  스테이지별 통과율:", " ".join(f"{s}:{clear[s-1]:.0%}" for s in range(1, 21)))
        if bot is not COMBO: continue
        tot = Counter()
        for r in runs: tot.update(r.log)
        rows = sorted(((d, tot["deb:" + d], tot["debfail:" + d]) for d in DEBUFFS), key=lambda x: -(x[2] / x[1] if x[1] else 0))
        print("  디버프별 그 스테이지 탈락률(만난 횟수):", ", ".join(f"{d} {f / n:.0%}({n})" for d, n, f in rows if n))
