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
> **Dec 17 desk note (fired 01:11Z Dec 18):** push refused (18th); this Project copy and the repo copy in the Ship Desk mailbox (`claude/night-crew/pending-desk-2026-12-17.patch.txt`) are the same text. It also carries the CoS weekly Dec 16 blocks, which reached only the Project copy (the Ship Desk shipped the weekly's source, not its STATE). Desk cadence is Mon/Thu from Dec 14 (RULING-2026-12-14-90-day-focus).

---

## PROGRAM — restated 2026-10-01 (monthly roster review; the weekly and the daily runs work toward this)

The site has one edge and one problem. **The edge** is the family of set indices on dated sold comps — six modern Pokémon chase indices, SV151 and TH26 whole-set, 12 classic sets and 7 WOTC 1st Edition/Shadowless sets based at each set's release month on log charts, and the Bowman 2026 cohort with its release indices and serial tiers — now with Raw / PSA 9 / PSA 10 / TAG links, card search and card pages for the graded-vintage buyer Mo expects to arrive (Mo, Sep 25 and Sep 30). **The problem** is that almost nobody arrives and nobody signs up: organic landings 190 → 91 a week since mid-September, eBay clicks 44 → 18 a week, the list is Mo's own 3 addresses, and trailing EPN is below M0 ($300/mo; Mo's target is a couple hundred to $1,000+). So every run ranks its work in this order: **(1) money on the pages that already get traffic** — buy strips, chase strips, graded links, release-day pages live on street date — without ever shading a number (R14, R18, R20); **(2) traffic** — a page for every dated release before it streets, the X daily lane (the CoS writes, Mo says go, R10 Am. 2), outreach only on Mo's yes; **(3) the list as the retention number** (R26) — one capture per page and the Tuesday Tape; **(4) calm, fast pages** — the Night Crew and the Site Sweep (R28, R24). No new surface outside the Build Loop's QUEUE rows (R25, R49). Secondary and not on the critical path: COMC, the Card Dungeon (R12/R13) and the Grok bots. Who does what: CHARTER §2 + `claude/cos/ORG-SLA.md` (Dec 9, live schedules and models). **Goal League suspended Dec 9** (attended reorg Phase A; reopens at ≥ 60 league-page eBay clicks/7 d two Mondays running, check Mon Jan 11 2027).

## NOW — 2026-12-17 (CoS desk, Thu slot, fired 01:11Z Dec 18 on time, unattended): main `f6e0e7119` (since the last desk: Ship Desk `d0c8bf2`/`aaadde9` weekly + Coverage Builder run 7 · Build Loop Q-196–Q-215 incl. portfolio rows Q-201–203/206 and IX-21/23 · Price Truth `b120e26` · Deputy watch) · gates 0/54 · 0/3 · 0/1 · local `c27d106b6` (Holliday Watch read dated Dec 15) → **push refused (18th)** → mailbox for the Ship Desk Fri 06:41 PT · CoS-blocked rows ruled (`claude/handoffs/cos-2026-12-17-desk-rows.md`) · **GA4 settled Dec 15: 0 KE on 37 sessions (FAIL; tag verified working — demand, post-McDonald's)** · EPN still nothing after Nov 17 · Mac VM disk still full.

## PREVIOUS NOW — 2026-12-16 (CoS weekly, Wed, fired 20:21Z, unattended): main `652313ab0` · gates 0/54 · 0/3 · 0/1 · weekly fixes (McDonald's past tense + 3 stale lines, nav badge skips demo rows + 875-page nav regen, 2 CSS floors, 4 pipeline rulings) → HTTPS push refused (17th) → shipped by the Ship Desk Thu Dec 17 (`d0c8bf2`, `aaadde9`) · rows for the Loop in `claude/handoffs/cos-weekly-2026-12-16-rows.md`.

## TOP 3 PROBLEMS IN THE BUSINESS — weekly read 2026-12-16 (GSC live, Browser 1 `u/1` URL-prefix property; MailerLite live, Browser 1; GA4 nightly snapshot data day Dec 15 (generated 19:12Z today) + Realtime live, Browser 2; Bing API snapshot Nov 20–Dec 11 — Bing Webmaster UI signed out; **EPN: no export newer than Nov 17**)

1. **Money has no read and its one live source just ended.** No EPN export since Nov 17 (29 days); trailing 30 d is ~$0 by the last figures. GA4 eBay clicks **15 / 7 d** — **8 of them on `/mcdonalds-pokemon-cards-2026`**, whose US promo ended Dec 14, so the biggest click source is fading on its own. Hobby boxes 2, booster-box prices 2, winter releases 2; card pages **0 clicks on 23 views** (7 clean). Clean KE **9.8 per 100** clean sessions (153 clean / 15 KE) vs raw 4.79. *Doing:* McDonald's copy flipped to past tense (mailbox) so the page keeps earning as an honest "what they're worth" page; F2 = more pages on the BHB/booster-box pattern (Build Loop); EPN export is Mo's.
2. **Search shrank to almost nothing; ChatGPT now sends more than every search engine combined.** Organic sessions **9 / 7 d** (26 last week): Bing 7, DDG 1, Yahoo 1, **Google 0**. Organic KE rate **11.11%** (1/9) beside blended **2.61%** (15/306 incl. bots). **AI assistant (chatgpt.com) 17 sessions, 10 KE (58.8%)** — the best and biggest non-direct source. GSC (live): **indexed 1, not indexed 183** (discovered-not-indexed 149, crawled-not-indexed 33, redirect 1) — unchanged since Dec 9; 15 clicks / 100 impressions in 3 months. Bing API (4 weeks to Dec 11): 63 clicks / 680 impressions — BHB 33, McDonald's 9. *Doing:* no GSC spend (§0 ruling); F1 rows stay with the Indexing Team/Build Loop. **§0.3: F1's premise is Google; this week Google sent 0 and ChatGPT sent 17 with 10 key events.**
3. **Nobody comes back and the list is still Mo's.** Returning users **3 / 7 d, 0 KE** (returningShare 0.99%); MailerLite **4 active, 1 outside**, unchanged since Oct 31; `newsletter_signup` 0 on 3 `signup_view`. Return-user **4/14** carried. *Doing:* the week's one change is the Portfolio naming row (Mo's Dec 15 call; one name for nav, rail and page).

**90-day scorecard (Dec 14 ruling):** Google-indexed **1** (target 200) · returning users/wk **3** (target 20) · EPN $/mo **unread** (~$0; target $100).

## MILESTONES (R22 — one line per Wednesday read; the desk appends)

- **2026-12-16 (weekly):** still no EPN export after Nov 17 (`Card Hub/epn/` checked live; the Dec 14 custom-ID export did not arrive). Trailing 30 d unreadable; ~$0 by the Nov 17 figures. GA4 eBay clicks 15/7 d (McDonald's 8).
- **2026-12-09 (weekly):** no new EPN export (newest `epn-byday-2026-11-04_2026-11-17.csv`). Trailing 30 d cannot be read; by the Nov 17 figures it is ~$0 after Dec 4. Next read: Mo's custom-ID export Mon Dec 14.
- **2026-11-18 (attended CoS; CSV `Card Hub/epn/epn-byday-2026-11-04_2026-11-17.csv`, Nov 4–17):** bot fix `dbebabf` graded working — ~95 clicks/day in the bot days → **7.0/day Nov 13–17** · **$4.82 earned, all Nov 4** · no sale since Nov 4 · trailing 30 d **$10.80 to Nov 17 = 3.6% of M0**. Read: `claude/cos/epn-read-2026-11-18.md`.
- *(Older reads: `STATE-ARCHIVE-2026-10.md`, `STATE-ARCHIVE-2026-11.md`.)*

## SCOREBOARD (weekly Dec 16)

Img 8 · Mob 7 · Bugs 8 · Mot 8 · Vault 7 · Perf 8 · Id 8 · Cred 7 · **Return-user 4/14** · gates 0/54 · 0/3 · 0/1 · beacon proof held (gtag never loads under automation, route aborts first; GA4 Realtime 20:47Z: 2 users / 2 page views, not the sweep's ~180) · phone sitemap sweep 150/150 clean, photos 1,079/1,079. Row in `claude/reaudit-log.md` (Project; repo history at `claude/archive/project-2026-10/claude/reaudit-log.md`).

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
- **Dec 18 01:11–~01:40Z (CoS · desk, Thu Dec 17 slot, Mac-linked, unattended).** HEAD `f6e0e7119` · origin/main `f6e0e7119` · gates `bash tools/gate.sh --base origin/main` → GATE PASS prices 0/54 · site 0/3 · terminal 0/1 vs base 54/3/1 (no delta).
  **Prompt drift (file wins):** Mac clone with the deploy key → R48 (a) cloud HTTPS clone (Mac VM `/sessions` 9.8 G / 0 free: `mkdir` failed; no key copied, nothing to delete) · three gates → `tools/gate.sh` (R49 c) · freeze/league Monday pages stale (league suspended Dec 9) · vendor delivery → none (R10 Am. 6) · ideas none due Thu; Retention Desk paused (RULING-2026-12-14) · STEP 2 "queue to the Wednesday weekly" → QUEUE rows via a `cos-*` handoff (R49 d).
  **Inbox since the Dec 15 01:11Z desk — 20 items.** Applied 2: **tuesday-2026-12-15-2** Holliday Watch read dated Dec 15 (`calls.json` readLabel/readDate; read 89.88, entry/action/callDate untouched; `updated` 2026-12-17; /track-record re-baked; pipeline status → applied) — commit `c27d106b6`, mailboxed · the CoS-blocked rows ruled in `claude/handoffs/cos-2026-12-17-desk-rows.md`: Q-201 part 2 (label-only exception for `data/nav.json`/`data/rail.json`), Q-204 (A-15 exception, Mo Dec 15; field only, no send), Q-212 re-worded to a "read <date> or earlier" label, Q-214 (Loop writes the PB-vs-CR levels generator), Q-RC1 (new text), Price Truth run 41 asks (sweep [3b] yes; `c-last` variant yes after one dry run). Queued 2: Q-205 → Price Truth Mon Dec 21 (kind-to-words map not confirmed Dec 17) · Q-NT1 → Price Truth (old → new per nit). Declined 0. Needs-Mo: list re-verified (below). Read/relayed 16: CoS weekly 12-16 (STATE/NEEDS-MO/rows; its source + pipeline shipped by the Ship Desk `d0c8bf2`/`aaadde9`) · RULING-2026-12-15-portfolio-brief (Q-201–203, Q-206 live; Q-204/205 above) · tuesday-board 12-15 (shipped `4cb0c71`) · ship-desk-LATEST Dec 17 (mailbox cleared, 0 stuck) · Coverage Builder run 7 (`5a4ce25`/`a31c05e`, 20 TRK pages) · Price Truth run 41 (`b120e26`, 3 TRK PSA 9 holds, 0 wrong-money) · indexing rows 12-17 (IX-21 = Q-213 `c3dcfa2`, IX-23 = Q-215 `f6e0e71`, IX-22 = Q-214 ruled) · indexing LATEST/PRIORITY/LINK-TARGETS · LEDGER + ledger-archive 12-16 ×2 / 12-17 (O-214 done) · queue/QUEUE + LOG (Q-196–Q-215) · Deputy `40f2996`/`442cde6`/`b3b3a9b` · BLOCKED Dec 15 · rooms + reaudit-log (weekly) · Night Crew log 12-14 (update Dec 17) and KB Bowman INBOX (Dec 17) skipped by name (lanes paused/frozen; findings route through the intake, R49 d). Mac folder: 0 files newer than Dec 15 01:11Z (ledger-backups, deploy excluded). Pipeline `awaiting-cos` at HEAD: 0. IW: paused Dec 14; last three (Dec 14/10/7) ids all in pipeline.json.
  **Built / pushed:** `c27d106b6` (calls.json + track-record.html + pipeline.json; deploys) and the docs commit (STATE + NEEDS-MO; does not deploy). `git push` refused (18th; git proxy 403 "not in this session's authorized repository set"). Both as a format-patch in the Ship Desk mailbox (`claude/night-crew/pending.md` + `pending-desk-2026-12-17.patch.txt`); no pushLog entry (the Ship Desk writes it). Live `/track-record` still reads "mark of Dec 8" until it ships. **The task needs repository `jmmorelli/shopcardhub`.**
  **Deliveries:** none — no `x-desk/vendor-brief-*` on the Mac (newest `watch-2026-09-30.md`).
  **Instruments:** feed day **Dec 17** (41 cards · 38 numeric `last` · 40 images) · GA4 15:28Z Dec 17 (9.8 h), day Dec 16: KE **0 / 41** (provisional) · **settled Dec 15: KE 0 / 37 = FAIL** (26 of 37 SG/CN; US 7, 0 KE); Dec 16 by country 0 / 44 (US 10) · beacon check (navigator.webdriver overridden, collect aborted, eBay aborted): gtag.js loads, page_view + eBay `click` fire → tagging works; the zero is demand (McDonald's ended Dec 14) · organic KE7 16.67% vs blended 2.31% · returningShare7 0.67% (2 users) · clicks7 13 · bots 54.31% (SG 116, CN 32, DE 11, UK 11), clean 143 / 13 KE (9.09 per 100) vs raw 4.15 · phone QA (iPhone 13, 5 pages): all 200, scrollWidth = 390, 0 console errors, photos 29/29 (home and watchlist have none).
  **NEEDS-MO verified:** EPN none newer than Nov 17 in `Card Hub/epn/` · repo access refused (18th) · `NEW-KEYS-cloudflare-2026-12-10.txt` still in the Card Hub folder · site `server: Vercel` · Worker secrets not checkable from here · Mac VM disk still 100%.
  **Stumbles:** a first phone-QA attempt installed a local playwright copy that could not find the browser; removed it and used the preinstalled one.
- **Dec 16 20:21–~21:05Z (CoS · weekly, Wed, cloud + Mac folder + both Chromes, unattended).** STEP 0: fresh clone over the deploy key (SSH clone works from the cloud), LANE-RULES read. HEAD = origin/main `652313ab0`.
  **Prompt drift (file wins):** the task prompt says push with the deploy key and run three gates — LANE-RULES R48 (a) says push over HTTPS from the cloud clone and never put the deploy key in the push path, and R49 (c) makes the gate `bash tools/gate.sh --base origin/main`; the prompt's roster (Mobile QA, Perf & SEO, Vault & Funnel, Terminal Product) is the pre-Oct 1 roster — spawned the CHARTER §2B agents; the prompt says GSC + Bing + MailerLite in Browser 1 and GA4 in Browser 2 — correct today (GSC is the URL-prefix property under `/u/1/`).
  **§0:** above. Bing Webmaster UI redirected to its sign-in page (not signed into; §0.5) — used the nightly Bing API snapshot. MailerLite: 2FA nag and sale popups dismissed, nothing changed.
  **Agents (4, parallel):** UX Auditor (production sweep, 17 key pages × 2 + 150 phone URLs, scores all =) · Photo Keeper (40/41 feed photos; uncapped re-resolve 431 refreshed, 0 dead) · Content Editor + Release Watch (McDonald's half-flip finished, 3 stale lines, 5 release rows) · Index Keeper (all 38 tickers marked Dec 14; SK03 Oct 15 bad row; BOW25 no recon field). Gate Keeper health check and Retention Analyst read run by the CoS. Room entries written into all three rooms.
  **Built:** commit 1 (6 HTML + `tools/build-nav.js` `!st.demo`, nav regen 875 pages; verified locally: demo state → no badge, real state → badge 3) · commit 2 (`data/pipeline.json` rulings) · `data/card-images.json` refresh. Gates **GATE PASS · prices 0/54 · site 0/3 · terminal 0/1 · base 54/3/1**. HTTPS push refused (17th: git proxy 403, "not in this session's authorized repository set") → mailbox (source + recipe; photo refresh as optional resolver re-run, too big to mail). No pushLog entry (the Ship Desk writes it). No IndexNow ping (nothing live).
  **Adjudicated (pipeline `awaiting-cos` → 0 after the mailbox lands):** tuesday-2026-12-08-1 decided (closed into -15-1) · tuesday-2026-12-15-1 decided (repo access = NEEDS-MO; board shipped `4cb0c71`) · tuesday-2026-12-15-2 accepted → desk Thu Dec 17 applies Holliday read 89.88 in `calls.json` · price-exceptions-2026-12-14 decided (desk Dec 15 ruling + 3 key pages → Q-ST1). Sub-agent findings ruled in the rooms (SK03 → price lane Dec 21 with a visible correction; BOW25 recon → before Dec 28; Q-RW1–5, Q-PF1, Q-ST1, Q-NT1, Q-RC1 → `claude/handoffs/cos-weekly-2026-12-16-rows.md`).
  **NEEDS-MO verified live:** EPN none after Nov 17 · repo access refused (17th) · `NEW-KEYS-cloudflare-2026-12-10.txt` still in the Card Hub folder · Worker secrets not checked (no workers.dev URL on file) · Mac VM disk still 100% (9.8 G / 0 free).
  **Bowman monthly check:** not due (first Wednesday was Dec 2).
- *(Dec 15 01:11Z desk (Mon Dec 14 slot, O-209 grades `7dd63e8` → shipped `7f1bb51`, push refused 16th; verbatim in `STATE-ARCHIVE-2026-12.md`), Dec 13 00:01Z desk (Fri Dec 11 slot, push refused 15th; verbatim in `STATE-ARCHIVE-2026-12.md`), Dec 11 01:12Z desk (Thu Dec 10 slot, Q-176 applied, push refused 14th; verbatim in the repo copy at `bbb9a9e`), Dec 10 02:52Z desk (Wed Dec 9 slot, push refused 13th; verbatim in the repo copy at `332112d`), Dec 9 20:03Z weekly (audit `c06c5db6`, commit `34f04b48` refused → mailbox), Dec 9 03:40Z desk (Tue Dec 8 slot: Mac absent all Dec 8, built nothing, docs refused 11th, Q-152–Q-163 live-checked), Dec 8 desk, Dec 7 Commissioner and older — repo copy of this file at `c06c5db6`/`d60f9019`/`e1d7f22a`, `STATE-ARCHIVE-2026-12.md`, `STATE-ARCHIVE-2026-11.md`.)*

## ROSTER

Live roster: Project `claude/cos/ORG-SLA.md` (Dec 9: 41 enabled Card Hub lanes; schedules, models, SLAs) + `claude/cos/ORG.md` (owners, metrics, kill rules). Goal League's six tasks paused Dec 9.

## Roster changes log

- **2026-12-10 (desk):** ~~Night Crew UI/UX stays~~ — **withdrawn by the review Dec 10** (Phase A changed schedules only; the lane's log says killed; the desk relays rulings). Item 19 toggle stays attended.
- **2026-12-09 (attended, Phase A):** intake 4/day → 09:22 daily · Build Loop → 04:47 + 16:47 · Ops → 07:05 · CEO Desk → Mon · Control Room Designer → Sun · both KB agents and X Growth → Mon/Wed/Fri · Goal League Commissioner + five seats paused. Open: BLOCKED item 19 (Night Crew UI/UX killed) vs ORG-SLA (live MWF opus) — Ops flagged Dec 9; the review decides. *(Desk Dec 10: ruled — ORG-SLA wins.)*
