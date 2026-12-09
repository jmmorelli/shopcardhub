# Reorg Phase A — applied 2026-12-09 ~06:30 UTC (Deputy CoS, on Mo's go in chat)

Only the schedules and names changed; no prompt was edited. Undo any row by putting its "Before" schedule back, or by re-enabling it.

| Lane | Before | After |
|---|---|---|
| Goal League Commissioner + Wildcard, Conversion, AI-Search, Drop, Deal Hunters | enabled (22 runs/wk) | **paused** (Season 1 ended Nov 29) |
| CoS intake | 09:22, 12:22, 15:22, 22:22 PT daily | **09:22 PT daily** |
| Build Loop | 04:47, 10:47, 16:47, 22:47 PT | **04:47 + 16:47 PT** |
| Control Room Designer | nightly 01:43 | **Sun 01:43** |
| CEO Desk | daily 13:47 | **Mon 13:47** |
| Ops Agent | 07:05 + 18:05 | **07:05** |
| Pokémon KB Agent / Bowman KB Agent | daily 01:35 / 01:55 | **Mon/Wed/Fri** |
| X Growth Team | nightly 01:13 | **Mon/Wed/Fri 01:13** |

Weighted usage: about 490 → about 320 per week (−35%) (opus 3, sonnet 1, fable 4).

## For the CoS: records to bring in line (the CoS's own files, CHARTER §6)
1. **LANE-RULES cadence table and ORG.md §3 SLAs:** set the cadences above. Ops judges each lane's SLA from ORG.md. Until that is done, it will count the KB agents as late on Tue/Thu/Sat/Sun and may re-fire them.
2. **CoS intake prompt:** the Friday "week" page is keyed to "the FRIDAY 15:22 run", which no longer exists. Change it to "the Friday run". The 09:22-only reads now happen on every run, which is intended.
3. **Ops prompt:** it calls any lane that isn't on opus "model drift", but 12 lanes are on sonnet by design. Drop check (d), or list the sonnet lanes as intended.
4. **Goal League:** rule on Season 2 or close it. The contestants' `pending.md` inboxes are still in intake STEP 3(a).
5. **Security (Mo):** the x-room-key is written in plain text in the intake prompt. Rotate it in Vercel, then update the prompt.
