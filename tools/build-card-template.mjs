#!/usr/bin/env node
// build-card-template.mjs — writes /card.html, the one card page every Pokémon index card opens (/card?id=bs99-4).
// Sep 30 2026, Mo: "search individual cards … pulls up the card page (in an index already) that gives them all the
// options … show the difference in price between raw, 9, and 10 … promo TAG graded as its own link".
// The page is a shell: js/card-page.js renders it from data/cards/<tk>.json (+ g-<tk>.json for graded marks).
// Shell pieces (head CSS, GA, nav, footer) are borrowed from how-prices-work.html like tools/build-card-pages.mjs.
// noindex for now: ~1,860 client-rendered variants of one URL are not a search surface. Static, indexable pages for the
// highest-demand cards are the follow-up if the page earns its clicks (decision for the CoS weekly, not this tool).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sitemapText, CARDS_IN_SEARCH } from "./lib/sitemap-files.mjs"; // IX-1: sitemap.xml + sitemap-cards.xml
import { ebaySearchUrl, SACAT_TCG } from "./lib/epn.mjs";
import { rawNot, RAW_EXTRA } from "./lib/card-files.mjs";
import { cardLocalNav, stubRawLink, cardCrumbHtml } from "./lib/local-nav.mjs";   // run 9: the sticky local nav on static card pages; run 11: the crumb
import { compactNav } from "./lib/nav-compact.mjs";   // Q-098: static card pages carry the compact menu (same block build-nav.js writes)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DRY = process.argv.includes("--dry");
const SHELL = fs.readFileSync(path.join(ROOT, "how-prices-work.html"), "utf8");
const pageCss = (SHELL.match(/<style>([\s\S]*?)<\/style>/) || [])[1];
const gtag = (SHELL.match(/(<!-- Google Analytics[\s\S]*?<\/script>)/) || [])[1];
const nav = (SHELL.match(/(<!-- NAV:START -->[\s\S]*?<!-- NAV:END -->)/) || [])[1];
const footer = (SHELL.match(/(<footer>[\s\S]*?<\/footer>)/) || [])[1];
if (!pageCss || !gtag || !nav || !footer) throw new Error("shell pieces not found in how-prices-work.html");
const navCard = compactNav(nav);

