# pixelbanana 로 장비 아이콘 8종 그리기

[pixelbanana-skills](https://github.com/pkid9212/pixelbanana-skills) (MIT): 제미나이(나노 바나나)에 체크무늬 캔버스(한 칸 = 1px)를 올려 그리게 하고, 칸마다 읽어 1x PNG 를 만든다.
**사용자 PC 의 로컬 Claude Code + Claude in Chrome 에서만** 돌아간다 (클라우드 세션 불가). 그래서 이 저장소가 다리다: PC 에서 그려 푸시 → `main` 에 들어가면 사이트가 다시 배포된다.

## 규칙
| 항목 | 값 |
|---|---|
| 크기 | **14칸**으로 그린다 (`/pixelbanana 14`). 가져오기가 16x16 가운데에 놓아 둘레 1칸이 빈다. 슬롯(34px·64px)에서 ×2·×3 으로 보인다 |
| 색 | 8색 이하, 색마다 2~3톤, 평평한 명암. 가장 진한 색은 외곽선 `#2a0c16`(진한 와인)으로 맞춰진다 |
| 배경 | 투명. 바탕·글자·바닥 그림자 없음 — 게임 슬롯 바탕이 거의 검정(`#0a0204`)이라 밝은 몸통이 잘 보여야 한다 |
| 방향 | 무기 3종 = 왼쪽 아래 손잡이 → 오른쪽 위 끝 45°. 방어구·장신구 = 정면 |

## 1. PC 에서 그리기 (로컬 Claude Code, 이 저장소를 받은 폴더에서)
모든 줄 끝에 같은 꼬리를 붙인다:
`, single game item icon, centered, filling the canvas, dark fantasy dungeon style, at most 8 colors with 2-3 tones per color, flat shading, 1-pixel dark wine outline, transparent background, no text, no ground shadow`

| id | 장비 | 명령 (꼬리 생략) |
|---|---|---|
| `melee` | 근접 무기 | `/pixelbanana 14 a plain iron longsword with a leather-wrapped grip, diagonal at 45 degrees with the handle at the bottom-left and the tip at the top-right` |
| `ranged` | 원거리 무기 | `/pixelbanana 14 a simple wooden shortbow with a taut string, diagonal at 45 degrees from bottom-left to top-right` |
| `magic` | 마법 무기 | `/pixelbanana 14 a gnarled wooden staff topped with a glowing purple crystal, diagonal at 45 degrees with the crystal at the top-right` |
| `armor` | 갑옷 | `/pixelbanana 14 a steel breastplate body armor with shoulder guards, front view` |
| `helmet` | 투구 | `/pixelbanana 14 an iron knight helmet with a narrow visor slit, front view` |
| `boots` | 부츠 | `/pixelbanana 14 a pair of brown leather boots with iron toe caps, side view, toes pointing right` |
| `ring` | 반지 | `/pixelbanana 14 a gold ring with a single red gem, three-quarter view` |
| `necklace` | 목걸이 | `/pixelbanana 14 a gold chain necklace with a blue teardrop pendant, front view` |

결과는 `%USERPROFILE%\.claude\skills\pixelbanana\lab\...\out\gemini\pixel\<이름>\` 의 **1x 투명 PNG** (`_x8` 미리보기 말고).

## 2. 가져오기 (PC 든 클라우드 세션이든, Python + Pillow 가 있는 곳)
```
python3 art/pixelbanana/pb_import.py icon <1x PNG> --id melee     # → game/art/icons/melee.png, 원본은 raw/melee.png
python3 art/pixelbanana/pb_import.py preview                     # → art/pixelbanana/preview.png (게임 슬롯 색 위 ×4)
```
Windows 는 `python3` 대신 `py`. 16칸보다 큰 그림은 받지 않고, 15~16칸은 경고만 한다 (테두리에 붙어 보임).
PC 에 Pillow 가 없으면 1x PNG 를 `art/pixelbanana/raw/<id>.png` 로만 넣어 푸시하고, 클라우드 세션에 "아이콘 가져와 줘" 하면 된다.

## 3. 푸시
`raw/`·`game/art/icons/`·`preview.png` 를 커밋해 `main` 에 푸시 → 자동 배포.
게임 화면은 아직 코드로 그린 임시 아이콘을 쓴다. 8종이 모이면 슬롯이 `game/art/icons/` 를 쓰게 바꾼다.
