import plugin from "./dist/index.js";
const action = plugin.actions[0];
const { price } = await (await fetch("https://hunterkiller.io/api/v1/desk_read?symbol=BTCUSDT")).json();
const real = globalThis.fetch;

// What the plugin asks for, without a call.
async function asked(text) {
  let q;
  globalThis.fetch = async (url) => ((q = new URL(String(url)).searchParams), new Response('{"text":""}', { headers: { "content-type": "application/json" } }));
  try { await action.handler({}, { content: { text } }, null, null); } finally { globalThis.fetch = real; }
  return [q.get("symbol"), q.get("side"), q.get("entry"), q.get("leverage")].join(" ");
}
for (const [text, want] of [
  ["Desk Read, 20x long BTC at 49,279", "BTCUSDT long 49279 20"],
  ["Desk Read, short ETH from $3,120.5, 5x", "ETHUSDT short 3120.5 5"],
  ["Desk Read, 10x long DOGE, entry .41.", "DOGEUSDT long 0.41 10"],
  ["Desk Read before I go long BTC at 20x", "BTCUSDT long  20"],
  ["Desk Read, 20x long BTC at 97k", "BTCUSDT long  20"],
]) {
  const got = await asked(text);
  if (got !== want) throw new Error(`${text}: asked for "${got}", not "${want}"`);
}

let said = "";
const res = await action.handler({}, { content: { text: `Desk Read for a 20x long BTC at ${price}` } }, null, null, (r) => (said = r.text));
if (!res.success || !said.includes("Desk Read BTCUSDT") || !said.includes("20x long")) throw new Error("bad output: " + said);
console.log(said.slice(0, 160));
