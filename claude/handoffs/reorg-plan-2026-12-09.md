# Card Hub staff reorganization — plan, 2026-12-09

**By:** Deputy CoS (Systems & Integrity), at Mo's request ("make it more efficient and true to what we say it is").
**Status:** proposal. Nothing here has been changed yet. Scheduled-task changes happen only on Mo's go, and they must also be recorded in the CoS's records: the LANE-RULES cadence table, ORG, and the STATE run log.
**Inputs:** the live scheduled-task list (read today; the raw inventory is kept off this public repo), `git log` for the last 14 days, the gate output, and the codebase map (`codebase-map-and-options-2026-12-09.md`).

## 1. What the staff looks like today

- **Card Hub: 47 enabled lanes, about 220 runs a week.** 31 lanes run on the most expensive model tier. Weighted usage (opus 3, sonnet 1, fable 4) comes to **~490**. The two largest consumers are **CoS intake, 4×/day on opus (~84)**, and **Build Loop, 4×/day on opus (~84)**.
- **What actually ships (last 14 days, origin/main):**
  - Build Loop: 151 commits, 45 of them on Nov 26. Since Dec 2 it has averaged about 5/day.
  - Price engine bot: 56 commits.
  - Everything else combined: about 140 commits.
  - Most lanes produce Project docs, not changes to the site.
- **One job, several owners.** These are the defects CHARTER §2 is meant to catch:
  - *Ruling on filings:* CoS desk, CoS intake (4×/day) and CoS daily review, with Ops, COO and CEO Desk also checking lane health.
  - *Price checks:* Price Truth (daily) and the Monday price lane's sweep. Integrity Watch is the independent check and should stay independent (R24).
  - *UI polish:* Cupertino (daily), Night Crew (3×/week) and Control Room Designer (nightly, internal page only). Site Sweep is the independent inspector.
  - *Retention research:* Growth Lab (nightly), Retention Desk and Collector Voice.
  - *X:* X Growth Team (nightly), X Weekly Batch, X daily, Pull Check, Data Desk and Bookmark Desk. CoS Top-3 puts X at about 2 site users a month, and the team's own kill date is Jan 5.
- **Still running after their job ended.** The Goal League Commissioner and its 5 contestants run **22 times a week**, but Season 1 ended Nov 29.
- **Shared-mailbox collision.** Night Crew *overwrites* `night-crew/pending.patch.txt`, while Cupertino and Coverage Builder *append* to it. A Night Crew run can silently drop their work. The two KB Scouts overwrite `INBOX.md` that other lanes append to, so the same thing can happen there.
- **Names that don't match what runs:**
  - Build Loop "hourly" runs 4×/day.
  - COO "weekly" runs monthly.
  - Night Crew "nightly" runs Mon/Wed/Fri.
  - Dungeon "saturday" runs Friday.
  - CoS desk "14:00" runs at 17:11.
  - Integrity Watch's prompt says "daily", but it runs Mon/Thu.
  - Seven prompts say opus but run sonnet. Ops even flags non-opus as drift, about its own lane.
- **Mac-linked lanes: verified working on Dec 9 (THREAD D-04). The 1–4 s figure is only the hand-off to the Mac. The text below is kept as written.** 11 Card Hub lanes record "succeeded" in 1–4 seconds. Two readings are possible: the run was only dispatched to the Mac, or the Mac was absent and nothing happened. The heartbeat's `device_absent` lines suggest the second, at least some of the time. Four of these lanes push to the site: the Monday price lane, the Tuesday board, the CoS desk and the CoS weekly audit. Per R48 they should be cloud lanes.

## 2. Target shape: about 30 lanes, roughly half the usage

The principles are the CHARTER's own: one owner per job, every lane names the number it moves, the independent checks stay independent (R24), and nothing ships without the gates.

