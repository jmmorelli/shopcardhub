#!/usr/bin/env node
// GA4 snapshot — the browserless analytics read (created 2026-09-18, Mo's yes on NEEDS-MO item 2).
//
// WHY: every cloud lane runs with no browser, so GA4 was only ever read when a Chrome-linked session
// happened to look — which is how key events sat at zero for 13 days (Sep 4–16 2026). This job runs
// nightly in GitHub Actions with a read-only service account, pulls the handful of reports the
// Business Read and the Integrity Watch actually use, and commits them to the price-data branch next
// to the price feed. Lanes then read https://raw.githubusercontent.com/jmmorelli/shopcardhub/price-data/data/ga4-latest.json.
//
// AUTH (keyless, decided 2026-09-18 after Mo said he will not handle GitHub secrets): the workflow
// authenticates to Google with GitHub's OIDC token through Workload Identity Federation
// (google-github-actions/auth@v2, pool "github", provider "github-actions", project 61398544448) and
// hands this script a short-lived access token in env GA4_ACCESS_TOKEN. No key file exists anywhere.
// Fallback for local use only: env GA4_SA_KEY = a service-account JSON (never committed, never in a
// doc or prompt). The account ga4-reader@shopcardhub-analytics.iam.gserviceaccount.com is a Viewer on
// GA4 property 541047014 and nothing else. No npm deps — Node 20's crypto + fetch.
//
// USAGE:  node tools/ga4-snapshot.mjs --out price-data/data        (writes ga4-latest.json + ga4-history.json)
//         node tools/ga4-snapshot.mjs --dry                        (prints the report requests, no network)
//         node tools/ga4-snapshot.mjs --out … --end 2026-11-14     (re-pull a past night: windows end on that Pacific date)
//
// WHAT IT NEVER DOES: change any GA4 setting (the Data API cannot; the account is Viewer anyway), read
// user-level data, or write anywhere but --out.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const PROPERTY = process.env.GA4_PROPERTY || "541047014";
const args = Object.fromEntries(process.argv.slice(2).map((a, i, arr) => a.startsWith("--") ? [a.slice(2), arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : true] : []).filter(Boolean));
const OUT = args.out || "price-data/data";
const DRY = !!args.dry;

