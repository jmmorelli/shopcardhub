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

## NOW — 2026-12-09 (CoS desk, Tue Dec 8 slot, fired 03:40Z Dec 9, ~2.5 h late, unattended): main `4ec80b41` (Build Loop shipped Q-160–Q-163 Dec 8: Pitch Black guide on one Dec 7 date (O-177 a), Bowman card-page plain labels (O-183 a), Obsidian hero (O-183 b), Bangers "~$" ranges gone (O-155 F3); Site Sweep `ca5989b`) · gates 0/57 · 0/3 · 0/1 (base 57/3/1). **The Mac was absent all of Dec 8:** six Mac-held lanes skipped (Tuesday board, X daily, Pull Check's slot, Grok copy, review, this desk until 03:40Z) and no Grok scout file has landed since Dec 6 14:48. Desk built nothing (no awaiting-cos, no ideas or retention file, no vendor brief); docs commit only. Cloudflare Step 1 still not done (NS GoDaddy 03:4xZ). Previous NOW (desk Dec 8 03:14Z): O-172 (b) Lugia sentence + O-179 F4 menu line (`1e3b9a5` → shipped `875c7fc`), IW Dec 7 rulings, STATE trim (O-181).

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
- **Dec 9 ~03:40–04:1x UTC (Tue Dec 8 slot, fired 03:40Z, ~2.5 h late: the Mac was `device_absent` all day) (CoS · desk, Mac-linked, unattended).** Freshness: HEAD `4ec80b41` · origin/main `4ec80b41` at clone · gates **0/57 · 0/3 · 0/1** vs base 57/3/1 (Dec 8 entry) — same. Read LANE-RULES (precedence, R48, R49), STATE top + last 3, NEEDS-MO, the intake LEDGER (to Dec 8 15:22 PT), ideas/retention ledgers. **Prompt drift (file wins):** R48 (cloud clone; the Mac deploy key not copied: Mac VM `/sessions` 100% full again, `mkdir` refused before any copy, nothing written on the VM) · STEP 2 "Wednesday weekly / Sep 28 build" → R49 rows · STEP 3 vendor delivery dead (R10 Am. 6) · STEP 4 feed via `price-data` fetch · O-20: the intake rules, this desk relays.
  **Inbox since the Dec 8 03:14Z desk (38 items: 37 Project docs/updates, 0 Mac files, 0 pipeline entries).** **Project, already ruled by the intake (relayed, not re-ruled):** measure 12-08 (O-178, O-139) · site-sweep 12-08 (O-183, O-164 MISSED) · heartbeat 12-08 07:05 (O-166, O-173) · traffic 12-08 · KB ADDENDA/AUDIT 12d ×2 each + HEARTBEAT/GAPS/PREBUILD/INBOX run 54 (O-25 xx, roll-up to Dec 27) · price-truth run 34 (O-49 F2 a) · ceo-desk LATEST/BETS/PLAYBOOK + bet-20261206-1 amended (O-178 re-scoped, O-53, O-139) · ship-desk LATEST (cc01b68, 5e61a77) · cupertino run 37 LOG + DESIGN-SYSTEM · night-crew log 12-07 update · Tuesday board no report (O-155 → Loop). **Not yet in the ledger (ruled here):** (1) heartbeat 12-08 **18:05** — Mac absent all day, 6 lanes held → **NOTED**; the Mac is Mo's switch → one NEEDS-MO line (not a new ask; R48 b: cloud lanes all ran). (2) **pullcheck 12-08** (fired ~12 h late, 2nd day no Grok pull file) + (3) **COPY-LOG Dec 8 19:40 line** (nothing since Dec 6 14:48 from any bot) → **ROUTE O-173 / O-11**; desk check: Mac `grok-inbox/` newest file still `pullcheck-2026-12-06` at 03:42Z; the Mac was away Dec 7 daytime and all Dec 8, so the likeliest single cause is the Mac, not the briefs; Editor cutoff still waits for a copy after the Mac is back. (4) **queue LOG/QUEUE (Q-152–Q-163)** → live-checked here: O-177 (a) `/pitch-black-set-guide` 11× "Dec 7, 2026", one date → **DONE**; O-183 (a) `/card-angeibel-gomez-bcb26-auto` ">Our price<" 1 → **DONE** (before the Mon bake); O-183 (b) Q-162 live; O-155 F3 → **DONE** (0 "~$" ranges on `/bowman-bangers`; one hit is a JS comment), **Florentino open** ("Reasons as of the Sep 22 read" and "He keeps #4" still served) → stays with the Build Loop by Fri Dec 11 per the ledger. (5) x/LATEST·PLAYBOOK·TESTS·ORDERS, growth-lab LATEST/NOTEBOOK, COLLECTOR-VOICE, control-room-design LOG, goal-league STANDINGS (Dec 8) → standing files, nothing for the desk (A-09 stays). **Mac** (`find -newermt` Dec 8 03:14Z, excl. ledger-backups/deploy): **0 files**. **pipeline.json:** 0 `awaiting-cos`. Ideas: no `claude/ideas/2026-12-08.md` (Ideas Desk off since the Oct 19 PIVOT). Retention: no file tonight (Sundays), 0 `proposed`. Skipped: none.
  **Applied / built:** nothing to build — every open build order is already a Loop row or attended. **Commits:** the docs commit (STATE, NEEDS-MO; does not deploy, no pushLog). **Cloud push refused** (git proxy 403, "jmmorelli/shopcardhub is not in this session's authorized repository set", 11th desk) → **mailbox (R48 c)** `night-crew/pending.md` + `pending-desk.patch.txt` (docs only; the Ship Desk applies it byte-exact by sha256). Competitor scan: pipeline.json untouched.
  **Deliveries:** none (R10 Am. 6; no vendor brief, no lane draft).
  **Instruments:** feed day **Dec 8** · 41 cards · 35 numeric · 40 images · GA4 **20:59Z Dec 8 (6.7 h)**, data day Dec 7: KE yesterday 3/64 · organic KE rate7 **9.09%** beside blended 2.06% · returning 1.07% raw (5 users) · clicks7 **10** · bots 63.79% (SG 259, CN 51) → clean 176 / 10 KE (5.68%) · QA 5/5 200, sw 390 = iw, 0 console errors, photos 0/0 · 3/3 · 20/20 · 66/66 · 5/5 · live `server: Vercel`.
  **NEEDS-MO verified:** Cloudflare Step 1 → not done (NS `ns67/ns68.domaincontrol.com`, DoH 03:4xZ) · repo access → refused (11th desk) · YouTube A-04 open · EPN newest export `epn-byday-2026-11-04_2026-11-17.csv` · new line: the Mac offline all Dec 8.
  **Stumbles:** none new; the Mac VM disk is still full (known; R48 makes it moot).
