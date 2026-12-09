# Codebase map + options for the CoS — 2026-12-09

**Filed by:** an attended onboarding session (Mo started it), on branch `claude/clever-fermat-whwu6r`. **Not on `main`.**
**Status:** a filing under R1. It is input for the CoS, not a work order. Nothing here was built or pushed to `main`.
**Read first:** LANE-RULES (precedence, R1, R18, R48, R49), CHARTER, STATE (NOW, Top 3), NEEDS-MO.
**Checked:** a fresh tree at `4ec80b4` (origin/main, 2026-12-09 00:51Z). `bash tools/gate.sh --base origin/main` gives **GATE PASS · 0/57 · 0/3 · 0/1**.
**Blind spot:** QUEUE.md, ORG.md, BLOCKED.md and the rooms are Project docs I can't see. Any item below that is already a QUEUE row should be read as "already ruled".

---

## 1. System map (one screen)

| System | Source → transform → output | Key files |
|---|---|---|
| **Ask engine** | eBay Browse (`api/comps.js`) → `snapshot-free.mjs` (trimmed median of cheapest fixed-price asks; no mark under 4 asks, "thin" under 8) → `price-data` branch → `data/feed/*` on main → engine blocks | `tools/price-engine/`, `api/_lib/feed.js`, `tools/build-engine-blocks.mjs`, `js/engine-block.js` |
| **Sold marks / ladders** | PriceCharting and SportsCardsPro sold rows → `sold-marks.mjs`, `build-card-ladder.mjs` (Mondays) → `data/feed/sold-marks.json`, `data/cards/g-*.json` | `markOf` (`sold-marks.mjs:80`), `build-card-ladder.mjs:84` |
| **Set indices** | sold comps → `build-sector-index.mjs --mark/--recon/--holo/--rescope` → `data/indices.json` (universe, basket, divisor, history, divisorLog) → index pages, JSON-LD, llms, aisearch | rulebook `claude/cos/sector-index-rulebook-2026-09-15.md` |
| **Hand-kept data** | `data/sealed-prices.json`, `data/grades-inputs.json` (asOf 2026-09-24) → render-only builders | `build-sealed-prices.mjs`, `build-grades.mjs` |
| **Card search** | `data/cards/*.json` → `data/card-search.json` (3,959 rows) + KB nicknames → `data/search-aliases.json` → `js/search-page.js` (exact/prefix alias, then substring; no fuzzy matching) | `tools/lib/card-files.mjs:103`, `tools/build-search-aliases.mjs` |
| **Search-engine indexing** | `lib/sitemap-files.mjs` (733 URLs), git lastmod, `indexnow-ping.mjs`, `build-index-jsonld.mjs`, `build-llms.mjs`, `build-aisearch.mjs` | canonicals complete; only `/search` has no JSON-LD |
| **Pipelines** | 8 workflows. `price-snapshot` (08:15Z, about 20 inline re-bakes), `class-ladder` (nightly), `classic-marks` (Mon/Thu), `auctions` (every 3 h), `ga4-snapshot`, `site-gates`, `price-audit`, `deals` (dispatch only). All push straight to `main`. | `.github/workflows/`, `tools/gate.sh` |
| **Return-user** | `sch_vault_v1` (localStorage) + IndexedDB full copy. Home tile (`home-v2.js`), "Since you were here" (`home-you.js`, back since Q-006), index strips (`index-you.js`, 41 pages), `/watchlist` flash (`sch_vault_seen_v1`). Capture paused (`signup.js:217 PAUSED=true`). Sync not built. | `js/`, `watchlist.html` |
| **Agents** | About 28 scheduled lanes (CHARTER §2, LANE-RULES cadence), the Build Loop (R49), and the Card Dungeon (hands-off). No root `CLAUDE.md`, no `.claude/` dir. | `LANE-RULES.md`, `claude/cos/`, `claude/lanes/EXPECTED-FILINGS.json` |

---

## 2. Pricing-integrity findings (each verified against code or data, not just reported)

Ranked by how wrong a published number can get. **M** = method (Needs-Mo under CHARTER §3). **DQ** = data-quality or bug (auto-approved).

