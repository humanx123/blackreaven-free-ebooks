const ALLOWED_ORIGIN = "https://humanx123.github.io";
const EVENTS = new Set(["view", "download", "donate", "star_link", "share"]);
const COUNTRIES = new Set([
  "US", "MX", "CA", "GB", "DE", "FR", "ES", "IT", "BR", "AR", "CO", "CL", "PE", "JP", "KR", "CN", "IN", "AU",
]);

function headers(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
}

function response(body, status, origin, type = "application/json; charset=utf-8") {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { ...headers(origin), "Content-Type": type },
  });
}

function sourceCategory(request) {
  const value = request.headers.get("Referer");
  if (!value) return "direct_or_private";
  try {
    const host = new URL(value).hostname.toLowerCase();
    if (host === "github.com" || host.endsWith(".github.com")) return "github";
    if (["google.", "bing.com", "duckduckgo.com", "search.yahoo."].some((d) => host.includes(d))) return "search";
    if (["facebook.com", "instagram.com", "tiktok.com", "x.com", "twitter.com", "reddit.com", "t.co"].some((d) => host === d || host.endsWith(`.${d}`))) return "social";
    if (host === "humanx123.github.io") return "internal";
    return "other_referrer";
  } catch {
    return "direct_or_private";
  }
}

async function collect(request, env, origin) {
  if (origin !== ALLOWED_ORIGIN) return response({ error: "origin_not_allowed" }, 403, origin);
  if (!env.DB) return response({ error: "stats_unavailable" }, 503, origin);
  let body;
  try {
    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > 1024) return response({ error: "payload_too_large" }, 413, origin);
    body = await request.json();
  } catch {
    return response({ error: "invalid_json" }, 400, origin);
  }
  if (!body || !EVENTS.has(body.event)) return response({ error: "invalid_event" }, 400, origin);
  const day = new Date().toISOString().slice(0, 10);
  const countryValue = request.cf?.country || request.headers.get("CF-IPCountry") || "XX";
  const country = /^[A-Z]{2}$/.test(countryValue) && COUNTRIES.has(countryValue) ? countryValue : "other";
  const source = sourceCategory(request);
  try {
    await env.DB.prepare(
      "INSERT INTO daily_stats (day, event, country, source, count) VALUES (?, ?, ?, ?, 1) ON CONFLICT(day, event, country, source) DO UPDATE SET count = count + 1",
    ).bind(day, body.event, country, source).run();
    return new Response(null, { status: 204, headers: headers(origin) });
  } catch {
    return response({ error: "stats_unavailable" }, 503, origin);
  }
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function dashboard(request, env, origin) {
  const expected = env.ADMIN_TOKEN;
  const supplied = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!expected || !safeEqual(supplied, expected)) return response({ error: "unauthorized" }, 401, origin);
  if (!env.DB) return response({ error: "stats_unavailable" }, 503, origin);
  try {
    const [totals, daily, countries, sources] = await Promise.all([
      env.DB.prepare("SELECT event, SUM(count) AS count FROM daily_stats GROUP BY event").all(),
      env.DB.prepare("SELECT day, event, SUM(count) AS count FROM daily_stats WHERE day >= date('now', '-30 days') GROUP BY day, event ORDER BY day").all(),
      env.DB.prepare("SELECT country, SUM(count) AS count FROM daily_stats GROUP BY country ORDER BY count DESC").all(),
      env.DB.prepare("SELECT source, SUM(count) AS count FROM daily_stats GROUP BY source ORDER BY count DESC").all(),
    ]);
    const countryRows = countries.results || [];
    const visibleCountries = countryRows.filter((row) => Number(row.count) >= 5);
    const suppressed = countryRows.filter((row) => Number(row.count) < 5).reduce((n, row) => n + Number(row.count || 0), 0);
    if (suppressed) visibleCountries.push({ country: "suppressed", count: suppressed });
    return response({ totals: totals.results || [], daily: daily.results || [], countries: visibleCountries, sources: sources.results || [] }, 200, origin);
  } catch {
    return response({ error: "stats_unavailable" }, 503, origin);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin) });
    if (url.pathname === "/collect" && request.method === "POST") return collect(request, env, origin);
    if (url.pathname === "/stats" && request.method === "GET") return dashboard(request, env, origin);
    if (url.pathname === "/health" && request.method === "GET") return response({ ok: true }, 200, origin);
    return response({ error: "not_found" }, 404, origin);
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(env.DB.prepare("DELETE FROM daily_stats WHERE day < date('now', '-13 months')").run());
  },
};