const CSS = `
.cdp{max-width:1100px;margin:0 auto;padding:22px 20px 40px;--ac:var(--accent,#00ccf5);min-height:100vh}
.cdp.cdp-done{min-height:0}
.cdp-crumbs{font-family:var(--fm);font-size:11px;letter-spacing:1px;text-transform:uppercase;color:var(--text-dim);margin-bottom:16px}
.cdp-crumbs a{color:var(--text-dim)} .cdp-crumbs a:hover{color:var(--ac)} .cdp-crumbs span{margin:0 6px;opacity:.6}
.cdp-photo .sch-cimg{width:200px!important;height:280px!important}
.cdp h1{font-family:var(--fd);font-size:clamp(28px,4.2vw,46px);font-weight:900;text-transform:uppercase;color:var(--text-head);margin:0 0 6px;line-height:1}
.cdp-set{font-family:var(--fm);font-size:12px;color:var(--text-dim);margin:0 0 14px}
.cdp-set a{color:var(--ac)}
.cdp-chart{margin:14px 0 0;padding:14px;box-sizing:border-box;border:1px solid var(--border,rgba(255,255,255,.08));background:var(--bg2,#0c1017)}
.cdp-chart .h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.cdp-chart .h b{font-family:var(--fd);font-size:18px;font-weight:900;text-transform:uppercase;color:var(--text-head)}
.cdp-chart .rg{display:inline-flex;gap:4px}
.cdp-chart .rg button{font-family:var(--fm);font-size:11px;letter-spacing:1px;min-height:40px;min-width:44px;padding:4px 10px;border:1px solid var(--border2,rgba(255,255,255,.14));background:transparent;color:var(--text);border-radius:2px;cursor:pointer}
.cdp-chart .rg button[aria-pressed="true"]{border-color:var(--ac);color:var(--ac)}
.cdp-chart .leg{display:flex;flex-wrap:wrap;gap:6px 16px;font-family:var(--fm);font-size:11px;color:var(--text-dim);margin-bottom:6px}
.cdp-chart .leg i{display:inline-block;width:12px;height:3px;margin-right:6px;vertical-align:middle}
.cdp-chart .leg b{color:var(--text-head)} .cdp-chart .leg em{font-style:normal} .cdp-chart .leg .up{color:var(--green,#00e07a)} .cdp-chart .leg .dn{color:var(--red,#ff2e55)}
.cdp-chart svg{display:block;max-width:100%}
.cdp-chart .src{font-family:var(--fm);font-size:11px;color:var(--text-dim);margin-top:6px;line-height:1.5} .cdp-chart .src a{color:var(--ac)}
.cdp-stat{font-family:var(--fm);font-size:11px;color:var(--text-dim);margin-top:10px;line-height:1.6}
.cdp-stat b{color:var(--text-head)}
.cdp-buy{margin:18px 0 0;padding:16px;border:1px solid var(--border,rgba(255,255,255,.08));border-left:3px solid var(--ac);background:var(--bg2,#0c1017)}
.cdp-buy .h{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:12px}
.cdp-buy .h b{font-family:var(--fd);font-size:20px;font-weight:900;text-transform:uppercase;color:var(--text-head)}
.cdp-btns a{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:56px;padding:8px;border-radius:2px;text-decoration:none;font-family:var(--fd);font-weight:800;font-size:16px;letter-spacing:1px;text-transform:uppercase;background:var(--gold,#f5c800);color:#000}
.cdp-btns a small{font-family:var(--fm);font-weight:400;font-size:11px;letter-spacing:.5px;text-transform:none;margin-top:2px;opacity:.75}

.cdp-btns a:hover{filter:brightness(1.08)}
.cdp-btns .tcg-slot{display:block;min-height:56px}
.cdp-shop-wait{min-height:124px;box-sizing:border-box;margin:0 0 12px}
@media(max-width:560px){.cdp-shop-wait{min-height:265px}}
.cdp-buy .f{font-family:var(--fm);font-size:11px;color:var(--text-dim);margin-top:10px;line-height:1.6}
.cdp-buy .f a{color:var(--ac)}
.cdp-more{margin-top:26px}
.cdp-more h2{font-family:var(--fd);font-size:20px;font-weight:900;text-transform:uppercase;color:var(--text-head);margin:0 0 10px}
.cdp-more .g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.cdp-more a{display:block;padding:10px 12px;border:1px solid var(--border,rgba(255,255,255,.08));background:var(--bg2,#0c1017);text-decoration:none;color:var(--text);font-family:var(--fm);font-size:11px;line-height:1.4}
.cdp-more a b{display:block;font-family:var(--fb);font-size:13px;color:var(--text-head)} .cdp-more a:hover{border-color:var(--ac)}
.cdp-sibw{max-width:1100px;margin:0 auto;padding:0 20px 40px}.cdp-sib{margin-top:0}.cdp-sib a b{margin-bottom:2px}.cdp-sib a i.r{font-style:normal}.cdp-sib p{margin:12px 0 0}.cdp-sib a.ix{display:inline-flex;align-items:center;min-height:44px;padding:0;border:0;background:none;color:var(--ac);font-size:12px}
.cdp-method{font-size:11px;line-height:1.7;color:var(--text-dim);margin-top:24px;max-width:820px}
.cdp-method b{color:var(--text)}
.cdp-miss{padding:40px 0;font-family:var(--fm);color:var(--text-dim)}
.cdp-scmp{margin:14px 0}.cdp-scmp h2{font-family:var(--fd);font-size:18px;font-weight:900;text-transform:uppercase;color:var(--text-head);margin:0 0 6px}.cdp-scmp ul{list-style:none;margin:0;padding:0;font-size:12px;line-height:1.7}.cdp-scmp li b{color:var(--text-head)}.cdp-scmp p{font-size:11px;margin:6px 0 0}
/* Night Crew Oct 1: the chart box is drawn at its final height while its data loads (B19, no shift) */
/* v2 card page (PIVOT P0-A, Night Crew Oct 21): quote header + one eBay button + tabs */
.cdp-top{display:grid;grid-template-columns:200px minmax(0,1fr);grid-template-areas:"photo info" "photo q";column-gap:28px;row-gap:0;align-items:start;align-content:start}
.cdp-photo{grid-area:photo}.cdp-info{grid-area:info;min-width:0}.cdp-q{grid-area:q;min-width:0}
.cdp-set a{color:var(--ac)}
.cdp-gr{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;border:1px solid var(--border2,rgba(255,255,255,.14));border-radius:3px;overflow:hidden;max-width:560px}
.cdp-gr button{min-height:48px;padding:6px 4px;border:0;border-right:1px solid var(--border2,rgba(255,255,255,.14));background:transparent;color:var(--text-head);font-family:var(--fd);font-weight:700;font-size:14px;letter-spacing:1px;text-transform:uppercase;cursor:pointer;line-height:1.1;transition:background .15s,color .15s}
.cdp-gr button:last-child{border-right:0}
.cdp-gr button:hover:not([aria-selected="true"]),.cdp-tabs button:hover:not([aria-selected="true"]){background:rgba(255,255,255,.04);color:var(--text-head)}
.cdp-gr button small{display:block;font-family:var(--fm);font-weight:400;font-size:11px;letter-spacing:0;text-transform:none;color:var(--text-dim);margin-top:2px}
.cdp-gr button[aria-selected="true"]{background:var(--ac);color:#000}.cdp-gr button[aria-selected="true"] small{color:#000;opacity:.8}
.cdp-gr button:focus-visible,.cdp-tabs button:focus-visible{outline:2px solid var(--ac);outline-offset:-2px}
.cdp-big{font-family:var(--fm);font-weight:700;font-size:40px;line-height:1.1;color:var(--text-head);margin:14px 0 2px;font-variant-numeric:tabular-nums;min-height:44px}
.cdp-big.na{font-family:var(--fd);font-size:22px;text-transform:uppercase;letter-spacing:1px;color:var(--text-dim);padding-top:10px;min-height:34px}
.cdp-basis{font-family:var(--fm);font-size:12px;line-height:1.5;color:var(--text-dim);min-height:36px;max-width:560px}
.cdp-spread{font-family:var(--fm);font-size:12px;color:var(--text);margin-top:6px}.cdp-spread b{color:var(--text-head)}.cdp-spread a{color:var(--ac)}
.cdp-cta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:14px;max-width:560px}
.cdp-ebay{flex:1 1 100%;display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:3px;text-decoration:none;font-family:var(--fd);font-weight:800;font-size:17px;letter-spacing:1px;text-transform:uppercase;background:var(--gold,#f5c800);color:#000}
.cdp-ebay:hover{filter:brightness(1.08)}
.cdp-auc{font-family:var(--fm);font-size:12px;color:var(--ac);min-height:40px;display:inline-flex;align-items:center}
.cdp-cta .sch-track-card{font-family:var(--fd);font-weight:700;font-size:13px;letter-spacing:1px;text-transform:uppercase;min-height:40px;padding:8px 16px;border:1px solid var(--border2,rgba(255,255,255,.14));background:transparent;color:var(--text-head);border-radius:2px;cursor:pointer;margin-left:auto}
.cdp-tabs{display:flex;gap:4px;margin:26px 0 0;border-bottom:1px solid var(--border2,rgba(255,255,255,.14))}
.cdp-tabs button{min-height:44px;padding:8px 14px;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;color:var(--text-dim);font-family:var(--fd);font-weight:700;font-size:15px;letter-spacing:1px;text-transform:uppercase;cursor:pointer}
.cdp-tabs button[aria-selected="true"]{color:var(--text-head);border-bottom-color:var(--ac)}
.cdp-panel{padding-top:14px}
.cdp-panel .cdp-chart{margin-top:0}
.cdp-chart.cdp-wait{min-height:331px}
.cdp-chart .leg i.ma{background:none;border-top:2px dashed #a9bccf;height:0}
.cdp-none{font-family:var(--fm);font-size:12px;color:var(--text-dim);padding:10px 0}
.cdp-sales{width:100%;border-collapse:collapse;font-family:var(--fm);font-size:12px}
.cdp-sales th,.cdp-sales td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--border,rgba(255,255,255,.08));vertical-align:top}
.cdp-sales thead th{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:var(--text-dim);font-weight:400}
.cdp-sales tbody th{color:var(--text-head);white-space:nowrap}.cdp-sales td:nth-child(2){color:var(--text-head);white-space:nowrap}.cdp-sales td:last-child{color:var(--text-dim)}
.cdp-note{font-family:var(--fm);font-size:11px;color:var(--text-dim);line-height:1.6;margin-top:10px}
.cdp-kv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 24px;margin:0}
.cdp-kv dt{font-family:var(--fm);font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--text-dim)}
.cdp-kv dd{margin:2px 0 0}.cdp-kv dd b{font-family:var(--fm);font-size:18px;color:var(--text-head)}.cdp-kv dd em{font-style:normal;font-family:var(--fm);font-size:12px;color:var(--ac);margin-left:6px}
.cdp-kv dd small{display:block;font-family:var(--fm);font-size:11px;color:var(--text-dim);line-height:1.5;margin-top:3px}
.cdp-p62{margin-top:20px;padding:14px 16px;border:1px solid var(--border,rgba(255,255,255,.08));border-left:3px solid var(--ac);background:var(--bg2,#0c1017)}
.cdp-p62 h3{font-family:var(--fd);font-size:18px;font-weight:900;text-transform:uppercase;color:var(--text-head);margin:0 0 6px}
.cdp-p62 .hl{font-size:15px;color:var(--text-head);margin:0 0 10px;line-height:1.4}
.cdp-p62 ul{margin:0;padding-left:18px;font-family:var(--fm);font-size:12px;line-height:1.7;color:var(--text)}.cdp-p62 ul b{color:var(--text-head)}
.cdp-p62 .as{font-family:var(--fm);font-size:11px;line-height:1.6;color:var(--text-dim);margin:10px 0 0}
.cdp-ix .go{display:inline-flex;align-items:center;min-height:44px;padding:6px 14px;border:1px solid var(--ac);color:var(--ac);text-decoration:none;font-family:var(--fm);font-size:12px;letter-spacing:1px;text-transform:uppercase;border-radius:2px}
.cdp-ix p{font-family:var(--fm);font-size:12px;color:var(--text-dim);margin:10px 0 0}
.cdp-btns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;max-width:560px}
.cdp-btns:empty{display:none}
@media (prefers-reduced-motion:reduce){.cdp-gr button{transition:none}}
@media(max-width:760px){.cdp-top{grid-template-columns:96px minmax(0,1fr);grid-template-areas:"photo info" "q q";column-gap:14px;row-gap:14px}.cdp-photo .sch-cimg{width:96px!important;height:134px!important}
.cdp-chart.cdp-wait{min-height:299px}.cdp-more .g{grid-template-columns:repeat(2,minmax(0,1fr))}.cdp-big{font-size:36px}.cdp-tabs button{padding:8px 10px;font-size:14px}.cdp-kv{grid-template-columns:1fr}.cdp-btns{grid-template-columns:1fr}}
`;

