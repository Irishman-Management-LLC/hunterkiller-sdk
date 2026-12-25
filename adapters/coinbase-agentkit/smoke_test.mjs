// Exercises the same SDK call the action provider makes (AgentKit itself is not needed).
import { deskRead } from "../../ts/index.mjs";
const { price } = await deskRead("BTCUSDT");
const r = await deskRead("BTCUSDT", { side: "long", entry: price, leverage: 20 });
if (!r.verdict || !r.hurt) throw new Error("no verdict or no liquidation estimate: " + r.hurt_reason);
console.log(`verdict: ${r.verdict}\n${r.text}`.slice(0, 200));
