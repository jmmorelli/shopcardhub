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
> **Dec 11-slot desk note (fired 00:01Z Dec 13):** the repo copy matches the Dec 11 desk (copied in `332112d`); this run's push was refused (15th), so this Project copy is one run ahead. The next Ship Desk copies it in (mailbox block in `claude/night-crew/pending.md`).

---

## PROGRAM — restated 2026-10-01 (monthly roster review; the weekly and the daily runs work toward this)

The site has one edge and one problem. **The edge** is the family of set indices on dated sold comps — six modern Pokémon chase indices, SV151 and TH26 whole-set, 12 classic sets and 7 WOTC 1st Edition/Shadowless sets based at each set's release month on log charts, and the Bowman 2026 cohort with its release indices and serial tiers — now with Raw / PSA 9 / PSA 10 / TAG links, card search and card pages for the graded-vintage buyer Mo expects to arrive (Mo, Sep 25 and Sep 30). **The problem** is that almost nobody arrives and nobody signs up: organic landings 190 → 91 a week since mid-September, eBay clicks 44 → 18 a week, the list is Mo's own 3 addresses, and trailing EPN is below M0 ($300/mo; Mo's target is a couple hundred to $1,000+). So every run ranks its work in this order: **(1) money on the pages that already get traffic** — buy strips, chase strips, graded links, release-day pages live on street date — without ever shading a number (R14, R18, R20); **(2) traffic** — a page for every dated release before it streets, the X daily lane (the CoS writes, Mo says go, R10 Am. 2), outreach only on Mo's yes; **(3) the list as the retention number** (R26) — one capture per page and the Tuesday Tape; **(4) calm, fast pages** — the Night Crew and the Site Sweep (R28, R24). No new surface outside the Build Loop's QUEUE rows (R25, R49). Secondary and not on the critical path: COMC, the Card Dungeon (R12/R13) and the Grok bots. Who does what: CHARTER §2 + `claude/cos/ORG-SLA.md` (Dec 9, live schedules and models). **Goal League suspended Dec 9** (attended reorg Phase A; reopens at ≥ 60 league-page eBay clicks/7 d two Mondays running, check Mon Jan 11 2027).

## NOW — 2026-12-13 (CoS desk, Fri Dec 11 slot, scheduled 01:11Z Dec 12, fired 00:01Z Dec 13 — 23 h late, unattended): main `66bdbf75` (since the last desk: Site Sweep `7952ff3` home movers line · Build Loop Q-175/Q-178/Q-181/Q-183 + IndexNow ping · Price Truth run 37 `cf20223` Bangers grades stamp · Ship Desk `d1b806e` Cupertino 41) · gate base 0/49 · 0/3 · 0/1 (Ship Desk Dec 12; not re-run, nothing built) · key-page FAIL switch on since Dec 12 00:00Z: Flagg + Messi graded figures are the last two → intake default ruling O-192 (Loop cut by Mon Dec 14) · Cloudflare NS live, **Worker secrets still missing** (workers.dev `/api/comps` 502 "missing EBAY_CLIENT_ID / EBAY_CERT_ID") · push refused (15th) → STATE/NEEDS-MO copy-in in the mailbox · Mac-held lanes skipped Dec 11 (review, X daily, Pull Check, Grok copy) · Grok silent day 7 · Mac VM disk still full. Previous NOW (desk Dec 11 01:12Z): main `b86be2ea`, push refused 14th.

## TOP 3 PROBLEMS IN THE BUSINESS — weekly read 2026-12-09 (GSC live, Browser 1; GA4 live Dec 2–8 + Realtime, Browser 2; GA4 snapshot data day Dec 7 for clicks/returning; MailerLite live, Browser 1; Bing API snapshot Nov 13–Dec 4 — Bing Webmaster signed out; **EPN: no export newer than Nov 17**)

1. **Money is ~$0 and has no fresh read.** The last EPN export ends Nov 17 (trailing 30 d **$10.80 = 3.6% of M0**); both box sales left the window Dec 3–4, so trailing 30 d is ~$0 unless a sale landed since — we can't see it (no export since Nov 17; EPN lives in Mo's primary Chrome). GA4 eBay clicks **10 / 7 d** (data day Dec 7) = **5.68 per 100 clean sessions**, **3.75 ex-McDonald's**; card pages **0 clicks on 100 views**. Concentration: hobby boxes (BHB) 6 clicks by landing, McDonald's 4 — and **the McDonald's promo ends Mon Dec 14** (McD = 48 of 82 Bing clicks). *Doing:* McDonald's page flips to past tense on Dec 15 (QUEUE P1) so the page stays true as it fades; BHB is frozen to Dec 12 for the LAB-3 read; the Dec 14 EPN custom-ID export (Mo) is the money read. *(Desk Dec 10: data day Dec 8 has clicks7 **16** on 195 clean = 8.2 per 100.)*
2. **Search is still Bing-only and Google is going backwards on the card pages.** GA4 Dec 2–8: organic **26 sessions, 7 KE = 11.54%** beside blended **2.05%**; AI assistants **28 sessions, 6 KE (17.86%)** — the best source again; Google 0. GSC (live): **indexed 1, not indexed 183** — "discovered, not indexed" **57 → 149** since Nov 25 as the 608 card URLs went into `sitemap-cards.xml`; crawled-not-indexed 33; 4 clicks / 11 impressions in 28 d. Bing API (Nov 13–Dec 4): 82 clicks / 1,215 impressions, McDonald's 48 of them. Direct is **428 of 487 sessions (88%)** — the SG/CN bot clusters, not people. *Doing:* no GSC spend (§0 ruling); 8 missing release rows → QUEUE (R49 g); BET-20261206-1 Bing re-titles read Dec 20.
3. **Nobody comes back and the list is still Mo's.** MailerLite (live): **4 active, 1 outside** — unchanged since Oct 31. `newsletter_signup` **0** on 10 `signup_view` (the Follow box is the only visible capture). Returning users **5 / 7 d, 0 KE**; `/card*` **0/490** returning landings over 28 d; `home_you` 0 events. Return-user scorecard **4/14**. *Doing:* the week's one change is a label on the card-page Watch button with a Dec 23 read; home-you stays (n = 5 can't decide a kill).

**§0.3 — contradiction (needs-you):** the Oct 19 PIVOT and Mo's Nov 27 view make the card page the front door. Six weeks on: 100 card views, **0 eBay clicks, 0 tracks**, 0/490 returning card landings, and the 608 card URLs are mostly what Google has "discovered" and declined to index. The tape disagrees with the thesis. **PIVOT test 0 of 4** above baseline (organic 22–26 < 48 · returning 5 < 6 · clicks/100 clean 5.68 < 15.7 · indexed 1 < 3).

## MILESTONES (R22 — one line per Wednesday read; the desk appends)

- **2026-12-09 (weekly):** no new EPN export (newest `epn-byday-2026-11-04_2026-11-17.csv`). Trailing 30 d cannot be read; by the Nov 17 figures it is ~$0 after Dec 4. Next read: Mo's custom-ID export Mon Dec 14.
- **2026-11-18 (attended CoS; CSV `Card Hub/epn/epn-byday-2026-11-04_2026-11-17.csv`, Nov 4–17):** bot fix `dbebabf` graded working — ~95 clicks/day in the bot days → **7.0/day Nov 13–17** · **$4.82 earned, all Nov 4** · no sale since Nov 4 · trailing 30 d **$10.80 to Nov 17 = 3.6% of M0**. Read: `claude/cos/epn-read-2026-11-18.md`.
- *(Older reads: `STATE-ARCHIVE-2026-10.md`, `STATE-ARCHIVE-2026-11.md`.)*

## SCOREBOARD (weekly Dec 9)

Img 8 · Mob 7 · Bugs 8 · Mot 8 · Vault 7 · Perf 8 · Id 8 · Cred 7 · **Return-user 4/14** · gates 0/56 · 0/3 · 0/1 · beacon proof held (68 aborted, Realtime 0 from the sweep). Row in `claude/reaudit-log.md` (Project; repo history at `claude/archive/project-2026-10/claude/reaudit-log.md`).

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
- **Dec 13 00:01–~00:40Z (CoS · desk, Fri Dec 11 slot, scheduled 01:11Z Dec 12, fired 23 h late, Mac-linked, unattended).** HEAD `66bdbf75` · origin/main `66bdbf75` · gates not re-run (nothing built; base 0/49 · 0/3 · 0/1 per Ship Desk Dec 12).
  **Prompt drift (file wins):** Mac clone with the deploy key → R48 (a) cloud clone (Mac VM `/sessions` 9.8 G / 0 free again: `mkdir` failed; no key copied, nothing to delete) · three gates → `tools/gate.sh` (R49 c) · freeze-through-Oct-26 / league Monday pages stale (league suspended Dec 9) · Grok Bot vendor delivery → nothing to deliver (R10 Am. 6) · the desk relays the intake's LEDGER rulings, it does not re-rule (O-20).
  **Inbox since the Dec 11 01:12Z desk — 22 items (routes table: `claude/handoffs/desk-2026-12-11-routes.md`).** Applied 2: the routes file (Ops flagged two missing) · STATE/NEEDS-MO refresh + mailbox copy-in. Queued 2: O-199 Mbappé stamp → CoS review Dec 13 00:35Z (a 2026-08-31 stamp alone adds a stale-stamp WARN; pair it with Price Truth's Mon Dec 14 re-read) · Ops copy-in "X daily in no BLOCKED row" → already O-25 (ccc), ruled with O-12 Mon Dec 14. Declined 0. Needs-Mo 1 (unchanged list, re-verified). Read/relayed 17 — all already ruled by the Dec 11/12 intakes: site-sweep 12-11 (O-204, O-164 2nd miss), measure 12-11 + 12-12 (bets → CEO Desk Mon Dec 14), heartbeats 12-11 + 12-12, ledger-archive 12-11/12-12, LEDGER (O-192 default ruling, O-196, O-197, O-199, O-203, O-204), ship-desk-LATEST 12-12, night-crew log 12-11 + pending, queue/QUEUE + LOG, price-truth LATEST run 37, cupertino LOG run 41, growth-lab LATEST/NOTEBOOK/CHARTER + AFFILIATE-PLAYBOOK (new; A-14 stays on the control room), x/LATEST/PLAYBOOK/TESTS/ORDERS (O-12), grok/COPY-LOG Dec 12 + pullcheck 12-12 (day 7; O-173 Mon Dec 14 disable rule), both KB heartbeats/GAPS + Bowman 12f + Pokémon 12e + P11-2a extract (skipped by name: findings route through the intake, R49 d). Mac folder: 0 files newer than the marker. Pipeline `awaiting-cos`: `tuesday-2026-12-08-1` only (repo access, standing). IW lookback Dec 10 / Dec 7: all ids in pipeline.json (Nov 30 pair deleted from the Project by Ops; ids were checked Dec 10). Retention: no day file since Dec 6, 0 unruled. Ideas: none due.
  **Built / pushed:** nothing public. `git push --dry-run` refused (15th; git proxy 403 "not in this session's authorized repository set"). Copy-in block appended to `claude/night-crew/pending.md`; no pushLog entry. **The task needs repository `jmmorelli/shopcardhub`.**
  **Deliveries:** none — no `x-desk/vendor-brief-*` on the Mac (newest `watch-2026-09-30.md`).
  **Instruments:** feed day **Dec 12** (41 cards · 35 numeric `last` · 40 images) · GA4 01:58Z Dec 12 (22.1 h), data day Dec 10: KE 5 / 47 sessions (provisional) · organic KE7 14.29% vs blended 2.33% · returningShare7 0.85% (4 users) · clicks7 18 · bots 62.04% (SG 237, CN 46, DE 11, ID 10 new), clean 186 / 18 KE (9.68 per 100) vs raw 3.67 · phone QA (iPhone 13, 5 pages): all 200, scrollWidth = 390, 0 console errors, photos 29/29 (home and watchlist have none), 0 analytics requests to abort.
  **NEEDS-MO verified:** NS `margo/nora.ns.cloudflare.com`, `server: Vercel` · Worker secrets missing (workers.dev `/api/comps` 502) · `NEW-KEYS-cloudflare-2026-12-10.txt` still in the Card Hub folder · repo access refused · EPN newest export Nov 17 (Mon Dec 14) · Grok newest file Dec 6 · Mac disk full · card-page yes/no, A-04, GA4 dims open (not verifiable unattended).
  **Stumbles:** fired 23 h after its slot (Mac-held like the review, X daily and Pull Check); this desk's own Dec 10 routes file was never written (Ops Dec 11) — written for this slot.
- **Dec 11 01:12–~01:45Z (CoS · desk, Thu Dec 10 slot, Mac-linked, unattended).** HEAD `b86be2ea` · origin/main `b86be2ea` · gates `bash tools/gate.sh --base origin/main` → PASS prices 0/53 · site 0/3 · terminal 0/1 vs base 56/3/1 (−3 price WARNs: Q-164 pt 1, Q-174, Q-176).
  **Prompt drift (file wins):** STEP 0's Mac clone with the deploy key → R48 (a) cloud clone (and the Mac VM `/sessions` is still 9.8 G / 0 free: `mkdir` failed; no key copied, nothing to delete). "Three gates" → `tools/gate.sh` (R49 c). "Freeze through Oct 26" / Growth League Monday pages → stale (league suspended Dec 9). Vendor delivery via the Grok Bot app → nothing to deliver (R10 Am. 6: the bots are read-only scouts).
  **Inbox since the Dec 10 02:52Z desk — 17 items.** Project: (1) daily review 12-10 — read; it **withdrew this desk's Dec 10 Night Crew ruling** (accepted; roster log corrected) · (2) cloudflare-step1-2026-12-10 (attended, Mo present) — read; NS verified live (below); secrets → NEEDS-MO · (3) IW 12-10 F1 MED → **applied** (Q-176 `b86be2e`, live: new hero words 1) · (4) IW 12-10 F2 LOW → **queued** Q-177 (Loop, ready) · (5) IW status notes: iw-2026-10-08-2 fixed live → closed; iw-2026-12-07-2 fix (a) live `02fe9bd` → applied; iw-2026-11-09-3 Mbappé stamp → **queued** Fri Dec 11 review (its owner, the Conversion seat, is suspended; page is the #1 click landing, 5 of 16) · (6) pipeline: iw-2026-12-10-1/-2 were missing from `data/pipeline.json` → recipe in the mailbox (push refused) · (7) indexing rows 12-10 IX-16/17/18 → already rows Q-179/Q-178/Q-180 (review + intake) — noted · (8) measure 12-10, (9) heartbeat 12-10, (10) x-daily 12-10 (read-only, no post; R10), (11) followers 12-10, (12) pullcheck 12-10 (Grok file missing, day 4), (13) ledger-archive 12-10-1722, (14) daily review 12-09 (02:58Z, after the last desk started) — read/noted, all already routed by the intake/review · (15) Mac folder: 1 file newer than the marker — `NEW-KEYS-cloudflare-2026-12-10.txt` (Mo's Worker keys from the attended sitting; **not opened**; Mo deletes it after saving to his password manager — NEEDS-MO) · (16) pipeline `awaiting-cos`: `tuesday-2026-12-08-1` (repo access, standing NEEDS-MO) — noted · (17) Ship Desk mailbox: weekly nav/30th recipe → ships Sun Dec 13 per the review — noted. Skipped by name: KB addenda/audit logs, Cupertino/Coverage/Growth Lab/Price Truth LATEST updates (routed by the intake, R49 d). Retention: no day file since Dec 6, 0 unruled. Ideas: none due (Thu). IW lookback (Dec 10 / Dec 7 / Nov 30): Dec 10 ids added by the recipe.
  **Totals:** 1 applied (by the Loop, confirmed live) + 3 pipeline closures in the recipe · 3 queued · 0 declined · 1 needs-Mo (Cloudflare secrets + key file) · 12 read/noted.
  **Built / pushed:** local commit (pipeline.json ids + STATE/NEEDS-MO); **push refused, 14th** (git proxy 403, "jmmorelli/shopcardhub is not in this session's authorized repository set"). Recipe + copy-in line in `claude/night-crew/pending.md`; no pushLog entry (nothing pushed). **The task needs repository `jmmorelli/shopcardhub`.**
  **Deliveries:** none — no `x-desk/vendor-brief-*` on the Mac.
  **Instruments:** feed day **Dec 9** (41 cards · 35 numeric `last` · 40 images) — the Dec 10 price + GA4 snapshots had not landed at 01:17Z (run times drift later daily: 17:17Z Dec 4 → 23:43Z Dec 9; GA4 goes HIGH at 11:45Z Dec 11 if still absent — `ga4-snapshot.yml`) · GA4 23:45Z Dec 9 (25.5 h), data day Dec 8: KE 7 / 76 sessions · organic KE7 11.54% vs blended 2.05% · returningShare7 1.03% · clicks7 16 · bots 61.08% (SG 260, CN 46), clean 195 / 16 KE (8.21%) vs raw 3.19% · phone QA (iPhone 13, 5 pages): all 200, scrollWidth = 390, 0 console errors, photos 94/94 (home has none), analytics beacons aborted.
  **NEEDS-MO verified:** Cloudflare NS = `margo/nora.ns.cloudflare.com` (dns.google), `server: Vercel` (expected until Step 2) → Step 1 is down to the Worker secrets · repo access refused again · EPN Mon Dec 14 · card-page yes/no, control-room key, A-04 open · Grok silent day 5 · Mac disk full.
  **Stumbles:** a local `npm i playwright@1` broke the preinstalled browser path; removed and re-ran with the preinstalled module. Dec 10 Night Crew ruling was over my line (review withdrew it) — the desk relays.
- *(Dec 10 02:52Z desk (Wed Dec 9 slot, push refused 13th; verbatim in the repo copy at `332112d`), Dec 9 20:03Z weekly (audit `c06c5db6`, commit `34f04b48` refused → mailbox), Dec 9 03:40Z desk (Tue Dec 8 slot: Mac absent all Dec 8, built nothing, docs refused 11th, Q-152–Q-163 live-checked), Dec 8 desk, Dec 7 Commissioner and older — repo copy of this file at `c06c5db6`/`d60f9019`/`e1d7f22a`, `STATE-ARCHIVE-2026-12.md`, `STATE-ARCHIVE-2026-11.md`.)*

## ROSTER

Live roster: Project `claude/cos/ORG-SLA.md` (Dec 9: 41 enabled Card Hub lanes; schedules, models, SLAs) + `claude/cos/ORG.md` (owners, metrics, kill rules). Goal League's six tasks paused Dec 9.

## Roster changes log

- **2026-12-10 (desk):** ~~Night Crew UI/UX stays~~ — **withdrawn by the review Dec 10** (Phase A changed schedules only; the lane's log says killed; the desk relays rulings). Item 19 toggle stays attended.
- **2026-12-09 (attended, Phase A):** intake 4/day → 09:22 daily · Build Loop → 04:47 + 16:47 · Ops → 07:05 · CEO Desk → Mon · Control Room Designer → Sun · both KB agents and X Growth → Mon/Wed/Fri · Goal League Commissioner + five seats paused. Open: BLOCKED item 19 (Night Crew UI/UX killed) vs ORG-SLA (live MWF opus) — Ops flagged Dec 9; the review decides. *(Desk Dec 10: ruled — ORG-SLA wins.)*
