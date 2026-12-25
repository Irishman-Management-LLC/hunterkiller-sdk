# Hunter Killer Desk Read for n8n

An example workflow around the [Desk Read](https://hunterkiller.io/for-agents).

Paste `desk_read.workflow.json` into n8n (Ctrl+V on the canvas, or Import from File). It takes the current price from a first Desk Read, asks for the Desk Read of a 20x long at that price with a second HTTP Request node, and branches in `Too close?`. The true output means that price is under 6% from the estimated liquidation, or that the answer has no estimate (`hurt` is null, and `hurt_reason` says why). The 6% and the 20x are examples, not advice. Change symbol, side, entry, leverage and the limit; map them from earlier nodes with expressions.

`verdict` is `wall_in_band`, `no_wall_in_band` or `thin_data`: it describes the walls and recommends nothing, so the workflow does not branch on it.

The workflow runs without a key as pasted: BTC, ETH, SOL, XRP, BNB and DOGE, 2 hours behind. For live data make a Header Auth credential in n8n with the name `Authorization` and the value `Bearer <your key>`, and select it in both HTTP Request nodes. The key must be a Bot API key, or a free key with prepaid credits. A Pro plan does not add API access. Prices, terms and where to buy: [Free and paid access](../../README.md#free-and-paid-access).

`package.json` is a community-package manifest stub; a native node is not published. Validate the template with `node smoke_test.mjs`, which parses it and makes the same two calls once.
