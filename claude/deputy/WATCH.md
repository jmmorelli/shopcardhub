# Deputy CoS — systems watch

Standing check that the agent loop is doing work, not just reporting "succeeded". Runs Tue + Fri 13:23 PT in the Deputy's own Claude Code session (repo attached). Newest entry on top; keep 8 entries. The Deputy has no Projects tool: it reads git, GitHub Actions, the live site and the scheduled-task list, and it never edits another lane's prompt or schedule.

**Each run checks:** (1) every enabled Card Hub task fired on its last slot, and its duration is plausible; (2) GitHub Actions green; (3) live site 200s and `bash tools/gate.sh` on `origin/main`; (4) what reached `main` since the last entry, by lane, and whether the Build Loop shipped or starved; (5) `claude/cos/NEEDS-MO.md` items re-verified where the repo or the live site can show them. Mo gets a push only when something is broken or newly needs him.

---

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
