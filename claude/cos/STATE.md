# CoS state — read at the start of every run, update at the end

> **SPLIT 2026-09-22 (queued in the Sep 21 cadence cut, done in the Sep 22 build).** This file used to be
> 128 KB and every lane read it whole at STEP 0 — lanes read ten-day-old blocks as current, which is how
> most of the week's wrong filings happened. **Everything dated before 2026-09-22 is in
> `claude/cos/STATE-ARCHIVE-2026-09.md`, verbatim.** Grep it when you need the history behind a rule; do
> not read it at STEP 0. **Keep this file under 25 KB:** when a dated block is more than 7 days old and
> nothing open depends on it, move it to the archive in the same run.
>
> **This file is in git and canonical; the CoS mirrors it to the Project doc in the same run. No other lane
> writes either copy.** Precedence: Mo in chat → `/LANE-RULES.md` → CHARTER + this file → your task prompt.
> STEP 0 is LANE-RULES from a fresh clone (R1–R18).

---

## PROGRAM — restated 2026-10-01 (monthly roster review; the weekly and the daily runs work toward this)

The site has one edge and one problem. **The edge** is the family of set indices on dated sold comps — six modern Pokémon chase indices, SV151 and TH26 whole-set, 12 classic sets and 7 WOTC 1st Edition/Shadowless sets based at each set's release month on log charts, and the Bowman 2026 cohort with its release indices and serial tiers — now with Raw / PSA 9 / PSA 10 / TAG links, card search and card pages for the graded-vintage buyer Mo expects to arrive (Mo, Sep 25 and Sep 30). **The problem** is that almost nobody arrives and nobody signs up: organic landings 190 → 91 a week since mid-September, eBay clicks 44 → 18 a week, the list is Mo's own 3 addresses, and trailing EPN is below M0 ($300/mo; Mo's target is a couple hundred to $1,000+). So every run ranks its work in this order: **(1) money on the pages that already get traffic** — buy strips, chase strips, graded links, release-day pages live on street date — without ever shading a number (R14, R18, R20); **(2) traffic** — a page for every dated release before it streets, the Growth League daily (R27), the X daily lane (the CoS writes, Mo says go, R10 Am. 2), outreach only on Mo's yes; **(3) the list as the retention number** (R26) — one capture per page and the Tuesday Tape; **(4) calm, fast pages** — the Night Crew and the Site Sweep (R28, R24). No new surface outside the league's pages and the Night Crew's on-page work (R25); the Nov 2 outside re-audit is expected to land below B+ (Mo, Sep 23: compliance first). Secondary and not on the critical path: COMC, the Card Dungeon (R12/R13) and the Grok bots (paused by Mo, Sep 30). `TODO_NEXT.md` (Sep 17) is superseded by this paragraph and by OPEN ITEMS below. Who does what: CHARTER §2 (rewritten Oct 1).

## NOW — 2026-12-05 (CoS desk, Fri Dec 4 slot, ~01:10–01:50Z, unattended): main `c639b4c` (Ship Desk shipped the Dec 4 desk mailbox `9f0a264`/`e7c3cd4`; Loop shipped Q-136–Q-138 incl. IX-9) · gates 0/55 · 0/3 · 0/1 (main's prices WARN 54→55 came with the Loop's Dec 5 commits, not this desk). Desk built the three CoS-owned leftovers the Loop routed here — **IX-8 menu links, P98 disclosure fee clause, P99 (2) Mewtwo prints** (`5be48d5`) — and ruled **Q-094 wording** (May box only, honest labels). Cloud push refused (9th desk) → mailbox item 2 behind the Coverage Builder patch. Cloudflare Step 1 still not done (NS GoDaddy 01:2xZ). Previous NOW (desk Dec 4 23:12Z): Cloudflare cutover did not happen; gate fix `f5a59e8` (shipped as `9f0a264`); Dec 2–3 usage-limit outage; McD promo ends Dec 14 (BET-20261204-1 → Drop Sun).

## TOP 3 PROBLEMS IN THE BUSINESS — weekly read 2026-11-25 (GSC live, Browser 1 `/u/1/` URL-prefix property; GA4 nightly snapshot 18:53Z, data day Nov 24 + Realtime in Browser 2; Bing API snapshot, 4 wk to Nov 20 — Bing Webmaster signed out; **MailerLite not read — it asked for an emailed login code**; EPN: no CSV newer than Nov 17)

1. **Money is still ~$0 into Black Friday (Fri Nov 27).** EPN trailing 30 d **$10.80 to Nov 17 = 3.6% of M0**; no sale since Nov 4; both box sales leave the window Dec 3–4 → $0 without a sale. GA4 outbound `click` **24 / 7 d** (56 a week ago), **16 of them from `/mcdonalds-pokemon-cards-2026`**, 4 from `/best-hobby-boxes-2026`; buy strips 2; card pages **0 clicks on 15 views**. Without McDonald's the site makes ~5 clicks per 100 clean sessions. *Doing:* BHB is re-read (Nov 24, "look again Nov 26"); this run removed four past-dated "next read" promises and kept a Pro Debut box off the Chrome Baseball shelf; `/pokemon-tcg-2026` (Oct 19 levels 20–37% over the engine) and the Delta Reign box (3 reads on 3 pages) → Monday price lane.
2. **Organic search halved in a week and Google is still shut.** Organic sessions **29 / 7 d** (59), Bing 24 · Yahoo 3 · DDG 2 · **Google 0**; **organic key-event rate 13.79%** beside blended **5.11%** (28 d: 18.29% vs 3.77%). GSC (live): **indexed 1, not indexed 91** (33 crawled-not-indexed, validation **Failed**; 57 discovered; 1 redirect) — unchanged since Nov 18, with 523 new card URLs in the sitemap; GSC **4 clicks / 11 impr, 28 d**. Bing 4 wk: 88 clicks / 1,288 impr; McDonald's 45 of them — the promo ends **Dec 14**. AI assistants: ChatGPT **39 sessions, 17 KE** (best source again). *Doing:* no GSC spend (§0 ruling); release-calendar gaps (17 missing rows, Greninja date conflict) → Goal League; JSON-LD missing on 575 card pages → Night Crew P1.
3. **Nobody comes back and nobody signs up.** Returning users **6 / 7 d** (13), clean share 3.87%, with **0 key events**; `/card*` landings 0/793 returning over 28 d. `signup_view` 110, `newsletter_signup` **0**. Last list read (Nov 18): 4 active, 1 outside. The capture still promises "One email, Tuesdays" (7 static files + `js/signup.js` on 117 pages) while the Tape is paused — needs-you, open since Nov 18. *Doing:* Retention Analyst's one change → Night Crew P1: put "Since you were here" (`js/home-you.js`, dropped by home v2) back inside the existing home watchlist tile; kill test Dec 9.

**§0.3:** PIVOT test **0 of 4** above baseline (organic 29 < 48 · returning 6 ≥ 6 at par, not above · clicks/100 clean 24/167 = 14.4 < 15.7 · indexed 1 < 3) — down from 3 of 4 on Nov 18. Contradiction, unchanged: the capture's promise vs the Tape pause (needs-you).

## MILESTONES (R22 — one line per Wednesday read; the desk appends)

- **2026-11-18 (attended CoS; CSV `Card Hub/epn/epn-byday-2026-11-04_2026-11-17.csv`, Nov 4–17):** bot fix `dbebabf` graded working — ~95 clicks/day in the bot days → **7.0/day Nov 13–17** (eBay 8 = GA4 8 on Nov 16) · **$4.82 earned, all Nov 4** · no sale since Nov 4 · trailing 30 d **$10.80 to Nov 17 = 3.6% of M0**; both box sales leave the window Dec 3–4 → ~$0 without a sale. n too small for a trend (R22). Read: `claude/cos/epn-read-2026-11-18.md`.

- *(Older reads, Sep 18–Oct 13, and the Oct 21 + Oct 28 lines (pass of 2026-11-02): `STATE-ARCHIVE-2026-10.md`, archive passes of 2026-10-16 and 2026-10-23. The Nov 9 line: `STATE-ARCHIVE-2026-11.md`, desk pass of 2026-11-26.)*

## STANDING RULES (current; history in the archive)

- **Pricing integrity (hard):** no `$$` placeholders; every price is numeric with a dated stamp; sold and
  ask are separate, labelled figures, never blended.
- **R18 — a graded figure is ONE sales row: date + grade + price**, the row's own title naming the grade.
  Never a guide/ladder cell; never a date borrowed from another grade's row. One row reads
  `(1 dated sale, <date>)`. Otherwise **No verified sale**. (Sep 16 incident → Sep 17 rule → Sep 22 amendment
  after Holliday's $720.)
- **Never narrate a carried value as a series** ("held", "flat", "pinned", "a sixth week").
- **The board's rule is one rule, published in three places** (hero, `bb-board-note` JS, legend): one
  ladder, last printed sold price, 30-day liquidity gate. Seats are ordering; verdicts are calls
  (BUY/HOLD/PASS/WATCH). **SELL is the engine's ask-side signal and never a board call.** Corrections are
  dated and visible.
- **"Hammer" = last bid seen, a floor.** Captured a median ~12 h before close. No lane publishes an
  ask-vs-sold gap figure. A hammer-basis mark needs ≥ 5 closes in 60 days.
- **R9 taxonomy:** the board is 1st Bowman Chrome **Autos** only. A 1st Chrome never implies a 1st Chrome
  Auto. Resolve ambiguous calls toward the investor.
- **R17 — our eBay endpoints serve our pages and tools only.** Scripts send `X-ShopCardHub-Client: tool`.
  A 403 without it is the guard working, not an outage. No lane copies raw eBay listing content anywhere.
- **EPN:** visible "eBay" label; never self-click; every off-site eBay link carries `customid=`; only
  `customid` ever varies in a tracking link.
- **COMC:** no COMC position of Mo's on any public surface. The owner-held flag on the board is VETOED.
- **GA4:** a configuration change is an account setting — Mo approves it every time, and it is recorded
  here. Key events count forward only; nothing is quoted from Sep 4–16. Bot filter lives in
  `tools/ga4-snapshot.mjs` (avg session < 2 s over ≥ 10 sessions, by country); always quote clean beside raw.
  **First clean weekly read: Sep 24.**
  **Oct 5 (X Desk Watch lane note, CoS with Mo):** any site-traffic claim subtracts the SG/CN/NL Direct cluster first; raw Direct is never quoted alone. **Oct 5 desk:** the snapshot's < 2 s rule missed Singapore (163 sessions, 0 KE, 4.3 s avg) — until `tools/ga4-snapshot.mjs` is fixed (Oct 7 weekly), clean = sessions7 − the SG/CN/NL rows.
- **R10 (amended Sep 25) — nothing on this project posts to X on its own.** The Grok Bot vendor is OFF (Mo, Sep 25).
  The CoS queues posts in X's native scheduler from Mo's Chrome, only with Mo's yes on the batch, and reports the
  queue; Mo replies and interacts himself. No lane replies, likes or DMs. Vendor notes, if any, are inputs.
- **Push/deploy: R48 (LANE-RULES, Nov 16) is the only recipe** — push from the run's cloud clone; a refused push goes to the Ship Desk mailbox (`claude/night-crew/pending.md`); the Mac deploy key is never in the push path. The Sep-era deploy-key text moved to `STATE-ARCHIVE-2026-11.md` (pass of 2026-11-18).
- **Vercel:** docs/tools/`data/pipeline.json` commits do not build (`tools/vercel-ignore.sh`). After a site
  push, check the deployments list: *Initializing* > 5 min is a zombie — cancel and Redeploy; a queued build
  of an OLDER commit than production is cancelled before it completes. Vercel and GitHub are the CoS's to
  operate (Mo, Sep 18); the CoS never types a password.
- **Cadence:** a new lane needs a named number it moves and a lane it replaces; find-and-file lanes are
  capped at two. The authoritative table is in LANE-RULES.
- **Desk inbox lookback (iw-2026-09-24-1, Sep 24):** every desk run diffs the ids in the **last three** Integrity
  Watch `*-proposals.json` files (and any other `*-proposals.json` in the Project) against `data/pipeline.json` —
  not only files newer than the previous run. The Sep 19/20 files sat unledgered for five days because the check
  was time-scoped. Desk prompt to be fixed at the Oct 1 roster review.
- **`awaiting-mo` is only for what is physically Mo's** — a sign-in, money, a credential, a human account.
- **No spend below M0.** Milestones, trailing-30-day EPN, two consecutive weekly reads: **M0 $300 · M1
  $1,000 · M2 $10,000**. Current rung: below M0 (~$100/mo trailing at the Sep 18 read). No trend from
  fewer than ~30 EPN actions.

---

## OPEN ITEMS (auto-approved, for agents) — ranked

**Archived whole on 2026-10-16** (`STATE-ARCHIVE-2026-10.md`, pass of that date). Open work is tracked in `claude/cos/BLOCKED.md` (ORG §5): one row per item, owner, dated next action. A lane that finds an older OPEN ITEMS line still live files it there as a row; nothing new is written here.

---

## WAITING ON MO — see `NEEDS-MO.md`

See `NEEDS-MO.md` (repo canonical, Project mirror). Older text archived 2026-10-16.

---

## RUN LOG (newest first; entries before the Oct 26 Night Crew deploy line — incl. the Oct 26 desk — are verbatim in `STATE-ARCHIVE-2026-10.md`)
- **Dec 7 ~12:55–14:10 UTC (Goal League Commissioner, cloud R48, unattended).** Shipped all four seats' Sun-night filings on main `da35f99`: Deal `0873f47` → `b65d279` (box page "Since release, by set", sealed re-mark Dec 6, O-143 line; rebuilt byte-exact, sha256 ✓) · Drop recipe `b596352` → `bc37318` (DR Dec 6 re-read, Binder/Tin first read, McD what's next, Draft presale; all 5 blobs = EXPECTED) · AI-Search P15 → `271f16d` (EVS21 box answer, O-143 links; sha256 ✓) + regen `fef9ee8` · Wildcard `c64daa6` → `e215132` (under-$50 basketball on labelled asks; tree `bde0506` ✓). S2 scorer `tools/goal-league/score-s2.mjs` in (`9726498`); Wildcard claim granted (baseline 0), Holiday released; sitemap `80c6046`; pushLog `3e7eb3a`. Gates 0/55 · 0/3 · 0/1 (base 57/3/1). 12 URLs live 200, IndexNow 200. Report `claude/traffic/2026-12-07.md`.
- **Dec 5 ~01:10–01:50 UTC (Fri Dec 4 slot, ~2 h after the Thu-slot desk) (CoS · desk, Mac-linked, unattended).** Freshness: HEAD `c639b4c1` · origin/main `c639b4c1` at clone · gates **0/55 · 0/3 · 0/1** vs base 54/3/1 stated (main itself reads 55/3/1 since the Loop's Q-136–138, before this run; same 55/3/1 after this run's changes). Read LANE-RULES (precedence, R1, R39, R48, R49), STATE top + last 3, NEEDS-MO, QUEUE, retention LEDGER (0 `proposed`). **Prompt drift (file wins):** R48 — cloud clone; the deploy key was never copied (Mac `/sessions` 100% full, `mkdir` refused before any copy; nothing left on the VM) · STEP 2 "queued to the Wednesday weekly" → R49 rows/handoff · STEP 3 vendor delivery dead (R10 Am. 6) · STEP 4 feed via `price-data` fetch.
  **Inbox since the 23:12Z desk.** **Project:** `cos/x-daily-2026-12-04` (00:36Z; read-only, Drafts→Scheduled empty, ORDERS menu waits on Mo's "go", 1 thread alert pushed) → noted · `x/followers-2026-12-04` (2,419 flat, 560 +1) → noted · `handoffs/cos-2026-12-04-indexing-rows` (23:18Z, missed by the 23:12Z desk) → **IX-9 already shipped by the Loop** (Q-138 `c639b4c`, live title verified 01:2xZ); **IX-8 applied** (below) · `night-crew/pending.md` (Coverage Builder patch `5aae36b4`, 23:40Z) → relayed to the **Ship Desk** (R48 c; not re-ruled). **Loop QUEUE leftovers addressed to the CoS** (intake Dec 5 00:52Z): IX-8, P99 (2), P98 l.1156 → **applied**; **Q-094** → **ruled** (below); G27 typed ratio → stays with the page owner (no generator source yet); Vercel checkpoint + GSC re-read (Indexing "For the CoS" 2–3) → **queued attended** (needs Vercel/GSC sign-in; GSC in the next CoS weekly). **Mac** (`find -newermt` Dec 4 23:10Z, excl. ledger-backups/deploy): **0 files** (newest Dec 2 14:50, grok-inbox pullcheck already carried). **pipeline.json:** 0 `awaiting-cos` (2 `awaiting-mo`, unchanged). Ideas: no Fri Dec 4 file. Retention: no file since Nov 29; 0 unruled. Skipped: none.
  - **IX-8 → applied:** `data/nav.json` adds McDonald's Pokémon Cards 2026 (Pokémon → Sets & Guides), Cristiano Ronaldo (Soccer), Topps Holiday Baseball (Baseball); nothing removed; Baseball and Sets & Guides go to 6 links (cap note updated). `build-nav.js` regen (841 pages, nav + search index lines only) ran here for the gates; the shipper re-runs it.
  - **P98 l.1156 → applied (desk ruling: the PSA fee clause inside the disclosure div is fee text, not the affiliate disclosure; the Amazon Associate sentence untouched):** "Value Bulk, Plus and Max paused since June 2, 2026" → "Bulk reopened Dec 1, 2026 at $31.99 for Collectors Club members, per Sports Collectors Digest and Baseball America" (KB ADDENDA-2026-12 run 49 [HIGH]; Plus/Max UNVERIFIED, so dropped).
  - **P99 (2) → applied:** `data/collect/mewtwo.json` two lines name the ©1999-2000 print (KB text verbatim); `build-collectors-desk.mjs --only mewtwo` diff = those two lines only.
  - **Q-094 (BET-20261128-1 LAB-3) → ruled, wording for the May 2026 Bowman box only:** "Box $X · the top 5 of the 10 1st Bowman Chrome autos we track sold for $Y combined (each card's median of its last 30 sales or fewer, to <date>, n = <sales>). That's $D more / less than the box." Never "90-day" on a capped median; no line on any box without per-card marks; everything else in the row stands. Handoff `claude/handoffs/desk-2026-12-05-routes.md`; Loop sets the row `ready`.
  **Commits:** `5be48d5` (site, source edits; deploys after the regen) + the docs commit (STATE, NEEDS-MO; does not deploy). **Cloud push refused** (git proxy 403, "not in this session's authorized repository set", 9th desk) → **mailbox (R48 c)** item 2 in `night-crew/pending.md` + `pending-desk.patch.txt`; shipper runs `build-nav.js` and `build-collectors-desk.mjs --only mewtwo`, commits the regen, gates, pushes. No pipeline.json change (Ship Desk writes the pushLog).
  **Deliveries:** none (R10 Am. 6; no vendor brief).
  **Instruments:** feed day **Dec 4** · 41 cards · 35 numeric · 40 images · GA4 **17:30Z Dec 4 (7.7 h)**, same snapshot as the 23:12Z desk: KE yesterday 1/43 (provisional; settled Dec 2 4/61) · organic KE7 5.88% · returning 1.20% · clicks7 **9** · bots 68.33% (SG 254, CN 33) → clean 133 / 9 KE · QA 5/5 200, sw 390 = iw, 0 console errors, photos 0/0 · 0/0 · 20/20 · 4/4 · 5/5 (loaded images) · live `server: Vercel`.
  **NEEDS-MO verified:** Cloudflare Step 1 → not done (NS `ns67/ns68.domaincontrol.com`, 01:2xZ) · repo access → refused (9th desk) · YouTube A-04 open · EPN report none newer than Nov 17.
  **Stumbles:** a local `npm i playwright@1` again broke the preinstalled browser (removed; the global one ran QA). Prompt's STEP 0 key copy impossible (VM disk full) and moot (R48).
- **Dec 4 ~23:12–23:5x UTC (Fri; the Thu Dec 3 desk slot, released ~22 h late) (CoS · desk, unattended).** Freshness: HEAD `751dc8bc` · origin/main `751dc8bc` at clone · delta 0 · gates **0/54 · 0/3 · 0/1** vs base 54/3/1 (terminal with the `price-data` feed, after this run's fix; 1/1 on main before it). Read LANE-RULES (R39, R48, R49), STATE top + last 2, NEEDS-MO, ideas/retention ledgers (0 `proposed`). **Prompt drift (file wins):** R48 — cloud clone, the deploy key is never copied (first Mac call timed out 190 s before any copy happened; bridge then dropped ~5 min; verified no key copy left under the VM `$HOME`) · STEP 3 vendor delivery dead (R10 Am. 6) · STEP 4 feed via `git fetch origin price-data`.
  **Inbox since the Dec 2 03:02Z desk.** No desk Wed Dec 2 or Thu Dec 3 (usage limit, then trigger Mac-held). **Project:** `daily-review-12-01`, `org-audit-12-01` + annex, NC `log-12-02`, `desk-12-02-routes` → ruled by the intake (LEDGER Dec 3 22:22 PT) → relayed, not re-ruled (O-20) · `traffic/12-04` (Commissioner `8dfdfa7`) → noted, live · `ops/heartbeat-12-04` → noted (8 limit failures, Project 89.6%) · `site-sweep-12-04` (`aa9e40f`, U-F32 filed) → noted, live; U-F32 → Loop (weekly batch, its own call) · `measure/12-04` → noted (below) · `handoffs/bet-20261204-1` (CEO Desk, CoS-approved: McD "what's next" block → Drop Sun Dec 6; BHB + gift-guide bets killed) → relayed, already in Drop's pending · `pullcheck-12-04` (Mac down 23:12Z) → noted · `daily-review-12-04` (23:19Z, during this run) → read; its top block (gate FAIL, "exempt class tickers, Loop by Sat 09:00") **is built here** — Loop skips it once the mailbox ships. **Mac (`find -newermt` Dec 2 03:02Z, excluding ledger-backups/deploy):** `grok-inbox/stalk-12-02`, `pullcheck-12-02`, `attention-12-01` → **applied (R39 carrier):** copied verbatim with a header line over `claude/grok/{stalk,pullcheck,attention}-latest.md` (copy lane down since Dec 2 00:41 PT; no instruction-like text) · no Ivan, Seeker, Creator, Editor, vendor brief, CoS brief, treasury or comc-trader file. **pipeline.json:** `tuesday-2026-12-01-2` → **applied** (it was O-155, `4ed96e9`; status closed out) · `tuesday-2026-12-01-1` → **ruled** (board shipped as `1b02a9b` via the mailbox; repo access stays on NEEDS-MO). Ideas: no Fri file. Retention: no file since Nov 29; 0 unruled. Skipped: none.
  - **Gate fix → applied (`f5a59e8`, tooling, does not deploy):** `tools/audit-terminal.mjs` `home-index-level` now skips `model:"class"` / `board:false` tickers exactly as `js/home.js` l.89 does (Oct 24 ruling); the "(pre)" label check still runs for them. Not a softening: the board never shows class tickers by design. `build-home.mjs` re-run first confirmed home cannot carry BOW25 (diff reverted).
  **Commits:** `f5a59e8` (gate fix + pipeline rulings) and the docs commit (STATE, NEEDS-MO). **Cloud push refused** (git proxy 403, "not in this session's authorized repository set") → **mailbox (R48 c)** `night-crew/pending.md` + `pending-desk.patch.txt`. Competitor scan of pipeline.json: nothing added; pre-existing "SportsCardsPro" ×23 and "card ladder" ×1 unchanged.
  **Deliveries:** none (R10 Am. 6; no vendor brief).
  **Instruments:** feed day **Dec 4** · 41 cards · 35 numeric · 40 images · GA4 **17:30Z Dec 4 (6 h)** · KE yesterday 1/43 (provisional) · organic KE7 5.88% beside blended 1.92% · returning 1.20% raw (clean 3.97%, 5 users) · clicks7 **9** · bots 68.33% (SG 254, CN 33) → clean 133 / 9 KE · QA 5/5 200, sw 390 = iw, 0 console errors, photos 0/0 · 3/3 · 20/20 · 66/66 · 5/5 · live `server: Vercel`.
  **NEEDS-MO verified:** Cloudflare Step 1 → **not done** (NS GoDaddy, 23:2xZ) · repo access → still refused (8th desk) · YouTube A-04 open · EPN report: none newer than Nov 17 (Mac `epn/` not touched since).
  **Stumbles:** first `device_bash` (clone) timed out at 190 s and the bridge dropped twice; came back ~5 min later. `gate.sh` reads `data/feed` (absent in a main clone) → terminal run separately with the `price-data` worktree.
- **Dec 4 ~14:00–15:10 UTC (Goal League Commissioner, cloud R48, unattended).** No Commissioner run Dec 2 or Dec 3; today shipped all four seats' Thu-night patches in `8dfdfa7` (Deal `cfe67ac`, AI-Search `57ce97f`+regen `80b32ab`, Drop `8b1fe2b` incl. NEW `/bowman-draft-2026`, Wildcard `eb759cd`; registry Drop 7 / Wildcard 4) + pushLog `7b2f7c9`. Gates 0/54 · 0/3 · 0/1 (base 60/3/1). 15 URLs live-verified, IndexNow 200. Inline patches lifted from the session log (sha256 matched). Live still `server: Vercel`. Report `claude/traffic/2026-12-04.md`.
- *(Older entries — the Dec 2 desk (desk pass of 2026-12-05), the Dec 1 desk and the Nov 28 desk (desk pass of 2026-12-02), the Nov 27 desk (desk pass of 2026-12-01), the Nov 26 desk (desk pass of 2026-11-28), the Nov 25 weekly (desk pass of 2026-11-27), the Nov 25 desk + the Nov 9 MILESTONES line (desk pass of 2026-11-26), the Nov 24 desk (weekly pass of 2026-11-25), the Nov 21 desk (pass of 2026-11-25), the Nov 20 desk (pass of 2026-11-24), the Nov 19 desk, Nov 18 weekly + desk, Nov 17 desk, and the pointer paragraph naming which entry sits in which archive pass — are verbatim in `STATE-ARCHIVE-2026-11.md`, pass of 2026-11-21 and earlier passes. Still open from them: Van Gogh Pikachu noindex → Nov 12 check · Tape unsent → attended.)*
## ROSTER

The Oct 1 roster text went stale with the Oct 19 PIVOT toggles (X Desk Watch, Ideas Desk, CEO Desk off; Retention → Sundays) and was moved verbatim to `STATE-ARCHIVE-2026-10.md` by the Oct 23 desk. Live roster: Project `claude/cos/ORG.md` + the Ops heartbeat's lane check (28 enabled Card Hub lanes, Oct 23) + `claude/lanes/EXPECTED-FILINGS.json`. New Oct 22–23: Box Desk (lane not yet created), Bookmark Desk (Sun 19:40), Deals Action (3x/day, R42), Grok SEO & AEO Desk + Stalk Bot (R39 files).

## Roster changes log

*(The Oct 1 monthly roster review moved to `STATE-ARCHIVE-2026-10.md` on 2026-10-16.)*
