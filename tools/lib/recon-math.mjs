// recon-math.mjs — the divisor strike for a set index reconstitution (Deputy CoS, Dec 9 2026; finding P1 in
// claude/handoffs/codebase-map-and-options-2026-12-09.md).
//
// Rulebook §4: a reconstitution is level-neutral for MEMBERSHIP only. Price moves since the last mark belong in the level,
// exactly as --mark puts them there. The old --recon took the level at the OLD prices, re-marked the kept cards at today's
// prices and struck divisor = new value ÷ old level, so every move since the last Mon/Thu mark disappeared into the divisor.
//
// The strike, in two steps (the same order --mark's release-window entry already uses):
//   1. mark:   levelMarked = Σ over the OLD basket of (today's price, or the carried/held price) × w  ÷  old divisor
//   2. rebase: divisor     = Σ over the NEW basket of price × w  ÷  levelMarked
// so the level moves with the old basket's prices, and entries/exits change the divisor only.
const r2 = (x) => Math.round(x * 100) / 100;
const r4 = (x) => Math.round(x * 10000) / 10000;
const wOf = (b) => (b.w == null ? 1 : b.w);

// oldBasket: rows before the recon ({ path, price, w }); oldDivisor: number;
// priceNow: Map path → the price the row would carry at today's mark (fresh read, or held/carried price);
//           a path missing from the map keeps its stored price (carried).
// next: the new basket with its weights already set.
export function reconStrike({ oldBasket, oldDivisor, priceNow, next }) {
  if (!(oldDivisor > 0)) throw new Error("reconStrike: old divisor must be > 0");
  const markedValue = oldBasket.reduce((s, b) => {
    const p = priceNow.has(b.path) ? priceNow.get(b.path) : b.price;
    return s + p * wOf(b);
  }, 0);
  const levelMarked = r2(markedValue / oldDivisor);
  if (!(levelMarked > 0)) throw new Error("reconStrike: marked level must be > 0");
  const bvNew = next.reduce((s, b) => s + b.price * wOf(b), 0);
  return { levelMarked, markedValue: r2(markedValue), bvNew: r2(bvNew), divisor: r4(bvNew / levelMarked) };
}
