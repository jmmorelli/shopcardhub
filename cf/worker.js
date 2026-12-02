// Cloudflare Worker entry for shopcardhub.com (Vercel → Cloudflare move, Dec 2026, CoS).
//
// Static files are served by Workers Static Assets straight from ./dist (built by tools/cf-build.mjs) and never
// reach this code — they are free and unlimited. Only /api/* (no matching file) lands here.
//
// The functions in api/ are untouched Vercel-style handlers `(req, res)`. adapt() gives them a Vercel-shaped req/res
// and turns the result into a Response, so the same files still run on Vercel until cutover and nothing forks.
//
// Edge cache: Vercel's CDN honoured `s-maxage` / `stale-while-revalidate` on function responses; that cache is what
// keeps page views from spending the shared 5k/day eBay Browse budget. Cloudflare does not cache Worker output on its
// own, so cachedRun() reproduces it with the Cache API (per data centre, not global — watch /api/ebay-quota the first
// days after cutover).

import auctions from "../api/auctions.js";
import comps from "../api/comps.js";
import cronSnapshot from "../api/cron-snapshot.js";
import deals from "../api/deals.js";
import decisions from "../api/decisions.js";
import ebayQuota from "../api/ebay-quota.js";
import ebay from "../api/ebay.js";
import room from "../api/room.js";
import subscribe from "../api/subscribe.js";
import trackSignal from "../api/track-signal.js";

const ROUTES = {
  "/api/auctions": auctions,
  "/api/comps": comps,
  "/api/cron-snapshot": cronSnapshot,
  "/api/deals": deals,
  "/api/decisions": decisions,
  "/api/ebay-quota": ebayQuota,
  "/api/ebay": ebay,
  "/api/room": room,
  "/api/subscribe": subscribe,
  "/api/track-signal": trackSignal,
};

const OWN_HOSTS = new Set(["www.shopcardhub.com", "shopcardhub.com"]);

// The functions read their own static files over HTTP (api/_lib/feed.js, comps.js → /data/watchlist.json).
// A Worker fetching its own custom domain is a wasted subrequest at best and a loop at worst, so same-site,
// non-API URLs are answered from the asset binding directly.
let ASSETS = null;
const realFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = (input, init) => {
  try {
    const u = new URL(typeof input === "string" ? input : input.url);
    if (ASSETS && OWN_HOSTS.has(u.hostname) && !u.pathname.startsWith("/api/")) {
      return ASSETS.fetch(new Request(u.toString(), init));
    }
  } catch { /* not a URL we can read — fall through */ }
  return realFetch(input, init);
};

export default {
  async fetch(request, env, ctx) {
    ASSETS = env.ASSETS;
    // Secrets and vars are on env; the handlers read process.env (populated by default for compat dates
    // >= 2025-04-01 — this is a belt-and-braces copy for anything set after the isolate started).
    for (const [k, v] of Object.entries(env)) if (typeof v === "string" && process.env[k] === undefined) process.env[k] = v;

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "").replace(/\.js$/, "");
    const handler = ROUTES[path];
    if (!handler) {
      if (url.pathname.startsWith("/api/")) return json(404, { error: "Not found." });
      return env.ASSETS.fetch(request); // not normally reached: assets answer first
    }
    if (request.method === "GET" || request.method === "HEAD") return cachedRun(handler, request, ctx);
    return adapt(handler, request);
  },
};

// ---------- edge cache (s-maxage + stale-while-revalidate, like Vercel) ----------

function parseCC(v) {
  const out = {};
  for (const part of String(v || "").toLowerCase().split(",")) {
    const [k, val] = part.trim().split("=");
    if (k) out[k] = val === undefined ? true : Number(val);
  }
  return out;
}

async function cachedRun(handler, request, ctx) {
  const cache = caches.default;
  const key = new Request(new URL(request.url).toString(), { method: "GET" });
  const hit = await cache.match(key);
  if (hit) {
    const stored = Number(hit.headers.get("x-sch-stored") || 0);
    const sMax = Number(hit.headers.get("x-sch-smaxage") || 0);
    const age = Math.max(0, Math.floor((Date.now() - stored) / 1000));
    if (age < sMax) return finish(hit, "HIT", age);
    // stale but inside the SWR window (it is still in cache): serve it, refresh once in the background
    ctx.waitUntil(fill(handler, request, cache, key, true));
    return finish(hit, "STALE", age);
  }
  const res = await fill(handler, request, cache, key, false);
  return finish(res, "MISS", 0);
}

