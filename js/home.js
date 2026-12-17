/* home.js — the dashboard that is www.shopcardhub.com/ (Terminal step 2, Sep 11 2026).
 *
 * One renderer, two callers. tools/build-home.mjs requires this file in Node and pre-renders
 * every panel into the <!-- HOME:<panel>:START/END --> markers of index.html with the nightly
 * numbers, so the page is complete at rest (crawlers, JS off). In the browser the same
 * functions re-render from the live feed; if any fetch fails the pre-rendered HTML stays.
 *
 * Panels (homepage rework, Sep 19 2026 — investor shape, Seeking Alpha as the template): tape (every live
 * index + the top 5 cards of each, from data/indices.json), markets (Bangers board 30D composite + every
 * index, chart), releases (data/releases.json, upcoming Pokémon + sports), movers (board autos by |30D ROC|),
 * auctions = "Ending soon" (client-only, /api/auctions), screen (one table over every feed card, filtered by
 * the saved screen in the URL hash). renderEngine ("From the engine last night") is kept for callers but no
 * longer on the page — Mo, Sep 19: too trader, not investor.
 *
 * Rules baked in: the board row is 1st Bowman Chrome autos only (cardType chrome-auto,
 * !boardHide) — never a Pokémon card; hammers appear only as the "closes" count; every number
 * is the engine's, labelled ask-basis. Return math lives in js/engine-stats.js. */
