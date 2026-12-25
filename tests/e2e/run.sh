#!/bin/bash
# Browser tests for game/ (Playwright + headless Chromium with software GL).
# Usage: tests/e2e/run.sh [name ...]   (default: the regression set below; names are file names without .cjs)
# Builds game/dbg.html (index.html plus a window.__d hook the tests read), serves game/ on :8765, runs each test, then cleans up.
# Screenshots go to tests/e2e/out/. A test fails on a non-zero exit, a page error, or an output line missing from tests/e2e/expect/<name>.txt.
cd "$(dirname "$0")/../.." || exit 1
tests=("$@"); [ ${#tests[@]} -eq 0 ] && tests=(smoke cam run_anim hover carry death altar_cons altar_item rev sound untribute shops tierfx enchant_ui crit tune breakthrough bubble cons_slots tutorial rules_golden hard resume)
hook='window.__d = {hero, heroFrame, floorItems, item, outline, state, CU, PICK, camera, flames, pool, get zoom() { return zoom; }, get goal() { return goal; }, get moveTo() { return moveTo; }, get dead() { return dead; }, get cy() { return cy; }, ndc() { const p = new THREE.Vector3(hero.position.x, .8, hero.position.z).project(camera); return [+p.x.toFixed(2), +p.y.toFixed(2)]; }, scr(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera), r = view.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, sel() { const ks = Object.keys(PICK).filter(k => k !== "ghost" && PICK[k].length && PICK[k].every(o => outline.selectedObjects.includes(o))).concat(ghostOl[0].visible ? ["ghost"] : []); return ks.find(k => k !== state.near) || ks[0] || null; }, flash(id) { flashId = id; flashT = performance.now() + 1e5; }}; if (location.search !== "?tut") localStorage.setItem("tutSeen", "1");'
awk -v L="$hook" '/^dispatchEvent\(new Event\(.room-ready.\)\);/ && !d {print L; d=1} {print}' game/index.html > game/dbg.html
grep -q 'window.__d = ' game/dbg.html || { echo "hook not injected: room-ready line not found in game/index.html"; rm -f game/dbg.html; exit 1; }
(cd game && exec python3 -m http.server 8765 >/dev/null 2>&1) & srv=$!
trap 'kill $srv 2>/dev/null; rm -f game/dbg.html' EXIT
until curl -s -o /dev/null http://localhost:8765/; do sleep .2; done
fail=0
for t in "${tests[@]}"; do
  echo "== $t"
  out=$(timeout 400 node "tests/e2e/$t.cjs" 2>&1); rc=$?
  echo "$out" | grep -v '404 (File not found)'   # missing optional icons are expected
  bad=0; [ $rc -ne 0 ] || grep -q PAGEERR <<<"$out" && bad=1
  if [ -f "tests/e2e/expect/$t.txt" ]; then   # each line is a regex some output line must match
    while IFS= read -r pat; do [ -z "$pat" ] || grep -qE -e "$pat" <<<"$out" || { echo "  missing: $pat"; bad=1; }; done < "tests/e2e/expect/$t.txt"
  fi
  if [ $bad -eq 1 ]; then echo "FAIL: $t"; fail=1; else echo "PASS: $t"; fi
done
exit $fail
