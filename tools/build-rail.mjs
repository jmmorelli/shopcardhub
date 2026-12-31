#!/usr/bin/env node
// build-rail.mjs — the terminal's left rail, generated (Terminal step 2, Sep 11 2026).
//
// Reads data/rail.json (sections, order, labels) + data/nav.json (the Guides groups) and rewrites
// the region between <!-- RAIL:START --> and <!-- RAIL:END --> on every page that carries the
// markers (today: index.html). Idempotent — re-run after editing either JSON file.
// Every href is a site path that exists in nav.json or one of / /watchlist /indices /auctions
// (hash fragments allowed) — tools/audit-terminal.mjs rail-single-source enforces it.
// Portfolios rows are filled client-side by js/home.js from the Vault mirror (read-only);
// the build leaves them as "—" so the page is honest with JS off.
//
// Usage:  node tools/build-rail.mjs          node tools/build-rail.mjs --dry

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DRY = process.argv.includes("--dry");
const read = (f) => fs.readFileSync(path.join(REPO, f), "utf8");
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Cupertino run 19 (DESIGN-SYSTEM "Labels"): the rail prints the nav's words the way build-nav.js shows them: no emoji
// (⚾ ⭐ …) and a trailing "→" becomes " ›" on a no-break space. data/nav.json and data/rail.json keep their words.
const lbl = (s) => String(s == null ? "" : s).replace(/\p{Extended_Pictographic}\uFE0F?/gu, "").replace(/\s*→\s*$/, "\u00a0›").replace(/[ \t]+/g, " ").trim();

const rail = JSON.parse(read("data/rail.json"));
const nav = JSON.parse(read("data/nav.json"));
// pills from the data files (Terminal step 4): board = the tracked 1st Bowman Chrome autos, indices = every ticker in indices.json
let boardN = null, indicesN = null;
try { const wl = JSON.parse(read("data/watchlist.json")); boardN = (wl.cards || []).filter((c) => c && c.source === "ebay" && c.cardType === "chrome-auto" && !c.boardHide).length; } catch {}
try { const idx = JSON.parse(read("data/indices.json")); indicesN = Object.keys(idx).filter((k) => k !== "_comment" && k !== "updated" && idx[k] && typeof idx[k] === "object" && idx[k].board !== false && idx[k].status === "live").length; } catch {}   // board:false = a pre shell kept off the board (DLR26, Oct 4 2026); live only (Cupertino run 19, IW-2 b): a "pre" shell (BF26) has no page row yet, so the pill says what /indices and home's "All N sets" say
// record (CoS, Oct 2 2026 — outside brief: the scorecard is the trust signal, put it in the rail): "R–W" once any
// 6/12-month thesis leg is graded; until then the first due date, so the pill never claims a grade that does not exist.
let recordPill = null;
try {
  const calls = (JSON.parse(read("data/calls.json")).calls || []).filter((c) => c && c.type === "verdict");
  let r = 0, w = 0; const due = [];
  for (const c of calls) for (const t of c.thesis || []) { if (t.grade === "right") r++; else if (t.grade === "wrong") w++; else if (!t.grade && t.due) due.push(t.due); }
  if (r + w) recordPill = `${r}–${w}`;
  else if (due.length) { const d = due.sort()[0]; const [, m, dd] = d.split("-"); recordPill = "due " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m - 1] + " " + +dd; }
} catch {}
const PILLS = { board: boardN == null ? null : String(boardN), indices: indicesN == null ? null : String(indicesN), record: recordPill };
const allowed = new Set(["/", "/watchlist", "/indices", "/auctions"]);
for (const m of JSON.stringify(nav).matchAll(/"href"\s*:\s*"([^"]+)"/g)) allowed.add(m[1].split("#")[0]);
const check = (h) => { const p = h.split("#")[0].split("?")[0].replace(/\/$/, "") || "/"; if (!p.startsWith("/") || !allowed.has(p)) throw new Error(`rail href ${h} is not a nav.json path`); return h; };

const item = (href, label, ico, pill, extra) => `      <a class="rl${extra ? " " + extra : ""}" href="${esc(check(href))}"${/\bsc\b/.test(extra || "") ? ` data-screen="${esc(href.split("screen=")[1] || "")}"` : ""}><span class="ico">${esc(ico || "")}</span><span class="lbl">${esc(lbl(label))}</span>${pill ? `<span class="pill">${esc(pill)}</span>` : ""}</a>`;

const navRows = rail.nav.map((n) => item(n.href, n.label, n.ico, n.pill in PILLS ? PILLS[n.pill] : n.pill));
const cats = nav.categories.filter((c) => rail.guides.guideCategories.includes(c.label));
const guides = cats.map((c, i) => `      <details class="rl-grp"${i === 0 ? "" : ""}>
        <summary class="rl"><span class="ico">▸</span><span class="lbl">${esc(lbl(c.label))}</span><span class="pill">${c.groups.reduce((n, g) => n + g.links.filter((l) => !l.allLink).length, 0)}</span></summary>
${c.groups.map((g) => `        <div class="rl-glabel">${esc(lbl(g.label))}</div>\n` + g.links.filter((l) => !l.allLink).map((l) => `        <a class="rl sub" href="${esc(check(l.href))}"><span class="lbl">${esc(lbl(l.label))}</span></a>`).join("\n")).join("\n")}
        <a class="rl sub all" href="${esc(check(c.href))}"><span class="lbl">All ${esc(lbl(c.label))}\u00a0›</span></a>
      </details>`);
