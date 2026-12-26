import { deskRead } from "hunterkiller-sdk";

// Structural types so the plugin builds without pinning an Eliza version.
type Runtime = { getSetting?: (k: string) => string | undefined };
type Message = { content?: { text?: string } };
type Callback = (r: { text: string }) => unknown;

const SYMBOL = /\b([A-Z]{2,10})(USDT)?\b/;
// A price in full: 49279, 49,279.5 or $0.41. Not the 20 of "at 20x", and not the 97 of "97k" or of "97,5".
const ENTRY = /\b(?:entry|at|from)\s*\$?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d*\.?\d+)(?![\d.,]*\d|\s?[xk]\b)/i;

export const deskReadAction = {
  name: "DESK_READ",
  similes: ["LIQUIDATION_CHECK", "PRETRADE_CHECK", "CHECK_LIQUIDATION_WALLS"],
  description: "Hunter Killer Desk Read: descriptive liquidation walls, cascade path, crowd and position distance for one perp pair, before a leveraged order. Free data is 2 hours behind. Not advice.",
  validate: async (_rt: Runtime, m: Message) => /desk read|liquidat|leverag|long|short/i.test(m.content?.text ?? ""),
  handler: async (rt: Runtime, m: Message, _s: unknown, _o: unknown, cb?: Callback) => {
    const t = m.content?.text ?? "";
    const sym = (t.match(SYMBOL)?.[1] ?? "BTC").replace(/USDT$/, "") + "USDT";
    const side = /short/i.test(t) ? "short" : /long/i.test(t) ? "long" : undefined;
    const entry = Number(t.match(ENTRY)?.[1].replace(/,/g, "")) || undefined;
    const leverage = Number(t.match(/(\d+)\s*x/i)?.[1]) || undefined;
    const r = await deskRead(sym, { side, entry, leverage }, { key: rt.getSetting?.("HK_API_KEY") });
    const text = `Desk Read ${sym}${r.verdict ? " (" + r.verdict + ")" : ""}: ${r.text}`;
    await cb?.({ text });
    return { success: true, text };
  },
  examples: [[
    { user: "{{user1}}", content: { text: "Desk Read before I go 20x long BTC" } },
    { user: "{{agent}}", content: { text: "Running the Desk Read.", action: "DESK_READ" } },
  ]],
};

export const hunterKillerPlugin = {
  name: "@hunterkiller/plugin-eliza",
  description: "Hunter Killer Desk Read for ElizaOS agents",
  actions: [deskReadAction],
};
export default hunterKillerPlugin;