const DEFAULT_LOAD = `  ${cardCrumbHtml(null, "Card")}
  <div class="cdp-miss" id="cdp-load">Loading card… <a href="${ebaySearchUrl({ q: "pokemon card", customid: "card-page", sacat: SACAT_TCG })}" target="_blank" rel="sponsored nofollow noopener">Pokémon singles on eBay →</a></div>
`;
const page = (o) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="view-transition" content="same-origin">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <title>${o.title}</title>
  <meta name="description" content="${o.desc}">
  <meta name="robots" content="${o.robots}">
  <link rel="canonical" href="https://www.shopcardhub.com${o.path}">${o.ld ? `
  <script type="application/ld+json">${JSON.stringify(o.ld).replace(/</g, "\\u003c")}</script>` : ""}
  <meta property="og:type" content="website">
  <meta property="og:title" content="${o.ogTitle}">${o.path !== "/card" ? `
  <meta property="og:url" content="https://www.shopcardhub.com${o.path}">` : ""}
  <meta property="og:site_name" content="ShopCardHub">
  <meta property="og:image" content="https://www.shopcardhub.com/og/pokemon.png?v=20261028">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="https://www.shopcardhub.com/og/pokemon.png?v=20261028">
  <meta name="twitter:site" content="@shopcardhub">
  <style>${pageCss}</style>
  <style>${CSS}</style>
  ${gtag}
  <link rel="stylesheet" href="/css/site-fixes.css">${o.id ? `
  <link rel="expect" href="#cdp-load" blocking="render">` : ""}
