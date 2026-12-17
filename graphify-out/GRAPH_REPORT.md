# Graph Report - enchant-tribute  (2026-12-17)

## Corpus Check
- 41 files · ~68,555 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .orig 1)

## Summary
- 502 nodes · 928 edges · 23 communities (19 shown, 4 thin omitted)
- Extraction: 93% EXTRACTED · 6% INFERRED · 1% AMBIGUOUS · INFERRED: 55 edges (avg confidence: 0.86)
- Token cost: 277,964 input · 0 output

## Graph Freshness
- Built from commit: `a99418e4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- 하드 모드 디버프
- 밸런스 시뮬레이터
- Game 규칙 엔진
- frame() render loop
- 플레이 UI
- window.room API (hooks for play.js)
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
- start

## God Nodes (most connected - your core abstractions)
1. `Game` - 61 edges
2. `석상의 계시` - 42 edges
3. `하드 모드 디버프` - 30 edges
4. `유물 목록` - 27 edges
5. `마법 부여 이름 규칙` - 21 edges
6. `count()` - 19 edges
7. `frame() render loop` - 18 edges
8. `start()` - 15 edges
9. `소모품 목록` - 15 edges
10. `_play_stage()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `floorT() new-option tier floor` --semantically_similar_to--> `tierFloor()`  [INFERRED] [semantically similar]
  game/index.html → game/rules.js
- `TARGETS (stage target table)` --semantically_similar_to--> `TARGETS`  [INFERRED] [semantically similar]
  game/index.html → game/rules.js
- `마법 부여 이름 규칙` --conceptually_related_to--> `마법 부여`  [INFERRED]
  docs/naming.md → README.md
- `소모품 목록` --conceptually_related_to--> `상인 가격 규칙`  [INFERRED]
  docs/relics_consumables.md → README.md
- `마법 부여 이름 규칙` --references--> `무기고 열쇠`  [AMBIGUOUS]
  docs/naming.md → docs/relics_consumables.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **가산(더하기) 가격 보너스 묶음** — docs_relics_consumables_가산_곱연산_구분, docs_revelations_부위의_계시, docs_revelations_계열의_계시, docs_revelations_조화, docs_revelations_탐욕, docs_relics_consumables_유령_계약서 [EXTRACTED 1.00]
- **CRT/VHS tube look (scene + UI)** — game_index_composer, game_index_vhs, game_index_glitch, game_index_crt, game_index_warp, game_index_ui_through_tube [EXTRACTED 1.00]
- **Per-frame room update loop** — game_index_frame, game_index_movehero, game_index_updaterat, game_index_updatedrips, game_index_updatethrows, game_index_updateplace, game_index_updatefx, game_index_snaphero [EXTRACTED 1.00]
- **window.room hooks driven by play.js** — game_index_window_room, game_index_setfloor, game_index_setshelf, game_index_setrelics, game_index_setbench, game_index_showonaltar, game_index_setaltarfx, game_index_hold, game_play [EXTRACTED 1.00]
- **관문 전용 '강' 등급 디버프** — docs_hard_mode_debuffs_관문_스테이지, docs_hard_mode_debuffs_연쇄_붕괴, docs_hard_mode_debuffs_정해진_손길, docs_hard_mode_debuffs_잠든_유물 [EXTRACTED 1.00]
- **곱연산 가격 배수 묶음** — docs_relics_consumables_가산_곱연산_구분, docs_relics_consumables_유니크_옵션, docs_relics_consumables_세트_옵션, docs_relics_consumables_원소_숭배, docs_revelations_순수, docs_relics_consumables_순수의_결정, docs_relics_consumables_성장_유물, docs_revelations_증폭 [EXTRACTED 1.00]

## Communities (23 total, 4 thin omitted)

### Community 0 - "하드 모드 디버프"
Cohesion: 0.10
Nodes (30): 관문 스테이지, 낮은 출발, 떨리는 손, 메마른 주머니, 묽어진 주문, 보관함, 봉인된 슬롯, 부식 (+22 more)

