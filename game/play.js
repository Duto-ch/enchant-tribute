// Playable build: game panels over the room. Rules live in rules.js; the room page exposes window.room.
import {Game, ENCH, TYPES, TYPE_NAME, TYPE_ICON, SET_NAME, RELICS, REV, CONS, TRIALS, OPT, optText, rollPos, itemName} from './rules.js';
import {creditLines} from './credits.js';

const start = () => {
const sfx = n => window.sfx?.(n);
const room = window.room, S = room.state, $ = id => document.getElementById(id), view = $('view');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const G = n => room.kr(Math.round(n)) + 'G', pct = x => Math.round(x * 100) + '%', meter = x => `<div class="gMeter"><i data-v="${Math.min(1, x)}" style="width:${Math.min(1, x) * 100}%"></i></div>`;
const purse = () => `<span class="purse">보유 <b style="--n:${G(g.G).length}">${G(g.G)}</b></span>`;   // what is in hand, where it is spent
// 대성공: the seconds left in its window (its own segment of the odds bar); a ticker counts down and redraws when the window closes
const critLabel = () => `대성공! ${Math.max(0, (g.critUntil - g.clock()) / 1000).toFixed(1)}초`;
let critTick = 0;
const critTimer = () => { critTick ||= setInterval(() => { const on = g.crit(); if (on) { const e = document.getElementById('pCrit'); if (e) e.textContent = critLabel(); } else { clearInterval(critTick); critTick = 0; sfx('critEnd'); render(); } }, 100); };
const GRADE = {'일반': 'g1', '희귀': 'g2', '전설': 'g3', '성장': 'g4', '저주': 'g5'};

// item icons: art/icons/<id>.png, the room's code sprite while a file is missing. Weapons have picture variants (RTD weapon art, tools/pack_rtd_icons.py): <type>, <type>_1.._n, picked by the item's art number
const VARIANTS = {melee: 3, ranged: 3, magic: 3, helmet: 5, armor: 3, ring: 3, necklace: 3};   // image variants per type: <type>.png, <type>_1.png, ..; the rest have one
const iconId = it => { const t = TYPE_ICON[it.type], n = VARIANTS[t] || 1, v = (it.art ?? it.id ?? 0) % n; return v ? `${t}_${v}` : t; };
const ICON = {};
const iconSrc = id => ICON[id] ?? (ICON[id] = room.codeIcon(id).toDataURL(), room.loadIcon(id, im => { ICON[id] = im.src; render(); }), ICON[id]);
// relics: RTD's relic art (art/icons/relic_<rtd id>.png)
const RELIC_ICON = {'수호의 부적': 'aegis', '확장의 룬': 'royal_seal_box', '축복의 성배': 'golden_grail', '고요한 마법진': 'blue_orb', '견습생의 마법서': 'guild_ledger',
  '무기고 열쇠:무기': 'hero_sword', '무기고 열쇠:방어구': 'knight_shield', '무기고 열쇠:악세사리': 'assassin_mask', '대마법사의 인장': 'merchant_seal', '수전노의 동전': 'lucky_coin',
  '매듭 부적': 'hexer_doll', '수집가의 문장': 'warrior_banner', '혈통서': 'estate_deed', '유령의 가방': 'gunner_keg', '이른 각성': 'north_horn',
  '원소 숭배:화염': 'red_orb', '원소 숭배:냉기': 'frost_crown', '원소 숭배:번개': 'war_drum', '원소 숭배:독': 'green_orb', '고물상의 저울': 'anvil_charm',
  '별똥별 파편': 'star_dust', '광기의 수정구': 'hawk_eye', '유령 계약서': 'contract', '탐식의 석상': 'stone_heart', '파멸의 성배': 'mana_chalice', '순수의 결정': 'lake_pearl'};
const relicIcon = r => 'relic_' + (RELIC_ICON[r] || 'star_dust');
// item FX: the sum of the option tiers picks a level; each level adds an effect
const FX_AT = [6, 12, 20, 30, 45, 60], FX_NAME = ['', '은은한 빛', '룬 반짝임', '마력 오라', '원소 폭주', '빛기둥', '별의 관'];
const EL_COL = {'화염': '#ff7a2a', '냉기': '#8ad8ff', '번개': '#ffe45a', '독': '#7dff5a'};
function fxOf(it) {
  const sum = Object.values(it.opts).reduce((a, t) => a + t, 0);
  const lv = FX_AT.filter(x => sum >= x).length, eo = Object.keys(it.opts).filter(o => OPT[o].el).sort((a, b) => it.opts[b] - it.opts[a])[0];
  const el = lv >= 4 && eo ? OPT[eo].el : null;   // the element shows from level 4 (its own effect)
  const col = it.special === 'unique' ? '#ffcf5a' : Array.isArray(it.special) ? '#5cff7a' : el ? EL_COL[el] : ['', '#7f9cff', '#7f9cff', '#ffe066', '#c07bff', '#ff9a3a', '#ff7ae0'][lv];
  return {lv, el, col};
}
const img = it => { const f = fxOf(it); return `<img src="${iconSrc(iconId(it))}" alt="" onload="this.style.scale=Math.max(this.naturalWidth,this.naturalHeight)/24"${f.lv ? ` class="fx${f.lv}" style="--fxc:${f.col}"` : ''}>`; };   // onload: one dot size; the box fits each image, so scale it back by its size over the tallest art (24 px)
const nameOf = it => { const f = fxOf(it); return `<span class="iname"${f.lv ? ` style="color:${f.col}"` : ''}>${esc(itemName(it))}</span>`; };
const tag = it => it.special === 'unique' ? '<em class="uq">고유</em>' : Array.isArray(it.special) ? `<em class="st">세트 ${SET_NAME[it.special[1]]}</em>` : '';
// option text colour by tier: T1-2 grey, T3 white, T4 blue, then up the spectrum; from T17 the text glows, T20 cycles the rainbow (play.css .t20)
const TIER_COL = [, '#8c8c8c', '#8c8c8c', '#f2f2f2', '#4d8dff', '#3fd0ff', '#3fdc7a', '#a6e84a', '#ffe04a', '#ffb43a', '#ff8a2a', '#ff5a3a', '#ff3a5a', '#ff5fb0', '#e05aff', '#a678ff', '#6f5cff', '#2ff0c8', '#ffe9a8', '#ff2a2a'];
const tierAttr = t => t >= 20 ? 'class="t20"' : `style="color:${TIER_COL[Math.max(1, t)]}${t >= 17 ? `;text-shadow:0 0 6px ${TIER_COL[t]}` : ''}"`;
const optsLine = it => Object.keys(it.opts).map(o => `<span ${tierAttr(it.opts[o])}>${esc(optText(it, o).replace(/ \[.*/, ''))}</span>`).join(' · ') || '옵션 없음';   // rows: value only (HTML)
// altar: value, its tier's [min ~ max] band, tier, and what the roll does to the option's price (x0.8 .. x1.2)
const capTag = (t, cap) => t > cap ? ' <small class="brk">돌파</small>' : t >= cap ? ' <small>상한</small>' : '';   // at the stage's cap the option can still break through one tier (rules.js ENCH.breakUp)
const optFull = (it, o) => { const r = rollPos(it, o); return `<span ${tierAttr(it.opts[o])}>${esc(optText(it, o))}</span> <b ${tierAttr(it.opts[o])}>T${it.opts[o]}</b> <small>값 ×${(.8 + .4 * r).toFixed(2)}</small>`; };

// ---------- layout
const gui = $('gui');
gui.insertAdjacentHTML('beforeend', `
<div id="play">
  <div class="pcol"></div>
  <div class="pmid">
    <section class="gp" id="pLog" aria-live="polite" aria-label="기록"></section>
    <section class="gp" id="pAltar" aria-label="제단"></section>
  </div>
  <div class="pcol"></div>
</div>
<section class="gp" id="pModal" role="dialog" aria-modal="true" hidden></section>
<section class="gp" id="pGhost" aria-live="polite" hidden></section>
<section class="gp" id="pGuide" aria-live="polite" aria-label="튜토리얼" hidden></section>`);
view.classList.add('play'); gui.append($('pAltar'), $('pLog'));
// station panel: the shelf's and the tribute window's UI, shown only in their close-ups (walk there, E)
$('gBar').insertAdjacentHTML('beforeend', '<section class="gp" id="pStation" aria-live="polite" hidden></section>');
const CICON = {};
const CONS_ICON = {'슬롯 확장 주문서': 'slot', '정화의 촛불': 'candle', '보호 두루마리': 'guard', '안정의 물약': 'stable', '축복 주문서': 'bless', '지정 주문서': 'aim', '응축된 마나': 'mana', '망각의 가루': 'forget', '문장 덧칠': 'recrest', '면죄부': 'pardon', '정화': 'purify'};
const consIcon = c => CONS_ICON[c] ? `art/icons/c_${CONS_ICON[c]}.png` : CICON[c] ||= room.icon(...room.SP[/물약|마나|가루|정화|촛불/.test(c) ? 'potion' : 'scroll'], 44, 44).toDataURL();   // drawn icons (art/consumables/draw.py); the code sprite for anything new
for (const id of ['stage', 'risk', 'hard', 'fall']) { const el = $(id), grp = el.closest('.grp'); (id === 'stage' || id === 'risk' ? grp : el).style.display = 'none'; }

let optFx = null, revBusy = false, wasCalled = false;
// a panel that opens lands with squash and stretch, its rows following one by one (play.css .pop)
const pop = el => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); clearTimeout(el._pt); el._pt = setTimeout(() => el.classList.remove('pop'), 1400); };
let g, kept, intro = true, choosing = false,   // choosing: the black screen between the title (or the last run) and a new run, where its mode is picked
   lastAltar = -1, overAt = 0, runN = 0, logKey = '', logTok = 0, ghostTok = 0;
