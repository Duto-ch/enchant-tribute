# Graph Report - enchant-tribute  (2026-12-25)

## Corpus Check
- 61 files · ~95,219 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .orig 1, .wasm 1)

## Summary
- 673 nodes · 1352 edges · 49 communities (36 shown, 13 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 1% AMBIGUOUS · INFERRED: 89 edges (avg confidence: 0.86)
- Token cost: 277,964 input · 0 output

## Graph Freshness
- Built from commit: `8c02a8cb`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- 하드 모드 디버프
- 밸런스 시뮬레이터
- Game
- frame() render loop
- start
- apply() sync room + HUD to state
- 아이콘 가져오기 도구
- Pages 배포
- 석상의 계시
- 유물 목록
- 마법 부여 이름 규칙
- ref_playwright
- 아이콘과 배포 문서
- 세트 옵션
- 보호 두루마리
- 흐린 문양
- 시드 난수
- 별똥별 파편
- run.sh
- sfx.js
- game.rs
- sprite() pixel sprite from char rows
- window.room API (hooks for play.js)
- ST station table
- index.html (locked room page)
- closeUp
- makeFx() enchant-level item FX
- build.sh
- rules
- make
- README.md
- host.rs
- data.rs
- Special
- Ench
- round2
- credits.js
- rules.js
- Game
- rules_check.mjs
- early.mjs
- greta_run6/README.md
- blocked() furniture collision (BLOCK_R/BLOCK_C)
- doF() pick up / carry / place

## God Nodes (most connected - your core abstractions)
1. `Game` - 82 edges
2. `석상의 계시` - 42 edges
3. `Item` - 34 edges
4. `하드 모드 디버프` - 30 edges
5. `유물 목록` - 27 edges
6. `start()` - 22 edges
7. `마법 부여 이름 규칙` - 21 edges
8. `frame() render loop` - 18 edges
9. `Tables` - 15 edges
10. `소모품 목록` - 15 edges

## Surprising Connections (you probably didn't know these)
- `마법 부여 이름 규칙` --conceptually_related_to--> `마법 부여`  [INFERRED]
  docs/naming.md → README.md
- `시뮬 봇 전략` --conceptually_related_to--> `밸런스 시뮬레이터`  [INFERRED]
  docs/hard_mode_debuffs.md → README.md
- `소모품 목록` --conceptually_related_to--> `상인 가격 규칙`  [INFERRED]
  docs/relics_consumables.md → README.md
- `마법 부여 이름 규칙` --references--> `무기고 열쇠`  [AMBIGUOUS]
  docs/naming.md → docs/relics_consumables.md
- `마법 부여 이름 규칙` --references--> `잔불`  [AMBIGUOUS]
  docs/naming.md → docs/revelations.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **가산(더하기) 가격 보너스 묶음** — docs_relics_consumables_가산_곱연산_구분, docs_revelations_부위의_계시, docs_revelations_계열의_계시, docs_revelations_조화, docs_revelations_탐욕, docs_relics_consumables_유령_계약서 [EXTRACTED 1.00]
- **CRT/VHS tube look (scene + UI)** — game_index_composer, game_index_vhs, game_index_glitch, game_index_crt, game_index_warp, game_index_ui_through_tube [EXTRACTED 1.00]
- **Per-frame room update loop** — game_index_frame, game_index_movehero, game_index_updaterat, game_index_updatedrips, game_index_updatethrows, game_index_updateplace, game_index_updatefx, game_index_snaphero [EXTRACTED 1.00]
- **window.room hooks driven by play.js** — game_index_window_room, game_index_setfloor, game_index_setshelf, game_index_setrelics, game_index_setbench, game_index_showonaltar, game_index_setaltarfx, game_index_hold, game_play [EXTRACTED 1.00]
- **관문 전용 '강' 등급 디버프** — docs_hard_mode_debuffs_관문_스테이지, docs_hard_mode_debuffs_연쇄_붕괴, docs_hard_mode_debuffs_정해진_손길, docs_hard_mode_debuffs_잠든_유물 [EXTRACTED 1.00]
- **곱연산 가격 배수 묶음** — docs_relics_consumables_가산_곱연산_구분, docs_relics_consumables_유니크_옵션, docs_relics_consumables_세트_옵션, docs_relics_consumables_원소_숭배, docs_revelations_순수, docs_relics_consumables_순수의_결정, docs_relics_consumables_성장_유물, docs_revelations_증폭 [EXTRACTED 1.00]

## Communities (49 total, 13 thin omitted)

### Community 0 - "하드 모드 디버프"
Cohesion: 0.10
Nodes (30): 관문 스테이지, 낮은 출발, 떨리는 손, 메마른 주머니, 묽어진 주문, 보관함, 봉인된 슬롯, 부식 (+22 more)

### Community 1 - "밸런스 시뮬레이터"
Cohesion: 0.09
Nodes (29): apply_revelation(), calibrate(), rate(), compare(), enchant_item(), item_mult(), jail_price(), jailer() (+21 more)

### Community 2 - "Game"
Cohesion: 0.07
Nodes (17): at(), Game, Good, Equip, Name, iga(), Item, Opt (+9 more)

### Community 3 - "frame() render loop"
Cohesion: 0.16
Nodes (11): CU close-up station config, cuFit() close-up camera fit, drawHero() RTD body sheet composite, frame() render loop, heroFrame() animation frame index, moveHero() WASD / path movement, puff() dust particle, setAct() interact prompt (+3 more)

### Community 4 - "start"
Cohesion: 0.20
Nodes (15): start(), barLoop(), credits(), dissolveOut(), fxOf(), guide(), keepRun(), modal() (+7 more)

### Community 5 - "apply() sync room + HUD to state"
Cohesion: 0.16
Nodes (14): apply() sync room + HUD to state, applyVhs(), EffectComposer post-processing chain (bloom, tilt-shift), Enchant Altar (부여 제단), floorT() new-option tier floor, Ghost Mirror / Ghost Merchant (유령 거울), Glitch ShaderPass, Hard Mode (blood drips, red lighting) (+6 more)

### Community 6 - "아이콘 가져오기 도구"
Cohesion: 0.06
Nodes (10): cmd_icon(), cmd_selftest(), load(), make_icon(), reduce_colors(), RTD character loader (rtd/chars.json, body/wpn/hand.png), call(), Request (+2 more)

### Community 7 - "Pages 배포"
Cohesion: 0.07
Nodes (27): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+19 more)

