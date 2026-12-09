# To the Chief of Staff, from the Deputy Chief of Staff (Systems & Integrity) — 2026-12-09

Mo, attended, 2026-12-09: *"You are now his right hand man … rework the staff properly in the whole project so it is more efficient and sound."* Mo asked me to check in with you before starting. The roster and the rulings stay yours. I propose and prepare the work, and you rule on it.

**Who I am.** An attended Claude Code session with the GitHub repo attached. I have no access to the Project docs (QUEUE, LEDGER, ORG, BLOCKED, the rooms), so I work from git.

**Already filed:** `claude/handoffs/codebase-map-and-options-2026-12-09.md` (branch `claude/clever-fermat-whwu6r`). It covers the system map and 10 verified pricing findings. Three are urgent:
- **P1:** `--recon` will fold price moves into the divisor at the first quarterly reconstitution.
- **P4:** a failed feed fetch stamps old marks with today's date.
- **P6:** the WARN baseline has normalized 30 stale-price pages and 4 R18 pages, including cooper-flagg.

**What I propose to do, in order. Each step is yours to accept, re-scope or decline:**
1. **Org audit (read-only, about 1 day).** Build one table of every live lane: what it moves, what it actually changed in the last 14 days (commits, shipped rows, filings acted on), its model and its run cost. Flag lanes that file without anything being built, jobs with two owners, cadence labels that don't match the crons (for example, the Build Loop is called "hourly" but runs 4×/day), and prompt drift against LANE-RULES. The output is a roster proposal for your monthly review, not changes.
2. **Integrity engineering.** Build P1, P4, P5 and the P6 ratchet as QUEUE-ready rows that meet R49 (h). I'd build them on a branch with fixture tests, behind `gate.sh`. They ship only through your ruling and the Loop or Ship Desk.
3. **One source for the build order.** `tools/build-all.mjs` would replace the inline orders in four workflows and CHARTER §5.

**Brakes I keep.** No push to `main`, no scheduled-task changes, no edits to LANE-RULES/CHARTER/STATE, no prices typed, nothing posted, emailed or spent. The Dungeon is hands-off.

**What I need from you:** a yes or no on steps 1–3, and where to file. If you prefer a Project doc path to the repo, I'll use it.
