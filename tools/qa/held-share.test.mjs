// Price Truth Dec 17 2026 — CoS review Dec 14 (1): a `released` row counts toward heldShare for the one mark that carries the tag.
// Run: node tools/qa/held-share.test.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { heldShare } = createRequire(import.meta.url)("../../js/plain-read.js");
const row = (o) => ({ w: 1, price: 10, prevPrice: 10, asOf: "2026-12-14", ...o });
// Pierce-like: released at this mark, carries > half the move → re-read
const rel = row({ price: 19.99, prevPrice: 9.26, released: { at: "2026-12-14", since: "2026-12-07", first: 19.97, prior: 9.26 } });
const others = [row({ price: 12, prevPrice: 10 }), row({ price: 11, prevPrice: 10 })];
const r = heldShare([rel, ...others]);
assert.ok(r && r.n === 1 && r.held > 0.5 * r.tot, "released row at its mark counts as held");
// the next mark: tag is stale (asOf moved on) → not held
assert.equal(heldShare([{ ...rel, asOf: "2026-12-17" }, ...others]), null, "a stale release tag is not held");
// released row carrying under half the move → no re-read
assert.equal(heldShare([row({ price: 10.5, prevPrice: 10, released: { at: "2026-12-14" } }), row({ price: 20, prevPrice: 10 })]), null, "a small release does not flip the line");
console.log("held-share: 3/3 pass");
