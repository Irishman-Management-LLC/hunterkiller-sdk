// Refuse an order unless the Desk Read answers with live data of the last MAX_AGE_SEC seconds, sees the walls, and
// puts your estimated liquidation at least MIN_DISTANCE_PCT from the current price. A missing or unknown answer refuses.
// Live data needs HK_API_KEY: a Bot API key, or a free key with prepaid credits.
// Docs: https://hunterkiller.io/for-agents
import { deskRead } from "hunterkiller-sdk";

const MIN_DISTANCE_PCT = 3; // your own limits; the numbers are examples, not advice
const MAX_AGE_SEC = 600; // new wall data arrives about every 5 minutes, but a live answer can be older or carry no time
const SEES_WALLS = ["wall_in_band", "no_wall_in_band"]; // the third value, thin_data, means no price or no wall data

type Answer = { access?: unknown; as_of?: unknown; verdict?: unknown; hurt?: unknown; hurt_reason?: unknown };

/** Why this answer is no basis for an order, or null. */
function refusal(r: Answer, allowOld: boolean): string | null {
  if (!allowOld) {
    if ((r.access as { live?: unknown } | null | undefined)?.live !== true) return "the answer is not live data (the free data is 2 hours old)";
    if (typeof r.as_of !== "number" || !(Math.abs(Date.now() / 1000 - r.as_of) <= MAX_AGE_SEC)) return `the data is too old or has no time (as_of ${r.as_of})`;
  }
  if (!SEES_WALLS.includes(String(r.verdict))) return `no usable walls (verdict ${r.verdict})`;
  const distance = (r.hurt as { distance_pct?: unknown } | null | undefined)?.distance_pct;
  if (typeof distance !== "number" || !Number.isFinite(distance)) return `no liquidation estimate (${r.hurt_reason})`;
  if (distance < MIN_DISTANCE_PCT) return `your estimated liquidation is ${distance}% from the current price`;
  return null;
}

/** allowOld also accepts the free data. That is for a dry run only: leave it out before real orders. */
export async function okToTrade(symbol: string, side: "long" | "short", entry: number, leverage: number, allowOld = false) {
  try {
    const r = await deskRead(symbol, { side, entry, leverage });
    const why = refusal(r, allowOld);
    console.log(why ? `SKIP: ${why}` : `GO: ${r.text}`);
    return why === null;
  } catch (e) { // no answer, or one this code cannot read: no order
    console.log(`SKIP: no answer: ${e}`);
    return false;
  }
}

const { price } = await deskRead("BTCUSDT");
if (price && (await okToTrade("BTCUSDT", "long", price, 20, true))) console.log("dry run: placeOrder(...) would go here");
else process.exitCode = 1;
