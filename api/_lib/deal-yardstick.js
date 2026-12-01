// Deal yardstick guard — a /deals row may print only while its mark is still today's mark (Price Truth, Dec 1 2026).
//
// Why: the deals screener was switched off on Nov 27 (E20 Deals KILLED, Build Loop Q-053) and /deals "stays live and frozen on
// its last feed" (Nov 25, marks dated Nov 23). Marks kept moving: on Dec 1 /deals printed TH26 Gengar #94 PSA 10 "$315 · 32% under
// our mark $460" while the Nov 30 ladder read put that PSA 10 at $310 (the listing sat ABOVE our mark), and FO1E Grimer #15 raw
// "$112.50 · 11% under $126.75" against a Nov 30 raw mark of $110.23. `deals.mjs --refilter` existed for slab rows only and nothing
// ran it after a mark. This check runs at serve time in api/deals.js (every consumer — /deals, js/deal-row.js, home-v2, guide
// rails — reads /api/deals), and the same function backs deals.mjs --refilter, so it heals itself after every mark.
//
// Hold, never re-price (same family as the Nov 7/9 slab holds): a row whose yardstick moved, was held, or no longer leaves the
// listing under today's mark by the screen's own margin is dropped; it is never re-labelled with a new discount.
//
// cur = { m: today's mark for that exact card and grade (number) | null, held: bool }
export const YARD_UNDER = { raw: 0.90, psa9: 0.95, psa10: 0.95, sealed: 0.95 };   // = deals.mjs UNDER (screen margin)
export const YARD_MOVE_MAX = 0.10;   // the printed mark may sit at most 10% from today's mark (the screen's own raw margin)

export function yardstickCheck(row, cur) {
  if (!row || row.kind !== "pokemon") return null;              // Bowman/sealed rows: other yardsticks, unchanged
  if (!cur || cur.held || !Number.isFinite(cur.m) || cur.m <= 0) return "Y mark held or gone";
  if (!Number.isFinite(row.total) || !Number.isFinite(row.mark) || row.mark <= 0) return "Y row unreadable";
  const under = YARD_UNDER[row.grade] || 0.95;
  if (row.total > cur.m * under) return "Y not under today's mark";
  if (Math.abs(row.mark / cur.m - 1) > YARD_MOVE_MAX) return "Y printed mark moved since";
  return null;
}

// today's mark for a row from the card file (raw) or the ladder file (graded); holds count as held
export function currentMark(row, cardsDoc, ladderDoc) {
  const c = cardsDoc && (cardsDoc.cards || []).find((x) => x && x.id === row.cardId);
  if (!c) return null;
  if (row.grade === "raw") return { m: c.raw, held: !!(c.ptHold || c.screened || c.reread) };
  const g = ladderDoc && ladderDoc.cards && ladderDoc.cards[String(c.key ?? c.num)];
  const x = g && g[row.grade];
  return x ? { m: x.m, held: !!x.held } : null;
}

// Serve-time filter: loads each ticker's two files once (loader(tk) → { cards, ladder }), fails closed per ticker.
export async function filterRows(rows, loader) {
  const tks = [...new Set(rows.filter((r) => r && r.kind === "pokemon" && r.tk).map((r) => String(r.tk).toLowerCase()))];
  const docs = new Map();
  await Promise.all(tks.map(async (tk) => { try { docs.set(tk, await loader(tk)); } catch (e) { docs.set(tk, null); } }));
  const dropped = {};
  let failed = 0;
  const kept = rows.filter((r) => {
    if (!r || r.kind !== "pokemon") return true;
    const d = docs.get(String(r.tk).toLowerCase());
    if (!d) { failed++; dropped["Y files unreadable"] = (dropped["Y files unreadable"] || 0) + 1; return false; }
    const why = yardstickCheck(r, currentMark(r, d.cards, d.ladder));
    if (why) dropped[why] = (dropped[why] || 0) + 1;
    return !why;
  });
  return { rows: kept, dropped, failed };
}