const GHOST_MSG = '유령 상인이 나타났다';
// the top-centre stage panel (#pLog): shown for 3 s when a stage begins, then dissolves away in 40x40 pixel blocks
function stageLog() {
  const key = g.phase === 'play' && !intro ? `${runN}|${g.stage}` : '';
  if (!key || key === logKey) return; logKey = key;
  const el = $('pLog'), tok = ++logTok;
  el.classList.remove('gone', 'dis');
  setTimeout(() => dissolveOut(el, tok), 3000);
  if (g.slots && g.log.includes(GHOST_MSG)) {   // the merchant's arrival shows on its own, a third of the way down
    const gh = $('pGhost'), t = ++ghostTok;
    gh.textContent = GHOST_MSG; gh.hidden = false; gh.classList.remove('gone', 'dis');
    setTimeout(() => dissolveOut(gh, t, x => x === ghostTok), 3000);
  }
}
function dissolveOut(el, tok, live = x => x === logTok) {
  if (!live(tok)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return el.classList.add('gone');
  const w = el.offsetWidth + 8, h = el.offsetHeight + 8, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = w; c.height = h; x.fillRect(0, 0, w, h);
  const B = 40, cw = Math.ceil(w / B), cells = [...Array(cw * Math.ceil(h / B)).keys()];
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [cells[i], cells[j]] = [cells[j], cells[i]]; }
  el.style.setProperty('--dw', w + 'px'); el.style.setProperty('--dh', h + 'px');
  const N = 16; let n = 0;
  const step = () => {
    if (!live(tok)) return;
    const a = Math.floor(cells.length * n / N), b = Math.floor(cells.length * (n + 1) / N);
    for (let i = a; i < b; i++) x.clearRect(cells[i] % cw * B, (cells[i] / cw | 0) * B, B, B);
    el.style.setProperty('--dm', `url(${c.toDataURL()})`); el.classList.add('dis');
    if (++n < N) setTimeout(step, 40); else { el.classList.add('gone'); el.classList.remove('dis'); }
  };
  step();
}
room.onLift = () => { const id = g.lift(); render(); return id; };   // Space at the altar: take its item back up
room.onPlace = id => { const prev = g.altar, ok = g.place(id); if (ok && prev) room.dropFromAltar?.(prev.id); render(); return ok; };   // a replaced altar item falls off in front   // F at the altar with a carried floor item
// the run is kept after every change, so a closed tab goes on where it was; a lost or won run is not. The tuning page (#tune) neither reads nor writes it
const RUN = 'run', tuning = location.hash === '#tune';
function keepRun() {
  if (intro || choosing || tuning) return;
  try { if (['play', 'rev'].includes(g.phase)) localStorage.setItem(RUN, JSON.stringify({...g.save(), log: g.log, made: [...g.made]})); else localStorage.removeItem(RUN); } catch (e) {}
}
function keptRun() {   // a save these rules cannot read counts as none
  if (tuning) return null;
  try { const s = JSON.parse(localStorage.getItem(RUN)); if (!s) return null; const k = Game.load(s); k.log = s.log; k.made = new Map(s.made); return k; } catch (e) { return null; }
}
const newGame = (hard, kept) => { room.revive?.(); runN++; g = window.game = kept || new Game(undefined, hard); g.made ||= new Map(); S.hard = g.hard; window.rules = {ENCH, TYPES}; if (tut) tutEnd(); overAt = 0; render(); };   // a new run starts in the room at once, and only the very first one has the tutorial; window.game: for poking at the rules from the console; window.rules: the tuning page (tune.html) changes the enchant numbers live