// FIXED DATE RANGES (Night Crew, Nov 16 2026; BLOCKED row 2026-11-14 "GA4 snapshot drops one recent data day per pull").
// The Nov 14 pull lost Nov 11 and the Nov 15 pull lost Nov 12 from daily28 (27 rows, a hole mid-window), so 7-day reads ran on
// six days. The windows are now explicit dates in the property's time zone (Pacific), the same days "28daysAgo".."yesterday"
// named, so a re-pull of a past night (--end YYYY-MM-DD) gives the same window. daily28 is checked row by row below.
const TZ = "America/Los_Angeles";
const ymd = (dt) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(dt);
const addDays = (iso, n) => { const t = new Date(iso + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const END = /^\d{4}-\d{2}-\d{2}$/.test(String(args.end || "")) ? String(args.end) : addDays(ymd(new Date()), -1);
const RANGES = {
  d28: [{ startDate: addDays(END, -27), endDate: END }],
  d7: [{ startDate: addDays(END, -6), endDate: END }],
  d1: [{ startDate: END, endDate: END }],
};
const DAYS28 = Array.from({ length: 28 }, (_, i) => addDays(END, i - 27).replace(/-/g, ""));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const m = (...names) => names.map((name) => ({ name }));
const d = (...names) => names.map((name) => ({ name }));

// Event names read per page on the 7-day window (pageClicks7, cardClicks7).
const PAGE_EVENTS7 = ["click", "buystrip_click", "buybox_click", "newsletter_signup", "chase_click", "grade_click", "signup_view", "shop_click", "fanatics_click", "track_card_from_page", "search_miss_click", "card_page_view", "box_sort", "box_filter", "box_profile"];
// Outbound-click events (affiliate or shop) — what cardPageClicks7 counts. Exposure/signup events are excluded.
const OUTBOUND_EVENTS = new Set(["click", "buystrip_click", "buybox_click", "chase_click", "grade_click", "shop_click", "fanatics_click", "search_miss_click"]);
const CARD_PATH = /^\/card(?:$|[?\/.-])/;
// O-66: session sources that are AI assistants (ChatGPT, Perplexity, Claude, Gemini, Copilot, …). A source string, not a channel.
const AI_SOURCE_RE = "chatgpt|openai|perplexity|claude|anthropic|gemini|bard|copilot|deepseek|grok|meta\\.ai|you\\.com|phind|mistral";

// The reports. Names are the GA4 Data API's own (metrics/dimensions), not the UI labels.
const REPORTS = {
  daily28: { dateRanges: RANGES.d28, dimensions: d("date"), metrics: m("sessions", "activeUsers", "newUsers", "keyEvents", "engagementRate", "averageSessionDuration"), orderBys: [{ dimension: { dimensionName: "date" } }], keepEmptyRows: true, limit: 100 },
  // Instrument read (Nov 16 2026, BLOCKED row 2026-11-13): the events Measurement grades, per day, so "absent" is a dated zero
  // and never a row that fell off a top-N list. Optional.
  instruments7: { dateRanges: RANGES.d7, dimensions: d("eventName", "date"), metrics: m("eventCount", "totalUsers"), dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: ["home2_index_pick", "home2_index_open", "signup_view", "signup_submit", "newsletter_signup", "track_card_from_page", "search_hit", "search_miss"] } } }, orderBys: [{ dimension: { dimensionName: "date" } }], limit: 500 },
  channels28: { dateRanges: RANGES.d28, dimensions: d("sessionDefaultChannelGroup"), metrics: m("sessions", "engagedSessions", "engagementRate", "averageSessionDuration", "keyEvents", "sessionKeyEventRate"), limit: 25 },
  channels7: { dateRanges: RANGES.d7, dimensions: d("sessionDefaultChannelGroup"), metrics: m("sessions", "engagedSessions", "keyEvents", "sessionKeyEventRate"), limit: 25 },
  sources7: { dateRanges: RANGES.d7, dimensions: d("sessionSourceMedium"), metrics: m("sessions", "keyEvents"), orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 25 },
  landing28: { dateRanges: RANGES.d28, dimensions: d("landingPage"), metrics: m("sessions", "activeUsers", "averageSessionDuration", "keyEvents", "sessionKeyEventRate"), orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 40 },
  landing7: { dateRanges: RANGES.d7, dimensions: d("landingPage"), metrics: m("sessions", "keyEvents", "sessionKeyEventRate"), orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 40 },
  events7: { dateRanges: RANGES.d7, dimensions: d("eventName"), metrics: m("eventCount", "totalUsers"), orderBys: [{ metric: { metricName: "eventCount" }, desc: true }], limit: 60 },
  events1: { dateRanges: RANGES.d1, dimensions: d("eventName"), metrics: m("eventCount", "totalUsers"), limit: 60 },
  returning28: { dateRanges: RANGES.d28, dimensions: d("newVsReturning"), metrics: m("activeUsers", "sessions", "keyEvents"), limit: 5 },
  returning7: { dateRanges: RANGES.d7, dimensions: d("newVsReturning"), metrics: m("activeUsers", "sessions", "keyEvents"), limit: 5 },
  countries7: { dateRanges: RANGES.d7, dimensions: d("country"), metrics: m("activeUsers", "sessions", "keyEvents", "averageSessionDuration"), orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 40 },
  // country x day. Added 2026-09-20 on Mo's yes. The 2026-09-19 Integrity Watch found a country averaging
  // 0.149s over 61 sessions (21% of the window) and had to file "cause not established" because this file
  // carried no country-by-day report, so it could not test whether the burst landed on one day. It can now.
  countriesDaily7: { dateRanges: RANGES.d7, dimensions: d("country", "date"), metrics: m("sessions", "keyEvents", "averageSessionDuration"), orderBys: [{ dimension: { dimensionName: "date" } }], limit: 400 },
  devices28: { dateRanges: RANGES.d28, dimensions: d("deviceCategory"), metrics: m("sessions", "keyEvents", "sessionKeyEventRate"), limit: 5 },
  // Growth League (LANE-RULES R27, 2026-09-26): the scorer needs every page's ORGANIC landing sessions by day —
  // the top-40 landing lists above cut off exactly the new pages the league is measuring, and organic-only is
  // the bot filter (the Singapore/China clusters land Direct). 28 days so a full generation is readable from
  // one night's file. tools/league/score.mjs reads these two.
  landingOrganicDaily28: { dateRanges: RANGES.d28, dimensions: d("landingPage", "date"), metrics: m("sessions", "keyEvents"), dimensionFilter: { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { value: "Organic Search" } } }, orderBys: [{ dimension: { dimensionName: "date" } }], limit: 5000 },
  // Oct 9 2026 (Retention Desk R13 pre-step, before the Mon Oct 12 baseline): chase_click + grade_click fire on the
  // sector index pages and were site-wide only; signup_view (R11) is the capture's exposure event. Per page from now on.
  // Oct 20 2026 (Box Desk, box screener spec §7): box_sort / box_filter / box_profile fire on /best-hobby-boxes-2026 only;
  // per page in pageClicks28 + pageClicks7, site-wide counts in summary.boxSort7 / boxFilter7 / boxProfile7. Adding names to
  // an inList filter leaves every existing row's count unchanged.
  pageClicks28: { dateRanges: RANGES.d28, dimensions: d("pagePath", "eventName"), metrics: m("eventCount"), dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: ["click", "buystrip_click", "buybox_click", "newsletter_signup", "chase_click", "grade_click", "signup_view", "box_sort", "box_filter", "box_profile"] } } }, limit: 2000 },
  // Oct 21 2026 (CoS weekly, BLOCKED "Measurement instruments missing" items 1-2). pageClicks7 is pageClicks28 on a
  // 7-day window, same dimensions, plus the click events the 28-day list predates (shop_click, fanatics_click,
  // track_card_from_page, search_miss_click) and card_page_view as the card-page exposure count. pageClicks28 is left
  // exactly as it was so its series does not break. Ordered by eventCount so a limit cut drops the smallest rows.
  // /card: the card page's eBay buttons fire grade_click (js/card-page.js -> SCH_GLK.track), which IS in both lists, so
  // no filter drops /card. GA4's pagePath strips the query string, so every /card?id=... reads as "/card"; cardClicks7
  // keeps the per-card split with pagePathPlusQueryString, restricted to /card paths.
  pageClicks7: { dateRanges: RANGES.d7, dimensions: d("pagePath", "eventName"), metrics: m("eventCount"), dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: PAGE_EVENTS7 } } }, orderBys: [{ metric: { metricName: "eventCount" }, desc: true }], limit: 2000 },
  // Q-011 (Build Loop, Nov 26 2026; BLOCKED "Measurement instrument queue", E24 per-page daily clicks): outbound clicks per
  // page per data day on the 7-day window (pagePath × date × eventName, OUTBOUND_EVENTS only), so a bet that names one page
  // can read its clicks day by day instead of only the 7-day sum.
  pageClicksDaily7: { dateRanges: RANGES.d7, dimensions: d("pagePath", "date", "eventName"), metrics: m("eventCount"), dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: [...OUTBOUND_EVENTS] } } }, orderBys: [{ dimension: { dimensionName: "date" } }], limit: 5000 },
  cardClicks7: { dateRanges: RANGES.d7, dimensions: d("pagePathPlusQueryString", "eventName"), metrics: m("eventCount"), dimensionFilter: { andGroup: { expressions: [{ filter: { fieldName: "eventName", inListFilter: { values: PAGE_EVENTS7 } } }, { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/card" } } }] } }, orderBys: [{ metric: { metricName: "eventCount" }, desc: true }], limit: 1000 },
  // Page x country (item 2), 7 days, top 500 by sessions. pageCountry7 = every page viewed (sessions here = sessions
  // that viewed the path); landingCountry7 = where the session started, with averageSessionDuration so the same
  // behavioural bot test as countries7 can run per landing page. derive() folds /card into summary.cardLanding7.
  pageCountry7: { dateRanges: RANGES.d7, dimensions: d("pagePath", "country"), metrics: m("sessions", "keyEvents", "screenPageViews", "userEngagementDuration"), orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 500 },
  landingCountry7: { dateRanges: RANGES.d7, dimensions: d("landingPage", "country"), metrics: m("sessions", "keyEvents", "averageSessionDuration"), orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 500 },
  // Growth League Distribution division (Mo, 2026-09-29): sessions that arrive on a league agent's tagged link
  // (utm_medium=league, utm_campaign=<agent>-<item>) and referral sessions by source domain (an outreach win is a
  // link another site writes, so it carries no UTM). tools/league/score.mjs reads both.
  leagueCampaignDaily28: { dateRanges: RANGES.d28, dimensions: d("sessionCampaignName", "sessionSource", "date"), metrics: m("sessions", "keyEvents"), dimensionFilter: { filter: { fieldName: "sessionMedium", stringFilter: { value: "league" } } }, limit: 2000 },
  referralDaily28: { dateRanges: RANGES.d28, dimensions: d("sessionSource", "date"), metrics: m("sessions", "keyEvents"), dimensionFilter: { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { value: "Referral" } } }, limit: 2000 },
  // Retention split (retention-split-exploration-sep07, built 2026-09-28 by the CoS on the Monday scan's 4th ask):
  // the surfaces-vs-guides split GA4's standard reports cannot show. Page views and returning-visitor page views per
  // path, and returning sessions by landing page, 28 days; derive() folds them into summary.retentionSplit28.
  pages7: { dateRanges: RANGES.d7, dimensions: d("pagePath"), metrics: m("screenPageViews", "activeUsers", "userEngagementDuration", "keyEvents"), orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }], limit: 150 },
  pagesReturning28: { dateRanges: RANGES.d28, dimensions: d("pagePath", "newVsReturning"), metrics: m("screenPageViews", "activeUsers", "keyEvents"), limit: 1000 },
  landingReturning28: { dateRanges: RANGES.d28, dimensions: d("landingPage", "newVsReturning"), metrics: m("sessions", "keyEvents"), limit: 1000 },
  // Q-104 (review Nov 29, Retention Fit Analyst): the same split over 7 days, so a retention bet can be read per landing page
  // inside a week. Optional; derive() folds it into summary.returningByLanding7.
  landingReturning7: { dateRanges: RANGES.d7, dimensions: d("landingPage", "newVsReturning"), metrics: m("sessions", "keyEvents"), limit: 1000 },
  // O-66 (CoS, Nov 2026; Night Crew Nov 25) — three reads so Black Friday week can be graded per page. All optional.
  // ebayClicksByLanding7/28: outbound-click events (OUTBOUND_EVENTS) by the page the SESSION started on, so a click two
  // pages deep is credited to the landing page that brought the visitor. aiLanding28: sessions from AI assistants by
  // landing page (source matched below; GA4 has no AI channel group of its own). buystrip_click by page needs no new
  // report: pageClicks7/28 already carry pagePath × eventName; derive() lifts it into summary.o66.buystripByPage7/28.
  ebayClicksByLanding7: { dateRanges: RANGES.d7, dimensions: d("landingPage", "eventName"), metrics: m("eventCount"), dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: [...OUTBOUND_EVENTS] } } }, orderBys: [{ metric: { metricName: "eventCount" }, desc: true }], limit: 1000 },
  ebayClicksByLanding28: { dateRanges: RANGES.d28, dimensions: d("landingPage", "eventName"), metrics: m("eventCount"), dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: [...OUTBOUND_EVENTS] } } }, orderBys: [{ metric: { metricName: "eventCount" }, desc: true }], limit: 2000 },
  aiLanding28: { dateRanges: RANGES.d28, dimensions: d("sessionSource", "landingPage"), metrics: m("sessions", "engagedSessions", "keyEvents"), dimensionFilter: { filter: { fieldName: "sessionSource", stringFilter: { matchType: "PARTIAL_REGEXP", value: AI_SOURCE_RE, caseSensitive: false } } }, orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 1000 },
  // No dimension → one totals row. sessionKeyEventRate here is GA4's own "sessions with a key event ÷ sessions",
  // which is what the UI's Traffic-acquisition total shows (5.59% on 2026-09-18), not key events ÷ sessions.
  // Q-085 (Build Loop, Nov 28 2026; CoS M-4): what a missed search typed. GA4's built-in searchTerm dimension is filled from an
  // event's search_term parameter (sent on search_miss and search_hit since Q-088, 0c4485d); no custom dimension is registered.
  // Optional: if GA4 rejects it, or every row is "(not set)", the field says so and the row goes needs-mo (a custom dimension).
  searchMissTerms28: { dateRanges: RANGES.d28, dimensions: d("searchTerm"), metrics: m("eventCount"), dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { value: "search_miss" } } }, orderBys: [{ metric: { metricName: "eventCount" }, desc: true }], limit: 51 },
  // Q-095 (Build Loop, Nov 29 2026; review Nov 28, BLOCKED "Measurement instrument queue"): the sign-up funnel by block.
  // js/signup.js sends location (the page's data-signup source) and variant (follow | tape | watchlist) on signup_view,
  // signup_submit and newsletter_signup. GA4 reads event parameters only through event-scoped custom dimensions, so this
  // report is optional: rejected (dimensions not registered) or all "(not set)" → signupByBlockNote says so (a GA4 admin sign-in).
  signupByBlock7: { dateRanges: RANGES.d7, dimensions: d("eventName", "customEvent:variant", "customEvent:location"), metrics: m("eventCount", "totalUsers"), dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: ["signup_view", "signup_submit", "newsletter_signup"] } } }, orderBys: [{ metric: { metricName: "eventCount" }, desc: true }], limit: 200 },
  totals28: { dateRanges: RANGES.d28, metrics: m("sessions", "activeUsers", "keyEvents", "sessionKeyEventRate", "engagementRate"), limit: 1 },
  totals7: { dateRanges: RANGES.d7, metrics: m("sessions", "activeUsers", "keyEvents", "sessionKeyEventRate", "engagementRate"), limit: 1 },
};