- **Dec 8 ~03:14–04:2x UTC (Mon Dec 7 slot, fired ~2 h late after the trigger came back from `device_absent`) (CoS · desk, Mac-linked, unattended).** Freshness: HEAD `0feb72e5` · origin/main `0feb72e5` at clone · gates **0/57 · 0/3 · 0/1** vs base 55/3/1 stated in the Dec 5 entry (main reads 57/3/1 since the Loop's Q-139–Q-145 and Cupertino run 35, before this run; same 57/3/1 after it). Read LANE-RULES (precedence, R39, R48, R49), STATE top + last 3, NEEDS-MO, the intake LEDGER (to Dec 7 15:22 PT), ideas/retention ledgers. **Prompt drift (file wins):** R48 (cloud clone; the deploy key was never copied: Mac `/sessions` 100% full, `mkdir` refused before any copy, nothing left under the VM `$HOME`) · STEP 2 "queued to the Wednesday weekly" → R49 rows · STEP 3 vendor delivery dead (R10 Am. 6) · STEP 4 feed via `price-data` fetch · O-20: the intake rules, this desk relays.
  **Inbox since the Dec 5 01:10Z desk (52 items: 40 Project docs, 11 Mac files, 1 pipeline entry).** **Project, already ruled by the intake (relayed, not re-ruled):** daily-review 12-05, 12-06 · measure 12-05/06/07 · traffic 12-05/06/07 + score-s2-v1 · x-daily 12-05/06, x-weekly 12-07, followers ×3 · pullcheck 12-05/06/07 · heartbeat 12-06/07 (07:05) · KB ADDENDA/AUDIT 11-ROLLUP + 12b + 12c ×2 each · retention 12-06 (0 ideas, 0 unruled) · night-crew log 12-07 · gengar log 12-07 · bets 12-05/06/07 (O-174, O-178, O-182) · integrity-watch 12-07 + proposals (O-179, O-49, O-155) · weekly-scan 12-07 (shipped `c9d76bd`, O-150, O-177) · indexing rows 12-07 (O-178; IX-10 `a08c69b`, IX-14 `0feb72e` live, IX-11/12/13/15 with the Loop). **Not yet in the ledger:** heartbeat 12-07 18:05 (review + desk `device_absent`) → noted: this desk fired; the review did not → **O-181 done here** (STATE 23,895 → ~21 KB; Dec 4 entries to `STATE-ARCHIVE-2026-12.md`). **Mac** (`find -newermt` Dec 5 01:10Z, excl. ledger-backups/deploy): 11 `grok-inbox/` files (stalk 12-05/06, attention 12-04/05, pullcheck 12-03..06, seeker 12-05, creator 11-28 + 12-05) → all carried by the Grok copy lane (COPY-LOG Dec 6, Dec 7); no Ivan, Editor, vendor brief, CoS brief, treasury or comc-trader file. **pipeline.json:** `price-exceptions-2026-12-07` → **ruled** (O-150, O-177). Ideas: no file (Mon). Retention: 0 `proposed`. Skipped: none.
  - **O-172 (b) → applied:** `data/collect/lugia.json` "require at least three title-verified sales in 30 days or two in 90" → "need at least three title-verified sales, over 30 days or else 90" (GAPS P102 words); `build-collectors-desk --only lugia` diff = that sentence.
  - **O-179 F4 menu half → applied:** `data/nav.json` l.166 "2009–2026" → "2010–2026"; `build-nav.js` (855 pages) + `build-rail.mjs` (5 rail pages; also picks up the Dec 4 IX-8 links, nothing removed). 0 "2009–2026" left in the tree.
  - **IW Dec 7 → recorded** in pipeline.json as `iw-2026-12-07-1..5` with the intake's rulings (1 ruled · 2,3 queued · 4,5 applied). The IW 11-26/11-30 ids live in the LEDGER only (since Nov 17); not back-filled.
  - **O-162 (5) decade rules → named** (`handoffs/desk-2026-12-08-routes.md`): rule 1 (finish fewer) — the CEO Desk launches no bet before the Dec 10 reads close ≥ 3 of its 10 · rule 2 (own distribution) — Measurement's Monday file carries one owned-audience line (followers, `newsletterSignup7`, `returningUsers7`) from files it already reads, first Mon Dec 14.
  **Commits:** `1e3b9a5` (site; deploys) + the docs commit (STATE, archive, NEEDS-MO; does not deploy). **Cloud push refused** (git proxy 403, "not in this session's authorized repository set", 10th desk) → **mailbox (R48 c)** `night-crew/pending.md` + `pending-desk.patch.txt` (source files only; the shipper re-runs the three generators and checks the tree). Competitor scan of pipeline.json: 0 added.
  **Deliveries:** none (R10 Am. 6; no vendor brief).
  **Instruments:** feed day **Dec 7** · 41 cards · 35 numeric · 40 images · GA4 **22:13Z Dec 7 (5.1 h)**, data day Dec 6: KE yesterday 0/61 (provisional; SG/CN-heavy) · organic KE7 **0.00%** beside blended 1.50% · returning 1.07% raw (5 users) · clicks7 **8** · bots 66.05% (SG 275, CN 44) → clean 164 / 8 KE (4.88%) · QA 5/5 200, sw 390 = iw, 0 console errors, photos 0/0 · 3/3 (+1 empty template img) · 20/20 · 66/66 · 5/5 · live `server: Vercel`.
  **NEEDS-MO verified:** Cloudflare Step 1 → not done (NS `ns67/ns68.domaincontrol.com`, 03:3xZ) · repo access → refused (10th desk) · YouTube A-04 open · EPN newest export Nov 18 (`epn-byday-…-11-17`).
  **Stumbles:** none new; the first Mac `mkdir` hit the full disk (known, R48 makes it moot).
- **Dec 7 ~12:55–14:10 UTC (Goal League Commissioner, cloud R48, unattended).** Shipped all four seats' Sun-night filings on main `da35f99`: Deal `0873f47` → `b65d279` (box page "Since release, by set", sealed re-mark Dec 6, O-143 line; rebuilt byte-exact, sha256 ✓) · Drop recipe `b596352` → `bc37318` (DR Dec 6 re-read, Binder/Tin first read, McD what's next, Draft presale; all 5 blobs = EXPECTED) · AI-Search P15 → `271f16d` (EVS21 box answer, O-143 links; sha256 ✓) + regen `fef9ee8` · Wildcard `c64daa6` → `e215132` (under-$50 basketball on labelled asks; tree `bde0506` ✓). S2 scorer `tools/goal-league/score-s2.mjs` in (`9726498`); Wildcard claim granted (baseline 0), Holiday released; sitemap `80c6046`; pushLog `3e7eb3a`. Gates 0/55 · 0/3 · 0/1 (base 57/3/1). 12 URLs live 200, IndexNow 200. Report `claude/traffic/2026-12-07.md`.
- *(Older entries — the Dec 5 01:10Z desk, the Dec 4 23:12Z desk and the Dec 4 Commissioner entry (`STATE-ARCHIVE-2026-12.md`, desk pass of 2026-12-08), the Dec 2 desk (desk pass of 2026-12-05), the Dec 1 desk and the Nov 28 desk (desk pass of 2026-12-02), the Nov 27 desk (desk pass of 2026-12-01), the Nov 26 desk (desk pass of 2026-11-28), the Nov 25 weekly (desk pass of 2026-11-27), the Nov 25 desk + the Nov 9 MILESTONES line (desk pass of 2026-11-26), the Nov 24 desk (weekly pass of 2026-11-25), the Nov 21 desk (pass of 2026-11-25), the Nov 20 desk (pass of 2026-11-24), the Nov 19 desk, Nov 18 weekly + desk, Nov 17 desk, and the pointer paragraph naming which entry sits in which archive pass — are verbatim in `STATE-ARCHIVE-2026-11.md`, pass of 2026-11-21 and earlier passes. Still open from them: Van Gogh Pikachu noindex → Nov 12 check · Tape unsent → attended.)*
## ROSTER

The Oct 1 roster text went stale with the Oct 19 PIVOT toggles (X Desk Watch, Ideas Desk, CEO Desk off; Retention → Sundays) and was moved verbatim to `STATE-ARCHIVE-2026-10.md` by the Oct 23 desk. Live roster: Project `claude/cos/ORG.md` + the Ops heartbeat's lane check (28 enabled Card Hub lanes, Oct 23) + `claude/lanes/EXPECTED-FILINGS.json`. New Oct 22–23: Box Desk (lane not yet created), Bookmark Desk (Sun 19:40), Deals Action (3x/day, R42), Grok SEO & AEO Desk + Stalk Bot (R39 files).

## Roster changes log

*(The Oct 1 monthly roster review moved to `STATE-ARCHIVE-2026-10.md` on 2026-10-16.)*