// ---------- render
function render() {
  if (!g) return;
  const play = g.phase === 'play', it = g.altar, called = S.sel === 'altar', pa = $('pAltar');
  pa.hidden = !called; if (!S.close) pa.style.left = pa.style.top = pa.style.bottom = '';
  // the item in the character's hands (a floor item), and storage rows: picking one takes it out into empty hands
  const hi = g.floor.find(x => x.id === room.held?.()), held = hi ? hi.id : null;   // the game's word wins: a just-stored item can still be in the room's hands until setFloor below
  const row = (x, a) => `<button class="irow" data-a="${a}" data-id="${x.id}" ${play && held == null ? '' : 'disabled'}>${img(x)}<span><b>${nameOf(x)}</b> ${tag(x)}<small>${optsLine(x)}</small></span><i>${G(g.value(x))}</i></button>`;
  // a shop row: the merchant's (relic, consumable, equipment) or the jailer's (consumable); sold-out and unaffordable rows are disabled
  const ware = (c, a, i, p) => { const out = c.n >= c.max, rel = c.kind === '유물', eq = c.kind === '장비';
    return `<button class="irow ${rel ? GRADE[RELICS[c.x][0]] : ''}" data-a="${a}" data-i="${i}" ${play && !out && g.G >= p ? '' : 'disabled'}>${eq ? img(c.x) : rel ? `<img src="art/icons/${relicIcon(c.x)}.png" alt="">` : `<img src="${consIcon(c.x)}" alt="">`}<span><b>${eq ? nameOf(c.x) : esc(c.x)}</b> <small>${c.kind}${rel ? ` · <span class="gw ${GRADE[RELICS[c.x][0]]}">${RELICS[c.x][0]}</span>` : ''}${c.max > 1 ? ` · ${c.n}/${c.max}` : ''}</small><small>${rel ? esc(RELICS[c.x][1]) : eq ? optsLine(c.x) : esc(CONS[c.x][1])}</small></span><i>${out ? '다 팔림' : p ? G(p) : '무료'}</i></button>`; };
  const hand = (a, ok, no) => hi ? `<button class="irow" data-a="${a}" ${ok ? '' : 'disabled'}>${img(hi)}<span><b>${ok ? a === 'store' ? '보관하기' : '상납하기' : no}</b> ${nameOf(hi)}</span><i>${G(g.value(hi))}</i></button>` : '';
  // altar
  if (!it) $('pAltar').innerHTML = `<h3>부여 제단</h3><p class="dim">${play ? (g.floor.length ? '바닥의 장비를 F로 주워 와 제단 앞에서 다시 F로 올리세요. 보관 선반에서 꺼내 올 수도 있습니다.' : '바닥이 비었습니다. 상납 창구에서 상납을 확정하세요.') : ''}</p>`;
  else {
    const cap = g.cap(), sr = g.successRate(it), safe = awake('견습생의 마법서') && it.n < 3;
    const opts = Object.entries(it.opts).map(([o, t]) => `<li><button data-a="sel" data-o="${esc(o)}" aria-pressed="${g.sel === o}">${optFull(it, o)}${capTag(t, cap)}${it.aim === o ? ' <small>◎ 지정</small>' : ''}</button></li>`);
    for (let i = opts.length; i < it.slots; i++) opts.push('<li class="empty">빈 칸</li>');
    const mustNote = (it.mustEnchant ? '<p class="warn">보관함에서 꺼낸 아이템: 한 번 부여해야 상납할 수 있습니다.</p>' : '');
    $('pAltar').innerHTML = `
      <div class="ahead">${img(it)}<div><h3>${nameOf(it)} <small>${TYPE_NAME[it.type]}</small> ${tag(it)}</h3><div class="dim">값 <b class="val" style="--n:${G(g.value(it)).length}">${G(g.value(it))}</b> · 품질 ${pct(it.q)}</div></div></div>
      <ul class="aopts">${opts.join('')}</ul>
      <div class="astat"><span>성공률 <b>${pct(sr)}</b>${it.blessed ? ' (축복)' : ''}</span><span>파괴 확률 <b style="color:${riskCol(it.p)}">${safe ? '0% (마법서)' : pct(it.p)}</b></span><span>부여 ${it.n}회</span><span>티어 상한 T${cap}</span></div>
      ${mustNote}
      <div class="gAct"><button data-a="enchant" ${g.canEnchant() && called ? '' : 'disabled'}>${g.maxed(it) ? '더 오를 수 없음' : called ? '마법 부여' : '제단 호출 필요'}</button><button data-a="tribute" ${g.canTribute() ? '' : 'disabled'}>상납</button><button data-a="store" ${g.canStore() ? '' : 'disabled'}>보관</button></div>`;
  }
  // tribute pile
  const pileOn = play || g.phase === 'over', total = pileOn ? g.total() : 0, target = play ? g.target : g.baseTarget * g.tmult, ok = total >= target;
  const groups = pileOn ? g.groups() : [];
  const pileHtml = `<div class="tBox"><div class="tSum"><h3>상납함 <small>${g.pile?.length || 0}개</small></h3>
    <div class="ptot"><b class="${ok ? 'ok' : ''}" style="--n:${G(total).length}">${G(total)}</b> / ${G(target)}</div>
    ${meter(total / target)}
    ${play ? `<small class="aPct">${pct(total / target)}</small>` : ''}</div>
    <div class="tList"><ul class="plist">${groups.map(gr => `<li>${gr.length > 1 ? `<small>세트 ${SET_NAME[gr[0].special[1]]} ×${g.setMult(gr).toFixed(1)}</small>` : ''}${gr.map(x => `<button data-a="untribute" data-id="${x.id}" ${play && held == null ? '' : 'disabled'} title="회수">${img(x)}<span>${nameOf(x)}</span> <i>${G(g.value(x))}</i></button>`).join('')}</li>`).join('')}</ul>
    ${play && g.pile?.length ? `<p class="dim">${held == null ? '확정 전에는 눌러서 다시 꺼낼 수 있습니다' : '손이 비어야 꺼낼 수 있습니다'}</p>` : ''}
    ${g.pile?.length >= 3 && g.rev['의식'] ? `<p class="dim">의식 +${10 * g.rev['의식']}%</p>` : ''}</div></div>
    <div class="tAct">${play ? hand('tribute', g.canTribute(held), '한 번 부여해야 상납할 수 있다') : ''}<button data-a="confirm" class="${play && !ok ? 'short' : ''}" ${g.canConfirm() ? '' : 'disabled'}>${!play ? '상납 확정' : !g.canConfirm() ? '바닥과 제단을 비우면 확정' : ok ? '상납 확정' : g.forgive ? '확정 (미달 · 유예 사용)' : '확정 (미달!)'}</button></div>
`;
  {
    const st = $('pStation'), at = play ? S.close : null;
    const stWas = st.hidden; st.hidden = !['shelf', 'statue', 'door', 'ghost', 'bench'].includes(at); st.classList.toggle('shop', at === 'door' || at === 'ghost'); st.classList.toggle('bench', at === 'bench'); st.classList.toggle('pile', at === 'statue');   // shops: two columns, so the panel stays low under the station
    if (at === 'shelf') st.innerHTML = `<h3>보관 선반 <small>${g.storage.length} / ${g.storageCap()}</small></h3>${hand('store', g.canStore(held), '선반이 가득 찼다')}
      ${g.storage.map(x => row(x, 'take')).join('') || '<p class="dim">비었다 · 세트 문장 아이템을 모아 두는 곳</p>'}
      ${g.storage.length ? `<p class="dim">${hi ? '손이 비어야 꺼낼 수 있습니다' : '고르면 손에 들고 나옵니다 · 한 번 부여해야 상납할 수 있습니다'}</p>` : ''}`;
    else if (at === 'bench') { const owned = Object.keys(g.cons).filter(c => g.cons[c] > 0), drawer = owned.filter(c => !g.belt.includes(c)), cap = g.consCap();
      const cell = (c, z, i) => c ? `<div class="cell" data-z="${z}" data-i="${i}" data-c="${esc(c)}" data-tip="${esc(`${c} ×${g.cons[c]}\n${CONS[c][1]}\n${z === 'belt' ? '슬롯: 쓸 수 있고 발동합니다' : '서랍: 슬롯에 넣어야 쓰입니다'}`)}"><img src="${consIcon(c)}" alt="${esc(c)}" draggable="false"><b>${g.cons[c]}</b></div>` : `<div class="cell" data-z="${z}" data-i="${i}"></div>`;
      st.innerHTML = `<h3>시약 탁자 <small>슬롯 ${g.belt.length} / ${cap}</small></h3>
      <div class="inv belt" data-z="belt">${Array.from({length: cap}, (_, i) => cell(g.belt[i], 'belt', i)).join('')}</div>
      <h3>서랍 <small>${drawer.length}종</small></h3>
      <div class="inv" data-z="drawer">${Array.from({length: Math.max(10, Math.ceil(drawer.length / 5) * 5)}, (_, i) => cell(drawer[i], 'drawer', i)).join('')}</div>
      <p class="dim">끌어서 슬롯에 넣어야 쓰입니다</p>`; }
    else if (at === 'statue') st.innerHTML = pileHtml;
    else if (at === 'door') { const p = g.jailCost(); st.innerHTML = `<h3>간수 <small>문 너머</small>${purse()}<button class="hBtn" data-a="jreroll" ${g.jailRerolls && g.G >= g.jailRerollCost() ? '' : 'disabled'}>다시 굴리기 (−${G(g.jailRerollCost())})&nbsp; 남은 ${g.jailRerolls}회</button></h3>${g.jail.map((c, i) => ware(c, 'jbuy', i, p)).join('')}<p class="dim">문 너머 보이지 않는 곳에서 간수가 몰래 들여온 소모품. 스테이지마다 바뀝니다.</p>`; }
    else if (at === 'ghost') st.innerHTML = g.slots ? `<h3>유령 상인 ${purse()}${g.freeRelic ? `<small>유물 무료 ${g.freeRelic}회</small>` : ''}<button class="hBtn" data-a="greroll" ${g.ghostRerolls && g.G >= g.ghostRerollCost() ? '' : 'disabled'}>${g.ghostRerolls ? `다시 굴리기 (−${G(g.ghostRerollCost())})&nbsp; 남은 ${g.ghostRerolls}회` : '다시 굴리기 (남은 0회)'}</button></h3>${g.slots.map((c, i) => ware(c, 'buy', i, g.price(c))).join('')}<p class="dim">이번 스테이지 동안만 머뭅니다. 장비는 사면 바로 바닥에 놓입니다.</p>`
      : '<h3>유령 상인</h3><p class="dim">유령 상인은 3, 6, 9…스테이지에 나타납니다.</p>';
    if (stWas && !st.hidden) pop(st);
  }
  // altar panel: the room's own enchant panel (#gItem), shown while the altar is called up
  {
    const gi = $('gItem'), cap = g.cap();
    if (!$('pAVal')) { gi.insertAdjacentHTML('afterbegin', '<div id="pAVal"></div>'); gi.querySelector('.gAct').insertAdjacentHTML('afterend', '<div id="pANote"></div>'); gui.insertAdjacentHTML('beforeend', '<div id="pRate" hidden></div>'); }
    gi.querySelector('.gHead h3').innerHTML = it ? `${nameOf(it)} <small>${TYPE_NAME[it.type]}</small> ${tag(it)}` : '부여 제단';
    $('gItemI').innerHTML = it ? img(it) : '';
    const sum = it ? g.total([...g.pile, it]) : 0;   // what the tribute would come to with this item: sets included
    $('pAVal').innerHTML = it ? `<span class="aName">${nameOf(it)} ${tag(it)}</span><b class="val" style="--n:${G(g.value(it)).length}">${G(g.value(it))}</b><div class="aGoal">${meter(sum / target)}<small>목표 ${G(target)} <span>(현재 달성액 <b>${G(sum)}</b>)</span></small><small class="aPct">${pct(sum / target)}</small></div>` : '';
    // the next enchant's odds in one bar at the top: destruction is rolled first, then success
    const rb = $('pRate'); rb.hidden = !(it && called);
    if (it) { const d = !it.n || g.crit() || awake('견습생의 마법서') && it.n < 3 ? 0 : Math.min(1, it.p), sr = g.successRate(it), on = g.crit(), cp = on ? 1 : it.n ? g.critP : 0, seg = [['crit', on ? critLabel() : '대성공', (1 - d) * (on ? 1 : sr) * cp], ['ok', '성공', (1 - d) * sr * (1 - cp)], ['bad', '실패', (1 - d) * (on ? 0 : 1 - sr)], ['die', '파괴', d]];
      rb.innerHTML = seg.filter(([, , x]) => x > 0).map(([c, n, x]) => `<span class="${c}" data-v="${x}" style="flex-grow:${x}"${c === 'crit' ? ' id="pCrit"' : ''}>${c === 'crit' && on ? n : `${n} <b>${x < .1 ? +(x * 100).toFixed(1) + '%' : pct(x)}</b>`}</span>`).join('') + (it.blessed ? '<i>축복</i>' : ''); }
    rb.classList.toggle('crit', g.crit()); if (g.crit()) critTimer();
    const ol = it ? Object.entries(it.opts).map(([o, t]) => `<li><button data-a="sel" data-o="${esc(o)}" aria-pressed="${g.sel === o}">${optFull(it, o)}${capTag(t, cap)}${it.aim === o ? ' <small>◎ 지정</small>' : ''}</button></li>`) : [`<li>${play ? (g.floor.length ? '바닥의 장비를 F로 주워 와 올리세요 · 보관 선반에서 꺼내 와도 됩니다' : '바닥이 비었습니다 · 상납 창구에서 상납을 확정하세요') : '빈 제단'}</li>`];
    if (it) for (let i = ol.length; i < it.slots; i++) ol.push('<li>빈 옵션 칸</li>');
    gi.querySelector('.gOpts').innerHTML = ol.join('');
    if (optFx) { const b = [...gi.querySelectorAll('.gOpts button')].find(x => x.dataset.o === optFx.o); b?.classList.add(optFx.cls); if (b && optFx.t >= 4 && optFx.cls !== 'smash') tierFx(b, optFx.t);
      if (b && optFx.cls === 'smash') { const ul = gi.querySelector('.gOpts'); ul.classList.remove('jolt'); void ul.offsetWidth; ul.classList.add('jolt'); setTimeout(() => ul.classList.remove('jolt'), 400); }   // 대성공: the list jolts as the slot lands
      optFx = null; }
    $('pANote').innerHTML = it && g.left() === 0 ? '<p class="warn">정해진 손길: 이번 스테이지에는 더 부여할 수 없습니다</p>' : it && g.fee(it) ? `<p class="warn">인장세: 다음 부여에 ${G(g.fee(it))}를 냅니다</p>` : it?.mustEnchant ? '<p class="warn">보관함에서 꺼낸 아이템: 한 번 부여해야 상납할 수 있습니다</p>' : it ? `<p class="dim">다 되면 ${view.classList.contains('touch') ? '' : 'F로 '}들어 상납 창구나 보관 선반으로</p>` : '';
    const act = gi.querySelector('.gAct'), ah = `<button data-a="enchant" ${it && g.canEnchant() && called ? '' : 'disabled'}>${it && g.maxed(it) ? '더 오를 수 없음' : '마법 부여'}</button>`;
    if (act.was !== ah) act.innerHTML = act.was = ah;   // kept while it stays the same: a new button under a finger would lose the tap
    if (called && !wasCalled) pop(gi); wasCalled = called;
  }
  // consumables, relics, revelations
  const cons = g.belt.map(c => [c, g.cons[c]]);   // only the slotted kinds; the rest wait in the 시약 탁자's drawer
  const cslots = cons.map(([c, n]) => { const tip = esc(`${c} ×${n}\n${CONS[c][1]}${CONS[c][0] === 'opt' ? '\n옵션을 먼저 고르세요' : ''}`), inner = `<img src="${consIcon(c)}" alt=""><b>${n}</b>`;
    return CONS[c][0] === 'auto' ? `<div class="slot" data-tip="${tip}" role="img" aria-label="${tip}">${inner}</div>` : `<button class="slot" data-a="use" data-c="${esc(c)}" data-tip="${tip}" aria-label="${tip}" ${g.canUse(c) ? '' : 'disabled'}>${inner}</button>`; });
  while (cslots.length < g.consCap()) cslots.push('<div class="slot"></div>');
  $('gConsS').innerHTML = cslots.join('');
  void cons.map(([c, n]) => CONS[c][0] === 'auto'
    ? `<div class="chip" title="${esc(CONS[c][1])}">${esc(c)} ×${n}<small>${esc(CONS[c][1])}</small></div>`
    : `<button class="chip" data-a="use" data-c="${esc(c)}" ${g.canUse(c) ? '' : 'disabled'}>${esc(c)} ×${n}<small>${esc(CONS[c][1])}${CONS[c][0] === 'opt' ? ' · 옵션을 먼저 고르세요' : ''}</small></button>`).join('') || '<p class="dim">없음</p>';
  void [...g.relics].map(r => `<div class="chip ${GRADE[RELICS[r][0]]}">${esc(r)}<small>${esc(RELICS[r][1])}${r === '탐식의 석상' || r === '파멸의 성배' ? ` (${g.grow[r] || 0})` : ''}</small></div>`).join('') || '<p class="dim">없음 · 3스테이지마다 유령 상인</p>';
  void Object.entries(g.rev).filter(([, n]) => n).map(([r, n]) => `<div class="chip ${GRADE[REV[r][0]]}">${esc(revName(r))} ×${n}<small>${esc(REV[r][3])}</small></div>`).join('') || '<p class="dim">없음 · 2스테이지부터</p>';
  { const sl = [...g.log].reverse().find(l => l.startsWith(`스테이지 ${g.stage}:`)); $('pLog').innerHTML = sl ? `<p>${esc(sl.replace(/(\d+)G/, (_, n) => G(+n)))}</p>` : ''; }   // only the stage line
  stageLog();
  { const t = $('gTrials'), h = play ? trials() : ''; t.hidden = !h; if (t.was !== h) t.innerHTML = t.was = h; }
  modal(); guide(); keepRun();
  // the room follows the game
  S.stage = g.stage; S.target = target; S.G = g.G; S.trib = target ? total / target : 0;
  S.risk = it ? Math.min(80, Math.round(it.p * 100)) : 0;
  room.apply();
  if (it) $('gRisk').textContent = awake('견습생의 마법서') && it.n < 3 ? '0% (마법서)' : pct(it.p);
  room.setFloor?.(!intro && play ? g.floor.map(x => ({id: x.id, icon: iconId(x), name: itemName(x), fx: fxOf(x)})) : []);
  const aid = it ? it.id : 0;
  if (aid !== lastAltar) { lastAltar = aid; room.showOnAltar(it ? iconId(it) : null); }
  room.setAltarFx?.(it ? fxOf(it) : null);
  // the room's furniture shows what is held: stored items on the shelf, relics in the cabinet, consumables on the bench
  room.setShelf?.(g.storage.map(x => ({icon: iconId(x), set: Array.isArray(x.special) ? x.special[1] : null})));
  room.setRelics?.([...g.relics].map(relicIcon));
  room.setBench?.(Object.entries(g.cons).flatMap(([c, n]) => Array(Math.max(0, n)).fill(/물약|마나|가루|정화|촛불/.test(c) ? 'potion' : 'scroll')));
}
// picking (or skipping) a revelation: the cards leave first, then the close-up closes by itself, the stage starts and the window tosses out the items
function revOut(n) {
  if (revBusy) return;
  const m = $('pModal'), go = () => { revBusy = false; m.classList.remove('leaving'); room.leave?.(); g.chooseRev(n); render(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
  sfx(n ? 'cardPick' : 'click'); revBusy = true; m.classList.add('leaving');
  m.querySelectorAll('.card').forEach(c => c.classList.add(c.dataset.n === n ? 'pick' : 'drop'));
  setTimeout(go, 750);
}
// a destroyed item: its icon bursts into pixel shards that fly out and fall, with a red flash, and the altar panel shudders
// enchant: an option reaching T4+ lights its slot's border in the tier colour, more with each band (play.css .tb):
//   T4-6 the border flashes · T7-9 a light runs round it once · T10-12 twice, with a glow · T13-16 three times, thicker · T17-19 keeps running a while · T20 rainbow
function tierFx(btn, t) {
  const band = t >= 20 ? 5 : t >= 17 ? 4 : t >= 13 ? 3 : t >= 10 ? 2 : t >= 7 ? 1 : 0;
  btn.style.setProperty('--tc', TIER_COL[Math.min(t, 19)]); btn.classList.add('tb', 'tb' + band);
  setTimeout(() => btn.classList.remove('tb', 'tb' + band), [1300, 1500, 2000, 2600, 3600, 3600][band]);
}
function shatter() {   // the shards fly in the room itself (index.html shatterFx), from the item's sprite on the altar
  const gi = $('gItem');
  room.shatterFx?.();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gi.classList.remove('broke'); void gi.offsetWidth; gi.classList.add('broke'); setTimeout(() => gi.classList.remove('broke'), 600);
}
function shatterOld(im, gi) {   // unused: the old full-screen canvas version, kept out of the way
  const gr = gui.getBoundingClientRect(), ir = im.getBoundingClientRect(), pr = gi.getBoundingClientRect(), r = ir.width ? ir : {left: pr.left + pr.width / 2 - 48, top: Math.max(gr.top + 8, pr.top - 112), width: 96, height: 96}, c = document.createElement('canvas'), x = c.getContext('2d');
  c.className = 'shards'; c.width = Math.round(gr.width); c.height = Math.round(gr.height); gui.append(c); x.imageSmoothingEnabled = false;
  const N = 8, pw = r.width / N, ph = r.height / N, ox = r.left - gr.left, oy = r.top - gr.top, nw = im.naturalWidth || 64, nh = im.naturalHeight || 64, P = [], K = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 6; P.push({i, j, x: ox + i * pw, y: oy + j * ph, vx: Math.cos(a) * s + (i - N / 2 + .5) * .9, vy: Math.sin(a) * s - 5 - Math.random() * 4}); }
  for (let k = 0; k < 24; k++) { const a = Math.random() * Math.PI * 2, s = 5 + Math.random() * 9; K.push({x: ox + r.width / 2, y: oy + r.height / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3, c: k % 3 ? '#ff6f8c' : '#ffd23a'}); }
  const D = [];   // dust cloud: blocky grey puffs that swell, drift out and fade
  for (let k = 0; k < 12; k++) { const a = Math.random() * Math.PI * 2, s = .8 + Math.random() * 2.2; D.push({x: ox + r.width / 2 + Math.cos(a) * r.width * .2, y: oy + r.height * .6 + Math.sin(a) * r.height * .15, vx: Math.cos(a) * s, vy: -.4 - Math.random() * 1.2, s: 6 + Math.random() * 8, c: k % 2 ? '#8a7880' : '#5e4a52'}); }
  const F = 20; let f = 0;
  const q4 = v => Math.round(v / 4) * 4;
  const tick = () => {
    x.clearRect(0, 0, c.width, c.height);
    if (f >= 1) { x.globalAlpha = .45 * (1 - f / F); for (const d of D) { d.x += d.vx; d.y += d.vy; d.vx *= .92; d.vy *= .94; d.s += 1.4; const s = q4(d.s), h = q4(d.s / 2), cx = q4(d.x), cy = q4(d.y); x.fillStyle = d.c; x.fillRect(cx - s, cy - h, 2 * s, 2 * h); x.fillRect(cx - h, cy - s, 2 * h, 2 * s); } }
    if (f < 2) { x.globalAlpha = f ? .3 : .6; x.fillStyle = f ? '#ff3b3b' : '#fff'; x.fillRect(ox - 8, oy - 8, r.width + 16, r.height + 16); }
    x.globalAlpha = 1 - f / F;
    for (const p of P) { p.x += p.vx; p.y += p.vy; p.vy += 1.3; x.drawImage(im, p.i * nw / N, p.j * nh / N, nw / N, nh / N, Math.round(p.x), Math.round(p.y), Math.ceil(pw), Math.ceil(ph)); }
    for (const k of K) { k.x += k.vx; k.y += k.vy; k.vy += .8; x.fillStyle = k.c; x.fillRect(Math.round(k.x), Math.round(k.y), 4, 4); }
    if (++f <= F) setTimeout(tick, 50); else c.remove();
  };
  tick();
}
const revName = r => r.startsWith('부위:') ? `부위: ${TYPE_NAME[r.slice(3)]}` : r.startsWith('계열:') ? `계열: ${r.slice(3)}` : r;
const awake = r => g.relics.has(r) && g.asleep !== r;
// hard mode: this stage's trials, each with what it does now
const trialText = t => t === '잠든 유물' ? `${g.asleep} 효과가 꺼짐` : t === '정해진 손길' && g.phase === 'play' ? `남은 부여 ${g.left()}번` : TRIALS[t][2];
const trials = () => g.trials.map(t => `<li><b>${t}</b> ${esc(trialText(t))}</li>`).join('');
const riskCol = p => p < .3 ? '#7dff9a' : p < .6 ? '#ffd23a' : '#ff5050';

// a revelation's own figure, shown big: a signed percentage first, then ×n, a signed count, a plain percentage. A curse gives and takes, so no one figure speaks for it
const revNum = n => { const t = REV[n][3], m = REV[n][0] !== '저주' && (t.match(/[+−][\d.]+%p?/) || t.match(/×[\d.]+/) || t.match(/[+−][\d.]+칸?/) || t.match(/[\d.]+%/)); return m ? `<strong>${m[0]}</strong>` : ''; };
function modal() {
  const m = $('pModal'); let h = '';
  if (choosing) h = `<div class="mAct"><button data-a="mode"><b>노말 모드</b><span>봉인 20개를 풀고 탈출한다</span></button><button data-a="mode" data-hard="1"><b>하드 모드</b><span>2스테이지부터 매번 시련이 내려온다</span></button></div>`;
  else if (intro) h = `<h2 class="logo">Enchant Prisoner</h2>
    <p>나는 끊임없이 회귀한다.</p><div class="mAct">${kept ? '<button data-a="resume">이어하기</button><button data-a="begin">처음부터</button>' : '<button data-a="begin">시&nbsp; 작</button>'}</div>`;
  else if (g.phase === 'rev') h = `<h2>계시 <small>스테이지 ${g.stage}</small></h2>${g.trials.length ? `<ul class="trials">${trials()}</ul>` : ''}
    <div class="cards">${g.offers.map(n => `<button class="card ${GRADE[REV[n][0]]}" data-a="rev" data-n="${esc(n)}"><span class="cH"><b>${esc(revName(n))}</b><small class="gw ${GRADE[REV[n][0]]}">${REV[n][0]}</small></span>${revNum(n)}<span>${esc(REV[n][3])}</span><small>보유 ${g.rev[n] || 0}${REV[n][2] < 99 ? ' / ' + REV[n][2] : ''}</small></button>`).join('')}</div>
    <div class="mAct"><button data-a="reroll" ${g.rerolls && g.G >= .05 * g.baseTarget * g.tmult ? '' : 'disabled'}><span>다시 굴리기 (−${G(.05 * g.baseTarget * g.tmult)})&nbsp; <small>${g.rerolls} 회 남음</small></span></button><button data-a="skip">건너뛰기 (+${G(.05 * g.baseTarget * g.tmult)})</button>${purse()}</div>`;
  else if (g.phase === 'over' && overAt && !$('roll')) h = `<div class="score"><p>스테이지 <b>${g.stage}</b> / 20</p><p>바친 합계 <b>${G(g.total())}</b> / 목표 ${G(g.target)}</p><p>풀린 봉인 <b>${g.stage - 1}</b> / 20</p></div><div class="mAct"><button data-a="again">다시 하기</button></div>`;
  else if (g.phase === 'win') h = `<h2>해방!</h2><p>봉인 20개가 모두 풀렸습니다. 남은 G ${G(g.G)}.</p><div class="mAct"><button data-a="again">다시 하기</button></div>`;
  m.classList.toggle('bare', !intro && !choosing && g.phase === 'rev'); m.classList.toggle('end', !intro && !choosing && g.phase === 'over');   // revelations: cards and buttons stand on the room, no box
  const was = !m.hidden; m.hidden = !h; view.classList.toggle('modal', !!h); view.classList.toggle('intro', !!h && intro && !choosing); view.classList.toggle('choose', choosing);
  if (h && m.dataset.h !== h) { m.innerHTML = h; m.dataset.h = h; if (!was) { if (!intro && !choosing) sfx(g.phase === 'win' ? 'win' : g.phase === 'rev' ? 'card' : 'open'); m.querySelector('button:not([disabled])')?.focus(); if (!m.classList.contains('bare')) pop(m); } }
  if (!h) { m.dataset.h = ''; m.replaceChildren(); }
}

// ---------- tutorial: six short lessons, one hint at a time in #pGuide. The hint is worked out from the game's state,
// so any order of play (a broken item, a detour) still gets the right next step. Stage 1: lessons 1-3, stage 2: 4-5, stage 3: 6
const LESSON = [, '움직이기와 줍기', '부여', '상납', '계시', '간수와 보관', '유령 상인'];
let tut = null;
const tutSeen = () => { try { return localStorage.getItem('tutSeen'); } catch (e) { return null; } };
const tutEnd = () => { tut = null; try { localStorage.setItem('tutSeen', '1'); } catch (e) {} };
function tutStep() {   // [lesson, text, what to point at, the flag its 다음 button sets]
  if (!tut || intro) return null;
  const at = S.close, touch = view.classList.contains('touch'), back = touch ? '<b>돌아가기</b>로' : '<b>Esc</b>로', key = touch ? '<b>상호작용 버튼</b>으로' : '<b>스페이스바</b>로', out = at ? `${back} 나온 뒤 ` : '';
  if (tut.at !== at) { if (g.stage > 1 && tut.at) tut[tut.at] = true; tut.at = at; }   // a station once visited and left is learned
  if (g.phase === 'rev') return g.stage === 2 ? [4, '스테이지를 시작할 때마다 <b>계시</b>를 하나 고릅니다. 건너뛰면 대신 G를 받습니다.'] : null;
  if (g.phase !== 'play') return null;
  if (g.stage === 1) {
    const id = room.held(), held = g.floor.find(x => x.id === id), rest = g.floor.filter(x => x !== held), a = g.altar;
    if (id != null || a) tut.moved = true;
    if (Math.hypot(room.pos.x - tut.x, room.pos.z - tut.z) > 1) tut.moved = true;
    if (!tut.moved) return [1, touch ? '화면을 누른 채 <b>드래그</b>하면 걷습니다. 화면 아래쪽 바닥을 <b>터치</b>해도 그곳으로 걸어갑니다.' : '<b>WASD</b>로 걷거나 바닥을 <b>클릭</b>해 걸어가세요.'];
    if (held?.n) return at === 'statue' ? [3, '<b>상납하기</b>를 눌러 장비를 바치세요. 확정하기 전에는 다시 꺼낼 수 있습니다.'] : [3, `${out}장비를 <b>상납 창구</b>로 가져가 ${key} 여세요.`, 'statue'];
    if (held) return [2, `${out}장비를 든 채 <b>부여 제단</b>으로 가서 ${key} 올리세요. 제단을 바로 눌러도 됩니다.`, 'altar'];
    if (a && !a.n) return at === 'altar' ? [2, '<b>마법 부여</b>를 누르세요. 첫 부여는 반드시 성공하고, 옵션이 붙어 값이 오릅니다.'] : [2, `${out}<b>부여 제단</b>으로 가서 ${key} 여세요.`, 'altar'];
    if (a && !tut.risk) return [2, '맨 위 막대가 <b>다음 부여의 확률</b>입니다. 실패하면 옵션의 티어가 내려가고, 부여할수록 쌓이는 <b>파괴</b>에 걸리면 장비가 사라집니다.', 'altar', 'risk'];
    if (a) return [2, `장비 3개로 ${G(g.target)}를 채워야 하니 하나에 <b>${G(g.target / 3)}</b>쯤이 목표입니다. 충분하면 ${out}제단 앞에서 ${touch ? key : '<b>F</b>로'} 드세요.`, 'altar'];
    if (rest.length) return g.pile.length || tut.risk ? [3, `${out}남은 장비도 똑같이 <b>줍고, 부여하고, 상납</b>하세요. 지금 ${G(g.total())} / ${G(g.target)}입니다.`, rest[0].id]
      : [1, touch ? '바닥의 <b>장비를 터치</b>하면 걸어가서 줍습니다. 가까이에서 상호작용 버튼을 눌러도 됩니다.' : '바닥의 <b>장비를 클릭</b>하면 걸어가서 줍습니다. 가까이에서 <b>F</b>를 눌러도 됩니다.', rest[0].id];
    if (at !== 'statue') return [3, `${out}<b>상납 창구</b>를 여세요.`, 'statue'];
    return [3, g.total() >= g.target ? '목표액을 채웠습니다. <b>상납 확정</b>을 누르면 봉인이 하나 풀립니다.' : '아직 목표액에 모자랍니다. 이대로 확정하면 끝입니다. 상납함의 장비를 눌러 <b>다시 꺼내</b> 더 부여하세요.'];
  }
  if (g.stage === 2) {
    if (!tut.door) return at === 'door' ? [5, '소모품을 누르면 삽니다. 산 것은 화면 아래 <b>슬롯</b>에 들어가고, 슬롯이 차면 <b>시약 탁자</b> 서랍에 쌓입니다.'] : [5, `목표를 넘긴 값의 25%가 <b>G</b>로 들어옵니다. ${out}<b>봉인된 문</b>으로 가면 간수가 소모품을 팝니다.`, 'door', 'door'];
    if (!tut.shelf) return [5, '지금 바치기 아까운 장비는 <b>보관 선반</b>에 두세요. 같은 <b>세트 문장</b>의 다른 부위를 함께 상납하면 값에 배수가 붙습니다.', 'shelf', 'shelf'];
    return null;
  }
  if (g.stage === 3 && !tut.ghost) return at === 'ghost' ? [6, '<b>유물</b>은 사면 이번 판 내내 효과가 남습니다. 장비는 사면 바로 바닥에 놓입니다.'] : [6, `3, 6, 9…스테이지에는 <b>유령 상인</b>이 방 안을 떠돕니다. ${out}다가가서 말을 거세요.`, 'ghost', 'ghost'];
  return [6, '튜토리얼은 여기까지입니다. 봉인 20개를 모두 풀고 나가세요!', null, 'end'];
}
function guide() {
  const s = tutStep(), el = $('pGuide'), h = s ? `<h3>${s[0]}/6 ${LESSON[s[0]]}</h3><p>${s[1]}</p><div class="mAct">${s[3] ? `<button data-a="tutNext" data-f="${s[3]}">${s[3] === 'end' ? '닫기' : '다음'}</button>` : ''}${s[3] === 'end' ? '' : '<button data-a="tutOff">그만 보기</button>'}</div>` : '';
  room.setGuide(s?.[2] ?? null);
  if (el.dataset.h === h) return;
  el.dataset.h = h; el.innerHTML = h; el.hidden = !h; if (h) pop(el);
}
setInterval(guide, 200);   // walking and picking up happen in the room, without a render

// ---------- actions
// nothing left that could still reach the target: no item on the floor, altar or shelf, no equipment the merchant would sell now, no 유예 left
// game over: up to ten of the items enchanted in this run, and what the demon army did with them, roll up like film credits before the score. A tap anywhere skips it
function credits() {
  const items = [...g.made.values()].sort(() => Math.random() - .5).slice(0, 10); if (!items.length) return;
  const el = Object.assign(document.createElement('section'), {id: 'roll'}); el.dataset.a = 'rollEnd';
  el.innerHTML = `<div>${creditLines(items.map(it => ({type: it.type, name: itemName(it), html: nameOf(it)}))).map(x => `<p>${x}</p>`).join('')}</div><button data-a="rollEnd">건너뛰기</button>`;
  gui.append(el); const [text, skip] = el.children, h = el.clientHeight;
  text.style.animationDuration = `${(h + text.offsetHeight) / Math.max(60, h / 11)}s`;   // a line crosses a tall screen in 11 s
  text.onanimationend = () => { ACT.rollEnd(); render(); }; skip.focus();
}
const doomed = () => g.phase === 'play' && !g.altar && !g.floor.length && !g.storage.length && !g.forgive
  && !g.slots?.some(c => c.kind === '장비' && c.n < c.max && g.G >= g.price(c))
  && g.total() < g.target * (g.canUse('면죄부') ? .85 : 1);
let enchAt = -1e9;
const ACT = {
  begin() { choosing = true; },
  mode(d) { intro = choosing = false; newGame(!!d.hard); if (!tutSeen()) tut = {x: room.pos.x, z: room.pos.z}; },
  resume() { intro = false; if (!tutSeen()) tut = {x: room.pos.x, z: room.pos.z}; if (doomed()) ACT.confirm(); },
  tutNext(d) { if (d.f === 'end') tutEnd(); else tut[d.f] = true; }, tutOff: () => tutEnd(),
  take(d) { if (room.held() != null || !g.take(+d.id)) return; render(); room.hold(+d.id); },
  untribute(d) { if (room.held() != null || !g.untribute(+d.id)) return; sfx('untribute'); render(); room.hold(+d.id); },   // taken back out of the tribute pile, into the hands   // render first: the hold needs the new floor sprite
  sel: d => { g.sel = g.sel === d.o ? null : d.o; },
  enchant() {
    if (S.sel !== 'altar' || performance.now() - enchAt < 300) return; enchAt = performance.now();   // one enchant per 0.3 s: mashing the button no longer fires a burst
    const lv = fxOf(g.altar).lv, before = {...g.altar.opts}, beforeR = {...g.altar.roll}, cu = g.critUntil; room.swing(); const id = g.altar.id, r = g.enchant();
    const it = g.altar, f = it && fxOf(it);
    sfx({fail: 'fail', saved: 'saved', destroyed: 'break'}[r]);
    if (r === 'success') g.made.set(id, it); if (r === 'destroyed') { g.made.delete(id); shatter(); if (doomed()) setTimeout(() => { if (doomed()) { ACT.confirm(); render(); } }, 900); }   // the last item broke short of the target: the spikes fall at once
    if (r === 'success') { const crit = g.crit(), o = Object.keys(it.opts).find(k => it.opts[k] !== before[k] || it.roll[k] !== beforeR[k]); optFx = o ? {o, cls: crit ? 'smash' : o in before ? 'up' : 'new', t: it.opts[o]} : null; sfx(g.critUntil !== cu ? 'crit' : 'opt', {t: o ? it.opts[o] : 1, isNew: !!o && !(o in before)}); room.enchantFx?.(); if (g.critUntil !== cu) room.critFx?.(g.critUntil - g.clock()); }   // a 대성공 that just started gets its own sound and the item's bounce
    if (f && f.lv > lv) sfx('up'), g.say(`${itemName(it)}: ${FX_NAME[f.lv]}!`);   // a new FX level is announced
  },
  tribute: () => { if (g.tribute(room.held())) sfx('tribute'); }, store: () => { if (g.store(room.held())) sfx('store'); },
  use: d => g.use(d.c), slot: d => { if (g.slotCons(d.c)) sfx('store'); }, unslot: d => { if (g.unslotCons(d.c)) sfx('click'); },
  confirm() { const c = g.confirm(); sfx(c); if (c === 'fail') { const ms = room.fall(.7); setTimeout(() => { credits(); overAt = 1; render(); }, ms + 50); } },   // the room plays the death, then the credits, then the game-over window
  rollEnd: () => $('roll')?.remove(),
  rev: d => revOut(d.n), skip: () => revOut(null), reroll: () => g.reroll(),
  buy: d => { if (g.buy(+d.i)) sfx('buy'); },
  jbuy: d => { if (g.jailBuy(+d.i)) sfx('buy'); }, jreroll: () => g.jailReroll(), greroll: () => g.ghostReroll(),
  again() { choosing = true; },
};
gui.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || !gui.contains(b)) return;
  if (!['enchant', 'tribute', 'untribute', 'store', 'confirm', 'buy', 'jbuy', 'rev', 'skip'].includes(b.dataset.a)) sfx('click');
  ACT[b.dataset.a]?.(b.dataset); render();
});
addEventListener('room-sel', render);
// 시약 탁자: drag consumables between the slot row and the drawer (pointer events, so a finger works too)
let drag = null;
const dropAt = (x, y) => document.elementFromPoint(x, y)?.closest('#pStation .cell, #pStation .inv');
gui.addEventListener('pointerdown', e => {
  const c = e.target.closest('#pStation .cell[data-c]'); if (!c || g.phase !== 'play' || e.button > 0) return;
  e.preventDefault(); tip.hidden = true;
  const im = c.querySelector('img').cloneNode(); im.className = 'dragGhost'; document.body.append(im);
  drag = {c: c.dataset.c, z: c.dataset.z, i: +c.dataset.i, im}; c.classList.add('dragging'); moveDrag(e);
});
const moveDrag = e => { if (!drag) return; drag.im.style.left = e.clientX + 'px'; drag.im.style.top = e.clientY + 'px';
  document.querySelectorAll('#pStation .over').forEach(x => x.classList.remove('over')); dropAt(e.clientX, e.clientY)?.classList.add('over'); };