| # | Finding | Evidence | Class |
|---|---|---|---|
| P1 | **Reconstitution will absorb price moves into the divisor.** `--recon` takes `before = levelOf(x)` at the *old* prices. It then re-marks every kept card at today's prices and sets divisor = new ÷ before. Any move since the last mark disappears from the level. The rulebook only wants *membership* changes to be level-neutral. **The divisorLog holds 0 reconstitutions so far, so this is latent.** It fires on the first quarterly recon. | `tools/build-sector-index.mjs:1689–1710` | DQ (bug vs rulebook). Fix: run `--mark` first, then reconstitute. |
| P2 | **Stored index history isn't self-consistent.** In 48 history rows across 17 tickers, level ≠ basketValue ÷ divisor (more than 2% apart). Example: TH26 on 2026-09-25 is level 97.5, but 4796.23 ÷ 25.08 = 191.2. The uncap and recon scripts rescaled level and divisor but left basketValue. The published levels are probably right; the stored row is not auditable. | `tools/uncap-indices.mjs:145`, `tools/build-recon.mjs:83`; a `node` check on `data/indices.json` | DQ (back-fill basketValue, or add a `restated` flag) |
| P3 | **Graded marks on 2 sales.** Both mark functions fall back to the median of ≥2 sales in 90 days. The Oct 8 R18 desk ruling says a graded median needs ≥3 rows. If these marks print as graded figures, that breaks R18. | `sold-marks.mjs:85`, `build-card-ladder.mjs:88`, `tools/league/solds.mjs:44` (the same rule written three times) | **M**: the CoS rules whether the 2-in-90 mark is a "graded figure" |
| P4 | **A failed feed fetch gets today's stamp.** If `prices-latest.json` doesn't load, `day` falls back to today's date. `data-prices-updated` is then fresh on old marks, which defeats the staleness gate. | `tools/build-engine-blocks.mjs:155` | DQ: fail the build, or keep the previous stamp |
| P5 | **The hammer minimum isn't enforced.** The standing rule is ≥5 closes in 60 days. The engine block prints "Median last bid" from 1 close, using a 30-day window. Today's feed has 8 cards with 1–4 closes. | `js/engine-block.js:145–157`, `snapshot-free.mjs:401–414` | DQ (gate the cell); the window size is **M** |
| P6 | **The gate's WARN baseline has normalized staleness.** "WARN not above base" means the 57 standing warnings never have to fall. They include **30 pages with price stamps past the 21-day limit (median 57 days, max 86)**, 4 R18 `graded-claim-unsourced` pages (including **`cooper-flagg-rookie-cards`, a §4 key page, with 6 figures**) and 10 pages with no machine stamp. | `node tools/audit-prices.mjs` | DQ: a ratchet that only goes down |
| P7 | **Guide values sit under "dated sales" copy.** `build-grades.mjs` falls back to the SportsCardsPro guide value, but the footer says prices are dated sales. `basePx` is a monthly guide value. | `build-grades.mjs:129,240`, `base-prices.mjs:30` | DQ (label it) |
| P8 | **Hand-typed prices remain** in `data/sealed-prices.json` and `data/grades-inputs.json` (render-only, no generator). Brake (e) stops the Loop from touching them, but no gate checks their age. | commit `b65d279` | DQ: add an `asOf` staleness check to the gate |
| P9 | **The `/api/comps` `stats` block** mixes buying options, leaves out shipping (unlike `verifiedStats`) and carries no "asks" label. | `api/comps.js:216–276` | DQ |
| P10 | **The verification tools exist but never run in CI:** `price-truth/sweep.mjs`, `price-engine/audit-comps.mjs`, `selftest.mjs`, `tools/qa/*.test.mjs`. `markOf`, `verifyListings` and `yardstickCheck` have no unit tests. | grep of the workflows and `gate.sh` | DQ |

**Pipeline note:** `price-snapshot.yml:322` runs `gate.sh` **after** its push to `main`, and a failure only warns. `classic-marks` and `class-ladder` gate before they push. There is no `package.json` or lockfile. Node is 20 in some workflows and 22 in others, and Playwright floats at `@1`.

## 3. Return-user findings

