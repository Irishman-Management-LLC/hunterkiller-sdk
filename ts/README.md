# hunterkiller-sdk

TypeScript client for the Hunter Killer [Desk Read](https://hunterkiller.io/for-agents). No dependencies, needs
`fetch` (Node 18+).

```sh
npm install hunterkiller-sdk
```

The event feed (`subscribeEvents`, `replayEvents`) needs version **0.4.0**. On 25 December 2026
the newest version on npm is 0.3.0, so install the event feed from the repository:

```sh
npm install github:Irishman-Management-LLC/hunterkiller-sdk
```

To build from source, run `npm install` and `npm run build` in `ts/`.

The event feed and its replay are live on https://hunterkiller.io and need a key. A free key
reads the events of BTC, ETH, SOL, XRP, BNB and DOGE 2 hours behind. A Bot API key reads
every covered coin in real time.

The existing `deskRead`, `symbols` and `watch` helpers retain their v1 behavior.
The new subscription API uses `version=2` explicitly:

```ts
import { subscribeEvents, ReplayGapError } from "hunterkiller-sdk";   // 0.4.0, from the repository

const controller = new AbortController();
const feed = subscribeEvents("BTCUSDT", {
  key: process.env.HK_API_KEY,
  signal: controller.signal,
});                                    // construction does not connect

feed.on("oi_shock", async event => {
  console.log(event.event_id, event.data);
});
feed.on("source_status", status => console.log(status));

try {
  await feed.run();                     // awaits handlers before cursor advance
} catch (error) {
  if (error instanceof ReplayGapError) {
    console.log("Choose an explicit replay window for this symbol and tier.");
  } else {
    throw error;
  }
} finally {
  feed.close();
}

console.log(feed.cursor);               // last successfully handled event, kept in memory
```

The feed defines four event names: `wall_touched`, `wall_broken`, `cascade_live`
and `oi_shock`. Nearly every event so far is an `oi_shock`: from 3 November to
25 December 2026 the feed recorded more than 3,100 of them, one `wall_touched`,
and no `wall_broken` or `cascade_live`. `close()` or the supplied `AbortSignal`
stops reads and backoff. Callbacks may return promises. A rejected callback stops
the subscription and keeps the previous cursor. Save your application cursor after
successful processing and make handlers idempotent by `event_id`; the local
duplicate window covers the last 1024 handled events. Handler names filter
locally and do not change the server subscription.

Use `after: savedCursor` to resume. `replayEvents("BTCUSDT", { after: savedCursor,
limit: 100 })` requests one page from `/api/events/replay`. Follow `next_cursor`
in server order when `has_more` is true. A page holds up to 500 events and
reaches back up to 90 days. An unavailable endpoint throws its HTTP error.
Replay gaps and stream errors stay explicit; the SDK never automatically clears
a cursor.

Every event retains the server's provenance, source times, `missing_fields`,
unknown values and extra fields. A null `data.baseline_minutes` remains null.
Transport status frames have no event id; inspect `feed.last_control` or
register a `source_status` handler. Errors and exhausted credits stop the
subscription after their control handler runs. Keep API keys in your server
environment.

A stream opened by a free key with prepaid credits is live. It spends one credit
when it connects and one for each event. The server ends every stream after
30 minutes and the client connects again. Replay pages for a free key stay
2 hours behind, also with credits, because this client does not send `live=1`.

## Legacy Desk Read v1 helpers

```ts
import { deskRead, symbols, watch } from "hunterkiller-sdk";

// No key: BTC, ETH, SOL, XRP, BNB and DOGE, 2 hours behind.
const now = await deskRead("BTCUSDT");
console.log(now.price, now.bias, now.text);

// side, entry and leverage add your estimated liquidation, measured from the current price.
const read = await deskRead("BTCUSDT", { side: "long", entry: now.price ?? undefined, leverage: 20 });
const hurt = read.hurt as { liq_price: number; distance_pct: number } | null;
console.log(hurt ? [hurt.liq_price, hurt.distance_pct] : read.hurt_reason);

console.log((await symbols()).covered);

for await (const ev of watch("BTCUSDT", 1.5, { key: process.env.HK_API_KEY })) {
  console.log(ev.reason, ev.text);
}
```

`verdict` is never null. It describes the walls and recommends nothing: `wall_in_band` (the
nearest wall on either side is under 1% from price, the same test as `flags.wall_within_1pct`),
`no_wall_in_band` (walls exist, none that close) or `thin_data` (no price or no wall data).
The walls are modeled from exchange open interest and liquidation history.
`proceed`, `reduce` and `skip` are no longer returned; code that compared against them must
switch to the new values. `confidence` is `null` with `confidence_basis: "unscored"` while
verdicts are unscored. `verdict_long` and `verdict_short` apply the same test to each side's
losing-side wall at `price` and `assumed_leverage` (default 10); with a side, `verdict_other` is
the opposite side. The API no longer returns a plan, a stop or a target.

`deskRead` works without a key (delayed data). `watch` needs a key: a free key (delayed, one
stream) is available after sign in. Sign in at https://hunterkiller.io/signup with your email
code, Google or X, then call `POST https://hunterkiller.io/api/keys/free` from that signed-in
session. The key is shown once, so store it. Pass `key` or set `HK_API_KEY`. Errors throw
`HunterKillerError` with `status` and `body`. `watch` reconnects after the 30 minute cap.

Live data, and what it costs:

- A Bot API key: every covered coin in real time, up to 120 calls a minute, five streams. $49 a
  month or $470 a year at https://hunterkiller.io/pricing, which also names the number of calls a
  month. Then create the key, signed in, on your
  [API keys page](https://hunterkiller.io/dashboard?mode=full&tab=settings&settings_section=api-access&key=new).
  A free key you already have stays a free key, so use the new one. The plan renews until you
  cancel. There is no free trial. All sales are final, except where required by law or your
  purchase terms.
- A free key with prepaid credits: packs from $10 for 600 live reads. Send `{"pack_id": "p10"}`
  with that key to `POST https://hunterkiller.io/api/agents/credits/checkout`; the answer has a
  card checkout link. While the balance is above zero, every Desk Read with that key is live and
  spends one credit. An MCP client cannot connect with a free key, with or without credits.
- x402 without a key: $0.02 per Desk Read in USDC on Base. `deskRead` does not send `live=1`, so
  a paying `fetch` has to add it. Leave `HK_API_KEY` unset: a key in the header is read first.

```ts
// paidFetch: your fetch, wrapped by an x402 client with its own wallet and spending limit.
const live = await deskRead("BTCUSDT", {}, { fetch: (url, init) => paidFetch(`${url}&live=1`, init) });
```

A Pro plan does not add API access: the API key on a Pro account is a free key and reads the
delayed feed.

API access is licensed for your own internal use. Reselling the data or passing on the feed needs
a written agreement with us: https://hunterkiller.io/legal/terms, section 10.

Descriptive data, not a forecast. Docs: https://hunterkiller.io/for-agents

## API version

Since version 0.3.0 the client uses `/api/v1/desk_read`, `/api/v1/desk_read/symbols` and
`/api/v1/desk_read/watch`. New fields can appear in v1 answers, and fields have gone: `plan`,
`plan_reason`, `stop_suggestion` and `target_suggestion` are no longer sent, and the values of
`verdict` changed. Read each field with a default. The original `/api/desk_read` routes remain
supported.