addEventListener('pointermove', moveDrag);
addEventListener('pointerup', e => {
  if (!drag) return; const t = dropAt(e.clientX, e.clientY), d = drag; drag = null; d.im.remove();
  if (t) { const belt = t.dataset.z === 'belt', i = belt && t.classList.contains('cell') ? +t.dataset.i : belt ? g.belt.length : -1;
    if (!(d.z === t.dataset.z && (!belt || d.i === i)) && g.moveCons(d.c, i)) sfx(belt ? 'store' : 'click'); }
  render();
});
addEventListener('pointercancel', () => { if (drag) { drag.im.remove(); drag = null; render(); } });
// tooltips for consumables (slots, drawer): a window of the game's own, next to the pointer
const tip = document.body.appendChild(Object.assign(document.createElement('div'), {id: 'tip', hidden: true}));
addEventListener('pointermove', e => {
  const t = !drag && e.pointerType === 'mouse' && e.target.closest?.('[data-tip]'); tip.hidden = !t; if (!t) return;
  if (tip.textContent !== t.dataset.tip) tip.textContent = t.dataset.tip;
  tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 4) + 'px'; tip.style.top = Math.min(e.clientY + 16, innerHeight - tip.offsetHeight - 4) + 'px';
});
// numbers: when one changes it counts up (or down) to its new value, stretched tall while counting, then squashes as it lands (steps, like the panels)
const NUM_SEL = '.hs>b,#pAVal b,.ptot>b,#gRisk,.astat b,.irow>i,#pModal .score b,#pModal h2 small,.purse b', NUM = {}, NUM_MS = 800, NUM_RX = /\d[\d,]*(?:\.\d+)?/;
const numNode = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) if (/\d/.test(n.data)) return n; };
const SQ = [[0, 1, 1], [.15, .9, 1.14], [.55, .92, 1.12], [.68, 1.28, .76], [.82, .94, 1.08], [.92, 1.03, .97], [1, 1, 1]];
const sq = t => { let i = 1; while (i < SQ.length - 1 && SQ[i][0] < t) i++; const [a, ax, ay] = SQ[i - 1], [b, bx, by] = SQ[i], k = Math.min(1, (t - a) / (b - a || 1)); return [ax + (bx - ax) * k, ay + (by - ay) * k]; };
// the goal meters and the odds bar: a changed value (data-v) slides there in step with the numbers, brighter while it grows, and squashes as it lands. A bar just drawn fills up from empty
let bars = {};
function barLoop(now, calm) {
  const next = {};
  for (const el of document.querySelectorAll('.gMeter>i,#pRate>span')) {
    const key = el.closest('[id]:not([id=pCrit])').id + '|' + el.classList[0], v = +el.dataset.v, s = next[key] = bars[key] || {now: 0};
    if (calm) { s.now = s.to = v; continue; }
    if (v !== s.to) Object.assign(s, {from: s.now, to: v, t0: now});
    if (s.t0 == null) continue;
    const t = Math.min(1, (now - s.t0) / NUM_MS), q = Math.floor(t * 12) / 12;
    s.now = t < 1 ? s.from + (v - s.from) * (1 - (1 - Math.min(1, q / .6)) ** 3) : v;
    el.style[el.parentElement.id ? 'flexGrow' : 'width'] = el.parentElement.id ? s.now : s.now * 100 + '%';
    el.style.scale = t < 1 ? `1 ${sq(q)[1]}` : ''; el.style.filter = q < .6 && v > s.from ? `brightness(${1.6 - t * 12 % 1 * .5})` : '';
    if (t >= 1) s.t0 = null;
  }
  bars = next;
}
function numLoop(now) {
  requestAnimationFrame(numLoop);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, seen = {}; barLoop(now, calm);
  for (const el of document.querySelectorAll(NUM_SEL)) {
    const host = el.parentElement?.closest('[id]')?.id || '', key = host + '|' + (seen[host] = (seen[host] ?? -1) + 1), node = numNode(el);
    if (!node) continue;
    const s = NUM[key];
    if (!s || node.data !== s.out) {
      const m = node.data.match(NUM_RX); if (!m) continue;
      const v = +m[0].replace(/,/g, '');
      if (!s || calm) { NUM[key] = {to: v, now: v, out: node.data, t0: null}; el.style.scale = ''; continue; }
      Object.assign(s, {pre: node.data.slice(0, m.index), post: node.data.slice(m.index + m[0].length), dec: (m[0].split('.')[1] || '').length, fin: node.data});
      if (v !== s.to) { s.from = s.now; s.to = v; s.t0 = now; }
      else if (s.t0 == null) { s.out = node.data; continue; }
    }
    if (s.t0 == null) continue;
    const t = Math.min(1, (now - s.t0) / NUM_MS), q = Math.floor(t * 12) / 12, c = Math.min(1, q / .6);
    el.classList.add('num');
    if (t >= 1) { s.now = s.to; s.t0 = null; node.data = s.out = s.fin; el.style.scale = ''; continue; }
    s.now = s.from + (s.to - s.from) * (1 - (1 - c) ** 3);
    if (q < .6 && q !== s.q) { s.q = q; sfx('tick'); }   // each count tick clicks (sfx.js lets one through per 40 ms)
    node.data = s.out = s.pre + s.now.toLocaleString('ko-KR', {minimumFractionDigits: s.dec, maximumFractionDigits: s.dec}) + s.post;
    const [x, y] = sq(q), b = q < .6 ? 1 + .35 * (1 - (t * 12 % 1)) : 1; el.style.scale = `${x * b} ${y * b}`;   // each count tick: the number pops bigger and shrinks back
  }
}
requestAnimationFrame(numLoop);   // calling up the altar (or leaving it) unlocks or locks 부여
kept = keptRun(); newGame(false, kept);

