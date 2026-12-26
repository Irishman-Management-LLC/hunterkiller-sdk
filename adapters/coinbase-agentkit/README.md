# Hunter Killer Desk Read for Coinbase AgentKit

The [Desk Read](https://hunterkiller.io/for-agents) as an AgentKit action provider.

```
npm install hunterkiller-sdk
```
Copy `hunterKillerActionProvider.ts` next to your agent and register it:
```ts
const agentkit = await AgentKit.from({ walletProvider, actionProviders: [hunterKillerActionProvider()] });
```
The action is `deskRead` (symbol, side, entry, leverage). It returns a line with `verdict`, then the Desk Read in plain words. `verdict` is `wall_in_band`, `no_wall_in_band` or `thin_data`: it describes the walls and recommends nothing. With side, entry and leverage the text adds your estimated liquidation.

## Free and live data

Without a key the data covers BTC, ETH, SOL, XRP, BNB and DOGE and is 2 hours behind. For live data set `HK_API_KEY` to a Bot API key, or to a free key with prepaid credits. A Pro plan does not add API access. Prices, terms and where to buy: [Free and paid access](../../README.md#free-and-paid-access).

## Live reads with x402

Your AgentKit wallet can pay per read instead: $0.02 in USDC on Base, no key. Wrap `fetch` with an x402 client for your wallet (`wrapFetchWithPayment` from `@x402/fetch`). The SDK does not send `live=1`, so add it, and leave `HK_API_KEY` unset, because a key in the header is read first:

```ts
const r = await deskRead(symbol, position, { fetch: (url, init) => paidFetch(`${url}&live=1`, init) });
```
The action provider in this folder does not pay: it sends the key, or nothing. Put this call into it if you want your wallet to pay. Without `live=1` the answer is the free data and no payment is asked for.

Smoke test: `node smoke_test.mjs` (calls the SDK only, no AgentKit install needed).
Descriptive data, not a forecast.