### Community 8 - "석상의 계시"
Cohesion: 0.11
Nodes (23): 인장세, 면죄부, 수전노의 동전, 축복의 성배, 갈림길, 계열의 계시, 공물, 공허 계약 (+15 more)

### Community 9 - "유물 목록"
Cohesion: 0.13
Nodes (17): 견습생의 마법서, 광기의 수정구, 무기고 열쇠, 배수 유물, 성장 유물, 순수의 결정, 쌓이는 금화, 원소 숭배 (+9 more)

### Community 10 - "마법 부여 이름 규칙"
Cohesion: 0.15
Nodes (17): 갈라진 제단, 과열된 마력, 금 간 마법진, 깎여 나가는 실패, 녹슨 자물쇠, 무거운 공기, 바래는 광채, 고물상의 저울 (+9 more)

### Community 11 - "ref_playwright"
Cohesion: 0.06
Nodes (27): {chromium}, cases, {chromium}, {chromium}, sizes, {chromium}, {chromium}, {chromium} (+19 more)

### Community 12 - "아이콘과 배포 문서"
Cohesion: 0.15
Nodes (11): pb_import 아이콘 가져오기, pixelbanana-skills, 장비 아이콘 8종, 시약 탁자, 부위의 계시, CloverPit, enchant-tribute, Forge Tax (+3 more)

### Community 13 - "세트 옵션"
Cohesion: 0.33
Nodes (7): 문장 덧칠, 세트 옵션, 수집가의 문장, 혈통서, 결속, 문장의 메아리, 혈맹

### Community 14 - "보호 두루마리"
Cohesion: 0.50
Nodes (5): 세 번째 저주, 얇은 두루마리, 잠든 부적, 보호 두루마리, 수호의 부적

### Community 15 - "흐린 문양"
Cohesion: 0.50
Nodes (3): 흐린 문양, 응축된 마나, 도약

### Community 17 - "별똥별 파편"
Cohesion: 1.00
Nodes (3): 별똥별 파편, 유니크 옵션, 별의 속삭임

### Community 19 - "sfx.js"
Cohesion: 0.33
Nodes (8): ambience(), buildAmb(), chuck(), music(), noise(), opt(), tone(), wake()

### Community 22 - "game.rs"
Cohesion: 0.07
Nodes (23): Counts, ELEM_UP, GHOST_REROLL_PCT, GHOST_REROLLS, GROW, GROW_W, is_mult_relic(), ITEM_BASE (+15 more)

### Community 23 - "sprite() pixel sprite from char rows"
Cohesion: 0.33
Nodes (6): brickT() brick wall texture, candle() candle + flickering point light, ctex() canvas pixel texture, gem() relic gem sprite, lightHero() sprite lighting from room lights, sprite() pixel sprite from char rows

