// bot.ts
import { appendFileSync } from "node:fs";

// node_modules/hunterkiller-sdk/ts/index.mjs
var BASE_URL = "https://hunterkiller.io";
var HunterKillerError = class extends Error {
  constructor(status, body) {
    super(`HTTP ${status}: ${JSON.stringify(body)}`);
    this.status = status;
    this.body = body;
  }
  status;
  body;
};
function headers(o, accept) {
  const env2 = globalThis.process?.env;
  const key = o.key ?? env2?.HK_API_KEY;
  const h = { Accept: accept };
  if (key) h.Authorization = `Bearer ${key}`;
  return h;
}
async function get(path, params, o, accept = "application/json") {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== void 0 && v !== null) q.set(k, String(v));
  const f = o.fetch ?? fetch;
  const res = await f(`${o.baseUrl ?? BASE_URL}${path}${q.size ? "?" + q : ""}`, { headers: headers(o, accept) });
  if (!res.ok) {
    let body;
    try {
      body = await res.json();
    } catch {
      body = await res.text().catch(() => "");
    }
    throw new HunterKillerError(res.status, body);
  }
  return res;
}
async function deskRead(symbol, position = {}, o = {}) {
  const res = await get("/api/v1/desk_read", { symbol, ...position, ref: "hunterkiller-ts" }, o);
  return res.json();
}

// bot.ts
var env = process.env;
var SYMBOLS = (env.SYMBOLS ?? "BTCUSDT,ETHUSDT").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
var INTERVAL = Number(env.INTERVAL_SECONDS ?? 300);
var LEVERAGE = Number(env.LEVERAGE ?? 5);
var MAX_NOTIONAL = Number(env.MAX_NOTIONAL_USD ?? 1e3);
var MIN_DISTANCE_PCT = Number(env.MIN_DISTANCE_PCT ?? 6);
var STOP_PCT = Number(env.STOP_PCT ?? 2);
var TARGET_PCT = Number(env.TARGET_PCT ?? 4);
var MAX_AGE_SEC = Number(env.MAX_AGE_SEC ?? 600);
var LOG = env.DECISIONS_FILE ?? "decisions.jsonl";
var once = process.argv.includes("--once");
var SEES_WALLS = ["wall_in_band", "no_wall_in_band"];
var CROWD_OK = ["flat", "shorts pay"];
function EXCHANGE_ADAPTER(_action, _symbol, _qty, _price) {
}
var book = /* @__PURE__ */ new Map();
var realized = 0;
var sleep = (s) => new Promise((r) => setTimeout(r, s * 1e3));
var round = (x, places) => Math.round(x * 10 ** places) / 10 ** places;
async function readFor(symbol) {
  const entry = book.get(symbol)?.entry ?? (await deskRead(symbol)).price ?? void 0;
  return deskRead(symbol, { side: "long", entry, leverage: LEVERAGE });
}
var number = (x) => typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null;
var distanceOf = (r) => number(r.hurt?.distance_pct);
var crowdOf = (r) => r.crowd?.funding_bias ?? null;
var isLive = (r) => r.access?.live === true && typeof r.as_of === "number" && Math.abs(Date.now() / 1e3 - r.as_of) <= MAX_AGE_SEC;
function gate(r) {
  const distance = distanceOf(r), bias = crowdOf(r);
  if (distance === null) return String(r.hurt_reason ?? "no_liquidation_estimate");
  if (distance < MIN_DISTANCE_PCT) return "liquidation_too_close";
  if (!SEES_WALLS.includes(String(r.verdict))) return "no_usable_walls";
  if (!CROWD_OK.includes(String(bias))) return bias === "longs pay" ? "longs_pay" : "funding_unknown";
  return null;
}
function decide(symbol, r) {
  const price = number(r.price), blocked = gate(r);
  const pos = book.get(symbol);
  if (price === null) return [pos ? "hold" : "flat", { reason: "no_price" }];
  if (pos?.live && !isLive(r)) return ["hold", { reason: "data_not_live" }];
  if (pos) {
    const reason = price <= pos.stop ? "stop" : price >= pos.target ? "target" : blocked === "liquidation_too_close" || blocked === "price_past_liquidation" ? blocked : null;
    if (reason) {
      const pnl = (price - pos.entry) * pos.qty;
      realized += pnl;
      book.delete(symbol);
      if (pos.live) EXCHANGE_ADAPTER("close", symbol, pos.qty, price);
      return ["close", { reason, pnl_usd: round(pnl, 2) }];
    }
    return ["hold", { unrealized_usd: round((price - pos.entry) * pos.qty, 2) }];
  }
  if (blocked) return ["flat", { reason: blocked }];
  const qty = round(MAX_NOTIONAL / price, 6);
  const stop = price * (1 - STOP_PCT / 100), target = price * (1 + TARGET_PCT / 100);
  book.set(symbol, { qty, entry: price, stop, target, live: isLive(r) });
  if (isLive(r)) EXCHANGE_ADAPTER("open", symbol, qty, price);
  return ["open", { qty, stop: round(stop, 6), target: round(target, 6) }];
}
async function cycle() {
  for (const symbol of SYMBOLS) {
    const r = await readFor(symbol);
    const [action, detail] = decide(symbol, r);
    const row = {
      ts: Math.floor(Date.now() / 1e3),
      symbol,
      price: r.price,
      data_as_of: r.as_of,
      live: isLive(r),
      verdict: r.verdict ?? null,
      hurt_distance_pct: distanceOf(r),
      crowd: crowdOf(r),
      action,
      ...detail,
      desk_read: r.text
    };
    appendFileSync(LOG, JSON.stringify(row) + "\n");
    console.log(`${symbol} ${r.price} live=${isLive(r)} crowd=${crowdOf(r)} dist=${distanceOf(r)}% -> ${action} ${JSON.stringify(detail)} | open=${book.size} realized=$${realized.toFixed(2)}`);
  }
}
while (true) {
  let wait = INTERVAL;
  try {
    await cycle();
    if (once) break;
  } catch (e) {
    if (e instanceof HunterKillerError && e.status !== 429) console.error(`api error ${e.message}; retry in ${wait}s`);
    else if (e instanceof HunterKillerError) {
      const b = e.body ?? {};
      wait = Math.max(Number(b.retry_after ?? b.retry_after_seconds ?? 60), 1);
      console.error(`rate limited; retry in ${wait}s`);
    } else {
      wait = Math.min(INTERVAL, 30);
      console.error(`network error ${e}; retry in ${wait}s`);
    }
    if (once) process.exit(1);
  }
  await sleep(wait);
}
