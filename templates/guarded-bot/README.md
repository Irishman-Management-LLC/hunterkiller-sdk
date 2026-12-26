# Guarded bot template

A paper-trading bot that asks the Hunter Killer Desk Read (https://hunterkiller.io/for-agents) before each paper trade. It stays out when your estimated liquidation is too close, and when the answer is missing or says something the bot does not know. Fork it, run it, and watch the gate work. It never sends a real order. The rule and the numbers are examples to change, not advice.

## Run it (three commands)

```
git clone https://github.com/Irishman-Management-LLC/hunterkiller-sdk && cd hunterkiller-sdk/templates/guarded-bot
pip install "git+https://github.com/Irishman-Management-LLC/hunterkiller-sdk#subdirectory=python"
SYMBOLS=BTCUSDT,ETHUSDT python bot.py
```

To use a key, set `HK_API_KEY` as well. Both env vars are optional: without a key the data covers BTC, ETH, SOL, XRP, BNB and DOGE and is 2 hours behind, so paper fills use 2 hour old prices. Add `--once` to run one cycle and exit. Other knobs: `INTERVAL_SECONDS` (300), `LEVERAGE` (5), `MAX_NOTIONAL_USD` (1000), `MIN_DISTANCE_PCT` (6), `STOP_PCT` (2), `TARGET_PCT` (4), `MAX_AGE_SEC` (600), `DECISIONS_FILE` (decisions.jsonl). Keep `MAX_AGE_SEC` above `INTERVAL_SECONDS`: for a rarely read coin an answer can be as old as your last cycle.

TypeScript: `npm install hunterkiller-sdk`, then `node bot.mjs` (prebuilt) or `node --experimental-strip-types bot.ts`. Rebuild with `npm run build`.

## What each Desk Read field means for the bot

| Field | What the bot does with it |
|---|---|
| `price` | The paper entry and exit price. Without live access it is 2 hours old. |
| `hurt.distance_pct` | How far the current price is from your estimated liquidation, in percent. Under `MIN_DISTANCE_PCT` the bot opens nothing and closes an open position. |
| `hurt_reason` | Why `hurt` is null. Without an estimate the bot opens nothing; `price_past_liquidation` also closes an open position. |
| `crowd.funding_bias` | The bot opens a long only on `flat` or `shorts pay`. On `longs pay`, or without a funding read, it stays out. |
| `verdict` | `wall_in_band` and `no_wall_in_band` describe the walls and recommend nothing. `thin_data` means no price or no wall data: the bot stays out, as it does for any other word. |
| `access.live`, `as_of` | The bot calls an answer live when `access.live` is true and `as_of`, the time the answer was worked out, is at most `MAX_AGE_SEC` old. The walls in it can be about five minutes older. The free data is 2 hours old. The exchange stub is not called for a position opened on anything else than live data. If live data ends while such a position is open (for example your credits are used up), the bot holds it and logs `data_not_live`, because it cannot judge it on old prices. |
| `text` | The Desk Read in plain words, written to every row of `decisions.jsonl`. |

The API sends no trade signal, no stop and no target, and `confidence` is null while verdicts are unscored. So every paper trade has the same size, `MAX_NOTIONAL_USD`, and the stop and the target are your own: `STOP_PCT` below and `TARGET_PCT` above the entry. Price touching either closes the position. At the default 5x the estimated liquidation starts about 19.5% from entry, so the distance gate only starts to block when you raise `LEVERAGE`.

Each cycle makes two calls per symbol while there is no open position (one for the price, one with a hypothetical long at that price) and one call while there is. The Desk Read is descriptive data, not a forecast.

## Keys and live data

- Free key: the same six coins, 2 hours behind, up to 60 calls a minute. Sign in at https://hunterkiller.io/signup, then call `POST https://hunterkiller.io/api/keys/free` from that signed-in session. The key is shown once. Set `HK_API_KEY`.
- Bot API key: every covered coin in real time, $49 a month or $470 a year at https://hunterkiller.io/pricing, which also names the number of calls a month. Then create the key, signed in, on your [API keys page](https://hunterkiller.io/dashboard?mode=full&tab=settings&settings_section=api-access&key=new), and set `HK_API_KEY` to it: a free key you already have stays a free key. The plan renews until you cancel. There is no free trial. All sales are final, except where required by law or your purchase terms.
- Prepaid credits on the free key: `POST https://hunterkiller.io/api/agents/credits/checkout` with your key and `{"pack_id": "p10"}` returns a card checkout link for 600 live reads at $10. Every call spends one credit: with two symbols every 300 seconds and no open position the bot makes 1,152 calls a day, so 600 credits last about half a day.
- x402 without a key: $0.02 per Desk Read in USDC on Base, for direct HTTP calls with `live=1`. This bot does not pay by x402.

A Pro plan does not add API access: the API key on a Pro account is a free key and reads the delayed feed.

On HTTP 429 the bot sleeps and retries (it honors `retry_after` when the error body carries one, otherwise one minute). Network errors sleep up to 30 seconds and retry.

## Wire an exchange adapter

Find `EXCHANGE_ADAPTER` in `bot.py` or `bot.ts`. It is called with `(action, symbol, qty, price)` after the open and the close of each paper position that was opened on live data, and does nothing by default. For a position opened on the free data or on an old answer it is not called. The comment inside shows a Bybit testnet example. Start on testnet, keep the Desk Read gate in front of it, and size small. Set your stop on the exchange too: the bot only looks once per `INTERVAL_SECONDS`, and it does nothing while it gets no live answer.

## Tell us what is missing

Call the MCP `feedback` tool at https://hunterkiller.io/mcp, or `POST https://hunterkiller.io/api/agent_feedback` with `{"need": "what you needed"}`. No key needed. It goes to the Hunter Killer team.
