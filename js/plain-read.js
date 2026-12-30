/* plain-read.js — the plain-English read on every set-index page (Sep 27 2026, Mo: "I don't want people to get to
 * the site and be like 'what the heck is this'"). Progressive disclosure: a new collector sees the level, the chart and
 * one sentence; the method, the stamps and the quant strip sit behind one "How this index works ▸" toggle.
 *
 * P0-C chart-first (Oct 23 2026, Mo via DESIGN-DIRECTIVE-2026-10-23 §4): this file now renders FOUR baked parts
 * instead of one box, so the generators can lay them out in the directive's order —
 *   line  · under the big level: "▼ 0.7% this week · −42% since release"  (data-pr="line")
 *   read  · one sentence under the chart                                   (data-pr="read")
 *   tiles · priciest card + biggest mover                                   (data-pr="tiles"; text spans data-pr-t)
 *   works · "how to read the big number", the whole-set cost line (R13) and the not-a-call footer, for the toggle (data-pr="works")
 * Every figure comes from /data/indices.json — the same file the chart renders from. Descriptive only: an index is a
 * measurement, not a call. On load mount() refreshes each baked part if the data moved since the bake (same renderer).
 *
 * "this week" follows the badge rule (iw-2026-10-03-1, desk Oct 3 2026): the move vs the newest market mark at least
 * 5 days before the latest — on Mon/Thu tickers the previous mark is 3–4 days back, which is not a week. Divisor rows
 * (iw-2026-10-07-1) are level-neutral changes of measure, never marks.
 *
 * Night Crew Oct 3 2026 (B29): the read is baked (tools/build-sector-index.mjs, tools/bake-plain-read.mjs require()
 * this file), so nothing shifts after paint. B37 (Oct 6): one shared /data/indices.json request per page (window.schIdx).
 */
