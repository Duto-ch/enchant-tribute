# enchant-tribute

갇힌 방에서 장비에 마법을 부여해 값을 올리고, 스테이지마다 목표액만큼 상납하는 로그라이크 (CloverPit / Forge Tax 계열). 20스테이지, 끝까지 버티면 해방.

| 폴더 | 내용 |
|---|---|
| `game/` | three.js 시제품 (방·UI·연출, 게임 규칙은 `rules/`의 Rust를 `rules.wasm`으로 불러옴). `main`에 푸시하면 GitHub Pages로 배포 |
| `rules/` | 게임 규칙 (Rust). 고친 뒤 `rules/build.sh`로 `game/rules.wasm`을 다시 만들어 함께 커밋: `rustup target add wasm32-unknown-unknown` 필요 |
| `sim/` | 밸런스 시뮬레이터 v0.6b (`python3 sim/sim.py > result.txt 2> calib.log`, 약 2분 30초) |
| `art/pixelbanana/` | 장비 아이콘 8종을 pixelbanana(PC 로컬 전용)로 그려 넣는 규칙·프롬프트·가져오기 스크립트 |
| `tools/pack_rtd.py` | 테스트용 임시 캐릭터: RTD 캐릭터 그림을 `game/rtd/` 아틀라스로 묶기: `python3 -I tools/pack_rtd.py <RTD 체크아웃> game/rtd` |

플레이: https://duto-ch.github.io/enchant-tribute/

## v0.6b 핵심 수치
- 목표액: 1스테이지 5,000 · 20스테이지 100억 (1~5는 처음부터 긴장되게 올림, `node sim/early.mjs` · 6~19는 시뮬레이션 보정)
- 아이템 가격 = (기본 1,500 + 옵션) × 품질 × (1+가산) × 곱연산, 옵션 티어당 ×2.35
- 골드 = G 한 화폐: 초과 상납의 25%를 받음, 모자란 목표를 골드로 채울 수는 없음
- 상인 가격 = 그 스테이지 목표의 % (소모품 4 · 장비 8/옵션 15 · 유물 10/20/30/40), 방문마다 ×1.3, 재구매 ×2