</head>
<body>

${o.id ? navCard : nav}${o.lnav ? "\n" + o.lnav : ""}

<main class="cdp" id="cdp" aria-live="polite"${o.id ? ` data-card-id="${o.id}"` : ""}>
${o.load || DEFAULT_LOAD}  <noscript><p class="cdp-miss"><a href="/indices">Set indices</a></p></noscript>
</main>
${o.guide ? `<p class="cdp-guide" style="max-width:1100px;margin:0 auto;padding:0 20px;font-family:var(--fm);font-size:13px">${o.guide}</p>\n` : ""}${o.sib ? `<div class="cdp-sibw">${o.sib}</div>\n` : ""}
${footer}

<script src="/js/grade-links.js?v=2" defer></script>
<script src="/js/card-page.js?v=13" defer></script>
<script src="/js/shop-spread.js?v=9" defer></script>
<script src="/js/card-img.js?v=4" defer></script>
<script src="/js/vault-track.js?v=6" defer></script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, "card.html"), page({
  title: "Card Price — Raw vs PSA 9 vs PSA 10 vs TAG | ShopCardHub",
  desc: "One Pokémon card, every grade: the raw sold mark from its set index beside dated PSA 9, PSA 10 and TAG 10 sales, the grading premium, and eBay links for each grade (Buy It Now or auctions).",
  robots: "noindex,follow", path: "/card", ogTitle: "Card Price Ladder — Raw vs PSA 9 vs PSA 10 vs TAG",
}));
console.log("wrote card.html");

