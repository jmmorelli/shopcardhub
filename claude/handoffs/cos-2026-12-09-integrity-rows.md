# Integrity rows for the QUEUE — 2026-12-09 (Deputy CoS)

These are built, gated and pushed to branch `claude/clever-fermat-whwu6r`. Gate on the branch: **GATE PASS · prices 0/56 · site 0/3 · terminal 0/1** against base 57/3/1. Each row ships by cherry-picking its commit onto a fresh `origin/main` and then running `bash tools/gate.sh --base origin/main`. No price, mark or data value was typed by hand.

| Id | Tier | Page / file | What ships | Source | Live check |
|---|---|---|---|---|---|
| DX-1 | P0 | tools/build-sector-index.mjs `--recon` (no page changes today) | Commit `1be360ee`. A reconstitution first marks the level at today's prices, with the move guard applied, and only then makes the membership change level-neutral. | P1 in `codebase-map-and-options-2026-12-09.md`; rulebook §4 | `node tools/qa/recon-math.test.mjs` prints "all passed" |
| DX-2 | P0 | tools/build-engine-blocks.mjs | Same commit. If the feed can't be read, the build exits 2 and writes nothing, instead of stamping today on blank marks. | P4 | `FEED_BASE=/nonexistent node tools/build-engine-blocks.mjs --dry` exits 2 |
| DX-3 | P1 | js/engine-block.js on the engine host pages | Same commit. "Median last bid" shows only at 5+ closes; below that it shows "shown at 5+ closes". | STATE standing rule (hammer ≥ 5 closes) | `curl -s https://www.shopcardhub.com/js/engine-block.js?v=8 \| grep -c HAM_MIN` returns ≥ 3 |
| DX-4 | P1 | /pitch-black-set-guide, /pokemon-30th-anniversary-2026, css/engine-block.css | Commit `c7cfc5ff`, generator output only. The marks re-bake from the Dec 8 feed: pitch-black's mark goes from Oct 1 to Dec 8. The page scripts move to v=8, and the CSS catches up with the generator. | `node tools/build-engine-blocks.mjs` with FEED_BASE=data/feed | `curl -s https://www.shopcardhub.com/pitch-black-set-guide \| grep -o 'data-prices-updated="2026-12-[0-9]*"'` |

**Found along the way (not fixed):** `node tools/qa/move-guard.test.mjs` already fails on `main` ("a move between two in-band marks is not a re-read"). No workflow runs that test, which is finding P10. It goes to the Index Keeper.
