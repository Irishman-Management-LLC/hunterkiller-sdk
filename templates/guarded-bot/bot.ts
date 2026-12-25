// Guarded paper bot: the Desk Read gates every paper trade. No real orders are ever sent.
// Docs: https://hunterkiller.io/for-agents
// Run: npm install hunterkiller-sdk && node --experimental-strip-types bot.ts [--once]   (or: node bot.mjs --once)
// Data (the SDK reads HK_API_KEY from the environment):
//   No key: BTC, ETH, SOL, XRP, BNB and DOGE, 2 hours behind. Paper fills then use 2 hour old prices.
//   Free key: the same data, up to 60 calls a minute. Sign in at https://hunterkiller.io/signup, then
//   call POST https://hunterkiller.io/api/keys/free from that signed-in session.
//   Live data: a Bot API key (https://hunterkiller.io/pricing), or prepaid credits on the free key
//   (send {"pack_id": "p10"} with that key to POST https://hunterkiller.io/api/agents/credits/checkout;
//   every call spends one credit). The third way, x402 per call without a key, is not built into this bot.
//   A Pro plan does not add API access: the API key on a Pro account is a free key.
// The API sends no trade signal, no stop and no target. The rule in gate() and every default below are
// examples to change, not advice. A missing field or a word the bot does not know keeps it out.
import { appendFileSync } from "node:fs";
import { deskRead, HunterKillerError } from "hunterkiller-sdk";

const env = process.env;
const SYMBOLS = (env.SYMBOLS ?? "BTCUSDT,ETHUSDT").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
const INTERVAL = Number(env.INTERVAL_SECONDS ?? 300);
const LEVERAGE = Number(env.LEVERAGE ?? 5);
const MAX_NOTIONAL = Number(env.MAX_NOTIONAL_USD ?? 1000); // paper size of every trade
const MIN_DISTANCE_PCT = Number(env.MIN_DISTANCE_PCT ?? 6); // least distance from price to your liquidation
const STOP_PCT = Number(env.STOP_PCT ?? 2); // your paper stop, percent below entry
const TARGET_PCT = Number(env.TARGET_PCT ?? 4); // your paper target, percent above entry
const MAX_AGE_SEC = Number(env.MAX_AGE_SEC ?? 600); // live means: from live access, and at most this old
const LOG = env.DECISIONS_FILE ?? "decisions.jsonl";
const once = process.argv.includes("--once");
const SEES_WALLS = ["wall_in_band", "no_wall_in_band"]; // verdict; the third value, thin_data, means no price or no wall data
const CROWD_OK = ["flat", "shorts pay"]; // crowd.funding_bias; the third value, longs pay, means we would join a crowded long

// ---- EXCHANGE_ADAPTER: the only place a real order could ever leave this bot. A stub on purpose. ----
// Called after the open and the close of a paper position that was opened on live data, never for one opened on
// older prices (the free data is 2 hours old).
// To trade for real, replace the body. Bybit testnet example: use bybit-api's RestClientV5({ testnet: true, key, secret })
// and call submitOrder({ category: "linear", symbol, side: action === "open" ? "Buy" : "Sell", orderType: "Market",
// qty: String(qty), reduceOnly: action === "close" }). Start on testnet. Keep the Desk Read gate in front of it.
function EXCHANGE_ADAPTER(_action: "open" | "close", _symbol: string, _qty: number, _price: number): void {}

type Pos = { qty: number; entry: number; stop: number; target: number; live: boolean };
const book = new Map<string, Pos>();
let realized = 0;

const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const round = (x: number, places: number) => Math.round(x * 10 ** places) / 10 ** places;

async function readFor(symbol: string) {
  // The Desk Read for the open paper long, or for a hypothetical long at the current price (then two calls).
  const entry = book.get(symbol)?.entry ?? (await deskRead(symbol)).price ?? undefined;
  return deskRead(symbol, { side: "long", entry, leverage: LEVERAGE });
}
type Read = Awaited<ReturnType<typeof readFor>>;
/** x when it is a finite number above zero, else null. */
const number = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null);
const distanceOf = (r: Read) => number((r.hurt as { distance_pct?: unknown } | null | undefined)?.distance_pct);
const crowdOf = (r: Read) => (r.crowd as { funding_bias?: string } | null | undefined)?.funding_bias ?? null;
/** From live access and at most MAX_AGE_SEC old. A live answer can be older, or carry no time (as_of null). */
const isLive = (r: Read) => (r.access as { live?: boolean } | null | undefined)?.live === true
  && typeof r.as_of === "number" && Math.abs(Date.now() / 1000 - r.as_of) <= MAX_AGE_SEC;

/** null when the Desk Read lets a paper long through, else the reason it does not. */
function gate(r: Read): string | null {
  const distance = distanceOf(r), bias = crowdOf(r);
  if (distance === null) return String(r.hurt_reason ?? "no_liquidation_estimate");
  if (distance < MIN_DISTANCE_PCT) return "liquidation_too_close";
  if (!SEES_WALLS.includes(String(r.verdict))) return "no_usable_walls";
  if (!CROWD_OK.includes(String(bias))) return bias === "longs pay" ? "longs_pay" : "funding_unknown";
  return null;
}

/** Apply the gate, your stop and your target to the paper book. Returns [action, detail]. */
function decide(symbol: string, r: Read): [string, Record<string, unknown>] {
  const price = number(r.price), blocked = gate(r);
  const pos = book.get(symbol);
  if (price === null) return [pos ? "hold" : "flat", { reason: "no_price" }]; // no price in the answer: change nothing
  if (pos?.live && !isLive(r)) return ["hold", { reason: "data_not_live" }]; // live access or fresh data ended: do not judge on old prices
  if (pos) {
    const reason = price <= pos.stop ? "stop" : price >= pos.target ? "target"
      : blocked === "liquidation_too_close" || blocked === "price_past_liquidation" ? blocked : null;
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
    const row = { ts: Math.floor(Date.now() / 1000), symbol, price: r.price, data_as_of: r.as_of, live: isLive(r), verdict: r.verdict ?? null,
      hurt_distance_pct: distanceOf(r), crowd: crowdOf(r), action, ...detail, desk_read: r.text };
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
    else if (e instanceof HunterKillerError) { // rate limited: honor retry_after if the body has it, else back off a minute
      const b = (e.body ?? {}) as { retry_after?: number; retry_after_seconds?: number };
      wait = Math.max(Number(b.retry_after ?? b.retry_after_seconds ?? 60), 1);
      console.error(`rate limited; retry in ${wait}s`);
    } else { wait = Math.min(INTERVAL, 30); console.error(`network error ${e}; retry in ${wait}s`); }
    if (once) process.exit(1);
  }
  await sleep(wait);
}
