import { readFileSync } from "node:fs";
const wf = JSON.parse(readFileSync(new URL("./desk_read.workflow.json", import.meta.url)));
const http = wf.nodes.filter((n) => n.type === "n8n-nodes-base.httpRequest").map((n) => n.parameters);
let r = {};
for (const { url, queryParameters } of http) {
  // The one expression the template uses in a query: a field of the previous node's answer.
  const value = (v) => v.replace(/^=\{\{ \$json\.(\w+) \}\}$/, (_, k) => r[k]);
  const q = new URLSearchParams(queryParameters.parameters.map((p) => [p.name, value(p.value)]));
  r = await (await fetch(`${url}?${q}`)).json();
}
if (!r.verdict || !r.hurt) throw new Error("no verdict or no liquidation estimate: " + r.hurt_reason);
console.log("workflow ok;", r.verdict, "| liquidation", r.hurt.distance_pct + "% away |", r.text.slice(0, 100));