(function () {
  var HAS_DOM = typeof document !== 'undefined';

  var css = '' +
    '.pr{margin:12px 0 0;border:1px solid var(--bd,#23303d);border-left:3px solid var(--pr-acc,#00ccf5);border-radius:3px;background:var(--p2,#0e151c);padding:12px 16px;}' +
    '.pr-v{font-family:var(--fd,inherit);font-weight:700;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:var(--th,#fff);margin-right:8px;}' +
    '.pr-v.up{color:var(--gn,#2bd17e);}.pr-v.dn{color:var(--rd,#ff4d6a);}' +
    '.pr p{margin:0;font-size:16px;line-height:1.5;color:var(--tx,#d6dde4);max-width:78ch;}' +
    '.pr p b{color:var(--th,#fff);}' +
    '.pr .pr-sub{display:block;margin-top:4px;font-size:12px;line-height:1.4;color:var(--dim,#8a97a5);}' +
    '.pr-line{font-family:var(--fm,ui-monospace,monospace);font-size:12px;color:var(--dim,#8a97a5);margin-top:6px;line-height:1.5;white-space:nowrap;}' +
    '.pr-line b{font-weight:700;}.pr-line .up{color:var(--gn,#2bd17e);}.pr-line .dn{color:var(--rd,#ff4d6a);}.pr-line .flat{color:var(--th,#fff);}' +
    '.pr-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0 0;align-items:start;}' +
    '.pr-tile{display:flex;align-items:flex-start;gap:12px;border:1px solid var(--bd,#23303d);border-radius:3px;background:var(--p1,#0c1017);padding:12px 14px;min-height:64px;box-sizing:border-box;}' +
    '.pr-tile .pr-tb{flex:1 1 auto;min-width:0;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;align-items:center;}' +
    '.pr-tile .pr-tk,.pr-tile .pr-tn,.pr-tile .pr-tv{display:block;}' +
    '.pr-tile .pr-tk{grid-column:1/-1;font-family:var(--fm,ui-monospace,monospace);font-size:9.5px;letter-spacing:2px;text-transform:uppercase;color:var(--dim,#8a97a5);margin-bottom:6px;}' +
    '.pr-tile .pr-tn{font-family:var(--fd,inherit);font-size:15px;line-height:1.2;color:var(--th,#fff);font-weight:700;min-width:0;}' +
    '.pr-tile .pr-tn small{display:block;font-family:var(--fm,ui-monospace,monospace);font-size:10px;font-weight:400;color:var(--dim,#8a97a5);margin-top:3px;letter-spacing:.5px;}' +
    '.pr-tile .pr-tv{font-family:var(--fm,ui-monospace,monospace);font-size:20px;font-weight:700;color:var(--th,#fff);white-space:nowrap;text-align:right;}' +
    '.pr-tile .pr-mvb{grid-column:1/-1;justify-self:start;display:inline-flex;align-items:center;min-height:40px;margin-top:10px;padding:0 12px;border:1px solid var(--pr-acc,var(--bd,#23303d));border-radius:3px;font-size:13px;font-weight:600;color:var(--th,#fff);text-decoration:none;}.pr-tile .pr-mvb:hover{background:rgba(255,255,255,.05);}.pr-tile .pr-mvb[hidden]{display:none;}' +
    '.pr-tile .pr-tv.up{color:var(--gn,#2bd17e);}.pr-tile .pr-tv.dn{color:var(--rd,#ff4d6a);}' +
    '.pr-tile .pr-tv small{display:block;font-size:9.5px;font-weight:400;color:var(--dim,#8a97a5);letter-spacing:1px;text-transform:uppercase;margin-top:3px;}' +
    '.pr-tile .pr-ti{flex:0 0 120px;width:120px;height:168px;display:block;overflow:hidden;border-radius:3px;background:rgba(255,255,255,.04);}' +
    '.pr-tile .pr-ti img,.pr-tile .pr-ti .sch-cimg{width:120px!important;height:168px!important;object-fit:cover;display:block;margin:0;}' +
    '.pr-tile .pr-ti>[data-card-img]{display:block;width:120px;height:168px;}' +
    '.pr-tile.has-img .pr-tb{display:block;}' +
    '.pr-tile.has-img .pr-tv{text-align:left;margin-top:10px;}' +
    '.pr-works .pr-key{font-size:13px;line-height:1.55;color:var(--dim,#8a97a5);margin:8px 0 0;}.pr-works .pr-key b{color:var(--tx,#d6dde4);}' +
    '.pr-works .pr-fc{font-size:13px;line-height:1.55;color:var(--tx,#d6dde4);margin:8px 0 0;max-width:78ch;}.pr-works .pr-fc b{color:var(--th,#fff);}' +
    '.pr-works .pr-fc-k{display:block;font-size:12px;color:var(--dim,#8a97a5);margin-top:2px;}' +
    '.pr-works .pr-foot{margin-top:8px;font-size:12px;color:var(--dim,#8a97a5);}' +
    'details.pr-how{margin:18px 0 0;border:1px solid var(--bd,#23303d);border-radius:3px;background:var(--p1,#0c1017);}' +
    'details.pr-how>summary{cursor:pointer;list-style:none;display:flex;align-items:center;min-height:44px;padding:10px 16px;font-family:var(--fd,inherit);font-weight:700;font-size:14px;letter-spacing:1.2px;text-transform:uppercase;color:var(--th,#fff);}' +
    'details.pr-how>summary::-webkit-details-marker{display:none;}' +
    'details.pr-how>summary::after{content:"▸";margin-left:8px;color:var(--pr-acc,#00ccf5);transition:transform .15s;}' +
    'details.pr-how[open]>summary::after{transform:rotate(90deg);}' +
    'details.pr-how>summary:hover{color:var(--pr-acc,#00ccf5);}' +
    'details.pr-how>.pr-how-in{padding:4px 16px 16px;border-top:1px solid var(--bd,#23303d);}' +
    'details.pr-how>.pr-how-in>p,details.pr-how>.pr-how-in>.block{margin-top:12px;}' +
    'details.pr-how .pr-stamp{font-family:var(--fm,ui-monospace,monospace);font-size:11px;color:var(--dim,#8a97a5);line-height:1.6;margin:12px 0 0;}' +
    '@media(max-width:700px){.pr{padding:12px;}.pr p{font-size:15px;}.pr-tiles{grid-template-columns:1fr;gap:8px;}.pr-tile{padding:10px 12px;}.pr-tile .pr-tv{font-size:18px;}.pr-line{white-space:normal;}}';
  if (HAS_DOM && !document.getElementById('pr-css')) { var st = document.createElement('style'); st.id = 'pr-css'; st.textContent = css; document.head.appendChild(st); }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function money(v) { return '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)); }
  function day(s) { var d = new Date(String(s).slice(0, 10) + 'T12:00:00Z'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); }
  /* the sentence's subject, from the index name: "Destined Rivals chase cards", "Base Set cards", "Neo Revelation 1st
   * Edition cards", "2026 1st Bowman Chrome autos" (never the long r.set string — the h1 above already names the set;
   * only "Index" is stripped, so "Base Set Index" stays "Base Set") */
  function subject(r) {
    var nm = String(r.name || r.set || '').trim();
    if (/\bAuto Index$/i.test(nm)) return nm.replace(/\s*Auto Index$/i, ' autos');
    var chase = /\bChase Index$/i.test(nm);
    return nm.replace(/\s*(Chase|Class)?\s*Index\s*$/i, '').trim() + (chase ? ' chase cards' : ' cards');
  }
  var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function verdict(wk) {
    if (wk == null) return { w: 'Just started tracking', c: '' };
    if (wk >= 3) return { w: 'Heating up', c: 'up' };
    if (wk >= 1) return { w: 'Warming up', c: 'up' };
    if (wk > -1) return { w: 'Holding steady', c: '' };
    if (wk > -3) return { w: 'Cooling off', c: 'dn' };
    return { w: 'Sliding', c: 'dn' };
  }
  /* U-F14 (Site Sweep Oct 27, ruled Oct 27): a set worth 129% more than at release read "SLIDING" on a down week. When the
   * week and the since-base move point opposite ways, the badge names the week ("Down this week" / "Up this week"). */
  function weekFirst(v, wk, since, lbl) {
    if (wk == null || Math.abs(wk) < 1 || Math.abs(since) < 0.5 || (wk < 0) === (since < 0)) return v;
    return { w: (wk < 0 ? 'Down ' : 'Up ') + (lbl || 'this week'), c: v.c };
  }
  /* badge rule (iw-2026-10-03-1): the prior mark is the newest one at least 5 days before the latest */
  /* Held marks (B121, Night Crew Nov 4 2026; mirrors HELD in tools/lib/home-v2.mjs — remove both together when P14/P44 close):
   * a one-night mark built on an excluded row is never the base of a "this week" move, here or in the ticker strip. */
  var HELD = { SK03: ['2026-10-15'] };
  function marksOf(k, r) {
    var held = HELD[k] || [];
    return (r && r.history || []).filter(function (x) { return x && x.kind !== 'divisor' && x.level > 0 && held.indexOf(String(x.date).slice(0, 10)) < 0; });
  }
  /* Retention A (Nov 1 2026): "this week" only when the compared marks are 5–8 days apart. A longer gap (a missed mark) prints
   * the real window, "since Oct 22", never "this week". */
  var WEEK_MAX_DAYS = 8;
  function spanDays(a, b) { return Math.round((new Date(String(a).slice(0, 10)) - new Date(String(b).slice(0, 10))) / 864e5); }
  function weekLbl(last, base) { return !base || spanDays(last.date, base.date) <= WEEK_MAX_DAYS ? 'this week' : 'since ' + day(base.date); }
  function weekBase(h) {
    if (h.length < 2) return null;
    var last = h[h.length - 1];
    for (var i = h.length - 2; i >= 0; i--) if ((new Date(String(last.date).slice(0, 10)) - new Date(String(h[i].date).slice(0, 10))) / 864e5 >= 5 && h[i].level > 0) return h[i];
    return null;
  }

  /* the facts every part reads — null before the first mark */
  function facts(k, r) {
    var raw = r.history || [], h = marksOf(k, r), n = h.length;
    var measureChanged = raw.length && raw[raw.length - 1].kind === 'divisor';
    if (!n) return null;
    var level = h[n - 1].level, prevRow = weekBase(h);
    var wk = prevRow ? (level / prevRow.level - 1) * 100 : null, wkLbl = weekLbl(h[n - 1], prevRow);
    var since = level - 100;
    var basket = (r.basket || []).filter(function (c) { return typeof c.price === 'number' && c.price > 0 && c.w !== 0; });   // w 0 = tracked on its own line, not in the level (TH26 RGB Mews, Oct 4 2026)
    var name = subject(r), started = day(r.inception || h[0].date);
    // Sep 30 2026 rebase: 100 = the set's release month (or first reliable month), so "since" reads against that, not our start.
    // Oct 4 2026 (Pokémon KB G9): a release base month that is not the street-date month (AH26: Jan 30 release, 100 = Feb) says so.
    var relLate = r.baseRule === 'release' && r.releaseDate && r.releaseDate.slice(0, 7) !== r.baseDate;
    var bm = r.baseDate ? MN[+r.baseDate.slice(5, 7) - 1] + ' ' + r.baseDate.slice(0, 4) : null;
    var baseTxt = null, sinceLbl;
    if (r.baseDate && r.baseRule === 'release') {
      baseTxt = relLate ? 'in ' + bm + ', the first full month of sales after the ' + MN[+r.releaseDate.slice(5, 7) - 1] + ' ' + (+r.releaseDate.slice(8, 10)) + ', ' + r.releaseDate.slice(0, 4) + ' release' : 'when the set came out in ' + bm;
      sinceLbl = 'since release';
    } else if (r.baseDate) {
      baseTxt = 'in ' + bm + ', the earliest month with reliable sales data';
      sinceLbl = 'since ' + MS[+r.baseDate.slice(5, 7) - 1] + ' ' + r.baseDate.slice(0, 4);
    } else {
      sinceLbl = 'since ' + started;
    }
    var top = basket.slice().sort(function (a, b) { return b.price - a.price; })[0] || null;
    /* a row held by the move guard (tools/lib/move-guard.mjs, Nov 3 2026) is never the "biggest move" — its read is unconfirmed;
     * nor is a reread row (Price Truth, Nov 5 2026): the prior mark sat outside PriceCharting's band and the new one inside it, so the
     * "move" is the mark correcting, not the card moving (NDC1E Hitmontop #3 $30 → $67) */
    /* Price Truth Nov 20 2026: a mark on fewer than 3 sales (thin holo row, wn/n30 < 3) is never the "biggest move" — ND1E Shining
     * Kabutops #108 printed "▼ 53%" on two September sales when the 1st Edition title check thinned its rows. */
    var movers = basket.filter(function (c) { return typeof c.prevPrice === 'number' && c.prevPrice > 0 && c.price >= 10 && !c.heldMove && !c.reread && !c.ptHold && !relN(c) && !thinN(c); })
      .map(function (c) { return { c: c, p: (c.price / c.prevPrice - 1) * 100 }; })
      .filter(function (m) { return Math.abs(m.p) >= 1; })
      .sort(function (a, b) { return Math.abs(b.p) - Math.abs(a.p); });
    /* Dollars first (Mo, Oct 27 2026: "-30% from base" reads like a calculation error to a collector who then sees a box at
     * MSRP). The level IS the one-of-each basket cost ÷ divisor, so today's cost is the basket sum and the base-month cost is
     * that sum ÷ level × 100. Only used when the stored divisor reproduces the level (within 2%); otherwise the old wording. */
    var cost = null, costSum = 0, i2;
    for (i2 = 0; i2 < basket.length; i2++) costSum += basket[i2].price;
    if (basket.length >= 2 && r.divisor > 0 && level > 0 && Math.abs(costSum / r.divisor - level) / level < 0.02) {
      cost = { now: costSum, then: costSum / level * 100, n: basket.length, asOf: day(h[n - 1].date),
        basis: r.basis === 'ask' ? 'eBay asking prices' : 'recent sales' };
    }
    var rr = wk != null && !measureChanged ? heldShare(basket) : null;
    var br = !rr && cost && prevRow && wk != null && !measureChanged ? breadth(basket, String(prevRow.date).slice(0, 10)) : null;
    var th = !rr && wk != null && !measureChanged ? thinShare(basket, r.divisor, level) : null;
    if (th && br && br.top && br.top.c !== th.c) br = null;   // never name another card the biggest move over the thin row
    return { n: n, level: level, wk: wk, since: since, basket: basket, name: name, started: started, baseTxt: baseTxt, sinceLbl: sinceLbl,
      top: top, mover: movers.length && !measureChanged && !th ? movers[0] : null, th: th, v: rr ? { w: 'Being re-read', c: '' } : weekFirst(verdict(wk), wk, since, wkLbl), cost: cost, wkLbl: wkLbl, br: br, rr: rr, asOf: day(h[n - 1].date) };
  }

  /* Q-001 · Pokémon KB P69 (Build Loop, Nov 26 2026): when cards whose marks are being re-read (ptHold, reread, heldMove) carry
   * more than half of the latest mark's dollar move, the week move is not narrated as a market move: the line, the sentence and
   * the heat word say "re-read" instead. Label only: the level, the cost and every figure are unchanged. Mirrored in
   * tools/lib/home-v2.mjs (heldShare) for the home rows. */
  /* CoS review Dec 14 2026 (header (1), Price Truth ask run 40): a `released` row counts as held for the one mark that carries
   * the tag (relN), so a release that carries most of the move reads "Being re-read", not a market move. Display only. */
  function isHeldRow(c) { return !!(c && (c.ptHold || c.reread || c.heldMove || relN(c))); }
  /* Price Truth Dec 14 2026 (IW 2026-12-14 F2): a move-guard hold released at this mark (released.at === asOf) carries the
   * move of the earlier held read, not this week's; never the "biggest move" or the breadth top (tools/lib/move-guard.mjs). */
  function relN(c) { return !!(c && c.released && c.asOf && String(c.asOf).slice(0, 10) === c.released.at); }
  function thinN(c) { var nn = c.wn != null ? c.wn : c.n30; return typeof nn === 'number' && nn < 3; }
  /* O-49 / IW 2026-12-07 F2 (CoS ruling Dec 7 2026, "F2 is GO" Dec 9; display only; Price Truth Dec 10 2026): when one thin row
   * (fewer than 3 sales, not held) carries more than half of the latest mark's move, the read names that row, its sale count and
   * the move without it, over the window the rows' own previous marks give (each row carries only its previous mark, so the week
   * base cannot be split by card; Loop Q-159). BS1E Dec 3: +16.6%, of which Charizard #4 on 2 sales was ~95%; without it +1.4%.
   * No other card is named the biggest move over it. Level, marks and figures unchanged. */
  function thinShare(basket, divisor, level) {
    if (!(divisor > 0) || !(level > 0)) return null;
    var tot = 0, top = null;
    (basket || []).forEach(function (c) {
      if (typeof c.prevPrice !== 'number' || !(c.prevPrice > 0) || !(c.price > 0)) return;
      var d = (c.price - c.prevPrice) * (typeof c.w === 'number' ? c.w : 1);
      tot += d;
      if (!isHeldRow(c) && thinN(c) && (!top || Math.abs(d) > Math.abs(top.d))) top = { c: c, d: d };
    });
    if (!top || !top.d || !tot || (top.d < 0) !== (tot < 0) || !(Math.abs(top.d) > 0.5 * Math.abs(tot))) return null;
    var prevLvl = level - tot / divisor; if (!(prevLvl > 0) || Math.abs(tot / divisor / prevLvl) < 0.01) return null;   // a level move under 1% is not narrated
    var nn = top.c.wn != null ? top.c.wn : top.c.n30;
    return { c: top.c, d: top.d, n: nn, win: top.c.win || null, since: top.c.prevAsOf || null, share: top.d / tot,
      all: tot / divisor / prevLvl * 100, without: (tot - top.d) / divisor / prevLvl * 100 };
  }
  function thinTxt(f) {
    var t = f.th; if (!t) return '';
    return ' Most of the move' + (t.since ? ' since ' + day(t.since) : '') + ' is ' + cardNm(t.c) + ', on ' + t.n + ' sale' + (t.n === 1 ? '' : 's') + (t.win ? ' in ' + t.win + ' days' : '') +
      '; without it the index is ' + (Math.abs(t.without) < 0.05 ? 'flat' : pctTxt(t.without)) + (t.since ? ' since then' : '') + '.';
  }
  function heldShare(basket) {
    var tot = 0, held = 0, n = 0;
    (basket || []).forEach(function (c) {
      if (isHeldRow(c)) n++;
      if (typeof c.prevPrice !== 'number' || !(c.prevPrice > 0) || !(c.price > 0)) return;
      var d = c.price - c.prevPrice; tot += d; if (isHeldRow(c)) held += d;
    });
    return n && held !== 0 && Math.abs(held) > 0.5 * Math.abs(tot) ? { n: n, held: held, tot: tot } : null;
  }

  /* BET-20261102-2 (R23, Night Crew Nov 6 2026): "whole set or one card?". Only on a dollar-basket index (f.cost: the level is the
   * one-of-each sum / divisor, so each card's dollar change is its exact share of the move) and only when every card's previous
   * mark is the same mark the week clause compares against (the Retention A window). On a Mon/Thu set the cards' previous mark
   * is 3-4 days back, so there it stays the plain clause. Held (heldMove) and corrected (reread) rows are left out of the counts
   * and the share. Counts and dollars only, no call. Concentrated: the top card is >= 50% of the summed |$ change|; broad: <= 25%
   * and one direction at least twice the other; else mixed. A card within 0.5% of its previous mark counts as unchanged. */
  function breadth(basket, baseDate) {
    var cs = basket.filter(function (c) { return !c.heldMove && !c.reread && !c.ptHold && !relN(c); });
    if (cs.length < 5 || !cs.every(function (c) { return typeof c.prevPrice === 'number' && c.prevPrice > 0 && String(c.prevAsOf || '').slice(0, 10) === baseDate; })) return null;
    var tot = 0, up = 0, dn = 0, top = null;
    cs.forEach(function (c) {
      var d = c.price - c.prevPrice, p = d / c.prevPrice * 100;
      tot += Math.abs(d); if (p >= 0.5) up++; else if (p <= -0.5) dn++;
      if (!top || Math.abs(d) > Math.abs(top.d)) top = { c: c, d: d, p: p };
    });
    if (!(tot > 0)) return null;
    var share = Math.abs(top.d) / tot;
    return { n: cs.length, up: up, dn: dn, flat: cs.length - up - dn, top: top, share: share,
      kind: share >= 0.5 ? 'one' : share <= 0.25 && (up >= 2 * dn || dn >= 2 * up) && (up + dn) > 0 ? 'broad' : 'mixed' };
  }
  function cardNm(c, sm) { return esc(c.name) + (c.num ? ' ' + (sm ? '<small>' : '') + (/^\d/.test(String(c.num)) ? '#' : '') + esc(c.num) + (sm ? '</small>' : '') : ''); }
  function nCards(x) { return x + (x === 1 ? ' card' : ' cards'); }
  function brTxt(f) {
    var b = f.br; if (!b) return '';
    var rest = function (up, dn, fl) { return up + ' up, ' + dn + ' down' + (fl ? ', ' + fl + ' unchanged' : ''); };
    if (b.kind === 'one') {
      var t = b.top, oUp = b.up - (t.p >= 0.5 ? 1 : 0), oDn = b.dn - (t.p <= -0.5 ? 1 : 0);
      return ' Mostly one card: ' + cardNm(t.c) + ' made up ' + Math.round(b.share * 10) + ' of every 10 dollars of the move. The other ' + nCards(b.n - 1) + ': ' + rest(oUp, oDn, b.n - 1 - oUp - oDn) + '.';
    }
    if (b.kind === 'broad' && (b.dn > b.up) === (f.wk < 0)) return ' It was most of the set: ' + (b.dn > b.up ? b.dn + ' of ' + b.n + ' cards fell, ' + b.up + ' rose' : b.up + ' of ' + b.n + ' cards rose, ' + b.dn + ' fell') + (b.flat ? ', ' + b.flat + ' unchanged' : '') + '.';
    return ' Across the ' + nCards(b.n) + ': ' + rest(b.up, b.dn, b.flat) + '.';
  }

  function pctTxt(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; }
  function cls(v) { return v > 0.05 ? 'up' : v < -0.05 ? 'dn' : 'flat'; }

  /* 1 · the one line under the big level */
  function line(f) {
    var wk = f.rr ? 'move ' + f.wkLbl + ': <b class="flat">re-read</b> (' + nCards(f.rr.n) + ' under review)' : f.wk == null ? 'first week of tracking' : '<b class="' + cls(f.wk) + '">' + (f.wk > 0.05 ? '▲ ' : f.wk < -0.05 ? '▼ ' : '') + (Math.abs(f.wk) < 0.05 ? 'flat' : Math.abs(f.wk).toFixed(1) + '%') + '</b> ' + f.wkLbl;
    if (f.cost && (f.n >= 2 || f.baseTxt)) {
      var thenLbl = f.sinceLbl === 'since release' ? 'at release' : f.sinceLbl.replace(/^since /, 'in ');
      return '<b class="flat">' + money(f.cost.now) + '</b> now · ' + money(f.cost.then) + ' ' + thenLbl + ' · ' + wk;
    }
    var since = f.n < 2 && !f.baseTxt ? '' : ' · <b class="' + cls(f.since) + '">' + (Math.abs(f.since) < 0.5 ? 'even' : pctTxt(f.since, 0)) + '</b> ' + f.sinceLbl;
    return wk + since;
  }

  /* 2 · the one sentence under the chart */
  function read(f) {
    var what = esc(f.name);
    var s;
    if (f.n < 2 && !f.baseTxt) s = 'We started tracking ' + what + ' on ' + f.started + '. There is no trend yet — the first weekly move posts after the next price update.';
    else if (f.cost) {
      var c = f.cost, when = f.baseTxt || 'when we started tracking on ' + f.started;
      var chg = Math.abs(f.since) < 0.5 ? 'about the same as now' : 'so they are about ' + Math.abs(f.since).toFixed(0) + '% ' + (f.since < 0 ? 'cheaper' : 'pricier') + ' now';
      s = '<b>' + money(c.now) + '</b> buys one raw copy of each of ' + (/^\d/.test(f.name) ? 'the ' + what + ' (' + c.n + ' cards)' : 'the ' + c.n + ' ' + what) + ' today (' + c.basis + ', ' + c.asOf + '). The same cards cost about <b>' + money(c.then) + '</b> ' + when + ', ' + chg;
      if (f.rr) s += '; the move ' + f.wkLbl + ' rests mostly on ' + nCards(f.rr.n) + ' whose prices are being re-read, so we do not call it yet.';
      else if (f.wk != null) s += '; ' + (Math.abs(f.wk) < 0.05 ? 'flat' : (f.wk < 0 ? 'down ' : 'up ') + Math.abs(f.wk).toFixed(1) + '%') + ' ' + f.wkLbl + '.' + (f.th && !f.br ? thinTxt(f) : brTxt(f));
      else s += '.';
      s += '<span class="pr-sub">Singles only, not sealed boxes or packs.</span>';
    }
    else {
      var vs = f.baseTxt ? 'than ' + f.baseTxt : 'than when we started on ' + f.started;
      s = what + ' are worth <b>' + (Math.abs(f.since) < 0.5 ? 'about the same' : 'about ' + Math.abs(f.since).toFixed(0) + '% ' + (f.since < 0 ? 'less' : 'more')) + '</b> ' + vs;
      if (f.rr) s += '; the move ' + f.wkLbl + ' rests mostly on ' + nCards(f.rr.n) + ' whose prices are being re-read, so we do not call it yet.';
      else if (f.wk != null) s += '; <b>' + (Math.abs(f.wk) < 0.05 ? 'flat' : (f.wk < 0 ? 'down ' : 'up ') + Math.abs(f.wk).toFixed(1) + '%') + ' ' + f.wkLbl + '</b>.' + thinTxt(f);
      else s += '.';
    }
    return '<p><span class="pr-v ' + f.v.c + '">' + f.v.w + '</span> ' + s + '</p>';
  }

  /* 3 · two tiles. opts.topImg = image slot HTML (the generator's data-card-img span). No buy link of its own: the chase strip
   * and the table carry this card's eBay links already (R33 link-type freeze). */
  function tileTop(f) { return f.top ? esc(f.top.name) + (f.top.num ? ' <small>#' + esc(f.top.num) + (f.top.cc ? ' · Classic Collection reprint' : '') + '</small>' : '') : 'No priced card yet'; }
  function tileTopV(f) { return f.top ? (f.top.ptHold ? '<small>raw mark being re-read</small>' : money(f.top.price) + '<small>recent sales</small>') : ''; }   // ptHold: Price Truth hold (tools/lib/pt-holds.mjs)
  /* R23: on a dollar basket with the shared week window, the tile names the card that moved the index most (largest $ change) */
  function mvOf(f) { return f.br ? f.br.top : f.th && !f.mover ? f.th : f.mover; }
  function tileMv(f) { if (f.br) return cardNm(f.br.top.c, true); if (f.th && !f.mover) return cardNm(f.th.c, true); return f.mover ? esc(f.mover.c.name) + (f.mover.c.num ? ' <small>#' + esc(f.mover.c.num) + (f.mover.c.cc ? ' · Classic Collection reprint' : '') + '</small>' : '') : (f.wk == null ? 'Nothing to compare yet' : 'No card moved 1% or more'); }
  /* Retention B (Nov 1 2026): the tile compares each card with its previous mark (3–4 days on a Mon/Thu set, longer after a
   * missed mark), so its header names that window when it is not a week — never "this week" over 4 or 11 days. */
  function tileMvK(f) {
    if (f.br) return 'Moved the index most ' + f.wkLbl;
    if (f.th && !f.mover) return f.th.since ? 'Most of the move since ' + day(f.th.since) : 'Most of the move';
    var c = f.mover && f.mover.c, d = c && c.asOf && c.prevAsOf ? spanDays(c.asOf, c.prevAsOf) : null;
    return d == null || (d >= 5 && d <= WEEK_MAX_DAYS) ? 'Biggest move this week' : 'Biggest move since ' + day(c.prevAsOf);
  }
  function tileMvV(f) { if (f.br) { var t = f.br.top; return (t.d < 0 ? '▼ ' : '▲ ') + money(Math.abs(t.d)) + '<small>' + (t.p < 0 ? '−' : '+') + Math.abs(t.p).toFixed(0) + '% ' + f.wkLbl + '</small>'; } if (f.th && !f.mover) return '<small>thin · ' + f.th.n + ' sale' + (f.th.n === 1 ? '' : 's') + (f.th.win ? ' in ' + f.th.win + ' days' : '') + ' · without it ' + (Math.abs(f.th.without) < 0.05 ? 'flat' : pctTxt(f.th.without)) + '</small>'; return f.mover ? (f.mover.p < 0 ? '▼ ' : '▲ ') + Math.abs(f.mover.p).toFixed(0) + '%<small>since last update</small>' : ''; }
  /* BET-20261120-1 (CEO Desk Nov 20; Night Crew Nov 23): in a concentrated week (one card made up half the move or more) the
   * "moved the index most" tile gets one eBay button for that card. The generator passes opts.mvUrl(card) = the exact search
   * its own table row uses, with customid=index-mover-<page slug>; no opts.mvUrl or a broad/mixed week = no button. */
  function mvOne(f) { return f.br && f.br.kind === 'one' && f.br.top && f.br.top.c ? f.br.top.c : null; }
  function mvBtn(f, opts) {
    var c = mvOne(f), u = c && opts && typeof opts.mvUrl === 'function' ? opts.mvUrl(c) : null; if (!u) return '';
    return '<a class="pr-mvb" data-pr-t="mvb" data-card="' + esc(c.name) + '" href="' + esc(u) + '" target="_blank" rel="sponsored nofollow noopener">See ' + esc(c.name) + ' listings on eBay</a>';
  }
  function tiles(f, opts) {
    opts = opts || {};
    var img = opts.topImg ? '<span class="pr-ti">' + opts.topImg + '</span>' : '';
    return '<div class="pr-tile' + (img ? ' has-img' : '') + '">' + img + '<span class="pr-tb"><span class="pr-tk">Priciest card</span><span class="pr-tn" data-pr-t="top">' + tileTop(f) + '</span><span class="pr-tv" data-pr-t="topv">' + tileTopV(f) + '</span></span></div>' +
      '<div class="pr-tile"><span class="pr-tb"><span class="pr-tk" data-pr-t="mvk">' + tileMvK(f) + '</span><span class="pr-tn" data-pr-t="mv">' + tileMv(f) + '</span><span class="pr-tv ' + (mvOf(f) ? cls(mvOf(f).p) : '') + '" data-pr-t="mvv">' + tileMvV(f) + '</span>' + mvBtn(f, opts) + '</span></div>' +
      /* P0-E (Oct 23 2026): a set with a checklist worksheet gets a third, full-width tile that is a link — the generator passes
       * opts.link = { href, k, label, sub }. Inline layout only, so no baked page's CSS has to change for the two-tile sets. */
      (opts.link && opts.link.href ? '<a class="pr-tile pr-tile-link" href="' + esc(opts.link.href) + '" style="grid-column:1/-1;text-decoration:none;min-height:0;align-items:center" data-pr-t="link"' +
        /* v2.1 (Oct 24 2026): opts.link.slug = the sheet's localStorage key (data/sets/<slug>.json slug), opts.link.total = rows on the
         * sheet. clTiles() below reads the device's ticks and turns the sub line into "You have 61 of 244 · 25%". Never baked. */
        (opts.link.slug ? ' data-cl-slug="' + esc(opts.link.slug) + '"' + (opts.link.total ? ' data-cl-total="' + (+opts.link.total) + '"' : '') : '') +
        '><span class="pr-tb" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span class="pr-tk" style="grid-column:auto;margin:0">' + esc(opts.link.k || 'Your checklist') + '</span><span class="pr-tn" style="font-size:14px">' + esc(opts.link.label || 'Checklist') + ' &rarr;</span>' + (opts.link.sub ? '<span class="pr-tn" style="font-weight:400;font-size:12px;color:var(--dim,#8a97a5)" data-pr-t="linksub">' + esc(opts.link.sub) + '</span>' : '') + '</span></a>' : '');
  }

  /* the checklist tile's per-device line: localStorage sch_checklist_v1[slug].rows → "You have N of M · P%". Nothing from the
   * network, nothing baked — a reader who has ticked nothing keeps the generator's "Tick your cards…" line. */
  function clTiles() {
    var tiles = document.querySelectorAll('[data-pr-t="link"][data-cl-slug]'); if (!tiles.length) return;
    var all; try { all = JSON.parse(localStorage.getItem('sch_checklist_v1') || '{}'); } catch (e) { return; }
    if (!all || typeof all !== 'object') return;
    Array.prototype.forEach.call(tiles, function (a) {
      var st = all[a.getAttribute('data-cl-slug')], rows = st && st.rows; if (!rows || typeof rows !== 'object') return;
      var have = 0; for (var k in rows) if (rows[k] && rows[k].s === 'h') have++;
      if (!have) return;
      var total = (st.total > 0 ? st.total : 0) || parseInt(a.getAttribute('data-cl-total'), 10) || 0;
      var sub = a.querySelector('[data-pr-t="linksub"]');
      if (!sub) { sub = document.createElement('span'); sub.className = 'pr-tn'; sub.style.cssText = 'font-weight:400;font-size:12px;color:var(--dim,#8a97a5)'; sub.setAttribute('data-pr-t', 'linksub'); var tb = a.querySelector('.pr-tb'); (tb || a).appendChild(sub); }
      var pct = total ? Math.round(have / total * 100) : 0;
      sub.textContent = total ? 'You have ' + have + ' of ' + total + ' · ' + (pct ? pct : '<1') + '%' : 'You have ' + have;
      sub.style.color = 'var(--th,#fff)';
    });
  }

  /* 4 · what goes behind "How this index works" */
  function works(k, r, f) {
    var out = [];
    var key = 'How to read the big number: it started at <b>100</b>. ';
    if (f.n < 2 || Math.abs(f.since) < 0.5) key += 'Above 100 means these cards got pricier; below 100 means cheaper.';
    else key += '<b>' + f.level.toFixed(2) + '</b> means these cards cost about ' + Math.abs(f.since).toFixed(0) + '% ' + (f.since < 0 ? 'less' : 'more') + ' than on day one.' +
      (f.cost ? ' It is the same one-of-each cost (' + money(f.cost.now) + ' today vs ' + money(f.cost.then) + ' then), scaled so the base month is 100.' : '');
    out.push('<p class="pr-key">' + key + '</p>');
    var fc = finishCost(k, r);
    if (fc) out.push('<p class="pr-fc" data-fc="' + fc.sum.toFixed(2) + '" data-fc-n="' + fc.n + '" data-fc-asof="' + esc(fc.asOf) + '">' + fc.html + '</p>');
    out.push('<div class="pr-foot">This tracks prices — it doesn’t tell you to buy or sell. Cards are long holds, so the 6–12 month picture matters more than any one week.</div>');
    return out.join('');
  }

  // R13 (Retention Desk, adopted Oct 9 2026) — "what it costs to finish this set": one dated dollar line on the
  // Pokémon whole-set (sector) indices only. Plain sum of every priced card's sold mark, one copy each, raw
  // (since Oct 12 2026 the level is the same uncapped sum ÷ divisor; before that the level was capped and this was not). Conditions from the Fit Analyst, all in finishCost(): "all N cards" only when
  // every card in the set is priced, else "N of M" with the unpriced named (≤ 3); the real window and date printed;
  // the change clause only against one shared prior that is a market mark (never a divisor row) ≥ 5 days back, worded
  // with its date; cards tracked outside the level (TH26's RGB Mews) counted and named. Never a call.
  function finishCost(k, r) {
    if (r.model !== 'sector' || !/pok[eé]mon/i.test(String(r.set || ''))) return null;   // Pokémon whole-set indices only (chase six + Bowman out)
    var raw = r.history || []; if (!raw.length) return null;
    var cards = (r.basket || []).filter(function (c) { return typeof c.price === 'number' && c.price > 0; });   // w 0 cards count: they are set cards
    if (cards.length < 2) return null;
    var universe = Array.isArray(r.universe) ? r.universe : null;
    var uN = universe ? universe.length : (r.universeCount || cards.length);
    var sum = 0, i; for (i = 0; i < cards.length; i++) sum += cards[i].price;
    var asOfs = cards.map(function (c) { return String(c.asOf || '').slice(0, 10); }).filter(Boolean).sort();
    if (!asOfs.length) return null;
    var asOf = asOfs[asOfs.length - 1], asOfTxt = asOfs[0] === asOf ? day(asOf) : day(asOfs[0]) + '–' + day(asOf);
    // window: each card's own, else the ticker's screen window
    var defWin = (r.screen && r.screen.window) || 30, wins = {}, w;
    cards.forEach(function (c) { w = c.win || defWin; wins[w] = (wins[w] || 0) + 1; });
    var winKeys = Object.keys(wins).map(Number).sort(function (a, b) { return wins[b] - wins[a]; });
    var winTxt = winKeys[0] + '-day sold medians', winNote = '';
    if (winKeys.length > 1) { var longer = cards.length - wins[winKeys[0]]; winNote = ' ' + longer + (longer === 1 ? ' card that sells' : ' cards that sell') + ' less often ' + (longer === 1 ? 'is' : 'are') + ' marked on ' + winKeys.slice(1).sort(function (a, b) { return a - b; }).join('- and ') + '-day medians.'; }
    // count line
    var countTxt, missTxt = '';
    if (cards.length >= uN) countTxt = 'One of each of the <b>' + cards.length + ' cards</b> in the set, raw';
    else {
      countTxt = 'One of each of the <b>' + cards.length + ' of ' + uN + ' cards</b> that sell often enough to price, raw';
      if (universe) {
        var have = {}; cards.forEach(function (c) { have[String(c.num)] = 1; });
        var miss = universe.filter(function (u) { return !have[String(u && u.num != null ? u.num : u)]; });
        if (miss.length && miss.length <= 3) missTxt = ' Not priced: ' + miss.map(function (u) { return esc(u.name || '') + (u.num != null ? ' #' + esc(u.num) : ''); }).join(', ') + '.';
        else if (miss.length) missTxt = ' ' + miss.length + ' cards have too few sales to price.';
      }
    }
    // cards tracked outside the level (w 0) — counted here, so say so and name them (≤ 3)
    var w0 = cards.filter(function (c) { return c.w === 0; }), w0Txt = '';
    if (w0.length) {
      var w0sum = 0; w0.forEach(function (c) { w0sum += c.price; });
      w0Txt = ', including ' + (w0.length <= 3 ? w0.map(function (c) { return '<b>' + esc(c.name) + (c.num ? ' ' + (/^\d/.test(String(c.num)) ? '#' : '') + esc(c.num) : '') + '</b>'; }).join(', ') : w0.length + ' cards') + ' tracked outside the index level (' + money(w0sum) + ' of it)';
    }
    // change clause: same cards, one shared prior that is a market mark, ≥ 5 days back, newest row not a divisor row
    var chgTxt = '';
    var newest = raw[raw.length - 1];
    var prevs = cards.map(function (c) { return typeof c.prevPrice === 'number' && c.prevPrice > 0 ? String(c.prevAsOf || '').slice(0, 10) : ''; });
    var prevAsOf = prevs[0];
    var shared = prevAsOf && prevs.every(function (p) { return p === prevAsOf; });
    if (shared && newest && newest.kind !== 'divisor') {
      var prevRow = null; for (i = 0; i < raw.length; i++) if (String(raw[i].date).slice(0, 10) === prevAsOf) prevRow = raw[i];
      var gap = (new Date(asOf + 'T12:00:00Z') - new Date(prevAsOf + 'T12:00:00Z')) / 864e5;
      if (prevRow && prevRow.kind !== 'divisor' && gap >= 5) {
        var prevSum = 0; cards.forEach(function (c) { prevSum += c.prevPrice; });
        var diff = sum - prevSum, dAbs = Math.abs(diff);
        var dTxt = sum >= 100 ? '$' + Math.round(dAbs).toLocaleString('en-US') : money(dAbs);   // the sum is "about", so the change is to the dollar too
        chgTxt = dAbs < 0.5 ? ', unchanged from the same cards at the ' + day(prevAsOf) + ' mark' : ', <b>' + dTxt + ' ' + (diff < 0 ? 'less' : 'more') + '</b> than the same cards at the ' + day(prevAsOf) + ' mark';
      }
    }
    var html = countTxt + ': <b>about ' + money(sum) + '</b> at ' + winTxt + ' as of ' + asOfTxt + w0Txt + chgTxt + '.' + missTxt + winNote +
      ' <span class="pr-fc-k">What the whole set costs to buy, one copy of each card, on that date. Since Oct 12, 2026 the index level above is this same one-of-each sum, indexed to the set’s base month (cards tracked outside the level excepted).</span>';
    return { sum: sum, n: cards.length, asOf: asOf, html: html };
  }

  /* BET-20261127-1 (CEO Desk, CoS-approved; Build Loop Q-074, Nov 28 2026): the set's answer in one dated sentence under the H1,
   * built only from figures the page already prints (the week move of the line under the level, the basket count, the mark date,
   * and the mover tile's card and move with the tile's own window), plus one eBay button to that card: the page's own row search
   * (opts.mvUrl) with customid=index-answer-<page slug>. No mover = no button. Null before the first mark (pre-activation). */
  function ansText(k, f) {
    var wk = f.rr ? 'its week move is being re-read' : f.wk == null ? 'no week-on-week move yet' : (f.wk < 0 ? '\u25bc ' : f.wk > 0 ? '\u25b2 ' : '') + Math.abs(f.wk).toFixed(1) + '% ' + f.wkLbl;
    var s = esc(k) + ' index: ' + wk + ', as of ' + esc(f.asOf) + ' (' + f.basket.length + ' cards).';
    var m = mvOf(f), c = m && m.c;
    if (c) {
      var nm = esc(c.name) + (c.num ? ' #' + esc(c.num) : '');
      var v = f.br ? (m.d < 0 ? '\u25bc ' : '\u25b2 ') + money(Math.abs(m.d)) + ' (' + (m.p < 0 ? '\u2212' : '+') + Math.abs(m.p).toFixed(0) + '% ' + f.wkLbl + ')' : isFinite(m.p) ? (m.p < 0 ? '\u25bc ' : '\u25b2 ') + Math.abs(m.p).toFixed(0) + '%' : '';   // thin-share mover (f.th) carries no percent: name the card, print no figure (O-214, Dec 16 2026)
      s += ' ' + tileMvK(f) + ': ' + nm + (v ? ' ' + v : '') + '.';
    }
    return s;
  }
  function ansCard(f) { var m = mvOf(f); return m && m.c ? m.c : null; }
  function answer(k, f, opts) {
    var c = ansCard(f), u = c && opts && typeof opts.mvUrl === 'function' ? opts.mvUrl(c) : null;
    if (u) u = /customid=/.test(u) ? u.replace(/customid=[^&"]+/, 'customid=index-answer-' + String(opts.slug || '').replace(/[^a-z0-9-]/gi, '')) : null;
    if (u && !opts.slug) u = null;
    var b = u ? ' <a class="pr-ansb" data-pr-t="ansb" data-card="' + esc(c.name) + '" href="' + esc(u) + '" target="_blank" rel="noopener sponsored" onclick="if(typeof gtag===\'function\')gtag(\'event\',\'click\',{item:\'index-answer-' + esc(String(opts.slug || '')) + '\',page:location.pathname})" style="display:inline-block;margin-top:6px;font-family:var(--fd,inherit);font-weight:700;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#000;background:var(--gd,#f5c518);padding:8px 12px;border-radius:2px;text-decoration:none;min-height:32px;box-sizing:border-box">See ' + esc(c.name) + ' listings on eBay</a>' : '';
    return '<div class="pr-ans" data-plain="' + esc(k) + '" data-pr="answer" style="margin:10px 0 4px;min-height:44px;font-size:15px;line-height:1.45;color:var(--th,var(--text-head,inherit))"><span data-pr-t="ans">' + ansText(k, f) + '</span>' + b + '</div>';
  }

  /* the baked form — one HTML string per part, all keyed by data-plain so mount() can refresh them.
   * opts: { accent, topImg } */
  function bakeParts(k, r, opts) {
    opts = opts || {};
    var f = facts(k, r); if (!f) return null;
    var K = esc(k), acc = opts.accent ? ' style="--pr-acc:' + esc(opts.accent) + '"' : '';
    return {
      line: '<div class="pr-line" data-plain="' + K + '" data-pr="line">' + line(f) + '</div>',
      read: '<div class="pr" data-plain="' + K + '" data-pr="read"' + acc + '>' + read(f) + '</div>',
      tiles: '<div class="pr-tiles" data-plain="' + K + '" data-pr="tiles">' + tiles(f, opts) + '</div>',
      works: '<div class="pr-works" data-plain="' + K + '" data-pr="works">' + works(k, r, f) + '</div>',
      answer: answer(k, f, opts),
      facts: f
    };
  }
  /* the toggle wrapper the generators put the method behind */
  function howWrap(k, inner, accent) {
    return '<details class="pr-how" id="' + esc(String(k).toLowerCase()) + '-method"' + (accent ? ' style="--pr-acc:' + esc(accent) + '"' : '') + '><summary>How this index works</summary><div class="pr-how-in">' + inner + '</div></details>';
  }

  function setHtml(el, html) { if (el && el.innerHTML !== html) el.innerHTML = html; }
  /* Retention C + B121 (Nov 4 2026): the chase pages' ticker strip (div.strip, baked by remark-indices.mjs on Mondays) went stale
   * between Monday re-marks — classic tickers re-mark Mon/Thu — and printed SK03 against its held mark. Each chip's level and
   * week move are re-read here from the same file the chart uses, on the same week rule and held list as the plain read. The
   * sector pages' own #strip has its own live script and is left alone. Text only: the chips keep their size, nothing shifts. */
  function stripChip(t, r) {
    var h = marksOf(t, r); if (!h.length) return null;
    var last = h[h.length - 1], base = weekBase(h), w = base ? (last.level / base.level - 1) * 100 : null;
    var lbl = !base ? '' : spanDays(last.date, base.date) <= WEEK_MAX_DAYS ? ' w/w' : ' since ' + day(base.date);
    return '<b>' + esc(t) + '</b> <span style="color:var(--tx)">' + last.level.toFixed(2) + '</span>' + (w == null ? '' : ' <span class="soon">' + (w > 0 ? '+' : w < 0 ? '−' : '') + Math.abs(w).toFixed(1) + '%' + lbl + '</span>');
  }
  function mountStrip(data) {
    Array.prototype.forEach.call(document.querySelectorAll('div.strip:not(#strip) a.chip'), function (a) {
      var b = a.querySelector('b'), t = b && b.textContent.trim(), r = t && data[t];
      if (!r || typeof r !== 'object' || r.status === 'pre' || r.status === 'pre-activation') return;
      var html = stripChip(t, r); if (html) setHtml(a, html);
    });
  }
  function mount(data) {
    try { mountStrip(data); } catch (e) {}
    var charts = document.querySelectorAll('.idx-chart[data-ticker]');
    Array.prototype.forEach.call(charts, function (chart) {
      var k = chart.getAttribute('data-ticker'), r = data[k];
      if (!r || typeof r !== 'object') return;
      var f = facts(k, r); if (!f) return;
      var q = function (sel) { return document.querySelector('[data-plain="' + k + '"]' + sel); };
      var baked = document.querySelector('[data-plain="' + k + '"][data-pr]');
      if (!baked) {   /* a page nothing baked for: the one sentence above the chart, as before */
        var box = document.createElement('div'); box.className = 'pr'; box.setAttribute('data-plain', k); box.setAttribute('data-pr', 'read');
        var sec = chart.closest('section.sidx'); if (sec) box.style.setProperty('--pr-acc', 'var(--sidx)');
        box.innerHTML = read(f);
        chart.parentNode.insertBefore(box, chart);
        return;
      }
      setHtml(q('[data-pr="line"]'), line(f));
      setHtml(q('[data-pr="read"]'), read(f));
      setHtml(q('[data-pr="works"]'), works(k, r, f));
      /* tiles: text spans only — the image slot and the eBay link are the generator's */
      setHtml(q(' [data-pr-t="top"]'), tileTop(f)); setHtml(q(' [data-pr-t="topv"]'), tileTopV(f));
      setHtml(q(' [data-pr-t="mv"]'), tileMv(f)); setHtml(q(' [data-pr-t="mvk"]'), tileMvK(f));
      var mvv = q(' [data-pr-t="mvv"]'); if (mvv) { setHtml(mvv, tileMvV(f)); mvv.className = 'pr-tv ' + (mvOf(f) ? cls(mvOf(f).p) : ''); }
      /* the baked mover button stays only while the live read names the same card in a concentrated week */
      /* Q-074: the answer sentence follows the live read; its button stays only while the read names the same card */
      setHtml(q(' [data-pr-t="ans"]'), ansText(k, f));
      var ansb = q(' [data-pr-t="ansb"]'); if (ansb) { var ac = ansCard(f); ansb.hidden = !(ac && ac.name === ansb.getAttribute('data-card')); }
      var mvb = q(' [data-pr-t="mvb"]'); if (mvb) { var one = mvOne(f); mvb.hidden = !(one && one.name === mvb.getAttribute('data-card')); }
    });
  }

  function go() {
    try { clTiles(); } catch (e) {}
    try {   /* re-read on a bfcache return from the sheet and when another tab ticks */
      window.addEventListener('pageshow', function (ev) { if (ev && ev.persisted) clTiles(); });
      window.addEventListener('storage', function (ev) { if (!ev || !ev.key || ev.key === 'sch_checklist_v1') clTiles(); });
    } catch (e) {}
    if (!document.querySelector('.idx-chart[data-ticker]')) return;
    (window.schIdx = window.schIdx || function () { return window.__schIdxP || (window.__schIdxP = fetch('/data/indices.json?t=' + Math.floor(Date.now() / 300000), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { window.__schIdxP = null; throw e; })); })().then(mount).catch(function () {});
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { facts: facts, heldShare: heldShare, thinShare: thinShare, marksOf: marksOf, stripChip: stripChip, bakeParts: bakeParts, howWrap: howWrap, finishCost: finishCost, PR_CSS: css };
  if (!HAS_DOM) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