| # | Finding | Evidence |
|---|---|---|
| U1 | **"Since you were here" on cards is mostly flat.** Vault prices are only appended when the visitor opens `/watchlist` (`feedSync`). The home tile, `home-you` and `index-you` read whatever was there last. That matters for **today's Q-006 kill test**: a low `home_you` count may reflect stale data, not low interest. | `watchlist.html:3629`; there is no `feedSync` in `js/` |
| U2 | The cards show twice on home: `home-you` injects into the same `#h2-wl` tile as `home-v2`'s list. | `js/home-you.js:114` |
| U3 | **A dead link after the first ★.** "Email me when it re-marks →" goes to `/watchlist#email`, which is hidden while `PAUSED`. It also burns the once-only `sch_wl_email_asked` flag. | `js/vault-track.js:262` |
| U4 | Card pages (~830) have no return cue: no "since you starred it" move. Two separate last-visit stores (`sch_home_seen`, `sch_vault_seen_v1`) are never shared. | `vault-track.js:426` |
| U5 | Version drift: 8 pages, including `index.html`, load `signup.js?v=3`; the builder writes `v=4`. The hidden HTML on 7 pages still says "One email, Tuesdays" (the NEEDS-MO item since Nov 18). | `tools/build-signup.mjs:42,47` |
| U6 | **37 index,follow card pages are in no sitemap**, so IndexNow never sends them. Card JSON-LD is WebPage + Breadcrumb only. | `build-card-template.mjs:190,271` |
| U7 | Search: multi-word nicknames match only as a prefix ("gold star umbreon celebrations" misses). Reprint flag `cc` is dropped from search rows (Celebrations Charizard #4 shows unlabelled). | `js/search-page.js:41`, `lib/card-files.mjs:103` |

---

## 4. Options for the CoS (ranked; each fits R49 (h) as a buildable row)

**Pricing integrity first**
1. **P1 before the first reconstitution.** Change `--recon` to mark first and then reset the divisor for membership only. Add a fixture test: a 10% basket move plus one exit gives level +10%, divisor changed only by the exit. *Size: S. Highest stakes: it silently corrupts every index at its first recon date.*
2. **P4 + P6 as one gate change.** (a) The engine-blocks build fails when the feed is missing, instead of stamping today. (b) `gate.sh` gets a ratchet: the WARN base may only fall, and `stale-prices` / `graded-claim-unsourced` on §4 key pages become FAIL. The 30 stale pages go to the price lane as rows. *Size: S–M.*
3. **P3 ruling (Needs-Mo / CoS).** Either raise the graded fallback to ≥3, or label 2-sale marks "2 sales, 90 d" and keep them out of every graded-figure surface. One shared `markOf` replaces the three copies.
4. **P5:** hide "Median last bid" under 5 closes; show the count only. *Size: XS.*
5. **P10:** add `selftest.mjs` + `tools/qa/*.test.mjs` + `price-truth/sweep.mjs` to `site-gates.yml` (warn first). Move `price-snapshot`'s gate before its push. *Size: S (workflow edits).*
6. **P2:** back-fill `basketValue` (or mark the rows `restated:true`) so history audits clean. *Size: S.*

**Return-user**
7. **U1:** a small shared `vault-refresh.js` that appends today's feed price to `sch_vault_v1` on any page load (same logic as `feedSync`). *Recommend re-reading today's Q-006 kill test with this caveat before killing `home-you`.*
8. **U3 + U5:** hide the email nudge while `PAUSED`, and regenerate signup to `v=4` everywhere. *Size: XS.*
9. **U6:** `build-card-template` adds pages that pass its gate to `sitemap-cards.xml`; add a Product/ItemList JSON-LD with the dated mark. *Size: S. Fits CoS Top-3 #2 (indexing).*
10. **U4:** a "since you ★ this card" line on card pages from `sch_vault_v1`. *Size: S. Retention lane B.*

---

## 5. Lightweight structure (proposals, nothing created)

The CoS is the only editor of doctrine, and doctrine lives in LANE-RULES. A new instruction source would be a second place for rules to drift, which is the very failure R3/§5 describe. So:

- **A thin root `CLAUDE.md`, pointer only.** It would auto-load into every Claude Code session (including lanes), so it must hold *no rules*. Proposed text:
  > Read `/LANE-RULES.md` first (it outranks prompts), then `claude/cos/CHARTER.md` and `claude/cos/STATE.md`. Gate command: `bash tools/gate.sh --base origin/main`. Generated blocks (NAV, ENGINE, FOLD, RAIL, HOME:*, FOOTER, SIGNUP, LOCALNAV, BUYSTRIP) are never hand-edited — change the generator. Prices come from marks files through generators, never typed. Card Dungeon files are hands-off.
  Its value is that a session like this one (not started by a lane prompt) lands on the doctrine in one read. The CoS decides.
- **Fix the CHARTER §5 build order** (it names `build-bow26`, now in `tools/retired/`, and `build-sv151.mjs`, which doesn't exist). Better: one `tools/build-all.mjs` that the workflows and lanes call, so the order exists once.
- **One subagent definition, `.claude/agents/pricing-auditor.md`** (read-only). It runs the gates, `audit-comps`, `price-truth/sweep` and the P-checks above, and files them. It matches the existing Index Keeper / Integrity Watch remit, so it would *be* that agent's toolkit, not a new lane.
- **No new skills** beyond the ones already in use (`humanizer`, `page-polish`).

## 6. Observation for NEEDS-MO (not acted on)

NEEDS-MO says "scheduled runs can't push to GitHub — the fix is one new chat with the shopcardhub repo attached." This session *has* the repo attached and pushed to its own branch fine. It was not used to push to `main` (R1, and branch scope). The CoS may want to check whether this session already closes that item.