// ---------- title: the eclipse stands still in the middle, four layers scroll past it at their own speed (art pixels a second). Layers: art/title/layers.py
{
  const cv = $('sky'), c = cv.getContext('2d'), SPEED = {heat: 0, far: 1.5, mid: 4, near: 8, front: 16}, art = {}, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let t0;   // opens with the castle in front of the eclipse
  for (const p of ['pc', 'ph']) for (const l in SPEED) { const i = art[p + l] = new Image(); i.src = `art/title/${p}_${l}.png`; }
  // The light leaking past the eclipse: rays that turn against each other, and brightness that runs outward along them. Drawn pixel by pixel
  // at art size, 12 times a second. LUT = colour by brightness (0-255) and place in the 4x4 dither pattern, so the light moves in hard pixel steps
  const RAMP = [[10, 3, 8], [38, 5, 16], [92, 8, 26], [164, 18, 34], [226, 70, 44], [255, 190, 120]], B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const LUT = Uint32Array.from({length: 4096}, (_, k) => {
    const q = Math.min((k >> 4) / 255, .9999) * 5, a = q | 0, v = n => Math.min(255, Math.max(0, Math.round((RAMP[a][n] + (RAMP[a + 1][n] - RAMP[a][n]) * (q - a)) / 16 + B4[k & 15] / 16 - .47) * 16));
    return (255 << 24 | v(2) << 16 | v(1) << 8 | v(0)) >>> 0;
  });
  const ring = (n, k) => { const a = Array.from({length: n}, (_, i) => Math.abs(Math.sin((i + 1) * k) * 9973 % 1)); return Float32Array.from({length: 720}, (_, i) => { const x = i * n / 720, j = x | 0, f = (x - j) ** 2 * (3 - 2 * (x - j)); return a[j] * (1 - f) + a[(j + 1) % n] * f; }); };
  const wide = ring(51, 12.9), thin = ring(180, 78.2), phase = ring(40, 37.7), EYE = {pc: [240, 56, 40], ph: [106, 62, 31]}, skies = {};   // centre and radius, as in layers.py
  const light = (p, t) => {
    let s = skies[p];
    if (!s) {
      const i = art[p + 'heat'], w = i.naturalWidth, h = i.naturalHeight, cv = Object.assign(document.createElement('canvas'), {width: w, height: h}), c = cv.getContext('2d'), [cx, cy, r] = EYE[p]; c.drawImage(i, 0, 0);
      const heat = c.getImageData(0, 0, w, h).data, img = c.createImageData(w, h), at = (f, T) => T.from({length: w * h}, (_, k) => { const x = k % w - cx, y = (k / w | 0) - cy; return f(Math.hypot(x, y), x, y, k); });
      s = skies[p] = {cv, c, img, px: new Uint32Array(img.data.buffer), last: -1, r, d: at(d => d, Float32Array), base: at((d, x, y, k) => heat[k * 4] / 204, Float32Array),
        ang: at((d, x, y) => (Math.atan2(y, x) / Math.PI + 1) * 359.9, Uint16Array), glow: at(d => .62 * Math.exp(-(d - r) / (r * 1.15)), Float32Array), rim: at(d => .42 * Math.exp(-Math.abs(d - r) / 2.6), Float32Array), dot: at((d, x, y, k) => (k / w & 3) * 4 + (k % w & 3), Uint8Array)};
    }
    if (s.last >= 0 && t - s.last < 1 / 12) return s.cv;
    s.last = t; const {px, r, d, base, ang, glow, rim, dot} = s, a = t * 5 | 0, b = 720 - (t * 8 | 0) % 720;
    for (let k = 0; k < px.length; k++) {
      const g = ang[k], ray = .6 * wide[(g + a) % 720] + .4 * thin[(g + b) % 720];
      if (d[k] < r) { px[k] = d[k] > r - 1.2 && ray > .45 ? 0xff1c0e78 : 0xff050205; continue; }
      const run = 1 + .3 * Math.sin(d[k] / r * 5 - t * 2.4 + 6 * phase[(g + a) % 720]);
      px[k] = LUT[Math.min(255, Math.max(0, (base[k] + glow[k] * (.62 + .6 * ray) * run + rim[k] * (.7 + .6 * ray)) * 255)) << 4 | dot[k]];
    }
    s.c.putImageData(s.img, 0, 0); return s.cv;
  };
  const draw = now => {
    if (!intro) return cv.remove();   // the title never comes back
    requestAnimationFrame(draw);
    const w = cv.clientWidth, h = cv.clientHeight, p = view.classList.contains('port') ? 'ph' : 'pc', sky = art[p + 'heat'], t = calm ? 0 : (now - (t0 ??= now)) / 1000;
    if (!h || Object.keys(SPEED).some(l => !art[p + l].naturalWidth)) return t0 = undefined;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const u = h / sky.naturalHeight, left = (w - sky.naturalWidth * u) / 2; c.imageSmoothingEnabled = false; c.clearRect(0, 0, w, h);
    for (const l in SPEED) {
      const i = SPEED[l] ? art[p + l] : light(p, t), W = art[p + l].naturalWidth * u;
      let x = Math.round(left - SPEED[l] * u * t % W); if (SPEED[l] && x > 0) x -= W;
      do { c.drawImage(i, x, 0, W, h); x += W; } while (SPEED[l] && x < w);
    }
    for (let n = 0; n < 46; n++) {   // embers, nearest of all: up and to the left
      const r = k => (Math.sin(n * k) * 9973 % 1 + 1) % 1, v = 6 + 14 * r(12.9), x = ((r(78.2) * w - v * 1.7 * u * t) % w + w) % w, y = ((r(37.7) * h - v * .5 * u * t) % h + h) % h;
      c.fillStyle = `rgba(230,96,70,${.3 + .5 * r(4.1)})`; c.fillRect(Math.round(x), Math.round(y), Math.ceil(u), Math.ceil(u));
    }
  };
  requestAnimationFrame(draw);
}
};
if (window.room) start(); else addEventListener('room-ready', start, {once: true});