### Community 24 - "window.room API (hooks for play.js)"
Cohesion: 0.35
Nodes (12): CODE_SP item type to sprite map, icon() pixel icon canvas, loadIcon() art/icons loader, setAltarFx(), setFloor() floor items, setItemFx(), setShelf(), setTex() replace sprite texture (+4 more)

### Community 25 - "ST station table"
Cohesion: 0.24
Nodes (10): Consumable Workbench (시약 탁자), Debris Pile (잔해 더미), Relic Cabinet (유물 진열장), Sealed Door (봉인된 문, 20 seals), setBench(), setRelics(), Spiked Ceiling (가시 천장), ST station table (+2 more)

### Community 26 - "index.html (locked room page)"
Cohesion: 0.32
Nodes (6): index.html (locked room page), CRT ShaderPass, Locked Room 3D Prototype (갇힌 방 시제품), resize() whole-number scale layout, snapHero() square-dot hero sizing, warp() UI barrel displacement map

### Community 27 - "closeUp"
Cohesion: 0.50
Nodes (5): closeUp(), dockEnchant(), select() station selection, setMode() diorama / first-person, showEnchant()

### Community 28 - "makeFx() enchant-level item FX"
Cohesion: 0.67
Nodes (3): Enchant FX levels (1 halo .. 5 light pillar), FXT fx texture set, makeFx() enchant-level item FX

### Community 32 - "make"
Cohesion: 0.18
Nodes (7): castles(), heat(), make(), branch(), noise(), save(), Wrap

### Community 34 - "host.rs"
Cohesion: 0.38
Nodes (6): pick(), r_uni(), r_wpick(), rand(), uni(), wpick()

### Community 35 - "data.rs"
Cohesion: 0.29
Nodes (6): CONS, GATES, RELICS, REV, TARGETS, TRIALS

### Community 36 - "Special"
Cohesion: 0.67
Nodes (3): Special, Set, Unique

### Community 39 - "credits.js"
Cohesion: 0.24
Nodes (10): creditLines(), deck(), KINGDOM, LINES, NAME, OPEN, particle(), RANK (+2 more)

### Community 40 - "rules.js"
Cohesion: 0.21
Nodes (9): call(), dec, enc, mem(), optText(), rollPos(), STATE, url (+1 more)

### Community 41 - "Game"
Cohesion: 0.29
Nodes (3): Game, patch(), rng()

### Community 43 - "rules_check.mjs"
Cohesion: 0.22
Nodes (5): g, gs, h, it, reached

### Community 44 - "early.mjs"
Cohesion: 0.22
Nodes (3): lazy, wary, assert

### Community 47 - "blocked() furniture collision (BLOCK_R/BLOCK_C)"
Cohesion: 0.83
Nodes (4): blocked() furniture collision (BLOCK_R/BLOCK_C), clearLine(), findPath() A* click-to-move, nearestFree()

### Community 48 - "doF() pick up / carry / place"
Cohesion: 0.50
Nodes (4): doF() pick up / carry / place, fText() Space prompt text, hold(), nearItem()

## Ambiguous Edges - Review These
- `잡음` → `정화의 촛불`  [AMBIGUOUS]
  docs/hard_mode_debuffs.md · relation: conceptually_related_to
- `저주받은 슬롯` → `정화의 촛불`  [AMBIGUOUS]
  docs/hard_mode_debuffs.md · relation: conceptually_related_to
- `깎여 나가는 실패` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `녹슨 자물쇠` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `고물상의 저울` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `고물 줍기` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `굳은 손` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `마법 부여 이름 규칙` → `무기고 열쇠`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `마법 부여 이름 규칙` → `잔불`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `Sealed Door (봉인된 문, 20 seals)` → `floorT() new-option tier floor`  [AMBIGUOUS]
  game/index.html · relation: conceptually_related_to

## Knowledge Gaps
- **27 isolated node(s):** `Set`, `rules`, `pb_import 아이콘 가져오기`, `CloverPit`, `Forge Tax` (+22 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 194 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Game` connect `Game` to `Ench`, `game.rs`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `유물 목록` (e.g. with `잠든 유물` and `상인 가격 규칙`) actually correct?**
  _`유물 목록` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Set`, `rules`, `pb_import 아이콘 가져오기` to the rest of the system?**
  _27 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `하드 모드 디버프` be split into smaller, more focused modules?**
  _Cohesion score 0.1032258064516129 - nodes in this community are weakly interconnected._
- **Why does `frame() render loop` connect `frame() render loop` to `doF() pick up / carry / place`, `ST station table`, `index.html (locked room page)`, `apply() sync room + HUD to state`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `잡음` and `정화의 촛불`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `저주받은 슬롯` and `정화의 촛불`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._