### Community 1 - "밸런스 시뮬레이터"
Cohesion: 0.09
Nodes (29): apply_revelation(), calibrate(), rate(), compare(), enchant_item(), item_mult(), jail_price(), jailer() (+21 more)

### Community 2 - "Game 규칙 엔진"
Cohesion: 0.09
Nodes (6): count(), Game, iga(), itemName(), tierCap(), tierFloor()

### Community 3 - "frame() render loop"
Cohesion: 0.06
Nodes (36): blocked() furniture collision (BLOCK_R/BLOCK_C), brickT() brick wall texture, candle() candle + flickering point light, clearLine(), closeUp(), CRT ShaderPass, ctex() canvas pixel texture, CU close-up station config (+28 more)

### Community 4 - "플레이 UI"
Cohesion: 0.07
Nodes (36): CONS, ENCH, GHOST_REROLL_PCT, GHOST_REROLLS, GROW, JAIL_N, JAIL_PCT, JAIL_REROLL_PCT (+28 more)

### Community 5 - "window.room API (hooks for play.js)"
Cohesion: 0.09
Nodes (37): index.html (locked room page), apply() sync room + HUD to state, applyVhs(), CODE_SP item type to sprite map, EffectComposer post-processing chain (bloom, tilt-shift), Consumable Workbench (시약 탁자), Debris Pile (잔해 더미), Enchant Altar (부여 제단) (+29 more)

### Community 6 - "아이콘 가져오기 도구"
Cohesion: 0.09
Nodes (7): cmd_icon(), cmd_selftest(), load(), make_icon(), reduce_colors(), RTD character loader (rtd/chars.json, body/wpn/hand.png), pack()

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
Nodes (25): {chromium}, cases, {chromium}, {chromium}, sizes, {chromium}, {chromium}, {chromium} (+17 more)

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
Cohesion: 0.36
Nodes (7): ambience(), buildAmb(), chuck(), noise(), opt(), tone(), wake()

### Community 29 - "start"
Cohesion: 0.21
Nodes (11): Enchant FX levels (1 halo .. 5 light pillar), FXT fx texture set, makeFx() enchant-level item FX, start(), dissolveOut(), fxOf(), modal(), render() (+3 more)

## Ambiguous Edges - Review These
- `잡음` → `정화의 촛불`  [AMBIGUOUS]
  docs/hard_mode_debuffs.md · relation: conceptually_related_to
- `저주받은 슬롯` → `정화의 촛불`  [AMBIGUOUS]
  docs/hard_mode_debuffs.md · relation: conceptually_related_to
- `깎여 나가는 실패` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `고물상의 저울` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `고물 줍기` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `굳은 손` → `마법 부여 이름 규칙`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `마법 부여 이름 규칙` → `녹슨 자물쇠`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `마법 부여 이름 규칙` → `무기고 열쇠`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `마법 부여 이름 규칙` → `잔불`  [AMBIGUOUS]
  docs/naming.md · relation: references
- `floorT() new-option tier floor` → `Sealed Door (봉인된 문, 20 seals)`  [AMBIGUOUS]
  game/index.html · relation: conceptually_related_to

## Knowledge Gaps
- **24 isolated node(s):** `pb_import 아이콘 가져오기`, `CloverPit`, `Forge Tax`, `RTD 임시 캐릭터 아틀라스`, `rnd() seeded LCG` (+19 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 137 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Game` connect `Game 규칙 엔진` to `ref_playwright`, `플레이 UI`, `start`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `유물 목록` (e.g. with `잠든 유물` and `상인 가격 규칙`) actually correct?**
  _`유물 목록` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `pb_import 아이콘 가져오기`, `CloverPit`, `Forge Tax` to the rest of the system?**
  _24 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `하드 모드 디버프` be split into smaller, more focused modules?**
  _Cohesion score 0.1032258064516129 - nodes in this community are weakly interconnected._
- **Why does `frame() render loop` connect `frame() render loop` to `window.room API (hooks for play.js)`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `잡음` and `정화의 촛불`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `저주받은 슬롯` and `정화의 촛불`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._