// ---------- P0-A static card pages (PIVOT Oct 19; Night Crew Fri Oct 23) ----------
// One static /card-<slug> page per basket card of the tickers in STATIC_TICKERS, on the same v2 template: the page carries
// its id on <main data-card-id>, js/card-page.js renders it exactly like /card?id=. The build bakes what a crawler (and a
// visitor before JS runs) needs: crumbs, H1, set + number, and the same raw figure + basis line the page shows.
// Indexability gate (PIVOT §2 + desk floor, CoS review Oct 23): index,follow only when the card has >= 20 clean raw sales in
// 90 days AND a raw mark >= $25. Sales count: data/feed/sold-marks.json n90 (chase tickers); for sector tickers the card
// file's own count (wn, else n30) over its window (win / the file's window, <= 90 d) — a lower bound on the 90-day count,
// so a card is never let in on a guess. Sitemap entries are P0-D's (Traffic), not this tool's.
// Mon Oct 26 (Night Crew): every live ticker with a card file. A static page is written for a card that passes the gate, and
// for any card whose static page already exists (no URL goes dead; it turns noindex if it falls under the gate). Cards
// under the gate stay on /card?id= — a noindex copy of the same page adds nothing (3,830 basket cards × ~110 KB).
// The id → URL map for links and search is written by tools/build-nav.js (js/card-pages.json) from the files on disk.
// Slug rule (keep in step with build-nav.js / js/card-page.js): <card name>-<number>-<set path minus "pokemon-">.
const GATE_N90 = 20, GATE_RAW = 25;
const SITEMAP = new Set([...sitemapText(ROOT).matchAll(/<loc>https:\/\/www\.shopcardhub\.com(\/[^<]*)<\/loc>/g)].map((m) => m[1]));
// --tickers=pris25,ah26 limits the run (the deploy's scope-cut lever if the full set is ever too big to ship).
const ONLY = ((process.argv.find((a) => a.startsWith("--tickers=")) || "").split("=")[1] || "").split(",").filter(Boolean);
// --keep-robots (Night Crew Nov 9 2026; CoS ruling Nov 6, BLOCKED "Price Truth rulings" (4), BET-20261029-1 freeze): re-bake
// only the static pages already on disk, each keeping the robots value it carries now; write no new page. This is the
// path that puts the -mcdonald words (P61) and the current raw marks on the existing pages without flipping a URL's
// index state or adding a URL while the Nov 12 freeze holds. Without the flag the gate decides robots, as before.
const KEEP_ROBOTS = process.argv.includes("--keep-robots");
const robotsOnDisk = (f) => { try { const m = /<meta name="robots" content="([^"]+)"/.exec(fs.readFileSync(f, "utf8")); return m ? m[1] : null; } catch { return null; } };
const STATIC_TICKERS = fs.readdirSync(path.join(ROOT, "data/cards")).filter((f) => /^[a-z0-9]+\.json$/.test(f) && f !== "card-search.json").map((f) => f.replace(/\.json$/, "")).filter((t) => !ONLY.length || ONLY.includes(t)).sort();
// WOTC edition words for the baked raw link (same rule as rawQ() in js/grade-links.js): 1st Edition index → graded words out;
// Shadowless → also -1st; Unlimited → also -1st -shadowless.
const edNot = (d) => !d.wotc ? "" : d.ed === "1st" ? "" : d.ed === "shadowless" ? " -1st" : " -1st -shadowless";
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const md = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? `${MON[+m[2] - 1]} ${+m[3]}, ${m[1]}` : ""; };
const money = (n) => n == null ? "" : "$" + Number(n).toLocaleString("en-US", n >= 100 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Q-098 (Build Loop, Dec 1 2026; Indexing Team IX-2, CoS LEDGER O-140): the stub says what only this card has. The graded
// ladder is baked from data/cards/g-<tk>.json by the rule js/card-page.js prints it (a median of >= 3 dated sales, not held,
// read no more than 21 days ago), with n, window and read date; a grade without one is left out (a card with no extra fact
// gets a shorter page). The rank line is the card's place by weight among its index's marked cards (c.rank, generated).
const TODAY = new Date().toISOString().slice(0, 10);
const gFiles = new Map();
const gOf = (tk) => { if (!gFiles.has(tk)) { let g = null; try { g = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cards", `g-${tk}.json`), "utf8")); } catch {} gFiles.set(tk, g); } return gFiles.get(tk); };
// Q-213 (Build Loop, Dec 18 2026; Indexing handoff Dec 17 IX-21): the served HTML carries the "Raw, PSA or TAG?" compare the
// title and meta description promise, built at regen time by the rules js/card-page.js render() uses (same strings: value,
// multiple of raw, the Grades tab's "Median of n dated sales, d days · read <date>", words where there is no dated mark), plus the chart's one-line raw summary
// from h-<tk>.json. No eBay link (the eBay count stays the stub's one), no figure typed: every number is a data/cards value.
// js/card-page.js replaces #cdp-load on render. No </div> inside: stubRawLink() reads #cdp-load up to its first </div>.
const hFiles = new Map();
const hOf = (tk) => { if (!hFiles.has(tk)) { let h = null; try { h = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cards", `h-${tk}.json`), "utf8")); } catch {} hFiles.set(tk, h); } return hFiles.get(tk); };
const mdShort = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? `${MON[+m[2] - 1]} ${+m[3]}` : ""; };
function cmpHtml(tk, d, c) {
  const gd = gOf(tk), g = gd && gd.cards ? (gd.cards[c.key || c.num] || null) : null;
  const raw = c.ptHold ? null : c.raw, scr = c.screened && c.why === "screen", chase = d.kind === "chase";
  const gRead = (g && g.asOf) || (gd && gd.day) || null;
  const gOld = !!gRead && (Date.parse(TODAY) - Date.parse(String(gRead).slice(0, 10))) / 864e5 > 21;
  const G = [{ k: "raw", lbl: "Raw", m: scr ? null : raw }];
  for (const [k, lbl] of [["psa9", "PSA 9"], ["psa10", "PSA 10"], ["tag10", "TAG 10"]]) {
    const x = g ? g[k] : null, e = { k, lbl, m: null, one: null, n: x && x.n, days: x && x.basis === "30d" ? 30 : 90, x };
    if (x && !x.held && gOld && (x.m != null || x.last)) e.reread = true;
    else if (x && x.m && x.n >= 3) e.m = x.m;
    else if (x && x.last) e.one = x.last;
    G.push(e);
  }
  const li = G.map((e) => {
    let v, cap = "";
    if (e.m != null) { v = money(e.m); cap = e.k === "raw" ? (chase ? "PriceCharting’s ungraded value" + (c.rawAsOf ? ", read " + mdShort(c.rawAsOf) : "") : `Median of ${c.wn != null ? c.wn : c.n30} raw sales, ${c.win || d.window || 30} days`) : `Median of ${e.n} dated sales, ${e.days} days · read ${mdShort(gRead)}`; }
    else if (e.one) { v = money(e.one.p); cap = "1 sale, " + md(e.one.d); }
    else v = e.k === "raw" ? (c.ptHold ? "Being re-read" : scr ? "Not priced" : c.nv ? "No verified sale yet" : "Too few sales") : e.reread || (e.x && e.x.held && /^(d-stale|v-)/.test(e.x.held.why)) ? "Being re-read" : e.x && e.x.held ? "No verified sale" : !g ? "Not read yet" : "No recent sale";
    const r = e.k !== "raw" && e.m && raw ? e.m / raw : null;
    return `<li><b>${e.lbl}</b> ${v}${r ? ` · ${r.toFixed(r >= 10 ? 0 : r < 2 ? 2 : 1)}× raw` : ""}${cap ? ` · ${esc(cap)}` : ""}</li>`;
  }).join("");
  return `<section class="cdp-scmp" aria-labelledby="cdp-scmp-h"><h2 id="cdp-scmp-h">Raw, PSA or TAG?</h2><ul>${li}</ul><p>Each grade is priced from its own sales and its own count.</p>${histHtml(tk, c)}</section>`;
}
// the chart legend's default line (raw series, "All" range): last monthly estimate, its month, the move since the first month
function histHtml(tk, c) {
  if (c.ptHold) return "";
  const h = hOf(tk), rows = h && h.cards ? h.cards[c.key || c.num] : null;
  if (!rows || rows.length < 3) return "";
  const pts = rows.filter((r) => r[1]);
  if (pts.length < 3) return "";
  const last = pts[pts.length - 1], first = pts[0];
  const c1 = first !== last ? (last[1] / first[1] - 1) * 100 : null;
  const mo = (r) => `${MON[+r[0].slice(5, 7) - 1]} ${r[0].slice(0, 4)}`;
  return `<p class="cdp-hist">Monthly estimate <b>${money(last[1])}</b> (${mo(last)})${c1 == null ? "" : ` ${c1 >= 0 ? "+" : ""}${c1.toFixed(0)}% since ${mo(first)}`} · PriceCharting’s ungraded series.</p>`;
}
function rankHtml(d, c, nm) {
  if (d.kind === "tracked" || d.kind === "board" || c.rank == null || !d.page) return "";
  const of = d.cards.filter((x) => x.rank != null).length;
  return `<p class="cdp-rank">${esc(nm)} ranks ${c.rank} of ${of} by weight in the <a href="${esc(d.page)}">${esc(d.name || d.ticker)}</a>${d.asOf ? ` (mark of ${md(d.asOf)})` : ""}.</p>`;
}
export function staticSlug(c) {
  const p = String(c.path || "").split("/"); let nm = p[1] || "", st = p[0] || "";
  try { nm = decodeURIComponent(nm); } catch {}
  try { st = decodeURIComponent(st); } catch {}   // Coverage Builder Dec 10 2026: "champion%27s-path" printed /card-…-champion-27s-path
  return (nm + "-" + st.replace(/^pokemon-/, "")).toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
let sold = null;
try { sold = JSON.parse(fs.readFileSync(path.join(ROOT, "data/feed/sold-marks.json"), "utf8")); } catch { sold = null; }
const SOLD90 = new Map(((sold && sold.cards) || []).filter((x) => x.cond === "Raw" && x.n90 != null).map((x) => [x.key, x.n90]));
const n90Of = (c, d) => {
  if (SOLD90.has("sold:" + c.path)) return SOLD90.get("sold:" + c.path);
  const win = c.win || d.window || 30, n = c.wn != null ? c.wn : c.n30;
  return win <= 90 && n != null ? n : 0;
};
// a hand-built page (engine /card-* pages from build-card-pages.mjs) is never overwritten: only files this template wrote
const ours = (f) => { try { return /<main class="cdp" id="cdp" aria-live="polite" data-card-id=/.test(fs.readFileSync(f, "utf8")); } catch { return null; } };
// run 9 (Cupertino): the card's local nav, its pill = the stub's raw eBay link byte for byte (tools/lib/local-nav.mjs)
const lnavOf = (id, nameHtml, load) => { const l = stubRawLink(load); if (!l) throw new Error(`no raw eBay link in the stub for ${id}`); return cardLocalNav(id, nameHtml, l); };
// Q-005 (Build Loop, Nov 26 2026; weekly backlog Nov 25 row 1, G3): every static card page carries one JSON-LD block — the
// WebPage (its own description, which is dated) and the BreadcrumbList the visible crumb shows. Machine-facing, so no eBay URL,
// no affiliate link and no offer (R45); the price stays in the dated description only.
const SITE = "https://www.shopcardhub.com";
function cardLd(d, c, nm, setShort, slug, desc) {
  const url = `${SITE}/card-${slug}`, crumbs = [["Set indices", `${SITE}/indices`]];
  if (d.kind !== "tracked" && d.page && d.page !== "/indices") crumbs.push([String(d.name || d.ticker || setShort), SITE + d.page]);
  crumbs.push([nm, url]);
  return { "@context": "https://schema.org", "@graph": [
    { "@type": "WebPage", "@id": url + "#page", url, name: `${nm} ${setShort} price`, description: desc, inLanguage: "en", isPartOf: { "@type": "WebSite", name: "ShopCardHub", url: SITE },
      about: { "@type": "Thing", name: `${nm} (${setShort})` } },
    { "@type": "BreadcrumbList", itemListElement: crumbs.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
  ] };
}
const slugsSeen = new Map();
const JOBS = [];   // BET-20261119-1: written after the loop, once every sibling page is known
let nStatic = 0, nIndexed = 0;
const UNLISTED = [];   // O-191 (CoS intake, Dec 9 2026): index,follow pages in neither sitemap file — printed for the Indexing Team, never auto-added
// IX-20 (Indexing handoff Dec 14; QUEUE Q-196): a card that has a worth guide links it, one plain line under the card
// block, outside <main> so js/card-page.js's render keeps it. Path and the guide's own title question only: no figure.
const WORTH_GUIDE = {
  "evs21-215": ["/moonbreon-worth", "How much is Moonbreon worth?"],
  "sv151-199": ["/charizard-ex-worth", "How much is Charizard ex worth?"],
  "ah26-284": ["/gengar-ex-worth", "How much is Gengar ex worth?"],
  "pb26-116": ["/mega-darkrai-ex-worth", "How much is Mega Darkrai ex worth?"],
};
for (const tk of STATIC_TICKERS) {
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cards", tk + ".json"), "utf8"));
  const setShortOf = (c) => String(c.set || d.set).replace(/^Pokémon TCG /, "");   // c.set: TRK / GSTAR card files span sets (build-coverage-cards.mjs)
  for (const c of d.cards) {
    if (!c.path || c.rank == null) continue;
    const setShort = setShortOf(c);   // basket constituents only (screened universe rows have no raw mark)
    const slug = staticSlug(c), passes = n90Of(c, d) >= GATE_N90 && c.raw != null && c.raw >= GATE_RAW;
    // Night Crew Oct 28: a page the sitemap lists keeps index,follow while it is listed (PRIS25 Iron Hands ex #154 fell to
    // $22.45 on the Oct 26 mark, and a noindex page in sitemap.xml FAILs audit-site). The sitemap owner (Commissioner) drops
    // it or keeps it; this build names it instead of flipping a URL that is in the GSC test.
    const kept = KEEP_ROBOTS ? robotsOnDisk(path.join(ROOT, `card-${slug}.html`)) : null;
    if (KEEP_ROBOTS && !kept) continue;   // --keep-robots: no page on disk (or no robots tag) → no new page tonight
    const listed = !passes && SITEMAP.has(`/card-${slug}`), indexable = CARDS_IN_SEARCH && (kept ? kept === "index,follow" : passes || listed);   // Dec 30 2026: card pages out of search (lib/sitemap-files.mjs)
    if (CARDS_IN_SEARCH && listed && !kept) console.warn(`gate: /card-${slug} (${c.id}) is under the gate but listed in sitemap.xml: kept index,follow; sitemap owner to decide`);
    const file = path.join(ROOT, `card-${slug}.html`), had = ours(file);
    if (had === false) { console.warn(`skip ${c.id}: card-${slug}.html is a hand-built page`); continue; }
    if (!indexable && !had) continue;
    if (slugsSeen.has(slug)) throw new Error(`slug collision: card-${slug} for ${slugsSeen.get(slug)} and ${c.id}`);
    slugsSeen.set(slug, c.id);
    // Same basis wording as js/card-page.js render() (chase: PriceCharting's ungraded value; sector: median of n raw sales).
    // Price Truth hold (Nov 25 2026, tools/lib/pt-holds.mjs): a ptHold card bakes no raw number (stub, meta description),
    // same wording as js/card-page.js. The gate above still reads c.raw, so robots never flip on a hold.
    const rawShown = c.ptHold ? null : c.raw;
    const basis = c.ptHold ? "mark being re-read: the latest raw sales on file may include a different printing or condition" : c.raw == null ? (c.nv ? `No verified sale yet: ${c.wn || 0} clean raw sales in ${c.win || 90} days (3 needed)` : "Too few raw sales to mark.") : d.kind === "chase" ? `PriceCharting’s ungraded value, read ${md(c.rawAsOf)}` : `Median of ${c.wn != null ? c.wn : c.n30} raw sales${c.lo != null && c.hi != null ? ` (middle half ${money(c.lo)}–${money(c.hi)})` : ""}, ${c.win || d.window || 30} days · marked ${md(c.rawAsOf)}`;
    const nm = `${c.name} #${c.num}`;
    // P4 (motion seat Nov 16): the stub's photo box, where the render's .cdp-photo lands, carries view-transition-name card-photo
    // (css/site-fixes.css §0e); js/card-page.js keeps this node through the render. Its own line BEFORE #cdp-load: stubRawLink()
    // reads #cdp-load up to its first </div>, so the eBay link and the local-nav pill copy are untouched.
    const load = `  ${cardCrumbHtml(d, esc(nm))}
  <div class="cdp-photo cdp-stub" aria-hidden="true"><span class="sch-cimg"></span></div>
  <div class="cdp-miss" id="cdp-load"><h1>${esc(nm)}</h1><p class="cdp-set"><a href="${esc(d.page)}">${esc(setShort)}</a> · #${esc(c.num)}${c.rarity ? " · " + esc(c.rarity) : ""}</p><p>Raw ${rawShown != null ? `<b>${money(rawShown)}</b> · ` : ""}${esc(basis)}.</p>${cmpHtml(tk, d, c)}${rankHtml(d, c, nm)}<p><a href="${esc(ebaySearchUrl({ q: `${c.q || nm} ${rawNot(d.ticker)}${edNot(d)}${RAW_EXTRA[d.ticker] || ""}`, customid: "card-" + c.id, sacat: SACAT_TCG, av: c.raw >= 200 }))}" target="_blank" rel="sponsored nofollow noopener">Raw copies on eBay →</a></p></div>
`;
    const desc = `${nm} ${setShort} price${rawShown != null ? `: raw ${money(rawShown)} (${d.kind === "chase" ? "PriceCharting ungraded" : "median of raw sales"}, ${md(c.rawAsOf)})` : ""}, beside dated PSA 9, PSA 10 and TAG 10 sales and an eBay link for each grade.`;
    JOBS.push({ tk, d, c, slug, file, o: {
      title: `${esc(nm)} ${esc(setShort)} Price — Raw, PSA 9, PSA 10, TAG | ShopCardHub`, desc: esc(desc),
      robots: indexable ? "index,follow" : "noindex,follow", path: `/card-${slug}`, ogTitle: `${esc(nm)} ${esc(setShort)} — Raw vs PSA 9 vs PSA 10`,
      id: esc(c.id), load, lnav: lnavOf(esc(c.id), esc(nm), load),
      ld: cardLd(d, c, nm, setShort, slug, desc),
      guide: WORTH_GUIDE[c.id] ? `<a href="${WORTH_GUIDE[c.id][0]}" style="display:inline-flex;align-items:center;min-height:44px;color:var(--ac,#00ccf5)">Full worth guide: ${esc(WORTH_GUIDE[c.id][1])} ›</a>` : "",
    } });
    nStatic++; if (indexable) { nIndexed++; if (!SITEMAP.has(`/card-${slug}`)) UNLISTED.push(`/card-${slug}`); }
  }
}
// BET-20261119-1 (CEO Desk Nov 19; Night Crew Nov 23): every static card page carries one baked "More from <index>" block
// of up to 6 sibling static card pages from the same index (highest weight first = lowest rank), plus one link back to the
// index (sitemap-listed siblings only) — plain HTML outside <main>, so a crawler that does not run js/card-page.js still reaches the siblings. Only pages
// written by this run are linked (no /card?id= links, no new URL). js/card-page.js skips its own "More from" grid when
// #cdp-sib is on the page, so the visitor sees one list. Names and numbers only: no price is baked here.
const byTk = new Map();
for (const j of JOBS) { if (!byTk.has(j.tk)) byTk.set(j.tk, []); byTk.get(j.tk).push(j); }
for (const j of JOBS) {
  const sibs = byTk.get(j.tk).filter((x) => x !== j && (!CARDS_IN_SEARCH || SITEMAP.has(`/card-${x.slug}`))).sort((a, b) => (a.c.rank - b.c.rank) || String(a.slug).localeCompare(b.slug)).slice(0, 6);
  const tracked = j.d.kind === "tracked", ixName = String(j.d.name || j.d.ticker);
  const head = tracked ? "More tracked cards" : `More from the ${esc(ixName)}`;
  const back = tracked ? `<a class="ix" href="/indices">All set indices →</a>` : `<a class="ix" href="${esc(j.d.page)}">All cards in the ${esc(ixName)} →</a>`;
  j.o.sib = `<section class="cdp-more cdp-sib" id="cdp-sib" aria-label="${head}"><h2>${head}</h2>${sibs.length ? `<div class="g">${sibs.map((x) => `<a href="/card-${x.slug}"><b>${esc(x.c.name)} #${esc(x.c.num)}</b>${esc(tracked || j.d.kind === "board" || !x.c.rarity ? String(x.c.set || j.d.set || "").replace(/^Pokémon TCG /, "") : x.c.rarity)}</a>`).join("")}</div>` : ""}<p>${back}</p></section>`;
  if (!DRY) fs.writeFileSync(j.file, page(j.o));
}
// O-191 (stderr, before the summary: callers read the summary as the last stdout line): sitemap owner is this list (the Commissioner is paused). The Indexing Team reads it Mon/Thu and files a row when it is not empty.
console.warn(UNLISTED.length ? `UNLISTED: ${UNLISTED.length} index,follow card page(s) in neither sitemap file — Indexing Team to list (sitemap-cards.xml, additions only):\n  ${UNLISTED.join("\n  ")}` : "UNLISTED: 0 (every index,follow card page is in a sitemap file)");
// Q-215 (Build Loop, Dec 18 2026; Indexing handoff Dec 17 IX-23): --list-unlisted appends each index,follow card page that is in
// neither sitemap file to sitemap-cards.xml (additions only: the robots rule above decides, nothing is removed). Opt-in, so the
// mark workflows (which commit card pages only) never leave a dirty sitemap behind; wiring it into them is a workflow edit.
if (process.argv.includes("--list-unlisted") && !DRY && UNLISTED.length) {
  const f = path.join(ROOT, "sitemap-cards.xml"), t = fs.readFileSync(f, "utf8");
  const rows = UNLISTED.filter((u) => !t.includes(`<loc>${SITE}${u}</loc>`)).map((u) => `  <url>\n    <loc>${SITE}${u}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n`).join("");
  if (rows) { fs.writeFileSync(f, t.replace(/<\/urlset>\s*$/, rows + "</urlset>\n")); console.warn(`sitemap-cards.xml: +${UNLISTED.length} card URL(s) listed`); }
}
console.log(`${DRY ? "would write" : "wrote"} ${nStatic} static card pages (${nIndexed} index,follow at >= ${GATE_N90} raw sales / 90 d and raw >= $${GATE_RAW}) across ${STATIC_TICKERS.length} tickers`);
