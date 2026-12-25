import plugin from "./dist/index.js";
const action = plugin.actions[0];
const { price } = await (await fetch("https://hunterkiller.io/api/v1/desk_read?symbol=BTCUSDT")).json();
let said = "";
const res = await action.handler({}, { content: { text: `Desk Read for a 20x long BTC at ${price}` } }, null, null, (r) => (said = r.text));
if (!res.success || !said.includes("Desk Read BTCUSDT") || !said.includes("20x long")) throw new Error("bad output: " + said);
console.log(said.slice(0, 160));
