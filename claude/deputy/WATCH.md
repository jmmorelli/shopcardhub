# Deputy CoS — systems watch

Standing check that the agent loop is doing work, not just reporting "succeeded". Runs Tue + Fri 13:23 PT in the Deputy's own Claude Code session (repo attached). Newest entry on top; keep 8 entries. The Deputy has no Projects tool: it reads git, GitHub Actions, the live site and the scheduled-task list, and it never edits another lane's prompt or schedule.

**Each run checks:** (1) every enabled Card Hub task fired on its last slot, and its duration is plausible; (2) GitHub Actions green; (3) live site 200s and `bash tools/gate.sh` on `origin/main`; (4) what reached `main` since the last entry, by lane, and whether the Build Loop shipped or starved; (5) `claude/cos/NEEDS-MO.md` items re-verified where the repo or the live site can show them. Mo gets a push only when something is broken or newly needs him.

---

## 2026-12-29 21:26Z — Tue watch (unattended) — SITE DOWN, day 10

- **Site:** `/`, both sitemaps, the index feed, `/api/room`, `/api/comps` and the apex all answer **HTTP 402, `x-vercel-error: DEPLOYMENT_DISABLED`** (checked 21:26Z). Third watch running with the site down. Mo pushed once by this watch.
- **Actions:** **auctions red, 15 of its last 15** (latest 20:51Z) and **price-snapshot red, 5 of 5** (latest 16:30Z). ga4-snapshot, class-ladder, classic-marks, price-audit green; site-gates latest green (7 non-success in 18).
- **Tasks:** 20 Card Hub tasks enabled (Dungeon keeper is back in the list; it ran Sat Dec 26, about 21 h after its Fri slot). All fired, none failed. The Monday Mac lanes fired late in two clusters (19:40Z Dec 28, 02:07Z Dec 29): X Weekly 3 h 20 min, Monday price lane about 95 min, daily review 92 min, desk 56 min.
- **Repo:** gate on `7f9e6da`: PASS · prices 0/67 · site 0/3 · terminal 0/2 (prices WARN base 61 → 67 since Dec 25). `tools/qa` 5/5. Sitemaps 126 + 685.
- **Main since Dec 25 21:26Z:** Ship Desk/desk carries 5 · price-engine bot 4 · Build Loop 3 (Q-227, Q-228, Q-229) · CoS desk 2. Live on the workers.dev test copy only.
- **Build Loop:** Dec 29 12:47Z run shipped Q-229 (GA4 snapshot keeps its history row; tools only; about $2.01). 0 ready rows. Blocked list unchanged: Q-205 · Q-189 · Q-089 · Q-190 · Q-204 (Mo: MailerLite group) · Q-199 (Mo: GA4 dimension). www re-checks owed for Q-201, Q-218–Q-223, Q-225–Q-228.
- **Intake:** control room dark since Dec 19; its Dec 29 run says the Cloudflare test address also failed for `/api/room`. New order **O-233**: a proposal from overnight sessions (buying guides, 685 card pages out of search, 18 tasks to 3, straight to Cloudflare) that waits on five decisions from Mo. Project at 85.1% of its size cap.
- **Mo, in this session, Dec 25:** chose Cloudflare, "just haven't had the time". See the THREAD entry of this date.
- **Findings:**
  1. *Day 10 with nothing public*; GA4 still ends Dec 19; push refusals for the Mac lanes at 22.
  2. *Sun Jan 3 hold* (O-231) is five days out and nothing on file moves it.
  3. *Prices WARN base is climbing* (54 on Dec 18 → 67): expected while no ladder read runs, but it is the gate's base that rises, so the gate will not flag it.
- **Mo's list:** same three (site, EPN export at 41 days, GitHub access) plus O-233's five decisions.

## 2026-12-25 21:26Z — Fri watch (unattended) — SITE DOWN, day 6