/* B37 (Night Crew Oct 6): one shared /data/indices.json request per page (window.schIdx), whoever asks first */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine-stats.js'));
  else root.SCH_HOME = factory(root.SCH_STATS);
})(typeof self !== 'undefined' ? self : this, function (ST) {
  'use strict';
  /* engine cards whose /card-<id> page 301s to its static P0-A card page (vercel.json; Traffic Oct 26) — link the destination */
  var MOVED = { 'umbreon-ex-sir-pe': '/card-umbreon-ex-161-prismatic-evolutions', 'mega-greninja-ex-sir': '/card-mega-greninja-ex-116-chaos-rising', 'tr-mewtwo-ex-sir': '/card-team-rockets-mewtwo-ex-281-ascended-heroes', 'mega-lucario-ex-sir': '/card-mega-lucario-ex-179-mega-evolution' };
  var num = ST.num, fmt = ST.fmt, pct = ST.pct, sgn = ST.sgn, cls = ST.cls, dstr = ST.dstr;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var FEED = '/feed';

  /* ---------- screens (saved filters over the feed) ---------- */
  /* board = the engine's ask-side signal on the board's cards, not the board's calls (CoS ruling, Oct 21 weekly; Night Crew Oct 26) */
  var SCREENS = {
    board: { n: 'Engine signal (ask side)', meta: 'the tracked 1st Bowman Chrome autos · raw · ask-basis', f: function (c) { return c.board; } },
    under100: { n: 'Autos under $100', meta: '1st Bowman Chrome autos with a verified ask floor below $100', f: function (c) { return c.type === 'auto' && c.last != null && c.last < 100; } },
    drying: { n: 'Supply drying up', meta: 'verified asks down 20% or more vs 30 nights ago', f: function (c) { return c.supd != null && c.supd <= -20; } },
    z2: { n: 'Unusual swings', meta: 'mark more than two σ from its 30-night mean — stretched either way', f: function (c) { return c.z != null && Math.abs(c.z) >= 2; } },
    fat: { n: 'Extreme movers', meta: 'excess kurtosis above 3 — jump-driven series, treat the ROC with care', f: function (c) { return c.kurt != null && c.kurt > 3; } },
    all: { n: 'Every tracked card', meta: 'everything the engine marks nightly', f: function (c) { return c.last != null; } }   // R35 Oct 21: a card with no mark tonight is not a row of dashes
  };

  /* ---------- model ---------- */
  /* a sealed product links to its set's index page only when that index exists in data/indices.json (th26-etb
     used to bake a dead /th26-index — the Sep 18 trap); otherwise the tickers hub, which always exists */
  function indexPage(indices, base) {
    var want = '/' + base + '-index';
    for (var k in indices || {}) { var v = indices[k]; if (v && typeof v === 'object' && v.page === want) return want; }
    return '/indices';
  }
  function buildModel(latest, history, market, indices) {
    var day = (latest && latest.day) || '';
    var cards = ((latest && latest.cards) || []).map(function (c) {
      var id = String(c.key).split(':')[1];
      var e = c.held ? null : history && history[c.key];   /* Price Truth Nov 17 (G25): a held row (engine markHold) draws nothing from its history either */
      var ys = ((e && e.series) || []).filter(function (p) { return p && p.p != null && isFinite(p.p); }).map(function (p) { return p.p; });
      var m = ST.moments(ST.returns(ys));
      var last30 = ys.slice(-30);
      var prev5 = ys.length > 5 ? ys[ys.length - 6] : null;
      var parts = String(c.label || id).split(/\s[—–]\s/);
      var mk = market && market.cards && market.cards[c.key];
      var gatedArr = Array.isArray(c.gated) ? c.gated : c.gated ? [String(c.gated)] : [];
      var gated = gatedArr.length > 0 || (!!c.signalRaw && c.signalRaw !== c.signal);
      return {
        id: id, key: c.key, label: c.label || id, name: parts[0], set: parts[1] || '', cardType: c.cardType || '',
        type: c.cardType === 'chrome-auto' ? 'auto' : c.cardType === 'tcg-single' ? 'tcg' : 'base',
        board: c.cardType === 'chrome-auto' && !c.boardHide,
        // href: a card links only where a page exists. cardType 'single' is idea #30's star-page type,
        // which entered the nightly feed 2026-09-21 with no slug and no /card-<id> page built yet — linking it
        // shipped three dead hrefs onto the home Screens table. Same rule the other generators already apply:
        // refuse the new type until it can name its page. Null href renders the name unlinked (see screen rows).
        slug: c.slug || null, href: c.href || MOVED[id] || (c.slug ? '/' + c.slug + '#engine-' + id : /-(booster-box|etb)$/.test(id) ? indexPage(indices, id.replace(/-(booster-box|etb)$/, '')) : c.cardType === 'single' ? null : '/card-' + id),
        last: c.last, prev5: prev5, chg: c.last != null && prev5 != null ? c.last - prev5 : null, chgp: ST.pctChange(prev5, c.last),
        lo30: last30.length ? Math.min.apply(null, last30) : null, hi30: last30.length ? Math.max.apply(null, last30) : null,
        roc: c.roc30, z: c.z, sd: m ? m.sd : null,
        skew: c.retSkew != null ? c.retSkew : m ? m.skew : null, kurt: c.retKurtosis != null ? c.retKurtosis : m ? m.kurt : null, nret: m ? m.n : 0,
        sup: c.supply, sup30: c.supply30, supd: c.supplyChange30, q1: c.askQ1, q3: c.askQ3,
        sig: String(c.signal || 'HOLD').toUpperCase(), raw: String(c.signalRaw || c.signal || 'HOLD').toUpperCase(), gated: gated,
        gate: gatedArr[0] || (gated ? (c.reasons || [])[0] : null) || null, conf: c.confidence, points: c.points || 0, reasons: c.reasons || [],
        closes: mk && mk.closes ? mk.closes : 0, spark: last30, ys: ys
      };
    });
    var marked = cards.filter(function (c) { return c.last != null; }).length;
    var gatedN = cards.filter(function (c) { return c.gated; }).length;
    var closes = cards.reduce(function (s, c) { return s + c.closes; }, 0);
    var idx = [];
    for (var k in indices || {}) {
      if (k === '_comment' || k === 'updated' || !indices[k] || typeof indices[k] !== 'object') continue;
      var v = indices[k];
      /* board:false (Oct 4 2026, DLR26): a pre shell kept off the home board, the Markets picker and the tape until it goes live */
      if (v.board === false || v.model === 'class') continue;   /* class tickers (BOWyy, Oct 24 2026): /bowman-classes only, never the home board */
      var h = (v.history || []).filter(function (r) { return r && r.level != null && r.kind !== 'divisor'; }).map(   // iw-2026-10-07-1: divisor ops are not marks
        function (r) { return { date: r.date, level: r.level, note: r.note || '' }; });
      var pre = v.status === 'pre' || v.status === 'pre-activation' || !h.length;
      idx.push({ k: k, name: v.name || k, page: v.page || null, status: pre ? 'pre' : 'live', basis: v.basisLabel || (v.basis === 'ask' ? 'ask-basis · nightly marks' : 'sold comps only · weekly re-mark'), history: h,
        level: h.length ? h[h.length - 1].level : null, prev: h.length > 1 ? h[h.length - 2].level : null, date: h.length ? h[h.length - 1].date : null, inception: v.inception || null, rd: v.releaseDate || null, baseDate: v.baseDate || null, baseRule: v.baseRule || null, recon: (v.recon || []).filter(function (r) { return r && r.level > 0; }) });
    }
    return { day: day, cards: cards, marked: marked, total: cards.length, gatedN: gatedN, closes: closes, indices: idx, composite: composite(cards, history) };
  }
  /* equal-weight, normalised 30-night composite of the board autos (each series ÷ its own value 30 nights ago × 100) */
  function composite(cards, history) {
    var ids = cards.filter(function (c) { return c.board && c.spark.length >= 30; });
    if (!ids.length) return null;
    var n = 30, levels = [];
    for (var i = 0; i < n; i++) { var s = 0; ids.forEach(function (c) { s += c.spark[i] / c.spark[0] * 100; }); levels.push(s / ids.length); }
    var dates = [];
    var ref = ids.map(function (c) { return (history && history[c.key] && history[c.key].series) || []; }).sort(function (a, b) { return b.length - a.length; })[0] || [];
    ref.filter(function (p) { return p && p.p != null; }).slice(-30).forEach(function (p) { dates.push(p.d); });
    return { k: 'BOARD', name: 'Bangers board · 30D composite', page: '/bowman-bangers', status: 'live', basis: 'equal-weight · ' + ids.length + ' autos · ask-basis · 100 = ' + (dates[0] ? dstr(dates[0]) : '30 nights ago'), history: levels.map(function (l, i) { return { date: dates[i] || '', level: l }; }), level: levels[n - 1], prev: levels[n - 2], date: dates[n - 1] || '', n: ids.length };
  }

  /* ---------- charts ---------- */
  function lineChart(series, labels, opts) {
    opts = opts || {};
    var W = 560, H = opts.h || 300, pl = 8, pr = 52, pt = 14, pb = 26; /* H: the browser fits it to the panel (fitChart); the pre-render uses 300 */
    if (!series || series.length < 2) return '<div class="chart-empty">One mark so far — the line starts at the next re-mark.</div>';
    /* opts.log (Sep 30 2026, Mo: log charts on the indices): the axis is ln(level), so equal % moves are equal heights;
     * ticks become round levels (50 · 100 · 200 …) instead of evenly spaced decimals. */
    var L = opts.log ? Math.log : function (v) { return v; };
    var lo = Math.min.apply(null, series), hi = Math.max.apply(null, series);
    if (opts.ref != null) { lo = Math.min(lo, opts.ref); hi = Math.max(hi, opts.ref); }
    lo = L(lo); hi = L(hi);
    var pad = opts.log ? Math.max((hi - lo) * 0.12, 0.03) : (hi - lo || 1) * 0.12, y0 = lo - pad, y1 = hi + pad;
    var X = function (i) { return pl + (i / (series.length - 1)) * (W - pl - pr); }, Y = function (v) { return pt + (1 - (L(v) - y0) / (y1 - y0)) * (H - pt - pb); };
    var up = series[series.length - 1] >= series[0];
    var d = series.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' ');
    var area = d + ' L' + X(series.length - 1).toFixed(1) + ' ' + (H - pb).toFixed(1) + ' L' + X(0).toFixed(1) + ' ' + (H - pb).toFixed(1) + ' Z';
    var refY = opts.ref != null ? Y(opts.ref) : null;
    var tickVals = opts.log ? [10, 20, 25, 30, 40, 50, 60, 75, 125, 150, 200, 250, 300, 400, 500, 750, 1000].filter(function (v) { return L(v) > y0 && L(v) < y1; }) : [y0 + pad * 0.3, (y0 + y1) / 2, y1 - pad * 0.3];
    while (tickVals.length > 4) tickVals = tickVals.filter(function (_, i) { return i % 2 === 0; });
    var ticks = tickVals.map(function (v) { var ty = Y(v); var hit = refY != null && Math.abs(ty - refY) < 12; return '<line class="grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + ty.toFixed(1) + '" y2="' + ty.toFixed(1) + '"/>' + (hit ? '' : '<text class="axis" x="' + (W - pr + 6) + '" y="' + (ty + 4).toFixed(1) + '">' + num(v, opts.log ? 0 : opts.dec == null ? 2 : opts.dec) + '</text>'); }).join('');
    var n = labels.length, step = Math.max(1, Math.ceil(n / 5));
    var xl = labels.map(function (l, i) { return (i % step === 0 || i === n - 1) ? '<text class="axis" x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle') + '">' + esc(l) + '</text>' : ''; }).join('');
    var e = [X(series.length - 1), Y(series[series.length - 1])];
    /* the reference value sits on the axis (right), its label rides the line at the left, above or below whichever side has room */
    var ref = refY != null ? '<line class="ref" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + refY.toFixed(1) + '" y2="' + refY.toFixed(1) + '"/><text class="ref-l axis-ref" x="' + (W - pr + 6) + '" y="' + (refY + 4).toFixed(1) + '">' + num(opts.ref, opts.dec == null ? 2 : opts.dec) + '</text><text class="ref-l" x="' + (pl + 2) + '" y="' + (refY > (pt + 18) ? refY - 5 : refY + 12).toFixed(1) + '">' + esc(opts.refLabel || '') + '</text>' : '';
    return '<svg class="mchart ' + (up ? 'up' : 'dn') + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || 'chart') + '">' + ticks + '<path class="area" d="' + area + '"/>' + ref + '<path class="line" d="' + d + '"/><circle class="dot" cx="' + e[0].toFixed(1) + '" cy="' + e[1].toFixed(1) + '" r="3"/>' + xl + '</svg>';
  }

  /* ---------- the index board (home, above the fold — Sep 25 2026, Mo: "lean HARD into the edge") ----------
   * One row per set index, nothing else. Level · 1W (vs the newest mark at least 5 days back) · 1M (vs the newest mark at least 28 days
   * back; "—" until the series is that old) · since base (level − 100; base = release month: Pokémon since Sep 30 2026, Bowman since Oct 1 2026) · sparkline over every mark · marked date.
   * Never the BOARD composite (that is ask-basis and not an index — it lives in the Bowman panel below). Pre-activation
   * rows show PRE. Every figure is one already in data/indices.json; nothing is derived that a reader can't re-check. */
  function idxStats(r) {
    var h = (r.history || []).filter(function (x) { return x && x.kind !== 'divisor'; }), n = h.length, level = n ? h[n - 1].level : null;   // iw-2026-10-07-1
    // 1W = vs the newest mark at least 5 days back (iw-2026-10-03-1, the badge rule) — Mon/Thu tickers' prior mark is 3–4 days old
    var wk = null;
    for (var j = n - 2; j >= 0; j--) { if ((new Date(String(h[n - 1].date).slice(0, 10)) - new Date(String(h[j].date).slice(0, 10))) / 86400000 >= 5) { wk = ST.pctChange(h[j].level, level); break; } }
    var mo = null;
    if (n > 1 && r.date) {
      var cut = new Date(String(r.date).slice(0, 10) + 'T00:00:00Z'); cut.setUTCDate(cut.getUTCDate() - 28);
      var base = null;
      for (var i = n - 1; i >= 0; i--) { var d = new Date(String(h[i].date).slice(0, 10) + 'T00:00:00Z'); if (d <= cut) { base = h[i].level; break; } }
      mo = base != null ? ST.pctChange(base, level) : null;
    }
    var since = level != null ? level - 100 : null;
    return { level: level, wk: wk, mo: mo, since: since, marks: n, spark: h.map(function (x) { return x.level; }) };
  }
  /* The SEALED column (Sep 26 2026). The home is the front door and a top-5 lander, and the EPN read that day showed it
   * carried no eBay link above the fold — R11 (Mo, Sep 17: the set's sealed product "should be easy money for us,
   * always"). One gold button per row → an eBay search for that set's flagship sealed product, the same product the
   * ticker's own page sells in its strip / SEALED row. Search links only: no price, no mark, no claim. customid is
   * home-<ticker> so the EPN Custom ID report separates the board from the index pages.
   * Nov 3 2026 (Mo, attended): the MEG25 box link opened Japanese boxes. Every Pokémon query now carries the English-only
   * exclusions (-japanese -japan -jp -korean -chinese -lot); MEG25 also drops the Japanese twins Mega Brave / Mega Symphonia (M1L/M1S). */
  var EPN_Q = 'LH_BIN=1&mkevt=1&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339155990&toolid=10001';
  var SEALED = {
    PB26:  { l: 'Box',       q: 'pokemon pitch black booster box -japanese -japan -jp -korean -chinese -lot' },
    CR26:  { l: 'Box',       q: 'pokemon chaos rising booster box -japanese -japan -jp -korean -chinese -lot' },
    AH26:  { l: 'ETB',       q: 'pokemon ascended heroes elite trainer box -japanese -japan -jp -korean -chinese -lot' },
    PRIS25:{ l: 'ETB',       q: 'pokemon prismatic evolutions elite trainer box -japanese -japan -jp -korean -chinese -lot' },
    DR25:  { l: 'Box',       q: 'pokemon destined rivals booster box -japanese -japan -jp -korean -chinese -lot' },
    PF25:  { l: 'Box',       q: 'pokemon phantasmal flames booster box -japanese -japan -jp -korean -chinese -lot' },
    TH26:  { l: 'ETB',       q: 'pokemon 30th celebration elite trainer box -japanese -japan -jp -korean -chinese -lot' },
    SV151: { l: 'ETB',       q: 'pokemon 151 elite trainer box -japanese -japan -jp -korean -chinese -lot' },
    SSP24: { l: 'Box',       q: 'pokemon surging sparks booster box -japanese -japan -jp -korean -chinese -lot' },
    MEG25: { l: 'Box',       q: 'pokemon mega evolution booster box -japanese -japan -jp -korean -chinese -lot -brave -symphonia -m1l -m1s -phantasmal -ascended -perfect -chaos -pitch -delta' },
    BOW26: { l: 'Hobby box', q: '2026 bowman chrome baseball hobby box' },
    BB26:  { l: 'Hobby box', q: '2026 bowman baseball hobby box' },
    BCB26: { l: 'Hobby box', q: '2026 bowman chrome baseball hobby box' }
  };
  function sealedCell(k) {
    var s = SEALED[k];
    if (!s) return '<td class="ib-buy"></td>';
    var href = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(s.q).replace(/%20/g, '+') + '&' + EPN_Q + '&customid=home-' + String(k).toLowerCase();
    return '<td class="ib-buy"><a class="go-btn ib-go" href="' + href + '" target="_blank" rel="noopener sponsored" aria-label="' + esc(s.q) + ' on eBay" onclick="if(typeof gtag===\'function\')gtag(\'event\',\'buystrip_click\',{item:\'home-' + esc(String(k).toLowerCase()) + '\',page:location.pathname})">' + esc(s.l) + ' <span class="ib-eb">eBay</span> &rarr;</a></td>';
  }
  // Board groups (Sep 28 2026, Mo: "split the pokemon and sports cards more rather than mingling them"). Pokémon first,
  // new sets then classic sets (released before mid-2023), then sports; one labelled header row per group.
  function ibGroup(r) {
    if (/^(BOW|BCB|BCS|BF|SAPH|DRAFT|BB|BD)/.test(r.k)) return 'sports';   // BCS26 Sapphire + BF26 football pre indices (iw-2026-10-07-5)
    if (/1E$|^BSSL$/.test(r.k)) return 'editions';   // WOTC 1st Edition / Shadowless (Sep 30 2026): on /indices#editions and their set pages, not the home board (phone length)
    return r.rd && r.rd < '2023-06-01' ? 'classic' : 'pokemon';
  }
  var IB_GROUPS = [['pokemon', 'Pokémon · new sets'], ['classic', 'Pokémon · classic sets'], ['sports', 'Sports · Bowman']];
  /* re-mark cadence, derived from data/indices.json (iw-2026-09-28-3 / iw-2026-09-29-6, weekly Sep 30): sector-model tickers
     mark Monday and Thursday (build-sector-index.mjs --mark --if-mark-day), the chase indices once a week on Monday
     (remark-indices.mjs). Live tickers only. build-home.mjs writes these phrases into the home copy and metas. */
  function cadence(indices) {
    var ix = indices || {};
    /* Q-206 (d): class tickers (BOWyy) live on /bowman-classes, not the home board, so they are left out here too:
       "N of the M" and the box's "All M sets" (tools/lib/home-v2.mjs liveN) count the same live set indices */
    var live = Object.keys(ix).filter(function (k) { var v = ix[k]; return v && typeof v === 'object' && v.status === 'live' && v.model !== 'class'; });
    var twice = live.filter(function (k) { return ix[k].model === 'sector'; });
    var bow = twice.filter(function (k) { return /bowman/i.test(ix[k].set || ix[k].name || ''); });
    var n = live.length, t = twice.length, groups = [];
    if (t - bow.length) groups.push('the whole-set Pok\u00e9mon indices');
    if (bow.length) groups.push('the Bowman indices');
    return {
      n: n, twice: t, weekly: n - t,
      clause: !t ? 'every Monday' : t === n ? 'every Monday and Thursday' : 'every Monday \u2014 ' + t + ' of the ' + n + ' (' + groups.join(' and ') + ') again on Thursday',
      short: !t ? 'Mondays' : t === n ? 'Mondays and Thursdays' : 'Mondays, ' + (t * 2 > n ? 'most' : 'some') + ' also Thursdays'
    };
  }
  /* NEW (Night Crew Oct 3, backlog P19): a ticker launched in the last 14 days on a product released in the last 60 —
     release weeks are the traffic spikes, so the new set leads its group with a small tag. A new ticker on an old set
     (the classic and WOTC launches) is not "new" to a collector and stays in place. Falls off on its own. */
  var DAY = 864e5;
  function isNew(r, today) {
    if (!r || r.status === 'pre' || !r.inception || !r.rd || !today) return false;
    var t = Date.parse(String(today).slice(0, 10) + 'T00:00:00Z'), i = Date.parse(String(r.inception).slice(0, 10) + 'T00:00:00Z'), d = Date.parse(String(r.rd).slice(0, 10) + 'T00:00:00Z');
    return isFinite(t) && isFinite(i) && isFinite(d) && t - i >= 0 && t - i < 14 * DAY && t - d >= 0 && t - d < 60 * DAY;
  }
  function renderIndexBoard(model) {
    var today = model.day || (model.indices || []).reduce(function (m, r) { return r.date && r.date > m ? r.date : m; }, '');
    var all = (model.indices || []).slice().sort(function (a, b) { return (a.status === 'pre') - (b.status === 'pre') || isNew(b, today) - isNew(a, today); });
    if (!all.length) return '<tr><td class="empty" colspan="8">No index yet.</td></tr>';
    all.forEach(function (r) { r._new = isNew(r, today); });
    return IB_GROUPS.map(function (g) {
      var rows = all.filter(function (r) { return ibGroup(r) === g[0]; });
      if (!rows.length) return '';
      return '<tr class="ib-grp ib-grp-' + g[0] + '"><th colspan="8" scope="colgroup">' + esc(g[1]) + ' <small>' + rows.length + (rows.length === 1 ? ' index' : ' indices') + '</small></th></tr>' + renderIbRows(rows);
    }).join('');
  }
  /* Board sparkline (Night Crew Oct 4, Design Scout — Koyfin's watchlist): ST.sparkSVG stretches every series to the full
     box, so JU99 at −0.2% drew the same full-height slash as CR26 at −8.5% and the board read as a wall of steep red and
     green. Here the vertical scale never spans less than SPARK_MIN index points (centred on the series), so a small move
     draws nearly flat and a big one still fills the box; a dashed line marks 100 when it is in range, and a ticker with
     fewer than 3 marks draws faint. Same points, same colours, same up/dn rule — only the scale. */
  var SPARK_MIN = 6;
  function sparkIdx(ys, w, h) {
    var s = (ys || []).filter(function (v) { return v != null && isFinite(v); });
    if (s.length < 2) return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"></svg>';
    var lo = Math.min.apply(null, s), hi = Math.max.apply(null, s);
    if (hi - lo < SPARK_MIN) { var mid = (hi + lo) / 2; lo = mid - SPARK_MIN / 2; hi = mid + SPARK_MIN / 2; }
    var y = function (v) { return h - 2 - ((v - lo) / (hi - lo)) * (h - 4); };
    var pts = s.map(function (v, i) { return [(i / (s.length - 1)) * (w - 2) + 1, y(v)]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var e = pts[pts.length - 1];
    var ref = (100 >= lo && 100 <= hi) ? '<line class="ref" x1="1" x2="' + (w - 1) + '" y1="' + y(100).toFixed(1) + '" y2="' + y(100).toFixed(1) + '"/>' : '';
    return '<svg class="spark ' + (s[s.length - 1] >= s[0] ? 'up' : 'dn') + (s.length < 3 ? ' thin' : '') + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' + ref + '<path d="' + d + '"/><circle cx="' + e[0].toFixed(1) + '" cy="' + e[1].toFixed(1) + '" r="1.8"/></svg>';
  }
  /* "Since release" (Mo, Oct 20 2026): the % since 100 names its month under the figure, so −62% reads as "since May '26",
     not an unexplained loss. Release-based rows say "release"; older sets (base = first month with reliable sales) show the month only. */
  var IB_MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function sinceCell(v, r) {
    var m = r && r.baseDate ? IB_MN[+r.baseDate.slice(5, 7) - 1] + ' \u2019' + r.baseDate.slice(2, 4) : '';
    var a = v == null || !isFinite(v) ? 0 : Math.abs(v), g = !a ? '' : a < 1 ? ' mg1' : a <= 5 ? ' mg2' : ' mg3';
    var rd = String(r.rd || ''), out = rd.length >= 10 ? IB_MN[+rd.slice(5, 7) - 1] + ' ' + (+rd.slice(8, 10)) : '';
    var lab = !m ? '' : '<small class="ib-since-m">' + (r.baseRule !== 'release' ? 'since ' + m : rd.slice(0, 7) === r.baseDate ? 'since ' + m + ' release' : 'since ' + m + (out ? ' \u00b7 out ' + out : '')) + '</small>';
    return '<td class="num ib-since ' + cls(v) + g + '">' + pct(v, 2) + lab + '</td>';
  }
  function renderIbRows(rows) {
    return rows.map(function (r) {
      var href = r.page || '/indices', game = /^(BOW|BCB|SAPH|DRAFT|BB)/.test(r.k) ? 'Bowman' : 'Pokémon';
      if (r.status === 'pre') return '<tr class="ib-pre"><td class="ib-k"><a href="' + esc(href) + '"><b>' + esc(r.k) + '</b><small>' + esc(r.name) + '</small></a></td><td class="ib-pre-t" colspan="6">PRE · activates on the first verified sold reads</td>' + sealedCell(r.k) + '</tr>';
      var s = idxStats(r);
      /* graded move colour (P29, desk Oct 5; Design Scout Oct 5): the size of a move sets how loud it is.
         |move| < 1% muted, 1–5% softened, > 5% full colour at weight 600. Same numbers, same up/dn/flat rule. */
      var mag = function (v) { var a = Math.abs(v); return v == null || !isFinite(v) || !a ? '' : a < 1 ? ' mg1' : a <= 5 ? ' mg2' : ' mg3'; };
      var cell = function (v, d) { return '<td class="num ' + cls(v) + mag(v) + '">' + pct(v, d == null ? 1 : d) + '</td>'; };
      return '<tr' + (r._new ? ' class="ib-new"' : '') + '><td class="ib-k"><a href="' + esc(href) + '"' + (r._new ? ' title="New index"' : '') + '><b>' + esc(r.k) + '</b><small>' + esc(r.name) + ' · ' + game + '</small></a></td>' +
        '<td class="num ib-lvl">' + num(s.level, 2) + '</td>' + cell(s.wk) + cell(s.mo) +
        sinceCell(s.since, r) +
        '<td class="ib-sp">' + sparkIdx(s.spark, 96, 24) + '</td>' +
        '<td class="ib-when">' + esc(dstr(r.date)) + ' · ' + s.marks + ' mark' + (s.marks === 1 ? '' : 's') + '</td>' +
        sealedCell(r.k) + '</tr>';
    }).join('');
  }

  /* ---------- panels ---------- */
  function marketRows(model) {
    var rows = []; if (model.composite) rows.push(model.composite); return rows.concat(model.indices);
  }
  /* CHART panel (Night Crew Oct 3, B32): the index board above is the one list of tickers, so this panel no longer
     repeats all 31 rows. It shows a picker plus the selected ticker's row (level · last change · %), and the chart. */
  function renderMarkets(model, sel) {
    var rows = marketRows(model);
    sel = rows.some(function (r) { return r.k === sel && r.status !== 'pre'; }) ? sel : (rows[0] ? rows[0].k : null);
    var live = rows.filter(function (r) { return r.status !== 'pre'; });
    var opts = live.map(function (r) { return '<option value="' + esc(r.k) + '"' + (r.k === sel ? ' selected' : '') + '>' + esc(r.k) + ' · ' + esc(r.name) + '</option>'; }).join('');
    var r = live.filter(function (x) { return x.k === sel; })[0];
    var row = '';
    if (r) {
      var d = r.level != null && r.prev != null ? r.level - r.prev : null, p = ST.pctChange(r.prev, r.level);
      row = '<a class="mrow on" href="' + esc(r.page || '/indices') + '" data-k="' + esc(r.k) + '"><span><span class="k">' + esc(r.k) + '</span><span class="name">' + esc(r.name) + '</span></span><span class="num">' + num(r.level, 2) + '</span><span class="num ' + cls(d) + '">' + (d == null ? '—' : (d > 0 ? '+' : '') + num(d, 2)) + '</span><span class="num ' + cls(p) + '">' + pct(p, 2) + '</span></a>';
    }
    return '<label class="mk-pick"><span class="mk-pick-l">Chart</span><select data-home-pick aria-label="Choose the index to chart">' + opts + '</select></label>' + row;
  }
  function renderChart(model, sel, h) {
    var rows = marketRows(model);
    var r = rows.filter(function (x) { return x.k === sel; })[0] || rows[0];
    if (!r || r.status === 'pre') return '<div class="chart-empty">' + (r ? esc(r.k) + ' is pre-activation — no level yet.' : 'No index yet.') + '</div>';
    /* an index with a release base (Sep 30 2026 rebase) draws its monthly reconstruction first, then the live marks, on a log axis */
    var rc = r.recon || [], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var mlab = function (m) { return MN[+m.slice(5, 7) - 1] + ' \u2019' + m.slice(2, 4); };
    var levels = rc.map(function (x) { return x.level; }).concat(r.history.map(function (h) { return h.level; })), labels = rc.map(function (x) { return mlab(x.month); }).concat(r.history.map(function (h) { return dstr(h.date); }));
    var refLabel = r.k === 'BOARD' ? '30 nights ago' : r.baseDate ? mlab(r.baseDate) + (r.baseRule !== 'release' ? ' (first reliable month)' : String(r.rd || '').slice(0, 7) === r.baseDate ? ' (release)' : ' (1st month after release)') : 'inception';
    return lineChart(levels, labels, { ref: 100, refLabel: '100 = ' + refLabel, label: r.name, dec: 2, h: h, log: r.k !== 'BOARD' }) +
      '<div class="chart-cap"><b>' + esc(r.k) + '</b> · ' + esc(r.basis) + ' · ' + (rc.length ? rc.length + ' months reconstructed + ' : '') + r.history.length + ' live mark' + (r.history.length === 1 ? '' : 's') + (r.k !== 'BOARD' ? ' · log scale' : '') + (r.date ? ' · last ' + esc(dstr(r.date)) : '') + (r.page ? ' · <a href="' + esc(r.page) + '">open ' + esc(r.k) + ' »</a>' : '') + '</div>';
  }
  function renderEngine(model) {
    var li = [], t = dstr(model.day);
    var card = function (c) { return c.href ? '<a href="' + esc(c.href) + '">' + esc(c.name) + '</a>' : esc(c.name); };
    var line = function (when, b, html) { li.push('<li><span class="t">' + esc(when) + '</span><span><span class="b ' + b.toLowerCase() + '">' + esc(b) + '</span>' + html + '</span></li>'); };
    line(t, 'FEED', 'Nightly landed — ' + model.marked + ' of ' + model.total + ' cards marked, ' + model.gatedN + ' gated to HOLD' + (model.closes ? ', ' + model.closes + ' auction close' + (model.closes === 1 ? '' : 's') + ' watched' : '') + '. Asks, not solds.');
    model.cards.filter(function (c) { return !c.gated && (c.sig === 'BUY' || c.sig === 'SELL') && c.conf != null && c.conf >= 0.8; }).sort(function (a, b) { return b.conf - a.conf; }).forEach(function (c) {
      line(t, c.sig, card(c) + ' published ' + c.sig + ' at ' + num(c.conf, 2) + ' confidence — ' + fmt(c.last) + ', ' + pct(c.roc, 1) + ' / 30D, z ' + num(c.z, 2) + ', ' + (c.sup == null ? '—' : c.sup) + ' verified asks' + (c.supd != null ? ' (' + pct(c.supd, 0) + ' / 30D)' : '') + '.');
    });
    model.cards.filter(function (c) { return c.gated && (c.raw === 'BUY' || c.raw === 'SELL'); }).forEach(function (c) {
      line(t, 'GATE', card(c) + ' raw ' + c.raw + ' withheld — ' + esc(c.gate || 'thin sample') + '; ' + fmt(c.last) + ', ' + pct(c.roc, 1) + ' / 30D, z ' + num(c.z, 2) + '. No call.');
    });
    var mv = model.cards.filter(function (c) { return c.board && c.roc != null; }).sort(function (a, b) { return Math.abs(b.roc) - Math.abs(a.roc); })[0];
    if (mv) line(t, 'FEED', card(mv) + ' ' + pct(mv.roc, 1) + ' / 30D — the board\'s biggest 30-night move; ' + fmt(mv.last) + ', supply ' + (mv.sup == null ? '—' : mv.sup) + (mv.supd != null ? ' (' + pct(mv.supd, 0) + ' / 30D)' : '') + '.');
    var live = model.indices.filter(function (i) { return i.status !== 'pre' && i.level != null; });
    if (live.length) {
      var byDate = {}; live.forEach(function (i) { (byDate[i.date] = byDate[i.date] || []).push(i); });
      var dates = Object.keys(byDate).sort().reverse().slice(0, 1);
      dates.forEach(function (d) {
        line(dstr(d), 'INDEX', 'Re-mark — ' + byDate[d].map(function (i) { return '<a href="' + esc(i.page || '/indices') + '">' + esc(i.k) + '</a> ' + num(i.level, 2) + (i.prev != null ? ' (' + pct(ST.pctChange(i.prev, i.level), 1) + ')' : ' (inception)'); }).join(', ') + '. Sold comps only.');
      });
    }
    model.indices.filter(function (i) { return i.status === 'pre'; }).forEach(function (i) {
      line('pre', 'INDEX', '<a href="' + esc(i.page || '/indices') + '">' + esc(i.k) + '</a> is scaffolded, not live — activates once its re-mark sources its first sold reads.');
    });
    return li.slice(0, 8).join(''); /* eight lines at rest; the rest lives on the board page ("All signals »") */
  }
  /* ---------- tape (homepage rework, Sep 19 2026 — Mo: the ticker tape over the In Focus bar) ----------
   * One pass of items: every live index (level, Δ vs previous mark) then the top 5 cards of each index by
   * price with their change vs the previous re-mark, straight from data/indices.json baskets — sold-basis
   * where the index is, ask-basis where it is (BOW26/BCB26), the index's own basis label carries. The BOARD
   * composite rides first when the feed gave us one. The page duplicates the pass (aria-hidden) for the loop. */
  /* Card items in the tape are the index basket's last re-mark (price vs the previous mark; Mon for chase, Mon/Thu for sector — label 'last mark', desk Oct 8, iw-2026-10-08-4), NOT the nightly
     engine ask the Screens table shows — the two can differ mid-week (Gonzales, Sep 19–21: $150 +20% vs $127 −15%),
     so the sub label says which one this is. Labelled 2026-09-21 (site-auditor MED, verified live). */
  function tapeItems(model, indices) {
    var items = [];
    var idxRows = marketRows(model).filter(function (r) { return r.status !== 'pre' && r.level != null; });
    idxRows.forEach(function (r) {
      var p = r.prev != null ? ST.pctChange(r.prev, r.level) : null;
      items.push({ k: r.k, label: r.k, sub: r.k === 'BOARD' ? 'board · 30D' : 'index', href: r.page || '/indices', v: num(r.level, 2), d: p, dtext: p == null ? (r.history && r.history.length === 1 ? 'inception' : '—') : pct(p, 2) });
    });
    for (var k in indices || {}) {
      var v = indices[k]; if (!v || typeof v !== 'object' || k === '_comment' || k === 'updated') continue;
      if (v.status === 'pre' || v.status === 'pre-activation' || !(v.history || []).length || v.model === 'class') continue;
      var basket = Array.isArray(v.basket) ? v.basket : [];
      basket.filter(function (b) { return b && b.price != null && isFinite(b.price); }).sort(function (a, b) { return b.price - a.price; }).slice(0, 5).forEach(function (b) {
        var name = b.name || b.player || b.id || '';
        var tag = b.rarity || (b.tab === 'autos' ? 'Auto' : b.tab === 'base' ? 'Base' : '') || '';
        var p = b.prevPrice != null && b.prevPrice > 0 && !b.reread ? ST.pctChange(b.prevPrice, b.price) : null;   // reread: a correction, not a move (Price Truth, Nov 5 2026)
        items.push({ k: k, label: name + (tag ? ' ' + tag : ''), sub: k + ' · last mark', href: v.page || '/indices', v: fmt(b.price), d: p, dtext: p == null ? (b.reread ? 'corrected' : 'first mark') : pct(p, 1) });
      });
    }
    return items;
  }
  function renderTape(model, indices) {
    var items = tapeItems(model, indices);
    if (!items.length) return '<div class="tape-track"><div class="tape-run"><a class="tp" href="/indices"><span class="tp-k">Indices</span><span class="tp-v">no live mark yet — 0 marks</span></a></div></div>';
    var run = items.map(function (it) {
      return '<a class="tp" href="' + esc(it.href) + '"><span class="tp-k">' + esc(it.label) + '</span><span class="tp-s">' + esc(it.sub) + '</span><span class="tp-v">' + esc(it.v) + '</span><span class="tp-d ' + (it.d == null ? '' : cls(it.d)) + '">' + esc(it.dtext) + '</span></a>';
    }).join('');
    /* two identical runs, the track slides −50% and loops; ~3 s per item keeps it readable at any count */
    return '<div class="tape-track" style="animation-duration:' + Math.max(40, items.length * 3) + 's"><div class="tape-run">' + run + '</div><div class="tape-run" aria-hidden="true">' + run + '</div></div>';
  }

  /* ---------- upcoming releases (data/releases.json) ---------- */
  function upcoming(releases, today) {
    var t = today || (new Date()).toISOString().slice(0, 10);
    return ((releases && releases.items) || []).filter(function (r) { return r && r.date && r.date >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function renderReleases(releases, today, max) {
    var rows = upcoming(releases, today).slice(0, max || 9);
    if (!rows.length) return '<li class="empty">Nothing dated on the calendars we read — check back after the next Monday re-bake.</li>';
    return rows.map(function (r) {
      var d = new Date(r.date + 'T12:00:00Z');
      var day = r.status === 'expected' && r.window ? r.window : (['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + ' ' + d.getUTCDate());
      var lbl = r.href ? '<a href="' + esc(r.href) + '">' + esc(r.label) + '</a>' : '<span class="nolink">' + esc(r.label) + '</span>';
      var meta = [r.status === 'expected' ? 'expected window' : r.status === 'reported' ? 'reported' : '', r.note || ''].filter(Boolean).join(' · ');
      return '<li data-date="' + esc(r.date) + '"><span class="dt">' + esc(day) + '</span><span class="fam ' + esc(r.family || '') + '">' + esc(r.sport || (r.family === 'pokemon' ? 'PKMN' : '')) + '</span><span class="lb">' + lbl + (meta ? '<small>' + esc(meta) + '</small>' : '') + '</span></li>';
    }).join('');
  }
  function renderMovers(model) {
    var rows = model.cards.filter(function (c) { return c.board && c.roc != null; }).sort(function (a, b) { return Math.abs(b.roc) - Math.abs(a.roc); }).slice(0, 7);
    if (!rows.length) return '<li class="empty">No board mark yet tonight.</li>';
    return rows.map(function (c, i) {
      return '<li><span class="rk">' + (i + 1) + '</span><span class="nm">' + (c.href ? '<a href="' + esc(c.href) + '">' + esc(c.name) + '</a>' : esc(c.name)) + '<small>' + fmt(c.last) + (c.sup == null ? '' : ' · ' + c.sup + ' for sale') + '</small></span>' + ST.sparkSVG(c.spark) + '<span class="num ' + cls(c.roc) + '">' + pct(c.roc, 1) + '</span></li>';
    }).join('');
  }
  function sigCell(c) {
    var conf = c.conf != null && c.conf > 0;
    return '<span class="sig ' + (c.gated ? 'none' : c.sig) + '"' + (c.gate ? ' title="' + esc(c.gate) + '"' : '') + '>' + (c.gated ? 'HOLD' : esc(c.sig)) + '</span>' + (c.gated && c.raw !== 'HOLD' ? ' <span class="sub">raw ' + esc(c.raw) + '</span>' : conf ? '' : ' <span class="sub">no call</span>');  /* Q-206 (b): a space before the sub-label so text readers get "HOLD raw SELL", not "HOLDraw SELL" */
  }
  function rangeCell(lo, hi, v) {
    if (lo == null || hi == null) return '—';
    var p = hi > lo ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 0.5;
    return '<span class="rng"><span>' + fmt(lo) + '</span><span class="tr"><i style="left:' + (p * 100).toFixed(0) + '%"></i></span><span>' + fmt(hi) + '</span></span>';
  }
  function screenMeta(model, id) {
    var s = SCREENS[id] || SCREENS.board; var rows = model.cards.filter(s.f);
    return { id: SCREENS[id] ? id : 'board', name: s.n, meta: s.meta + ' · ' + rows.length + ' card' + (rows.length === 1 ? '' : 's') + ' · feed ' + dstr(model.day), rows: rows };
  }
  function renderScreen(model, id) {
    var sm = screenMeta(model, id);
    var rows = sm.rows.slice().sort(function (a, b) { return (b.last || 0) - (a.last || 0); });
    if (!rows.length) return '<tr><td colspan="14" class="empty">No card passes this screen tonight.</td></tr>';
    return rows.map(function (c) {
      var symCell = c.href ? '<a href="' + esc(c.href) + '">' + esc(c.name) + '</a>' : esc(c.name);
      return '<tr><td class="sym">' + symCell + '<small>' + esc(c.set) + '</small></td>' +
        '<td class="head">' + fmt(c.last) + '</td>' +
        '<td class="' + cls(c.chg) + '">' + (c.chg == null ? '—' : sgn(c.chg) + '<span class="sub">' + pct(c.chgp, 1) + '</span>') + '</td>' +
        '<td>' + (c.sup == null ? '—' : c.sup) + '</td>' +
        '<td class="' + cls(c.supd == null ? 0 : -c.supd) + '">' + pct(c.supd, 0) + '</td>' +
        '<td>' + rangeCell(c.q1, c.q3, c.last) + '</td>' +
        '<td>' + rangeCell(c.lo30, c.hi30, c.last) + '</td>' +
        '<td class="' + cls(c.roc) + '">' + pct(c.roc, 1) + '</td>' +
        /* Q-206 (portfolio brief item 7): z, σ/day, Skew, Kurt carry class m — hidden until "Show the math" is ticked (index.html #scr-math) */
        '<td class="m ' + (c.z != null && Math.abs(c.z) >= 2 ? cls(c.z) : '') + '">' + num(c.z, 2) + '</td>' +
        '<td class="m">' + (c.sd != null && c.nret ? num(c.sd, 2) + '%' : '—') + '</td>' +
        '<td class="m ' + (c.skew > 1 ? 'up' : c.skew < -1 ? 'dn' : '') + '">' + num(c.skew, 2) + '</td>' +
        '<td class="m ' + (c.kurt > 3 ? 'dn' : '') + '">' + num(c.kurt, 2) + '</td>' +
        '<td>' + sigCell(c) + '</td>' +
        '<td>' + (c.conf != null && c.conf > 0 ? num(c.conf, 2) : '—') + '</td></tr>';
    }).join('');
  }
  /* every saved screen as its own <tbody> (one visible) — the page can switch screens with no feed at all */
  function renderScreens(model, active) {
    return Object.keys(SCREENS).map(function (id) {
      var sm = screenMeta(model, id);
      return '<tbody data-screen-body="' + id + '" data-name="' + esc(sm.name) + '" data-meta="' + esc(sm.meta) + '"' + (id === active ? '' : ' hidden') + '>' + renderScreen(model, id) + '</tbody>';
    }).join('\n') +
      // Q-169 (CoS weekly Dec 9, R35 item 7): label only. The Signal column is the engine's ask-side read, never a /bowman-bangers board call.
      '\n<tfoot><tr><td colspan="14" class="empty scr-legend">Signal: engine signal from eBay asks — not a board call. <a href="/bowman-bangers">Board calls are on the Bangers board ›</a></td></tr></tfoot>';
  }
  /* Ending Soon (homepage rework, Sep 19 2026): the Auction Desk's live rows on the cards the engine tracks —
   * auctions with a bid first, soonest close first, one family tag per row so a reader knows which desk it belongs to.
   * The desk's universe is data/watchlist.json (38 cards); widening it to each index's top constituents is an
   * /api/auctions change, queued, not faked here. */
  function family(r) {
    var id = String(r.id || ''), t = String(r.cardType || '');
    if (/-bcb26-/.test(id)) return 'BCB26';
    if (t === 'sealed') return 'Sealed';
    if (t === 'tcg-single') return 'Pokémon';
    if (/sapphire/.test(t) || /sapphire/.test(id)) return 'Sapphire';
    if (t === 'chrome-auto') return 'Board';
    return 'Bowman';
  }
  function renderAuctions(rows, day, max) {
    rows = (rows || []).filter(function (r) { return r && r.url && r.total != null; }).sort(function (a, b) {
      var ab = (a.bidCount || 0) > 0 ? 0 : 1, bb = (b.bidCount || 0) > 0 ? 0 : 1;
      return ab - bb || (new Date(a.endDate) - new Date(b.endDate));
    }).slice(0, max || 6);
    if (!rows.length) return '<li class="empty">No verified live auction on a tracked card right now — the desk refreshes every 15 minutes.</li>';
    return rows.map(function (r, i) {
      var ends = r.endDate ? Math.max(0, (new Date(r.endDate).getTime() - Date.now()) / 36e5) : null;
      var vs = r.vsMark != null ? r.vsMark * 100 : null;
      var endTxt = ends == null ? '' : ends < 1 ? Math.max(1, Math.round(ends * 60)) + 'm' : ends >= 48 ? Math.round(ends / 24) + 'd' : Math.round(ends) + 'h';
      return '<li><span class="rk">' + (i + 1) + '</span><span class="nm"><a href="' + esc(r.url) + '" target="_blank" rel="noopener sponsored" data-card="' + esc(r.id || '') + '" data-kind="auction">' + esc(r.label || r.title) + '</a><small><span class="fam-tag">' + esc(family(r)) + '</span> · ' + (r.bidCount || 0) + ' bid' + (r.bidCount === 1 ? '' : 's') + (endTxt ? ' · ends in ' + endTxt : '') + ' · mark ' + fmt(r.mark) + ' · <span class="ebay">eBay</span></small></span><span class="num ' + (vs == null ? '' : vs < 0 ? 'up' : 'dn') + '">' + (vs == null ? '—' : pct(vs, 0) + ' vs mark') + '</span><span class="num head">' + fmt(r.total) + '</span></li>';
    }).join('');
  }
  /* rail portfolios — read-only view of the Vault mirror (sch_vault_v1) via js/vault-schema.js; never writes */
  function renderPortfolios(store, cfg) {
    var VS = (typeof self !== 'undefined' && self.SCH_VSCHEMA) || null;
    if (VS) return VS.railRows(store, { vaultHref: (cfg && cfg.vaultHref) || '/watchlist' });
    return '<a class="rl pf-empty" href="' + esc((cfg && cfg.vaultHref) || '/watchlist') + '"><span class="ico">→</span><span class="lbl">' + esc((cfg && cfg.empty) || 'Start in the Vault →') + '</span></a>';
  }

  /* ---------- browser ---------- */
  function boot() {
    var $ = function (s) { return document.querySelector(s); };
    var panel = function (k) { return document.querySelector('[data-home="' + k + '"]'); };
    var model = null, sel = null;
    var screenId = function () { var m = (location.hash || '').match(/screen=([a-z0-9]+)/); return m && SCREENS[m[1]] ? m[1] : 'board'; };
    var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    /* paintScreen: with no model (feed not here yet, or failed) it toggles the pre-rendered <tbody>s; with a model it
       re-renders them. Always updates the header + the active chip/rail row, so a click is visible at once. */
    function paintScreen(show) {
      var id = screenId();
      var bodies = document.querySelectorAll('[data-screen-body]');
      var nm = $('[data-home="screen-name"]'), mt = $('[data-home="screen-meta"]');
      Array.prototype.forEach.call(bodies, function (tb) {
        var k = tb.getAttribute('data-screen-body');
        if (model) { var sm = screenMeta(model, k); tb.innerHTML = renderScreen(model, k); tb.setAttribute('data-name', sm.name); tb.setAttribute('data-meta', sm.meta); }
        tb.hidden = k !== id;
        if (k === id) { if (nm) nm.textContent = tb.getAttribute('data-name') || SCREENS[id].n; if (mt) mt.textContent = tb.getAttribute('data-meta') || SCREENS[id].meta; }
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-screen]'), function (a) { a.classList.toggle('on', a.getAttribute('data-screen') === id); });
      if (show) revealScreens();
    }
    /* bring the Screens panel to the user and flash its header — the response has to be visible where they clicked */
    function revealScreens() {
      var p = $('#screens'); if (!p) return;
      var fold = p.closest && p.closest('details'); if (fold && !fold.open) fold.open = true;   /* the screens sit folded since Sep 25 2026 — a click on a screen link opens them */
      try { p.scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' }); } catch (e) { p.scrollIntoView(); }
      var h = p.querySelector('.scr-head'); if (!h) return;
      h.classList.remove('flash'); void h.offsetWidth; h.classList.add('flash');
      setTimeout(function () { h.classList.remove('flash'); }, 1000);
    }
    /* size the chart's viewBox to the column it sits in, so it fills the Markets panel instead of floating in it */
    function chartH(c) {
      var cap = c.querySelector('.chart-cap'); var capH = cap ? cap.offsetHeight + 6 : 26;
      var w = c.clientWidth - 24, h = c.clientHeight - 18 - capH;
      if (!(w > 100) || !(h > 100)) return 300;
      return Math.max(200, Math.min(520, Math.round(560 * h / w)));
    }
    function paintMarkets() {
      var l = panel('markets'), c = panel('chart'); if (!model) return;
      if (l) l.innerHTML = renderMarkets(model, sel);
      if (c) { c.innerHTML = renderChart(model, sel, chartH(c)); c.innerHTML = renderChart(model, sel, chartH(c)); }
    }
    var rt = null; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(paintMarkets, 150); });
    /* markets rows swap the chart even when the nightly feed is unreachable: indices.json is same-origin, so an
       indices-only model draws every index chart; only the BOARD composite needs the feed (its row then navigates) */
    var idxModel = null, pendingSel = null;
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a.mrow[data-k]'); if (!a) return;
      if (a.classList.contains('pre-row') || a.classList.contains('on')) return;   /* the selected row (B32) opens its page */
      var k = a.getAttribute('data-k');
      if (!model && !(idxModel && k !== 'BOARD')) return;
      e.preventDefault(); sel = k;
      if (model) { paintMarkets(); return; }
      try {
        var c = panel('chart'); if (c) c.innerHTML = renderChart(idxModel, sel, chartH(c));
        Array.prototype.forEach.call(document.querySelectorAll('a.mrow[data-k]'), function (r) { r.classList.toggle('on', r.getAttribute('data-k') === sel); });
      } catch (er) {}
    });
    /* the CHART picker (B32): same swap as a row click, from a <select> */
    document.addEventListener('change', function (e) {
      var s = e.target; if (!s || !s.matches || !s.matches('select[data-home-pick]')) return;
      var k = s.value; if (!k) return;
      if (model) { sel = k; paintMarkets(); var n = panel('markets'); var ns = n && n.querySelector('select[data-home-pick]'); if (ns) ns.focus(); return; }
      if (!(idxModel && k !== 'BOARD')) { pendingSel = k; return; }   /* feed still loading: the choice is applied when it lands */
      sel = k;
      try { var l = panel('markets'), c = panel('chart'); if (l) l.innerHTML = renderMarkets(idxModel, sel); if (c) c.innerHTML = renderChart(idxModel, sel, chartH(c)); var ns2 = l && l.querySelector('select[data-home-pick]'); if (ns2) ns2.focus(); } catch (er) {}
    });
    /* B40 (Night Crew Oct 4): only a #screen=<id> hash is a screen. The nav "Tuesday Tape" (/#newsletter) and rail
       /#tape links are same-page anchors on /, and used to fire this too and scroll the reader past the signup. */
    window.addEventListener('hashchange', function () { var m = (location.hash || '').match(/screen=([a-z0-9]+)/); if (m && SCREENS[m[1]]) paintScreen(true); else if (!location.hash) paintScreen(false); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-screen]'); if (!a) return;
      var id = a.getAttribute('data-screen'); if (!SCREENS[id]) return;
      e.preventDefault();
      if (screenId() === id && (location.hash || '').indexOf('screen=') >= 0) { paintScreen(true); return; }   // same screen: still answer the click
      try { history.pushState(null, '', location.pathname + '#screen=' + id); } catch (er) { location.hash = 'screen=' + id; return; }
      paintScreen(true);
    });
    window.addEventListener('popstate', function () { paintScreen(false); });
    try { paintScreen(/screen=/.test(location.hash || '')); } catch (e) {}
    /* live feed → re-render; any failure leaves the pre-rendered HTML alone */
    var get = function (u) { return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
    Promise.all([get(FEED + '/prices-latest.json?t=' + Math.floor(Date.now() / 600000)), get(FEED + '/prices-history.json?t=' + Math.floor(Date.now() / 600000)), get(FEED + '/market-latest.json?t=' + Math.floor(Date.now() / 600000)).catch(function () { return null; }), (window.schIdx = window.schIdx || function () { return window.__schIdxP || (window.__schIdxP = fetch('/data/indices.json?t=' + Math.floor(Date.now() / 300000), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { window.__schIdxP = null; throw e; })); })().catch(function () { return null; })])
      .then(function (a) {
        model = buildModel(a[0], a[1], a[2], a[3] || {});
        /* each panel paints on its own — one bad panel never blanks the others (the pre-render stays) */
        var safe = function (f) { try { f(); } catch (e) { if (window.console) console.warn('home panel skipped:', e && e.message); } };
        safe(function () { var m = panel('markets'); var on = m && m.querySelector('.mrow.on'); sel = pendingSel || (on ? on.getAttribute('data-k') : null); paintMarkets(); });
        safe(function () { var ib = panel('indexboard'); if (ib) ib.innerHTML = renderIndexBoard(model); });
        safe(function () { var tp = panel('tape'); if (tp) tp.innerHTML = renderTape(model, a[3] || {}); });
        safe(function () { var mv = panel('movers'); if (mv) mv.innerHTML = renderMovers(model); });
        safe(function () { paintScreen(false); });
        safe(function () { var dy = $('[data-home="day"]'); if (dy) dy.textContent = dstr(model.day); var st = $('[data-home="stamp"]'); if (st) st.textContent = model.marked + '/' + model.total + ' marked · ' + model.gatedN + ' gated'; });
      }).catch(function () { /* pre-rendered numbers stay */
        (window.schIdx = window.schIdx || function () { return window.__schIdxP || (window.__schIdxP = fetch('/data/indices.json?t=' + Math.floor(Date.now() / 300000), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { window.__schIdxP = null; throw e; })); })().then(function (idx) { idxModel = buildModel({ day: '', cards: [] }, {}, null, idx || {}); try { var ib = panel('indexboard'); if (ib) ib.innerHTML = renderIndexBoard(idxModel); } catch (e5) {} }).catch(function () {});
      });
    /* upcoming releases: the bake is Monday's; drop rows whose date has passed since (the <li> keeps data-date) */
    try {
      var today = (new Date()).toISOString().slice(0, 10);
      Array.prototype.forEach.call(document.querySelectorAll('[data-home="releases"] li[data-date]'), function (li) { if (li.getAttribute('data-date') < today) li.hidden = true; });
    } catch (e4) {}
    /* ending soon (same-origin Auction Desk feed); every eBay link reports the click like /auctions does */
    var au = panel('auctions');
    if (au) get('/api/auctions').then(function (d) { au.innerHTML = renderAuctions(d.rows, d.markDay); var n = $('[data-home="auctions-n"]'); if (n) n.textContent = (d.count || 0) + ' live · ' + (d.underMark || 0) + ' under the mark'; })
      .catch(function () { au.innerHTML = '<li class="empty">Live auctions are unavailable right now — open the Auction Desk.</li>'; });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-home="auctions"] a[data-kind="auction"]'); if (!a) return;
      if (window.gtag) gtag('event', 'click', { link_url: 'ebay', card: a.getAttribute('data-card'), kind: 'auction', page: location.pathname });
    });
    /* rail portfolios from the Vault mirror (read-only) */
    var pf = $('[data-rail="portfolios"]');
    try { if (pf) { var store = null; try { store = JSON.parse(localStorage.getItem('sch_vault_v1') || 'null'); } catch (e) { store = null; } var cfg = {}; try { cfg = JSON.parse(pf.getAttribute('data-cfg') || '{}'); } catch (e2) {} pf.innerHTML = renderPortfolios(store, cfg); } } catch (e3) {}
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot(); }

  return { SCREENS: SCREENS, cadence: cadence, buildModel: buildModel, renderIndexBoard: renderIndexBoard, idxStats: idxStats, renderMarkets: renderMarkets, renderChart: renderChart, renderEngine: renderEngine, renderTape: renderTape, tapeItems: tapeItems, renderReleases: renderReleases, upcoming: upcoming, renderMovers: renderMovers, renderScreen: renderScreen, renderScreens: renderScreens, screenMeta: screenMeta, renderAuctions: renderAuctions, renderPortfolios: renderPortfolios, lineChart: lineChart };
});

/* EPN late tag (Nov 12 2026): listing links arrive with customid only (api/_lib/epn-link.js). The tracking half is added here on a real
   pointer or keyboard interaction, so a crawler that harvests or loads the href never registers an EPN click. */
(function(){ if (typeof window === 'undefined' || typeof document === 'undefined' || window.__schEpnLate) return; window.__schEpnLate = 1;
  var T = 'mkevt=1&mkcid=1&mkrid=711-53200-19255-0&campid=5339155990&toolid=10049';
  function tag(e){ if (e.isTrusted === false || navigator.webdriver) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
    var h = a.getAttribute('href') || '';
    if (h.indexOf('https://www.ebay.com/') !== 0 || h.indexOf('customid=') < 0 || h.indexOf('campid=') > -1) return;
    var i = h.indexOf('#'), f = i > -1 ? h.slice(i) : ''; if (i > -1) h = h.slice(0, i);
    a.setAttribute('href', h + '&' + T + f); }
  ['pointerdown','mousedown','touchstart','keydown','contextmenu','auxclick','click','focusin'].forEach(function(t){ document.addEventListener(t, tag, true); });
})();
