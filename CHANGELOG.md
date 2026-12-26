# Changelog

## Unreleased (texts, types and samples; 25 December 2026)

No version change and no new package. The two clients run the same code as 0.4.0.

- If you copied `examples/pretrade_guard.py`, `examples/pretrade_guard.ts` or `templates/guarded-bot` before this date, replace your copy. The API no longer returns `proceed`, `reduce`, `skip`, a stop or a target. The old guards wait for `skip` and say GO when there is no liquidation estimate, also when price is already past your liquidation. The old bot waits for `proceed`, so it no longer opens a paper trade.
- The guards now refuse an order when the answer is missing, unknown, not live, undated or more than 10 minutes old, when there is no liquidation estimate, and when it is under your limit.
- The bot now uses your own stop, target and least distance (`STOP_PCT`, `TARGET_PCT`, `MIN_DISTANCE_PCT`), stays out on missing or unknown answers, and calls the exchange stub only for positions opened on live data that is at most `MAX_AGE_SEC` old.
- READMEs, docstrings, adapters and samples state what the API sends: `verdict` is `wall_in_band`, `no_wall_in_band` or `thin_data`, and `confidence` is null while verdicts are unscored. This replaces the lines under 0.2.0 and 0.3.0 that say `confidence` is never null and that v1 only adds fields.
- Live data needs a Bot API key, a free key with prepaid credits, or an x402 payment with `live=1`. An MCP client cannot connect with a free key, with or without credits. A Pro plan does not add API access.
- TypeScript types: `Verdict` has the values above, `confidence` can be null, and `ConfidenceBasis` is new.
- Samples take the entry from the current answer instead of a typed price.

## 0.4.0

- Cascade Feed v2 for agents: `subscribe_events` (Python) and `subscribeEvents` (TypeScript) stream the four approved events, `wall_touched`, `wall_broken`, `cascade_live` and `oi_shock`, with event ids, an in-memory cursor and HTTP replay (`replayEvents`); `ReplayGapError` tells the client to choose an explicit replay window. Requires the Hunter Killer backend at release 43 or later.
- The `desk_read`, `symbols` and `watch` helpers keep their v1 paths and behavior; the subscription API uses `version=2` explicitly.
- Construction never connects; call `close()` to stop reading or reconnecting.

## 0.3.0

- Clients call the frozen v1 paths: `/api/v1/desk_read`, `/api/v1/desk_read/symbols` and `/api/v1/desk_read/watch`. The v1 contract only adds fields; a removal or rename would ship as v2. The unversioned paths keep working for older clients.
- TypeScript: reads `HK_API_KEY` without assuming a Node `process` global, so the client runs in edge and browser runtimes too.

## 0.2.0

- Desk Read returns a verdict for both sides when no position is given: `verdict_long` and `verdict_short`, each `{verdict, confidence, reasons}`, plus top-level `verdict`, `verdict_side`, `bias` and `assumed_leverage`. With a side given, `verdict_other` covers the opposite side.
- `confidence` is never null. It is always a number, with a floor of 0.2 and the reason `thin_data` when data is thin (see `confidence_basis`).
- TypeScript: new `SideVerdict` type.
- Framework adapters: LangChain, CrewAI, OpenAI Agents SDK, ElizaOS, Coinbase AgentKit and n8n, with pretrade guard examples.
- Guarded-bot template: a paper bot gated by the Desk Read (Python and TypeScript).

## 0.1.0

- First release: Python and TypeScript clients for the Desk Read.