const refreshing = new Set();
async function fill(handler, request, cache, key, background) {
  if (background) {
    if (refreshing.has(key.url)) return;
    refreshing.add(key.url);
  }
  try {
    const res = await adapt(handler, request);
    const cc = parseCC(res.headers.get("cache-control"));
    const sMax = Number.isFinite(cc["s-maxage"]) ? cc["s-maxage"] : 0;
    const swr = Number.isFinite(cc["stale-while-revalidate"]) ? cc["stale-while-revalidate"] : 0;
    if (sMax > 0 && !cc["no-store"] && !cc.private && !res.headers.has("set-cookie")) {
      const copy = new Response(res.clone().body, res);
      copy.headers.set("cache-control", `public, max-age=${sMax + swr}`);
      copy.headers.set("x-sch-stored", String(Date.now()));
      copy.headers.set("x-sch-smaxage", String(sMax));
      await cache.put(key, copy);
    }
    return res;
  } finally {
    if (background) refreshing.delete(key.url);
  }
}

function finish(res, state, age) {
  const out = new Response(res.body, res);
  // what the browser sees: the handler's own Cache-Control (s-maxage is ignored by browsers, as on Vercel)
  out.headers.delete("x-sch-stored");
  out.headers.delete("x-sch-smaxage");
  out.headers.set("x-sch-cache", state);
  if (age) out.headers.set("age", String(age));
  return out;
}

// ---------- Vercel (req, res) adapter ----------

async function adapt(handler, request) {
  const url = new URL(request.url);
  const headers = {};
  request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) { headers["x-forwarded-for"] = ip; headers["x-real-ip"] = ip; }
  headers["x-forwarded-host"] = url.host;
  headers["x-forwarded-proto"] = url.protocol.replace(":", "");

  const query = {};
  for (const [k, v] of url.searchParams) {
    if (k in query) query[k] = [].concat(query[k], v);
    else query[k] = v;
  }

  let body;
  if (!["GET", "HEAD"].includes(request.method)) {
    const raw = await request.text();
    const ct = (headers["content-type"] || "").toLowerCase();
    if (ct.includes("application/json")) {
      try { body = raw ? JSON.parse(raw) : {}; } catch { return json(400, { error: "Invalid JSON body." }); }
    } else if (ct.includes("application/x-www-form-urlencoded")) {
      body = Object.fromEntries(new URLSearchParams(raw));
    } else {
      body = raw;
    }
  }

  const req = {
    method: request.method,
    url: url.pathname + url.search,
    headers,
    query,
    body,
    cookies: Object.fromEntries(String(headers.cookie || "").split(/;\s*/).filter(Boolean).map((c) => {
      const i = c.indexOf("=");
      return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))];
    })),
  };

  let done;
  const ended = new Promise((r) => { done = r; });
  const out = new Headers();
  const res = {
    statusCode: 200,
    headersSent: false,
    status(code) { this.statusCode = code; return this; },
    setHeader(k, v) {
      out.delete(k);
      for (const one of [].concat(v)) out.append(k, String(one));
      return this;
    },
    getHeader(k) { return out.get(k) ?? undefined; },
    removeHeader(k) { out.delete(k); },
    json(obj) {
      if (!out.has("content-type")) out.set("content-type", "application/json; charset=utf-8");
      return this.end(JSON.stringify(obj));
    },
    send(b) {
      if (b !== null && typeof b === "object" && !(b instanceof Uint8Array) && !(b instanceof ArrayBuffer)) return this.json(b);
      if (typeof b === "string" && !out.has("content-type")) out.set("content-type", "text/html; charset=utf-8");
      return this.end(b);
    },
    redirect(a, b) {
      const [code, loc] = typeof a === "number" ? [a, b] : [307, a];
      this.statusCode = code; out.set("location", loc); return this.end();
    },
    write(chunk) { (this._chunks ||= []).push(chunk); return true; },
    end(b) {
      if (this.headersSent) return this;
      this.headersSent = true;
      let payload = b;
      if (this._chunks) payload = this._chunks.join("") + (b ?? "");
      done(payload === undefined || request.method === "HEAD" ? null : payload);
      return this;
    },
  };

  try {
    await handler(req, res);
  } catch (err) {
    if (!res.headersSent) {
      console.error(JSON.stringify({ fn: url.pathname, error: String(err && err.stack || err).slice(0, 800) }));
      return json(500, { error: "Function crashed.", detail: String(err && err.message || err).slice(0, 300) });
    }
  }
  if (!res.headersSent) {
    // handler returned without answering (Vercel would time out) — answer instead of hanging
    return json(500, { error: "Function returned no response." });
  }
  const payload = await ended;
  const status = res.statusCode;
  const nullBody = status === 204 || status === 304;
  return new Response(nullBody ? null : payload, { status, headers: out });
}

function json(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