function b64url(buf) { return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/analytics.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const sig = crypto.sign("RSA-SHA256", Buffer.from(`${header}.${claim}`), sa.private_key);
  const assertion = `${header}.${claim}.${b64url(sig)}`;
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  if (!r.ok) throw new Error(`token exchange ${r.status}: ${await r.text()}`);
  return (await r.json()).access_token;
}

async function runReport(token, body) {
  const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY}:runReport`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`runReport ${r.status}: ${await r.text()}`);
  const j = await r.json();
  const dims = (j.dimensionHeaders || []).map((h) => h.name);
  const mets = (j.metricHeaders || []).map((h) => h.name);
  const rows = (j.rows || []).map((row) => {
    const o = {};
    (row.dimensionValues || []).forEach((v, i) => { o[dims[i]] = v.value; });
    (row.metricValues || []).forEach((v, i) => { o[mets[i]] = Number(v.value); });
    return o;
  });
  return { rows, rowCount: j.rowCount || rows.length };
}

// BOT FILTER (2026-09-20, Mo: "yes bot filter").
//
// GA4 CANNOT DO THIS ITSELF, and that is why it lives here. GA4 data filters support exactly two
// types — Internal traffic and Developer traffic. There is no country filter and no duration filter.
// Its built-in IAB bot exclusion is already on and does not catch this. So the choice is (a) block
// upstream so the sessions never fire, or (b) subtract them where the numbers are read. This is (b),
// and it is applied HERE because every lane reads this one file — fixing the denominator once fixes
// the Business Read, the Integrity Watch and the weekly together.
//
// THE TEST IS BEHAVIOURAL, NOT A COUNTRY LIST, on purpose. The Sep 19 watch made exactly this
// argument against its own prompt: its bar was a share test (">40% of US sessions") and the evidence
// was a duration test, so a literal reading would have let 0.149-second traffic through. Naming
// Singapore in code would catch this one burst and miss the next one from somewhere else. A country
// averaging under two seconds a session is not people, wherever it is.
//
// WHAT IT DOES NOT DO: delete anything. Both figures are always emitted — raw and clean, with the
// suspects named — because a filter nobody can audit is how a number quietly becomes wrong. Same
// rule as organic-beside-blended.
const BOT_MAX_AVG_SESSION_SEC = 2;   // a real visit is not under two seconds
const BOT_MIN_SESSIONS = 10;         // below this it is noise, not a cluster worth subtracting
// Second test (Oct 7 2026 weekly, iw-2026-10-06-note-1): Singapore ran 179–186 sessions a week at 3.8–4.3 s with ZERO
// key events and slipped the 2 s test three snapshots running (clean printed ~336 vs ~155 true). A country with >= 30
// sessions, no key event at all and an average under 10 s is a cluster, not readers. Still behavioural, still no names.
const BOT2_MIN_SESSIONS = 30, BOT2_MAX_AVG_SESSION_SEC = 10;
const isBot = (r) => r.averageSessionDuration != null && (
  ((r.sessions || 0) >= BOT_MIN_SESSIONS && r.averageSessionDuration < BOT_MAX_AVG_SESSION_SEC) ||
  ((r.sessions || 0) >= BOT2_MIN_SESSIONS && !(r.keyEvents > 0) && r.averageSessionDuration < BOT2_MAX_AVG_SESSION_SEC));

function botFilter(rep) {
  const rows = rep.countries7.rows || [];
  const suspects = rows.filter(isBot);
  const totalSessions = rows.reduce((s, r) => s + (r.sessions || 0), 0);
  const botSessions = suspects.reduce((s, r) => s + (r.sessions || 0), 0);
  const botKeyEvents = suspects.reduce((s, r) => s + (r.keyEvents || 0), 0);
  const cleanSessions = totalSessions - botSessions;
  const cleanKeyEvents = rows.reduce((s, r) => s + (r.keyEvents || 0), 0) - botKeyEvents;
  return {
    rule: `avg session < ${BOT_MAX_AVG_SESSION_SEC}s over >= ${BOT_MIN_SESSIONS} sessions, OR 0 key events + avg < ${BOT2_MAX_AVG_SESSION_SEC}s over >= ${BOT2_MIN_SESSIONS} sessions; 7d, by country`,
    suspects: suspects.map((r) => ({ country: r.country, sessions: r.sessions, keyEvents: r.keyEvents || 0, avgSessionSec: +(r.averageSessionDuration || 0).toFixed(3) })),
    botSessions7: botSessions,
    botShare7: totalSessions ? +(botSessions / totalSessions * 100).toFixed(2) : null,
    cleanSessions7: cleanSessions,
    cleanKeyEvents7: cleanKeyEvents,
    // keyEvents / sessions, NOT GA4's sessionKeyEventRate (which is sessions-with-a-key-event / sessions
    // and cannot be recomputed after subtracting rows). Labelled so nobody compares it to the blended
    // figure above and calls the difference a change in behaviour. Compare clean to clean.
    cleanKeyEventsPerSession7: cleanSessions ? +(cleanKeyEvents / cleanSessions * 100).toFixed(2) : null,
    rawKeyEventsPerSession7: totalSessions ? +(rows.reduce((s, r) => s + (r.keyEvents || 0), 0) / totalSessions * 100).toFixed(2) : null,
  };
}

// "Surfaces" = the return-visit product (Terminal home, /indices, the index pages, /watchlist, the Bangers board);
// "guides" = everything else. Shares are of page views / landing sessions, 28 days. Engagement per view is 7 days.
const SURFACE = /^\/(?:$|index(?:\.html)?$|indices(?:\.html)?$|watchlist|bowman-bangers|[a-z0-9-]*-index(?:\.html)?$)/;
function retentionSplit(rep) {
  const g = () => ({ views: 0, returningViews: 0, keyEvents: 0, landings: 0, returningLandings: 0, views7: 0, engagementSec7: 0 });
  const out = { surfaces: g(), guides: g() };
  const bucket = (p) => (SURFACE.test(String(p || "").replace(/\?.*$/, "")) ? out.surfaces : out.guides);
  for (const r of (rep.pagesReturning28 || {}).rows || []) { const b = bucket(r.pagePath); b.views += r.screenPageViews || 0; b.keyEvents += r.keyEvents || 0; if (r.newVsReturning === "returning") b.returningViews += r.screenPageViews || 0; }
  for (const r of (rep.landingReturning28 || {}).rows || []) { const b = bucket(r.landingPage); b.landings += r.sessions || 0; if (r.newVsReturning === "returning") b.returningLandings += r.sessions || 0; }
  for (const r of (rep.pages7 || {}).rows || []) { const b = bucket(r.pagePath); b.views7 += r.screenPageViews || 0; b.engagementSec7 += r.userEngagementDuration || 0; }
  for (const b of Object.values(out)) {
    b.returningViewShare = b.views ? +(b.returningViews / b.views * 100).toFixed(2) : null;
    b.returningLandingShare = b.landings ? +(b.returningLandings / b.landings * 100).toFixed(2) : null;
    b.engagementSecPerView7 = b.views7 ? +(b.engagementSec7 / b.views7).toFixed(1) : null;
    b.keyEventsPer100Views = b.views ? +(b.keyEvents / b.views * 100).toFixed(2) : null;
  }
  out.rule = "surfaces = / · /indices · *-index · /watchlist · /bowman-bangers; guides = every other path; 28d unless noted";
  return out;
}

function derive(rep) {
  const ch28 = rep.channels28.rows, ch7 = rep.channels7.rows;
  const pick = (rows, name) => rows.find((r) => r.sessionDefaultChannelGroup === name) || {};
  const tot = (rows, k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
  const org28 = pick(ch28, "Organic Search"), org7 = pick(ch7, "Organic Search");
  const ret28 = rep.returning28.rows.find((r) => r.newVsReturning === "returning") || {};
  const ret7 = rep.returning7.rows.find((r) => r.newVsReturning === "returning") || {};
  const ev = (rows, name) => (rows.find((r) => r.eventName === name) || {}).eventCount || 0;
  // Q-025 (Build Loop, Nov 26 2026, O-77 b): events7 is a top-60-by-count list, so a 1-count newsletter_signup can fall off it
  // and read 0. The sign-up funnel now reads the filtered per-day instruments7 report (summed over the 7 days) and keeps the
  // larger of the two, so a real sign-up is never lost to the cut. signup_submit / signup_view were not in the summary at all.
  const ins = (name) => (rep.instruments7 && Array.isArray(rep.instruments7.rows)) ? rep.instruments7.rows.filter((r) => r.eventName === name).reduce((a, r) => a + (Number(r.eventCount) || 0), 0) : 0;
  const funnel = (name) => Math.max(ev(rep.events7.rows, name), ins(name));
  return {
    // The two standing metric rulings (STATE.md, 2026-09-16): organic-channel KE rate beside the blended, never instead.
    sessions28: (rep.totals28.rows[0] || {}).sessions ?? tot(ch28, "sessions"), keyEvents28: (rep.totals28.rows[0] || {}).keyEvents ?? tot(ch28, "keyEvents"),
    // "blended" = GA4's session key event rate over all channels (sessions with ≥1 key event ÷ sessions), as the UI reports it.
    blendedKeyEventRate28: (rep.totals28.rows[0] || {}).sessionKeyEventRate != null ? +((rep.totals28.rows[0].sessionKeyEventRate) * 100).toFixed(2) : null,
    blendedKeyEventRate7: (rep.totals7.rows[0] || {}).sessionKeyEventRate != null ? +((rep.totals7.rows[0].sessionKeyEventRate) * 100).toFixed(2) : null,
    sessions7: (rep.totals7.rows[0] || {}).sessions ?? null, keyEvents7: (rep.totals7.rows[0] || {}).keyEvents ?? null,
    organicKeyEventRate28: org28.sessionKeyEventRate != null ? +(org28.sessionKeyEventRate * 100).toFixed(2) : null,
    organicKeyEventRate7: org7.sessionKeyEventRate != null ? +(org7.sessionKeyEventRate * 100).toFixed(2) : null,
    organicSessions28: org28.sessions || 0, directSessions28: pick(ch28, "Direct").sessions || 0,
    // averageSessionDuration is GA4's session-duration metric (seconds), NOT the UI's "average engagement time per session" — the two differ by design.
    directAvgSessionDurationSec28: pick(ch28, "Direct").averageSessionDuration != null ? Math.round(pick(ch28, "Direct").averageSessionDuration) : null,
    returningUsers28: ret28.activeUsers || 0, returningShare28: (() => { const all = tot(rep.returning28.rows, "activeUsers"); return all ? +((ret28.activeUsers || 0) / all * 100).toFixed(2) : null; })(),
    returningShare7: (() => { const all = tot(rep.returning7.rows, "activeUsers"); return all ? +((ret7.activeUsers || 0) / all * 100).toFixed(2) : null; })(),
    clicks7: ev(rep.events7.rows, "click"), buystripClicks7: ev(rep.events7.rows, "buystrip_click"), buyboxClicks7: ev(rep.events7.rows, "buybox_click"),
    trackCardFromPage7: ev(rep.events7.rows, "track_card_from_page"), newsletterSignup7: funnel("newsletter_signup"), signupSubmit7: funnel("signup_submit"), signupView7: funnel("signup_view"),
    // Q-073 (Build Loop, Nov 28 2026; CoS L-6): every settled search is counted, hit or miss (both boxes send location home | header).
    searchHits7: funnel("search_hit"), searchMisses7: funnel("search_miss"),
    // Q-085: top 50 missed-search terms, 28 days, with counts; null when the report was skipped; [] with a note when GA4 holds none.
    ...searchMissTerms(rep),
    // Q-095: signup_view / signup_submit / newsletter_signup by variant × location, 7 days; null + note when GA4 cannot split it.
    ...signupByBlock(rep),
    ...returningByLanding(rep),
    // box screener (Box Desk, Oct 20 2026; spec §7 kill read: ≥ 25% of BHB sessions interact by Nov 19, < 10% by Dec 17 strips it back)
    boxSort7: ev(rep.events7.rows, "box_sort"), boxFilter7: ev(rep.events7.rows, "box_filter"), boxProfile7: ev(rep.events7.rows, "box_profile"),
    keyEventsYesterday: (rep.daily28.rows.at(-1) || {}).keyEvents ?? null, sessionsYesterday: (rep.daily28.rows.at(-1) || {}).sessions ?? null,
    // Q-111 (Build Loop, Nov 30 2026; iw-2026-09-20-2, desk shape Sep 24): the newest daily row is read ~17 h after its day closes
    // and is provisional; the day before it is the newest settled day. Both are written; quote the settled one as "yesterday".
    yesterdayProvisional: true,
    settledDay: (() => { const r = rep.daily28.rows.at(-2); return r ? { date: r.date ?? null, keyEvents: r.keyEvents ?? null, sessions: r.sessions ?? null } : null; })(),
    topCountry7: (rep.countries7.rows[0] || {}).country || null, nonUSTopCountry7: (rep.countries7.rows.find((r) => r.country !== "United States") || {}),
    // Raw figures stay above, unchanged. The bot-adjusted pair sits beside them, never instead of them.
    bots: botFilter(rep),
    retentionSplit28: retentionSplit(rep),
    // Oct 21 2026 (BLOCKED instruments item 3): user counts in every history row so clean N1 has a 7-day series.
    activeUsers7: (rep.totals7.rows[0] || {}).activeUsers ?? null, activeUsers28: (rep.totals28.rows[0] || {}).activeUsers ?? null,
    returningUsers7: rep.returning7.rows.length ? (ret7.activeUsers || 0) : null,
    ...cardRead(rep),
    o66: o66Read(rep),
  };
}

// O-66 (Night Crew Nov 25 2026): per-page reads for grading Black Friday week. Each part is null when its source report is
// missing (optional reports), so a gap never reads as a zero. Lists are sorted high to low and cut at 40.
function o66Read(rep) {
  const top = (map) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([page, n]) => ({ page, n }));
  const byPage = (rows, field, keep) => { if (!rows) return null; const mp = new Map(); for (const r of rows) { if (!keep(r)) continue; const k = String(r[field] || "(not set)"); mp.set(k, (mp.get(k) || 0) + (r.eventCount || 0)); } return top(mp); };
  const isBs = (r) => r.eventName === "buystrip_click", isOut = (r) => OUTBOUND_EVENTS.has(r.eventName);
  const ai = rep.aiLanding28 && rep.aiLanding28.rows;
  let aiRead = null;
  if (ai) {
    const src = new Map(), land = new Map(); let sessions = 0, keyEvents = 0;
    for (const r of ai) {
      const s = r.sessions || 0; sessions += s; keyEvents += r.keyEvents || 0;
      const k = String(r.sessionSource || "(not set)").toLowerCase(); src.set(k, (src.get(k) || 0) + s);
      const l = land.get(r.landingPage) || { page: r.landingPage, sessions: 0, engagedSessions: 0, keyEvents: 0, sources: {} };
      l.sessions += s; l.engagedSessions += r.engagedSessions || 0; l.keyEvents += r.keyEvents || 0; l.sources[k] = (l.sources[k] || 0) + s; land.set(r.landingPage, l);
    }
    aiRead = { sessions28: sessions, keyEvents28: keyEvents, bySource28: top(src).map((x) => ({ source: x.page, sessions: x.n })), byLanding28: [...land.values()].sort((a, b) => b.sessions - a.sessions).slice(0, 40) };
  }
  return {
    buystripByPage7: byPage(rep.pageClicks7 && rep.pageClicks7.rows, "pagePath", isBs),
    buystripByPage28: byPage(rep.pageClicks28 && rep.pageClicks28.rows, "pagePath", isBs),
    ebayClicksByLanding7: byPage(rep.ebayClicksByLanding7 && rep.ebayClicksByLanding7.rows, "landingPage", isOut),
    ebayClicksByLanding28: byPage(rep.ebayClicksByLanding28 && rep.ebayClicksByLanding28.rows, "landingPage", isOut),
    aiByLanding: aiRead,
    rule: "outbound = OUTBOUND_EVENTS; by landing = the page the session started on; AI = sessionSource matching AI_SOURCE_RE (28d); raw counts, no bot filter (apply summary.bots when reading)",
  };
}

// /card reads (Oct 21 2026). Outbound clicks and card_page_view on /card* paths (7d), and /card landings split by the
// countries7 bot verdict: a landing from a country the bot filter flags counts as bot, every other one as clean.
// Null when the source report is missing (optional reports), so a gap never reads as a zero.
function cardRead(rep) {
  const out = {};
  const pc = rep.pageClicks7 && rep.pageClicks7.rows;
  if (pc) {
    let clicks = 0, views = 0; const byEvent = {};
    for (const r of pc) {
      if (!CARD_PATH.test(String(r.pagePath || ""))) continue;
      if (r.eventName === "card_page_view") views += r.eventCount || 0;
      else if (OUTBOUND_EVENTS.has(r.eventName)) { clicks += r.eventCount || 0; byEvent[r.eventName] = (byEvent[r.eventName] || 0) + (r.eventCount || 0); }
    }
    out.cardPageClicks7 = clicks; out.cardPageViews7 = views; out.cardPageClicksByEvent7 = byEvent;
  } else { out.cardPageClicks7 = null; out.cardPageViews7 = null; }
  const lc = rep.landingCountry7 && rep.landingCountry7.rows;
  if (lc) {
    const botCountries = new Set(((rep.countries7 || {}).rows || []).filter(isBot).map((r) => r.country));
    const o = { sessions: 0, keyEvents: 0, botSessions: 0, cleanSessions: 0, cleanKeyEvents: 0, cleanCountries: [] };
    const byC = new Map();
    for (const r of lc) {
      if (!CARD_PATH.test(String(r.landingPage || ""))) continue;
      const s = r.sessions || 0, k = r.keyEvents || 0;
      o.sessions += s; o.keyEvents += k;
      if (botCountries.has(r.country)) { o.botSessions += s; continue; }
      o.cleanSessions += s; o.cleanKeyEvents += k;
      const c = byC.get(r.country) || { country: r.country, sessions: 0, keyEvents: 0, durW: 0 };
      c.sessions += s; c.keyEvents += k; c.durW += (r.averageSessionDuration || 0) * s; byC.set(r.country, c);
    }
    o.cleanCountries = [...byC.values()].sort((a, b) => b.sessions - a.sessions).slice(0, 15)
      .map((c) => ({ country: c.country, sessions: c.sessions, keyEvents: c.keyEvents, avgSessionSec: c.sessions ? +(c.durW / c.sessions).toFixed(3) : null }));
    o.rule = "landingPage matches /card* (7d, landingCountry7 top 500); bot = country flagged by summary.bots (countries7)";
    out.cardLanding7 = o;
  } else out.cardLanding7 = null;
  // Q-052 (review Nov 26, CEO ask): /card* page views ex-bots. pageCountry7 (pagePath x country, top 500) minus the
  // countries the countries7 bot test flags. Null when pageCountry7 is missing, so a gap never reads as a zero.
  const pcc = rep.pageCountry7 && rep.pageCountry7.rows;
  if (pcc) {
    const botCountries = new Set(((rep.countries7 || {}).rows || []).filter(isBot).map((r) => r.country));
    let views = 0, botViews = 0, cnViews = 0;
    for (const r of pcc) {
      if (!CARD_PATH.test(String(r.pagePath || ""))) continue;
      const v = r.screenPageViews || 0;
      if (botCountries.has(r.country)) botViews += v; else { views += v; if (r.country === "China") cnViews += v; }
    }
    out.cardViews7Clean = views; out.cardViews7Bot = botViews;
    // Q-078 (Build Loop, Nov 28 2026; review Nov 27 Moved · Instrument: 11 of 14 clean card views were China at 0.2 s):
    // the same clean count minus country "China". Beside cardViews7Clean, which is unchanged (no bot-rule change).
    out.cardViews7CleanExCN = views - cnViews;
    out.cardViews7CleanExCNRule = "cardViews7Clean minus pageCountry7 rows with country \"China\"";
    out.cardViews7Rule = "screenPageViews on pagePath matching /card* (7d, pageCountry7 top 500) minus countries flagged by summary.bots (countries7)";
  } else { out.cardViews7Clean = null; out.cardViews7Bot = null; out.cardViews7CleanExCN = null; }
  return out;
}

function searchMissTerms(rep) {
  const r = rep.searchMissTerms28;
  if (!r || !Array.isArray(r.rows)) return { searchMissTerms28: null, searchMissTermsNote: "report skipped (GA4 rejected searchTerm or the call failed)" };
  const rows = r.rows.filter((x) => x.searchTerm && x.searchTerm !== "(not set)").slice(0, 50).map((x) => ({ term: String(x.searchTerm).slice(0, 80), count: x.eventCount || 0 }));
  const notSet = r.rows.filter((x) => x.searchTerm === "(not set)").reduce((n, x) => n + (x.eventCount || 0), 0);
  return { searchMissTerms28: rows, searchMissTermsNote: rows.length ? null : notSet ? `all ${notSet} search_miss events are (not set): searchTerm is not filled from search_term; needs an event-scoped custom dimension` : "no search_miss event with a search_term yet (sent since Nov 28, Q-088)" };
}

function signupByBlock(rep) {
  const r = rep.signupByBlock7;
  const NEED = "needs event-scoped custom dimensions variant and location registered in GA4 admin";
  if (!r || !Array.isArray(r.rows)) return { signupByBlock7: null, signupByBlockNote: `report skipped (GA4 rejected customEvent:variant / customEvent:location or the call failed): ${NEED}` };
  const ns = (v) => !v || v === "(not set)";
  const rows = r.rows.filter((x) => !(ns(x["customEvent:variant"]) && ns(x["customEvent:location"]))).map((x) => ({ event: x.eventName, variant: ns(x["customEvent:variant"]) ? null : String(x["customEvent:variant"]).slice(0, 40), location: ns(x["customEvent:location"]) ? null : String(x["customEvent:location"]).slice(0, 80), count: x.eventCount || 0, users: x.totalUsers || 0 }));
  const notSet = r.rows.filter((x) => ns(x["customEvent:variant"]) && ns(x["customEvent:location"])).reduce((n, x) => n + (x.eventCount || 0), 0);
  return { signupByBlock7: rows, signupByBlockNote: rows.length ? null : notSet ? `all ${notSet} sign-up events are (not set): ${NEED}` : "no sign-up event in the last 7 days" };
}

// Q-104: landing paths with at least one returning session in 7 days (sessions, returningSessions, keyEvents), high to low
// by returning sessions, top 25. Null with a note when the optional report is missing, so a gap never reads as a zero.
function returningByLanding(rep) {
  const r = rep.landingReturning7;
  if (!r || !Array.isArray(r.rows)) return { returningByLanding7: null, returningByLandingNote: "report skipped (landingReturning7 rejected or the call failed)" };
  const by = new Map();
  for (const x of r.rows) {
    const k = x.landingPage || "(not set)";
    const b = by.get(k) || { path: k, sessions: 0, returningSessions: 0, keyEvents: 0 };
    b.sessions += x.sessions || 0; b.keyEvents += x.keyEvents || 0;
    if (x.newVsReturning === "returning") b.returningSessions += x.sessions || 0;
    by.set(k, b);
  }
  const rows = [...by.values()].filter((b) => b.returningSessions > 0).sort((a, b) => b.returningSessions - a.returningSessions || b.sessions - a.sessions).slice(0, 25);
  return { returningByLanding7: rows, returningByLandingNote: rows.length ? null : "no returning session in the last 7 days" };
}

async function main() {
  if (DRY) { console.log(JSON.stringify({ property: PROPERTY, reports: REPORTS, searchFields: ["searchHits7", "searchMisses7", "searchMissTerms28"], cardFields: ["cardViews7Clean", "cardViews7CleanExCN", "cardViews7Bot"], signupFields: ["signupByBlock7", "signupByBlockNote"], retentionFields: ["returningByLanding7", "returningByLandingNote"], dayFields: ["keyEventsYesterday", "sessionsYesterday", "yesterdayProvisional", "settledDay"] }, null, 2)); return; }
  let token = process.env.GA4_ACCESS_TOKEN;
  if (!token) {
    const keyRaw = process.env.GA4_SA_KEY;
    if (!keyRaw) { console.error("Neither GA4_ACCESS_TOKEN (Workload Identity, the normal path in Actions) nor GA4_SA_KEY is set — nothing read, nothing written. See claude/handoffs/ga4-snapshot-2026-09-18.md"); process.exit(2); }
    token = await accessToken(JSON.parse(keyRaw));
  }
  const rep = {};
  // The two distribution reports (added 2026-09-29) are optional: if GA4 rejects one, the snapshot still ships.
  // The Oct 21 2026 instrument reports are optional too: a rejected new report must never cost the nightly file.
  const OPTIONAL = new Set(["searchMissTerms28", "signupByBlock7", "landingReturning7", "leagueCampaignDaily28", "referralDaily28", "pageClicks7", "cardClicks7", "pageCountry7", "landingCountry7", "instruments7", "ebayClicksByLanding7", "ebayClicksByLanding28", "aiLanding28", "pageClicksDaily7"]);
  for (const [name, body] of Object.entries(REPORTS)) {
    if (!OPTIONAL.has(name)) { rep[name] = await runReport(token, body); continue; }
    try { rep[name] = await runReport(token, body); } catch (e) { console.error(`optional report ${name} skipped: ${String(e.message || e).slice(0, 200)}`); }
  }
  // daily28 completeness (Nov 16 2026): 28 rows, one per date. A short pull is retried twice (10 s, 30 s); a date still missing
  // is read alone and spliced in (marked backfilled); a date GA4 still won't return is listed, so readers state the gap.
  const missingDays = () => { const have = new Set(rep.daily28.rows.map((r) => r.date)); return DAYS28.filter((x) => !have.has(x)); };
  for (const wait of [10000, 30000]) {
    if (!missingDays().length) break;
    console.error(`daily28 short (${rep.daily28.rows.length}/28, missing ${missingDays().join(",")}) — retry in ${wait / 1000}s`);
    await sleep(wait);
    try { const again = await runReport(token, REPORTS.daily28); if (again.rows.length >= rep.daily28.rows.length) rep.daily28 = again; } catch (e) { console.error(`daily28 retry failed: ${String(e.message || e).slice(0, 200)}`); }
  }
  const backfilled = [];
  for (const day8 of missingDays()) {
    const iso = `${day8.slice(0, 4)}-${day8.slice(4, 6)}-${day8.slice(6, 8)}`;
    try {
      const one = await runReport(token, { ...REPORTS.daily28, dateRanges: [{ startDate: iso, endDate: iso }] });
      const row = one.rows.find((r) => r.date === day8);
      if (row) { rep.daily28.rows.push({ ...row, _backfilled: true }); backfilled.push(day8); }
    } catch (e) { console.error(`daily28 backfill ${iso} failed: ${String(e.message || e).slice(0, 200)}`); }
  }
  rep.daily28.rows.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  rep.daily28.check = { start: RANGES.d28[0].startDate, end: END, expected: 28, got: rep.daily28.rows.length, backfilled, missing: missingDays() };
  if (rep.daily28.check.missing.length) console.error(`daily28 still missing ${rep.daily28.check.missing.join(",")} after retries — written to reports.daily28.check.missing`);
  const generatedAt = new Date().toISOString();
  // The "yesterday" the ranges end on. Oct 28 2026 (Measure Oct 27 instruments row): the UTC clock labelled an off-schedule
  // 00:00–07:00Z run one day late, because GA4's "yesterday" is property (Pacific) time. The last daily28 row is the truth.
  const lastD = String((rep.daily28.rows.at(-1) || {}).date || "");
  const day = /^\d{8}$/.test(lastD) ? `${lastD.slice(0, 4)}-${lastD.slice(4, 6)}-${lastD.slice(6, 8)}` : new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const summary = derive(rep);
  const latest = { _comment: "GA4 nightly snapshot — read-only Data API pull by tools/ga4-snapshot.mjs. Windows end on 'yesterday' (GA4 finishes processing a day ~24h after it ends). Rates are percentages. Never a source of user-level data.", property: PROPERTY, generatedAt, day, summary, reports: rep };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "ga4-latest.json"), JSON.stringify(latest, null, 1) + "\n");
  const histPath = path.join(OUT, "ga4-history.json");
  let hist = { _comment: "One row per day (the 'day' the windows end on): the summary block of that night's ga4-latest.json. Trailing-median material for the Integrity Watch.", rows: [] };
  if (fs.existsSync(histPath)) { try { hist = JSON.parse(fs.readFileSync(histPath, "utf8")); } catch { /* start over */ } }
  // Q-229 (Build Loop, Dec 29 2026; measure 12-28 defect row): while the site was down (www 402 from Dec 20) daily28's last row
  // stayed on Dec 19, so every nightly run re-wrote the Dec 19 history row with an empty-window snapshot and lost its values.
  // When the data day is behind the window end and the day already has a row, keep that row. A re-pull with --end <day> still replaces it.
  const keepRow = day < END && (hist.rows || []).some((r) => r.day === day);
  if (keepRow) console.log(`ga4-snapshot: history row ${day} kept (data day behind window end ${END}); ga4-latest.json written`);
  else {
  hist.rows = (hist.rows || []).filter((r) => r.day !== day);
  // O-66 lists are cut to the top 10 in history (the full top 40 lives in ga4-latest.json) so the 400-night file stays small.
  const cut = (a) => (Array.isArray(a) ? a.slice(0, 10) : a);
  const o66h = summary.o66 ? { ...summary.o66, buystripByPage7: cut(summary.o66.buystripByPage7), buystripByPage28: cut(summary.o66.buystripByPage28), ebayClicksByLanding7: cut(summary.o66.ebayClicksByLanding7), ebayClicksByLanding28: cut(summary.o66.ebayClicksByLanding28), aiByLanding: summary.o66.aiByLanding ? { ...summary.o66.aiByLanding, byLanding28: cut(summary.o66.aiByLanding.byLanding28) } : null } : null;
  hist.rows.push({ day, generatedAt, ...summary, o66: o66h });
  hist.rows.sort((a, b) => a.day.localeCompare(b.day));
  hist.rows = hist.rows.slice(-400);
  fs.writeFileSync(histPath, JSON.stringify(hist, null, 1) + "\n");
  }
  console.log(`ga4-snapshot ${day}: sessions28 ${summary.sessions28} · KE28 ${summary.keyEvents28} (blended ${summary.blendedKeyEventRate28}% · organic ${summary.organicKeyEventRate28}%) · returning28 ${summary.returningShare28}% · clicks7 ${summary.clicks7} · card clicks7 ${summary.cardPageClicks7} · buystrip7 ${summary.buystripClicks7} · KE yesterday ${summary.keyEventsYesterday}`);
}

main().catch((e) => { console.error(String(e && e.stack || e)); process.exit(1); });
