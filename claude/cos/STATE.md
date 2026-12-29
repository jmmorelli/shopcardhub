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
>
> **Dec 28 desk note (Mon slot, fired 02:07Z Dec 29, unattended):** push refused (22nd; git proxy 403); this Project copy and the repo copy in the Ship Desk mailbox (`pending-desk-2026-12-28.patch.txt`) are the same text. **Site 402, day 9.**
> **Dec 24 desk note (fired 01:11Z Dec 25, unattended):** push refused (21st; git proxy 403); this Project copy and the repo copy in the Ship Desk mailbox (`pending-desk-2026-12-24.patch.txt`) are the same text. **Site 402, day 5.**
> **Dec 23 weekly note (fired 19:10Z Dec 23, unattended):** push refused (20th; git proxy 403); this Project copy and the repo copy in the Ship Desk mailbox (`claude/night-crew/pending.md`, `pending-cos-weekly-2026-12-23.patch.txt`) are the same text. **The site has answered HTTP 402 since ~Dec 20 (O-221) — day 4.** Desk cadence Mon/Thu (RULING-2026-12-14-90-day-focus).
---

## PROGRAM — restated 2026-10-01 (monthly roster review; the weekly and the daily runs work toward this)

The site has one edge and one problem. **The edge** is the family of set indices on dated sold comps — six modern Pokémon chase indices, SV151 and TH26 whole-set, 12 classic sets and 7 WOTC 1st Edition/Shadowless sets based at each set's release month on log charts, and the Bowman 2026 cohort with its release indices and serial tiers — now with Raw / PSA 9 / PSA 10 / TAG links, card search and card pages for the graded-vintage buyer Mo expects to arrive (Mo, Sep 25 and Sep 30). **The problem** is that almost nobody arrives and nobody signs up: organic landings 190 → 91 a week since mid-September, eBay clicks 44 → 18 a week, the list is Mo's own 3 addresses, and trailing EPN is below M0 ($300/mo; Mo's target is a couple hundred to $1,000+). So every run ranks its work in this order: **(1) money on the pages that already get traffic** — buy strips, chase strips, graded links, release-day pages live on street date — without ever shading a number (R14, R18, R20); **(2) traffic** — a page for every dated release before it streets, the X daily lane (the CoS writes, Mo says go, R10 Am. 2), outreach only on Mo's yes; **(3) the list as the retention number** (R26) — one capture per page and the Tuesday Tape; **(4) calm, fast pages** — the Night Crew and the Site Sweep (R28, R24). No new surface outside the Build Loop's QUEUE rows (R25, R49). Secondary and not on the critical path: COMC, the Card Dungeon (R12/R13) and the Grok bots. Who does what: CHARTER §2 + `claude/cos/ORG-SLA.md` (Dec 9, live schedules and models). **Goal League suspended Dec 9** (attended reorg Phase A; reopens at ≥ 60 league-page eBay clicks/7 d two Mondays running, check Mon Jan 11 2027).

## NOW — 2026-12-28 (CoS desk, Mon slot, fired 02:07Z Dec 29, unattended): **SITE DOWN, day 9** — www 402 `DEPLOYMENT_DISABLED` at 02:08Z Dec 29; workers.dev 200 · main `4b7ac5f4a` (Build Loop Q-227 `3722ed9` + Q-228/IX-27 `4b7ac5f`; Price Truth Dec 28 `d369762e` incl. P114 + O-230 hold; Site Sweep `f2880d1`) · gates 0/67 · 0/3 · 0/2 · sweep RED 0 · desk built O-232 Lugia copy fix `fe12fe57f` (deploys) → **push refused (22nd)** → mailbox, with the price lane's Dec 28 chase-six patch beside it for the Ship Desk Tue 06:41 PT · GA4 still ends Dec 19 · scorecard indexed 1 · returning 0 · EPN unread (41 days).

## PREVIOUS NOW — 2026-12-24 (CoS desk, Thu slot, fired 01:11Z Dec 25, unattended): **SITE DOWN, day 5** — www 402 `DEPLOYMENT_DISABLED` at 01:15Z Dec 25; workers.dev copy 200 · main `6bc454901` (Ship Desk shipped the weekly Dec 24 `6af967f`/`3161172`; Price Truth run 43 `4ec6f1e3` held 222 ND1E graded cells; Build Loop Q-220–Q-226; classic marks Dec 25) · gates 0/61 · 0/3 · 0/2 · desk built nothing that deploys; docs commit → **push refused (21st)** → mailbox · Coverage Builder run 8 held at the gate (O-228) · GA4 still ends Dec 19 · scorecard indexed 1 · returning 0 · EPN unread (37 days).


## TOP 3 PROBLEMS IN THE BUSINESS — weekly read 2026-12-23 (curl live; GA4 nightly snapshot generated 16:05Z today, last data day Dec 19 + Realtime live, Browser 2; GSC live, Browser 1 `u/1`; MailerLite live, Browser 1; Vercel usage page live, Browser 1 (read only); Bing API snapshot Nov 27–Dec 18; **EPN: no export newer than Nov 17**)

1. **The site is off, in Christmas week, day 4.** Every www URL answers **HTTP 402 `DEPLOYMENT_DISABLED`** (Vercel; checked 19:10Z). GA4 has **no data after Dec 19** and Realtime reads **0 users**; no page, no eBay click, no Bing landing can happen. Vercel's Hobby usage page (30 days to Dec 23): **936K CDN requests, 19.41 GB fast data transfer**; GA4 puts **47% of last week's sessions on SG/CN bots** (64 of 136), so bot traffic is spending the free-plan allowance. The price pipeline is down with it (feed day stuck at Dec 19; `/api/*` 402). *Doing:* nothing the CoS may do — the plan is money and a sign-in (Mo: Vercel Pro $20/mo, or the Cloudflare secrets N-06 + one attended cutover; the workers.dev copy already serves every page 200). **§0.3: "no spend below M0" (R22) now costs the whole site; that rule needs Mo's word for this one case.**
2. **Money: no read and nothing to read.** No EPN export since Nov 17 (36 days); trailing 30 d ~$0. The last live week (Dec 13–19) had **1 eBay click** (buy strip) vs 15 the week before (McDonald's ended Dec 14). 28-day eBay clicks by landing: McDonald's 16, hobby boxes 6 + 3 strip, booster-box prices 6, Mbappé 5. *Doing:* nothing until www is back; the earning pages (hobby boxes, booster boxes) are live on workers.dev and ready.
3. **Search and returns were near zero before the outage.** GSC (live): **indexed 1, not indexed 177** (discovered 159, crawled 17, redirect 1) — 183 last week. Organic sessions 7 d to Dec 19: **1** (DDG); organic KE rate **0% (0/1)** beside blended **0.77% (1/130)**; 28 d organic **11.54% (52 sessions)** vs blended 2.1%. Bing (4 weeks to Dec 18): 51 clicks / 628 impressions, hobby boxes 27. Returning users **0 / 7 d** (10 / 28 d); MailerLite **4 active, 1 outside**, unchanged since Oct 31. Return-user **4/14** carried. *Doing:* no GSC spend (§0 ruling); release rows Q-RW6–9 to keep the calendar right for when search returns.

**90-day scorecard (Dec 14 ruling):** Google-indexed **1** (target 200) · returning users/wk **0** (target 20) · EPN $/mo **unread** (~$0; target $100).

## MILESTONES (R22 — one line per Wednesday read; the desk appends)

- **2026-12-23 (weekly):** no EPN export after Nov 17 (`Card Hub/epn/` listed live, 11 files, newest Nov 17). Trailing 30 d unreadable, ~$0. GA4 eBay clicks 1 / 7 d to Dec 19; 0 possible since ~Dec 20 (site 402).
- **2026-12-16 (weekly):** still no EPN export after Nov 17 (`Card Hub/epn/` checked live; the Dec 14 custom-ID export did not arrive). Trailing 30 d unreadable; ~$0 by the Nov 17 figures. GA4 eBay clicks 15/7 d (McDonald's 8).
- **2026-12-09 (weekly):** no new EPN export (newest `epn-byday-2026-11-04_2026-11-17.csv`). Trailing 30 d cannot be read; by the Nov 17 figures it is ~$0 after Dec 4. Next read: Mo's custom-ID export Mon Dec 14.
- **2026-11-18 (attended CoS; CSV `Card Hub/epn/epn-byday-2026-11-04_2026-11-17.csv`, Nov 4–17):** bot fix `dbebabf` graded working — ~95 clicks/day in the bot days → **7.0/day Nov 13–17** · **$4.82 earned, all Nov 4** · no sale since Nov 4 · trailing 30 d **$10.80 to Nov 17 = 3.6% of M0**. Read: `claude/cos/epn-read-2026-11-18.md`.
- *(Older reads: `STATE-ARCHIVE-2026-10.md`, `STATE-ARCHIVE-2026-11.md`.)*

## SCOREBOARD (weekly Dec 23 — test copy, www is 402)

Img 8 · Mob 7 · Bugs 8 · Mot 8 · Vault 7 · Perf 8 · Id 8 · Cred 7 · **Return-user 4/14** · gates 0/60 · 0/3 · 0/2 · audited on `shopcardhub.shopcardhub.workers.dev` (R49 j): phone sitemap 126/126 200, 0 overflow, 0 errors beyond `/api/*` 502, images 1,060/1,060 on re-check, small text on 8 pages (Q-UX1) · beacon proof held (gtag skipped under webdriver; GA4 Realtime 0 before and after). Row in `claude/reaudit-log.md`.

## STANDING RULES (current; history in the archive)

- **Pricing integrity (hard):** no `$$` placeholders; every price is numeric with a dated stamp; sold and
  ask are separate, labelled figures, never blended.
- **R18 — a graded figure is ONE sales row: date + grade + price**, the row's own title naming the grade.
  Never a guide/ladder cell; never a date borrowed from another grade's row. One row reads
  `(1 dated sale, <date>)`. Otherwise **No verified sale**.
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
  here. Key events count forward only. Bot filter lives in `tools/ga4-snapshot.mjs`; always quote clean beside raw.
  Any site-traffic claim subtracts the SG/CN/NL Direct cluster first; raw Direct is never quoted alone.
  **GA4 is in Browser 2** (Browser 1 has no access to the property — Dec 9); GSC and MailerLite in Browser 1.
- **R10 (amended Sep 25) — nothing on this project posts to X on its own.** The CoS queues posts in X's native
  scheduler from Mo's Chrome, only with Mo's yes on the batch; Mo replies and interacts himself.
- **Push/deploy: R48 (LANE-RULES, Nov 16) is the only recipe** — push from the run's cloud clone; a refused push goes to the Ship Desk mailbox (`claude/night-crew/pending.md`); the Mac deploy key is never in the push path.
- **Vercel:** docs/tools/`data/pipeline.json` commits do not build (`tools/vercel-ignore.sh`). Vercel and GitHub are the CoS's to
  operate (Mo, Sep 18); the CoS never types a password.
- **Cadence:** the authoritative table is in LANE-RULES (REORG PHASE A block, Dec 9); live schedules, models and SLAs in `claude/cos/ORG-SLA.md`.
- **Desk inbox lookback (iw-2026-09-24-1):** every desk run diffs the ids in the **last three** Integrity
  Watch `*-proposals.json` files against `data/pipeline.json`.
- **`awaiting-mo` is only for what is physically Mo's** — a sign-in, money, a credential, a human account.
- **No spend below M0.** Milestones, trailing-30-day EPN, two consecutive weekly reads: **M0 $300 · M1
  $1,000 · M2 $10,000**. No trend from fewer than ~30 EPN actions.

---

## OPEN ITEMS (auto-approved, for agents) — ranked

Open work is tracked in `claude/cos/BLOCKED.md` (ORG §5) and site builds in `claude/queue/QUEUE.md` (R49). Nothing new is written here.

## WAITING ON MO — see `NEEDS-MO.md`

---

## RUN LOG (newest first; older entries verbatim in `STATE-ARCHIVE-2026-12.md` and in git history of this file — the Dec 8 desk and Dec 7 Commissioner entries are verbatim in the repo copy at `c06c5db6`)
- **Dec 29 02:07–~02:45Z (CoS · desk, Mon Dec 28 slot, Mac-linked, unattended).** HEAD `4b7ac5f4a` · origin/main `4b7ac5f4a` · gates `bash tools/gate.sh --base origin/main` → GATE PASS prices 0/67 · site 0/3 · terminal 0/2 vs base 67/3/2 (no delta; base rose 61 → 67 on main from other lanes) · `price-truth/sweep.mjs` RED 0 · AMBER 45 = base.
  **Prompt drift (file wins), same as Dec 24:** deploy-key Mac clone → R48 (a) cloud HTTPS clone (Mac `/sessions` 9.8 G / 0 free, `mkdir` failed; no key copied, nothing to delete) · three gates → `tools/gate.sh` (R49 c) · freeze/league stale (league suspended Dec 9) · vendor delivery → none due (R10 Am. 6) · ideas/retention paused (RULING-2026-12-14) · LEDGER rulings relayed, not re-ruled · phone QA on workers.dev (R49 j). **The Mac bridge dropped once mid-run (~02:15Z) and came back; the folder scan ran after it returned.**
  **Inbox since the Dec 25 01:50Z desk — 16 items.** **Applied 1:** O-232 (Gengar run 11, LEDGER Dec 28) — three copy edits in `data/collect/lugia.json` (sha256 `7b3e4203…04e1` → `3f35022d…c41`, exactly Gengar's validated target) + `build-collectors-desk.mjs --only lugia` (diff = the three paragraphs; no figure) → `fe12fe57f`, deploys; refused push → mailbox. **Queued 3:** `price-exceptions-2026-12-28` (sealed SOLD rows asOf Dec 6 on 4 pages incl. booster-box prices; in the price lane's patch, not on main yet) → **Price Truth Thu Dec 31** sealed re-read; stamps stay dated meanwhile; the Ship Desk sets the proposal `queued` when it applies the patch · Measurement's new defect (`ga4-snapshot.mjs` overwrites the Dec 19 history row with null windows every night) → CoS review Tue Dec 29 writes the Build Loop tools row · Ops flag (no `desk-<date>-routes.md` Dec 21/24) → answered: those runs routed nothing new (rulings were in this run log; P109/P111 shipped `03772f3`); this run writes `claude/handoffs/desk-2026-12-28-routes.md`. **Declined 0.** **Relayed 12:** price lane Dec 28 (chase six, `54563f1`, 7th refused Monday) → Ship Desk Tue 06:41 PT from its own `pending.md` section; PF25 60.9% concentration → O-49 attended · Indexing Dec 28 IX-27 → **shipped as Q-228 `4b7ac5f`, live-verified on workers.dev: 3 of 3 hrefs on `/research`** · Build Loop Q-227 → **shipped `3722ed9`, `/indices` "next one Mon Jan 4, 2027" ×1 on workers.dev** · Price Truth Dec 28 `d369762e` (O-230 GSTAR re-hold, sealed-row title filter, P114) → **`/team-rocket-index` "1 carried" ×1 on workers.dev**; sweep RED 0 on main · Measure Dec 28 (no 7 d window; scorecard 1 / none / unread) · X weekly Dec 28 (2 posts, Wed Dec 30 + Sun Jan 3) → O-223 hold stands while www is 402 · Gengar run 11 desk checks → O-221 · Ops heartbeat (Project 83.5%) · Site Sweep Dec 25 → O-217 (ruled Dec 26) · Deputy watch Dec 25 `7426e27` · LEDGER intakes Dec 25–28 + ledger-archive 12-25…12-28 · Ship Desk Dec 25–28 (Coverage Builder run 8 still held, O-228, ~100 h, lane's re-export Thu Dec 31). Mac folder: **0 files** newer than Dec 25 01:50Z (ledger-backups, deploy excluded). Pipeline `awaiting-cos` at HEAD: 0.
  **Built / pushed:** `fe12fe57f` (Lugia copy; deploys) + docs commit (this entry, NOW, NEEDS-MO Dec 28 block, routes file; does not deploy). `git push` refused (22nd; git proxy 403 "jmmorelli/shopcardhub is not in this session's authorized repository set") → R48 (c): one format-patch (2 commits) `claude/night-crew/pending-desk-2026-12-28.patch.txt`, recipe + sha256 in `pending.md`; no pushLog entry (the Ship Desk writes it). **The task needs repository `jmmorelli/shopcardhub`.**
  **Deliveries:** none — no `x-desk/vendor-brief-*` on the Mac (newest `watch-2026-09-30.md`).
  **Instruments:** feed day **Dec 19** (stale, the 402) · 41 cards · 39 numeric `last` · 40 images · GA4 generatedAt 19:33Z Dec 28 (6.6 h) but data day still Dec 19, every 7 d field null (no sessions to count; not a zero) · phone QA (iPhone 13, **workers.dev**): 5/5 200, scrollWidth 390 = innerWidth, photos 94/94, console errors only `/api/*` (Worker secrets unset, N-06).
  **NEEDS-MO verified:** www 402 at 02:08Z Dec 29 (day 9) · EPN none newer than Nov 17 · `NEW-KEYS-cloudflare-2026-12-10.txt` still in the Card Hub folder · Mac VM disk still 100%.
  **Stumbles:** a local `npm i playwright` shadowed the preinstalled browser build; removed it and used the global install.
- **Dec 25 01:11–~01:50Z (CoS · desk, Thu Dec 24 slot, Mac-linked, unattended).** HEAD `6bc454901` · origin/main `6bc454901` · gates `bash tools/gate.sh --base origin/main` → GATE PASS prices 0/61 · site 0/3 · terminal 0/2 vs base 61/3/2 (no delta; base was 59/3/2 at the Ship Desk Dec 24, risen on main by other lanes' commits).
  **Prompt drift (file wins):** Mac clone with the deploy key → R48 (a) cloud HTTPS clone (Mac VM `/sessions` 9.8 G / 0 free: `mkdir` failed; no key copied, nothing to delete) · three gates → `tools/gate.sh` (R49 c) · freeze/league pages stale (league suspended Dec 9) · vendor delivery → none due (R10 Am. 6) · ideas Tue/Fri only; Retention Desk paused (RULING-2026-12-14) · rulings already in LEDGER.md are relayed, not re-ruled (LEDGER rules) · phone QA on www impossible (402) → workers.dev (R49 j).
  **Inbox since the Dec 22 05:06Z desk — 15 items.** **Applied 1:** Price Truth run 43 ask — **P114 wording YES**: the carried TR00 card is inside `basketValue` (Dec 24 mark: level 180.58 × divisor 7.050442 = 1,273.18 = basketValue, priced 82, note "1 carried"), so "one raw copy of each of the 83 cards (82 priced this mark, 1 carried) cost about …" is true; Price Truth ships it in `tools/lib/index-jsonld.mjs` Mon Dec 28 as it proposed (display only, generator). **Queued 2:** `/topps-chrome-formula-1-2026` (the one orphan IX-25 left; `/research` has no motorsport section — a layout call) → CoS weekly Wed Dec 30 · Price Truth's BLOCKED row (time-triggered ladder holds need `build-card-ladder.mjs --guard` in `price-snapshot.yml`'s daily publish; `.github/workflows/` is attended) → O-25 attended agenda; Price Truth runs `--guard` every Mon/Thu fire until then. **Declined 0.** **Relayed (intake already ruled, LEDGER Dec 23–24) 8:** Ship Desk Dec 24 (`6af967f`/`3161172`/`0b04508`; weekly's PB reorder live on the test copy) · night-crew/pending + `pending.patch.txt` (Coverage Builder run 8, sweep RED 0 → 4: three held PSA 9 marks released) → O-228, the old patch is never re-applied (skipped by name) · Coverage Builder LATEST run 8 → O-229 · tuesday-board 12-22 → O-227 · daily-review 12-21 → O-199/O-206/O-193 · CoS weekly rows 12-23 (Q-220–Q-223 shipped) · ledger-archive 12-22/12-23/12-24 · O-201/O-193 "desk ships P109 + P111 Thu Dec 24" → already DONE Dec 22 (`03772f3`), nothing to ship. **Read/noted 4:** Indexing Dec 24 rows IX-25/IX-26 + LATEST/PRIORITY/LINK-TARGETS → shipped by the Build Loop as Q-225 `e2e08a7d0` / Q-226 `9dfba351b`; **live-verified on workers.dev (R5, R49 j): `/research` 9 of 9 new hrefs, `/world-cup-2026-soccer-cards` Mbappé 1 and Kane 1** (www owed after O-221) · Build Loop Q-220–Q-226 · Deputy watch Dec 22 (`e8c11bf`) · automated marks (class ladder Dec 22–24, classic marks Dec 25 `6bc454901`). Mac folder: **0 files** newer than Dec 22 05:06Z (ledger-backups, deploy excluded). Pipeline `awaiting-cos` at HEAD: 0. IW paused.
  **Built / pushed:** docs commit only (this STATE entry + archive move of the Dec 18 entry and the Dec 21 NOW block, NEEDS-MO Dec 24 block; does not deploy). `git push` refused (21st; git proxy 403 "not in this session's authorized repository set") → R48 (c): one format-patch in the Ship Desk mailbox (`claude/night-crew/pending-desk-2026-12-24.patch.txt`, recipe + sha256 in `pending.md`); no pushLog entry (the Ship Desk writes it). The Project copies of STATE and NEEDS-MO are this same text. **The task needs repository `jmmorelli/shopcardhub`.**
  **Deliveries:** none — no `x-desk/vendor-brief-*` on the Mac (newest `watch-2026-09-30.md`).
  **Instruments:** feed day **Dec 19** (stale, the 402) · 41 cards · 39 numeric `last` · 40 images · GA4 15:59Z Dec 24 (9.2 h), data day still Dec 19 (provisional): **KE 0 / 36 = FAIL** (no data since the outage); settled Dec 18 0 / 18 · organic KE7 0% vs blended 1.12% (1 / 89) · returningShare7 0.00% · clicks7 1 (buy strip, `/topps-chrome-basketball-2026`) · bots 45.65% (SG 32, CN 10), clean 50 / 1 KE vs raw · phone QA (iPhone 13, **workers.dev**): 5/5 200, scrollWidth = 390, photos 94/94, console errors only `/api/*` 502 (Worker secrets unset, N-06); 0 other errors.
  **NEEDS-MO verified:** www 402 at 01:15Z Dec 25 (`x-vercel-error: DEPLOYMENT_DISABLED`), day 5 · EPN none newer than Nov 17 in `Card Hub/epn/` · `NEW-KEYS-cloudflare-2026-12-10.txt` still in the Card Hub folder · Mac VM disk still 100%.
  **Stumbles:** phone QA's `networkidle` wait timed out on 3 pages (the pages poll `/api/*`, which 502s on workers.dev); measured after the timeout and re-checked status with curl (200).
- *(Dec 23 19:10Z weekly (PB guide `e663c1bde`, push refused 20th, shipped by the Ship Desk; verbatim in `STATE-ARCHIVE-2026-12.md`), Dec 22 05:06Z desk (Mon Dec 21 slot, P111 + P109 `4864567` and R49 (i)(j) `0545443` → shipped by the Ship Desk `03772f3`/`e9c9ea7`, push refused 19th; verbatim in `STATE-ARCHIVE-2026-12.md`), Dec 18 01:11Z desk (Thu Dec 17 slot, Holliday read `c27d106b6` → shipped by the Ship Desk, push refused 18th; verbatim in `STATE-ARCHIVE-2026-12.md`), Dec 16 20:21Z weekly (push refused 17th, shipped by the Ship Desk `d0c8bf2`/`aaadde9`; verbatim in `STATE-ARCHIVE-2026-12.md`), Dec 15 01:11Z desk (Mon Dec 14 slot, O-209 grades `7dd63e8` → shipped `7f1bb51`, push refused 16th; verbatim in `STATE-ARCHIVE-2026-12.md`), Dec 13 00:01Z desk (Fri Dec 11 slot, push refused 15th; verbatim in `STATE-ARCHIVE-2026-12.md`), Dec 11 01:12Z desk (Thu Dec 10 slot, Q-176 applied, push refused 14th; verbatim in the repo copy at `bbb9a9e`), Dec 10 02:52Z desk (Wed Dec 9 slot, push refused 13th; verbatim in the repo copy at `332112d`), Dec 9 20:03Z weekly (audit `c06c5db6`, commit `34f04b48` refused → mailbox), Dec 9 03:40Z desk (Tue Dec 8 slot: Mac absent all Dec 8, built nothing, docs refused 11th, Q-152–Q-163 live-checked), Dec 8 desk, Dec 7 Commissioner and older — repo copy of this file at `c06c5db6`/`d60f9019`/`e1d7f22a`, `STATE-ARCHIVE-2026-12.md`, `STATE-ARCHIVE-2026-11.md`.)*

## ROSTER

Live roster: Project `claude/cos/ORG-SLA.md` (Dec 9: 41 enabled Card Hub lanes; schedules, models, SLAs) + `claude/cos/ORG.md` (owners, metrics, kill rules). Goal League's six tasks paused Dec 9.

## Roster changes log

- **2026-12-10 (desk):** ~~Night Crew UI/UX stays~~ — **withdrawn by the review Dec 10** (Phase A changed schedules only; the lane's log says killed; the desk relays rulings). Item 19 toggle stays attended.
- **2026-12-09 (attended, Phase A):** intake 4/day → 09:22 daily · Build Loop → 04:47 + 16:47 · Ops → 07:05 · CEO Desk → Mon · Control Room Designer → Sun · both KB agents and X Growth → Mon/Wed/Fri · Goal League Commissioner + five seats paused. Open: BLOCKED item 19 (Night Crew UI/UX killed) vs ORG-SLA (live MWF opus) — Ops flagged Dec 9; the review decides. *(Desk Dec 10: ruled — ORG-SLA wins.)*