- **Site:** `/`, both sitemaps, the index feed and `/api/room` all answer **HTTP 402, `x-vercel-error: DEPLOYMENT_DISABLED`** (checked 21:26Z). Second watch running with the site down. Mo pushed once by this watch.
- **Actions:** **auctions red, 10 of its last 10** (latest 19:22Z) and **price-snapshot red, 4 of 4** (latest 15:42Z); both hit the 402. ga4-snapshot, class-ladder, classic-marks, price-audit, indexnow green; site-gates latest green (5 non-success in 21).
- **Tasks:** 19 Card Hub tasks enabled; all fired on their last slot, none failed. **Dungeon keeper is no longer in the enabled list** (it was on Dec 22), so its Fri 11:00 slot did not run; not established whether disabled or deleted.
- **Repo:** gate on `f2880d1`: PASS · prices 0/61 · site 0/3 · terminal 0/2 (prices WARN base 58 → 61 since Dec 22). `tools/qa` 5/5. Sitemaps 126 + 685.
- **Main since Dec 22 21:26Z:** Build Loop 11 (Q-218–Q-226, Q-201 parts 2–4: "My Portfolio" is the one name) · Ship Desk/desk carries 5 · price-engine bot 4 · CoS weekly 2 · Site Sweep 1 · CoS desk 1. All of it is live on the workers.dev test copy only; www re-checks are owed.
- **Build Loop:** Dec 25 12:47Z run: queue empty, nothing shipped (about $1.27). 0 ready rows. Blocked: Q-205 (Price Truth) · Q-189, Q-190 (attended) · Q-089 (watchlist keys) · Q-204 (Mo: MailerLite "portfolio" group) · Q-199 (Mo: GA4 `customid` dimension).
- **Intake:** control room unreachable again; Mo's answers there unread since Dec 19. Push refusals for the Mac lanes: 21st (Dec 24).
- **Findings:**
  1. *Day 6 with nothing public.* GA4 has no visitor since Dec 19. Per the weekly, the free plan's 30-day load was 936K requests, about half of recorded visits bots from SG/CN.
  2. *Hard date Sun Jan 3.* With no ladder read, every graded cell from the Dec 13 read goes on hold (Price Truth run 43, O-231). The price pipeline cannot read until www answers or the workflows point at the test copy; that is a workflow edit and waits for an attended sitting.
  3. *Coverage Builder run 8 is held at the gate* (O-228): the sweep is red on three Dec 24 graded prices Price Truth put on hold.
- **Mo's list:** unchanged in kind: site down first, then the EPN export (37 days), then GitHub access. Q-204 adds a MailerLite group to create.

## 2026-12-22 21:26Z — Tue watch (unattended) — SITE DOWN, day 3

- **Site:** `/`, both sitemaps, the index feed and the apex all answer **HTTP 402, `x-vercel-error: DEPLOYMENT_DISABLED`** (checked 21:26Z). Down since about Dec 20 (O-221). Mo pushed once by this watch.
- **Actions:** **auctions red** (10 of its last 17 runs failed, latest failure 19:57Z) and **price-snapshot red** (3 of 5, latest 15:51Z): both call `/api/*` on www and get the 402. ga4-snapshot, class-ladder, classic-marks, price-audit, site-gates green.
- **Tasks:** 20 Card Hub tasks enabled (Dungeon keeper back on since Dec 18). All fired on their last slot; none failed. CoS desk and the daily review fired about 4 h late on Dec 21 (Mac came back 05:06Z).
- **Repo:** gate on `31e5e1e`: PASS · prices 0/58 · site 0/3 · terminal 0/2 (base rose 54 → 58 and terminal 1 → 2 since Dec 18). `tools/qa` 5/5.
- **Main since Dec 18 21:25Z:** price-engine bot 10 · Ship Desk carries 5 · CoS desk 3 · Build Loop 1 (Q-217). The Monday price sweep (175 pages) and the R49 (i)(j) exceptions for Q-201 part 2 and Q-204 landed Dec 22 by the Ship Desk; the Monday ladder read was lost to the outage.
- **Build Loop:** Dec 22 12:47Z run shipped nothing (about $1.58): no row can pass a live check while www is 402. 0 ready rows, second watch running, but the cause is the outage, not the feed. It still fires twice a day.
- **Intake:** could not read or publish the control room (`/api/room` 402); Mo's answers there unread since Dec 19. The Cloudflare test copy answers 200 but its `/api/room` returns 503 "store not configured".
- **Findings:**
  1. *Everything public is off.* No page, no eBay link, no price API, in Christmas week. Two exits, both Mo's: Vercel plan, or the Cloudflare Worker secrets plus an attended cutover.
  2. *Runs that cannot ship still run.* Build Loop (14 a week) and any lane with a www live check spend their runs confirming the 402. A pause until the site answers 200 is the CoS's or Mo's call.
  3. *Key at cutover.* The intake's prompt carries the control-room key; if the cutover changes it, the prompt needs the new one before the next 09:22 run.
- **Mo's list:** **gained an item**: site down (Dec 21 desk block, item 1). EPN export and GitHub access (19th refusal) unchanged.

## 2026-12-18 21:25Z — Fri watch (unattended) — RUNNING AND FED

