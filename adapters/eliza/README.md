# @hunterkiller/plugin-eliza

ElizaOS plugin with one Action, `DESK_READ`. It parses the symbol, side, entry and leverage from the message (write the entry in full, `97250` or `97,250`: `97k` is not read), calls the [Desk Read](https://hunterkiller.io/for-agents) and replies with `verdict` and the text. `verdict` is `wall_in_band`, `no_wall_in_band` or `thin_data`: it describes the walls and recommends nothing.

The plugin is not on npm. Build it in this folder (esbuild writes `dist/`):
```
npm install && npm run build
```
Then install the folder in your agent project:
```
npm install /path/to/hunterkiller-sdk/adapters/eliza
```
```ts
import hunterKillerPlugin from "@hunterkiller/plugin-eliza";
export const character = { name: "Trader", plugins: [hunterKillerPlugin] };
```

## Free and live data

Without a key the data covers BTC, ETH, SOL, XRP, BNB and DOGE and is 2 hours behind. For live data set `HK_API_KEY` in the agent settings to a Bot API key, or to a free key with prepaid credits. A Pro plan does not add API access. Prices, terms and where to buy: [Free and paid access](../../README.md#free-and-paid-access).

Smoke test, after the build: `node smoke_test.mjs`.
Descriptive data, not a forecast.