const pfCfg = { rows: rail.portfolios.rows, vaultHref: check(rail.portfolios.vaultHref), empty: rail.portfolios.empty };
const pfRows = rail.portfolios.rows.map((r) => `      <a class="rl pf" href="${esc(pfCfg.vaultHref)}" data-status="${esc(r.status)}"><span class="ico">${esc(r.ico)}</span><span class="lbl">${esc(r.label)}</span><span class="pill">—</span></a>`).join("\n") +
  `\n      <a class="rl pf-empty" href="${esc(pfCfg.vaultHref)}"><span class="ico">→</span><span class="lbl">${esc(lbl(rail.portfolios.empty))}</span></a>`;
// Saved screens fold into a disclosure like the Guides groups (Cupertino run 19): five rows that only answer on / sit
// closed under one row; the inline script below opens it when the page is showing a screen (/#screen=…).
// Dec 30 2026 (hobby-first ruling, cut list E): both sections are optional. rail.json without "screens" prints no Saved
// screens block; portfolios.onlyWhenSaved prints the portfolio block hidden, and the inline script shows it only when
// this browser's Vault mirror holds at least one real (non-demo) card.
const scrRows = (rail.screens && rail.screens.rows) || [];
const screens = scrRows.map((s) => item(`/#screen=${s.id}`, s.label, "⌁", null, "sub sc"));
const pfHidden = !!rail.portfolios.onlyWhenSaved;

const block = `<!-- RAIL:START -->
<aside class="rail" id="rail" aria-label="Terminal rail">
  <nav class="rl-sec" aria-label="Terminal">
${navRows.join("\n")}
  </nav>
  <div class="rl-sec rl-guides">
    <h4>${esc(rail.guides.label)} <a href="${esc(check(rail.guides.allHref))}">All\u00a0›</a></h4>
    <a class="rl rl-guides-chip" href="${esc(check(rail.guides.allHref))}"><span class="ico">✎</span><span class="lbl">${esc(rail.guides.label)}</span></a>
${guides.join("\n")}
  </div>
  <div class="rl-sec rl-pf"${pfHidden ? " hidden" : ""}>
    <h4>${esc(rail.portfolios.label)} <a href="${esc(pfCfg.vaultHref)}">Open\u00a0›</a></h4>
    <div data-rail="portfolios" data-cfg="${esc(JSON.stringify(pfCfg))}">
${pfRows}
    </div>
  </div>
${scrRows.length ? `  <div class="rl-sec rl-screens">
    <details class="rl-grp" id="rl-screens">
      <summary class="rl"><span class="ico">▸</span><span class="lbl">${esc(lbl(rail.screens.label))}</span><span class="pill">${scrRows.length}</span></summary>
${screens.map((r) => "  " + r).join("\n")}
    </details>
  </div>
` : ""}  <div class="rail-foot">${esc(rail.foot)}</div>
</aside>
<script>
/* rail: mark the row for THIS page (the block is byte-identical on every page, so the active state is read from the URL) */
(function () {
  var here = location.pathname; if (here.slice(-5) === ".html") here = here.slice(0, -5); if (here.length > 1 && here.slice(-1) === "/") here = here.slice(0, -1); if (here === "/index") here = "/";
  var rows = document.querySelectorAll('#rail .rl-sec a.rl');
  for (var i = 0; i < rows.length; i++) {
    var h = rows[i].getAttribute("href") || ""; if (h.indexOf("#") > 0 || h.charAt(0) === "#") continue;
    var p = h; if (p.length > 1 && p.slice(-1) === "/") p = p.slice(0, -1);
    if (p === here) rows[i].classList.add("on");
  }
  if (/screen=/.test(location.hash || "")) { var sd = document.getElementById("rl-screens"); if (sd) sd.open = true; }
  /* the portfolio block ships hidden: show it only when this browser has saved cards (read-only look at the Vault mirror); always shown on /watchlist, where it is the menu of that page */
  try { var pfs = document.querySelector("#rail .rl-pf[hidden]"); if (pfs) { var st = JSON.parse(localStorage.getItem("sch_vault_v1") || "null"); if (here === "/watchlist" || (st && !st.demo && st.cards && st.cards.length)) pfs.hidden = false; } } catch (e) {}
  /* the phone chip row scrolls sideways: bring this page's chip into view (inside the row only, so nothing on the page moves) */
  var rl = document.getElementById("rail"), on = rl && rl.querySelector(".rl.on");
  if (on && rl.scrollWidth > rl.clientWidth && getComputedStyle(rl).display === "flex") { var pv = on.previousElementSibling && on.previousElementSibling.offsetWidth ? on.previousElementSibling : on, x = pv.offsetLeft - rl.offsetLeft - 16; if (on.offsetLeft - rl.offsetLeft + on.offsetWidth > rl.clientWidth - 16 && x > 0) rl.scrollLeft = x; }
})();
</script>
<!-- RAIL:END -->`;

let n = 0;
for (const f of fs.readdirSync(REPO).filter((x) => x.endsWith(".html"))) {
  const html = read(f);
  if (!/<!-- RAIL:START -->[\s\S]*?<!-- RAIL:END -->/.test(html)) continue;
  const out = html.replace(/<!-- RAIL:START -->[\s\S]*?<!-- RAIL:END -->/, block);
  if (!DRY && out !== html) fs.writeFileSync(path.join(REPO, f), out);
  n++;
  console.log(`${f}: rail ${DRY ? "would be " : ""}${out === html ? "unchanged" : "rewritten"} (${rail.nav.length} nav · ${cats.length} guide groups · ${scrRows.length} screens)`);
}
if (!n) console.log("no page carries <!-- RAIL:START --> … <!-- RAIL:END --> yet — add the markers to index.html first");