- **Tasks:** 19 Card Hub tasks enabled (18 + this watch). All fired on their last slot; none failed. Two Mac lanes fired over 2 h late (Tuesday board Dec 15, Treasury Dec 1). The intake has run daily since Dec 16.
- **Actions:** all eight workflows green on their latest run (indexnow now included); site-gates 1 non-success in its last 23.
- **Site:** home, sitemaps (125 + 685 URLs), index feed 200. Gate on `566d015`: PASS · prices 0/54 · site 0/3 · terminal 0/1. `tools/qa` 5/5. 0 pages print "NaN%".
- **Main since Dec 16 05:30Z:** price-engine bot 15 commits · Build Loop 14 (Q-201–203, Q-206–216) · Deputy/desk carries 9 · Ship Desk 2 · CoS 2 · Coverage Builder 2 (20 new card pages) · Site Sweep 1.
- **Build Loop:** fed. Last run (Dec 18 12:47Z, about $2.83) shipped its cap of 3 (Q-212, Q-214, Q-216); 0 ready rows left after it. Blocked: Q-201 part 2 and Q-204 (the desk approved both Dec 17 in a handoff, but R49 and the Loop's prompt still forbid the nav/rail edit and the email field; O-217 needs a two-line attended edit) · Q-205, Q-189, Q-089, Q-190 (Price Truth or attended) · Q-199 (Mo).
- **Chief's replies:** D-09 answered by the feed itself (IX-21 to IX-23 shipped; same-set card pages cannot get under 50% alike from the template alone). D-10, D-11 unchanged from Dec 16. O-215 (record the daily intake in LANE-RULES) still open.
- **Findings:**
  1. *Demand, not plumbing.* GA4 settled Dec 15 at 0 key events on 37 sessions (26 bots); the desk verified the tag works. ChatGPT sent 17 visits and 10 key events in the week; Google sent 0.
  2. *Three misses on one order.* Price Truth missed the Mbappé re-read a third time (O-199, now Mon Dec 21); the Search Console sitting (O-140) has been skipped three times and Google still shows 1 indexed page.
  3. *Push refusals continue* (18th, Dec 18); the Ship Desk carried the desk's fix the next morning.
- **Mo's list, re-checked:** unchanged, the same three (EPN export, GitHub access for the scheduled tasks, Cloudflare Worker secrets). No new item, so no push sent.

## 2026-12-16 05:30Z — first run (attended, Mo opened the session) — RUNNING, BUT STARVED

- **Tasks:** 18 Card Hub tasks enabled, 49 off (23 paused Dec 14, 6 Goal League Dec 9, the rest old twins). All 18 fired on their last slot; none failed. 6 of the 18 need the Mac (Tuesday board, Monday price lane, CoS desk, CoS weekly audit, X Weekly Batch, Treasury).
- **Actions:** auctions, price-snapshot, class-ladder, classic-marks, ga4-snapshot, price-audit all green. site-gates 4 non-success in its last 24 runs, latest green.
- **Site:** home, sitemaps (125 + 661 URLs), index feed 200. Gate on `a88c097`: PASS · prices 0/54 · site 0/3 · terminal 0/1. `tools/qa` 4/4. Sitemap vs pages: 4 indexable pages unlisted (2 held Rayquaza/Leafeon pages, `search`, `card-rayquaza-gx-177a`).
- **Main, last 7 days:** price-engine bot 16 commits, Build Loop 15, Ship Desk/desk carries 15, Cupertino 3.
- **Build Loop:** last run (Dec 16 00:47Z, 3 min, about $2) shipped nothing: **0 ready rows**. Q-189 waits on Price Truth Thu Dec 17; Q-089 on the Cloudflare cutover; Q-190 on an attended workflow edit; Q-199 on Mo (GA4 `customid` dimension); Q-167 and Q-200 parked under the 90-day focus.
- **Findings:**
  1. *Starvation.* Since the Dec 14 pause the only row sources are the CoS intake (Mon/Thu) and the Indexing Team (Mon/Thu, 3 rows a run at most). The Loop still fires 14 times a week on opus.
  2. *Stale inputs.* Enabled lanes still read files only paused lanes wrote (both KB HEARTBEAT/PREBUILD/GAPS, growth-lab LATEST, grok COPY-LOG, night-crew BACKLOG, ceo-desk LATEST, integrity-watch reports). They now age silently.
  3. *Prompt drift.* Ops, Measurement and the "daily" review fire Mon only but their prompts say daily ("yesterday"); intake and Price Truth say daily, fire Mon/Thu; Site Sweep says Tue/Fri, fires Fri; the desk prompt still names lanes that are off. The desk logs this as "prompt drift (file wins)" every run.
  4. *Push refusals.* Desk, weekly, Monday price lane and Tuesday board still cannot push (16th refusal Dec 15); the Ship Desk carries them a day late. Works, costs a day.
  5. *No independent check.* Integrity Watch (R24) was paused Dec 14; nothing now re-checks a published number against its source.
- **Mo's list, re-checked:** Cloudflare Worker secrets not verifiable from here · EPN export: none in git · nameservers on Cloudflare, site served by Vercel.