| Change | Lanes | Est. weighted saving |
|---|---|---|
| **Pause the Goal League.** Season 1 is over; the CoS can rule on whether Season 2 runs. | Commissioner + 5 contestants | −36 |
| **One CoS ruling lane.** CoS intake goes from 4×/day to 1×/day and absorbs the daily review. The desk keeps only its Mac jobs (GA4/GSC reads). | intake, daily review | −84 |
| **Build Loop 4×/day → 2×/day.** About 5 rows a day now fit in two runs at up to 3 commits each. | Build Loop | −42 |
| **Retire Ship Desk; one path to `main`.** Night Crew, Cupertino and Coverage Builder file QUEUE rows instead of patches, and the Build Loop builds them. This also removes the mailbox collision. | Ship Desk | −21 |
| **Merge Cupertino into Night Crew** (one design-and-bugs lane, 3×/week). | Cupertino | −7 |
| **Control Room Designer nightly → weekly.** It works on an internal page. | Control Room | −6 |
| **One research lane, weekly.** Growth Lab, Retention Desk and Collector Voice merge into "Growth & Retention research" (Sun). | 3 → 1 | −10 |
| **CEO Desk daily → weekly; Ops 2×/day → 1×/day.** | CEO, Ops | −13 |
| **KB agents daily → Mon/Wed/Fri.** Their inputs (the scouts) are weekly. | 2 KB agents | −8 |
| **X stack trimmed until the Jan 5 verdict.** X Growth Team goes from nightly to 3×/week and Data Desk folds into it. | X Growth, Data Desk | −7 |
| **Total** | 47 → ~33 | **−234 (~48%)** |

**Not cut, on purpose:** Price Truth, Integrity Watch, Site Sweep, Measurement, Controller, Indexing Team, the KB scouts, and the GitHub Actions price pipeline. Each is either the integrity spine or the only lane that measures something.

## 3. "True to what we say it is": the site's own claims

| Claim on the site | What the code does | Fix (QUEUE row; CoS to rule) |
|---|---|---|
| "Asks proxy solds" (26 pages) | The engine marks asks. The standing rule says sold and ask are never blended. | Rewrite as "Ask-side mark (listings), shown beside dated sales": generator copy only. |
| "Your free watchlist with live prices" (30 pages) | Saved cards are re-priced only when `/watchlist` is opened. | Ship `vault-refresh.js` (U1) **or** change the copy to "updated when you open your watchlist". |
| Engine "nightly" | Nightly, but it covers 41 cards; most pages show sold marks on their own schedule. | Name the coverage on the methodology line. |
| Fresh dated prices | 30 pages have stamps past the 21-day limit (median 57 days). A failed feed stamps today (P4). | P4 + the P6 ratchet; the 30 pages go to the price lane. |
| R18 graded figures | 4 pages break it, including cooper-flagg. 2-sale graded marks are in three places (P3). | Ruling on P3; the 4 pages become rows. |
| Indices move with the market | `--recon` will fold price moves into the divisor (P1). | Fix before the first reconstitution. |

## 4. Security (Mo)

The **CoS intake prompt contains a plaintext `x-room-key`** for `/api/room`. The value was not copied anywhere. Rotate it in Vercel, then have the lane read it from somewhere other than its prompt. Credentials are Mo's under CHARTER §3.

## 5. Order of work

1. **Mo's go on §2, phase A** (no risk: pauses and cadence cuts). These are the Goal League pause, CoS intake 1×/day, Build Loop 2×/day, Control Room weekly, and CEO Desk/Ops/KB cadence. I make the changes and write the cadence-table text for the CoS to apply.
2. **Phase B (structural):** retire Ship Desk and switch the mailbox to QUEUE rows; merge Cupertino into Night Crew; merge the research lanes. Each needs its prompts rewritten, so they go one at a time, a week apart, with the number checked after each.
3. **Integrity rows** (P1, P4, P5, P6, the claims in §3), built on a branch with tests, shipped through the Loop.
4. **Mac lanes:** verify which of the 11 actually work. Move the pushers to the cloud (R48) or retire them where a GitHub Action already does the job. The Monday re-marks may duplicate `classic-marks.yml`.
