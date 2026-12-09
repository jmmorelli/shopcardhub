#!/usr/bin/env node
// recon-math.test.mjs — the reconstitution strike (tools/lib/recon-math.mjs). Run: node tools/qa/recon-math.test.mjs
// (exit 1 on any miss). Synthetic inputs — nothing here is published.
import { reconStrike } from "../lib/recon-math.mjs";

let fail = 0;
const t = (name, got, want) => { const ok = Math.abs(got - want) < 1e-6; if (!ok) fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` — got ${got}, want ${want}`}`); };
const row = (path, price, w = 1) => ({ path, price, w });

// Old basket: A $100, B $100, C $100, divisor 3 → level 100.
const old = [row("a", 100), row("b", 100), row("c", 100)];

// 1. Every card +10% since the last mark, nobody enters or exits → level 110, divisor unchanged.
{
  const now = new Map([["a", 110], ["b", 110], ["c", 110]]);
  const next = [row("a", 110), row("b", 110), row("c", 110)];
  const s = reconStrike({ oldBasket: old, oldDivisor: 3, priceNow: now, next });
  t("pure +10% move: level carries the move", s.levelMarked, 110);
  t("pure +10% move: divisor unchanged", s.divisor, 3);
}

// 2. +10% move AND C exits, D ($50) enters → level is still 110 (the move), the divisor alone absorbs membership.
{
  const now = new Map([["a", 110], ["b", 110], ["c", 110]]);
  const next = [row("a", 110), row("b", 110), row("d", 50)];
  const s = reconStrike({ oldBasket: old, oldDivisor: 3, priceNow: now, next });
  t("move + exit/entry: level 110", s.levelMarked, 110);
  t("move + exit/entry: new value ÷ new divisor = 110 (to the cent)", Math.round(s.bvNew / s.divisor * 100) / 100, 110);
}

// 3. The OLD bug, for contrast: level taken at old prices would read 100 here and hide the +10%.
{
  const now = new Map([["a", 110], ["b", 110], ["c", 110]]);
  const next = [row("a", 110), row("b", 110), row("c", 110)];
  const s = reconStrike({ oldBasket: old, oldDivisor: 3, priceNow: now, next });
  t("regression: the strike is not the old-price level (100)", s.levelMarked === 100 ? 0 : 1, 1);
}

// 4. A carried row (no fresh read) keeps its stored price; a weight-0 row never counts.
{
  const old4 = [row("a", 100), row("b", 100), row("x", 999, 0)];
  const now = new Map([["a", 120]]);                       // b carried at $100, x excluded
  const next = [row("a", 120), row("b", 100), row("x", 999, 0)];
  const s = reconStrike({ oldBasket: old4, oldDivisor: 2, priceNow: now, next });
  t("carried + weight-0: level = (120 + 100) / 2", s.levelMarked, 110);
  t("carried + weight-0: divisor unchanged", s.divisor, 2);
}

// 5. Guards.
{
  let threw = false; try { reconStrike({ oldBasket: old, oldDivisor: 0, priceNow: new Map(), next: old }); } catch { threw = true; }
  t("divisor 0 throws", threw ? 1 : 0, 1);
}

console.log(fail ? `\n${fail} FAILED` : "\nall passed");
process.exit(fail ? 1 : 0);
