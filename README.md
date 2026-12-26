# Hunter Killer SDKs

Call the Desk Read before a trade: four plain-word answers per coin (pull, hurt, cascade, crowd). Docs: https://hunterkiller.io/for-agents. `hurt` needs your side, entry and leverage. The liquidation walls are modeled from exchange open interest and liquidation history. Descriptive data, not a forecast and not advice.

Python
```
pip install "git+https://github.com/Irishman-Management-LLC/hunterkiller-sdk#subdirectory=python"
```
```python
from hunterkiller import desk_read
price = desk_read("BTCUSDT")["price"]  # no key: free data, 2 hours behind
r = desk_read("BTCUSDT", side="long", entry=price, leverage=20)
print(r["text"])
```

TypeScript
```
npm install hunterkiller-sdk
```
See [`ts/README.md`](https://github.com/Irishman-Management-LLC/hunterkiller-sdk/blob/main/ts/README.md).

## Free and paid access

| You send | You get | Price |
|---|---|---|
| No key | BTC, ETH, SOL, XRP, BNB and DOGE (USDT perpetuals), 2 hours behind | free |
| Free key | the same six coins, 2 hours behind, up to 60 calls a minute, one event stream | free |
| Bot API key | every covered coin in real time, up to 120 calls a minute, five event streams | $49 a month or $470 a year |
| Free key with prepaid credits | every covered coin in real time, one credit per Desk Read. Not for an MCP client | packs from $10 for 600 live reads |
| x402 payment, no key | every covered coin in real time, for direct HTTP calls with `live=1` | $0.02 per Desk Read in USDC on Base |

The covered coins are listed at https://hunterkiller.io/api/desk_read/symbols. Real time means the current snapshot: new wall data arrives about every five minutes. In a live answer `as_of` is the time it was worked out, and the walls in it can be about five minutes older. Check it before you act: for a rarely read coin it can lie further back.

Free key: sign in at https://hunterkiller.io/signup with your email code, Google or X, then send `POST https://hunterkiller.io/api/keys/free` from that signed-in session. The key is shown once. An account holds one active free key at a time.

Bot API key: buy the Bot API plan at https://hunterkiller.io/pricing, which also names its number of calls a month, then create the key, signed in, on your [API keys page](https://hunterkiller.io/dashboard?mode=full&tab=settings&settings_section=api-access&key=new). A free key you already have stays a free key, so use the new one. The plan renews until you cancel. There is no free trial. All sales are final, except where required by law or your purchase terms.

A Pro plan does not add API access: the API key on a Pro account is a free key and reads the delayed feed.

API access is licensed for your own internal use. Reselling the data or passing on the feed needs a written agreement with us: https://hunterkiller.io/legal/terms, section 10.

Prepaid credits: `POST https://hunterkiller.io/api/agents/credits/checkout` with your key and `{"pack_id": "p10"}` returns a card checkout link. While the balance is above zero, every Desk Read with that key is live and spends one credit. Use that key in direct HTTP calls and with the code in this repository. An MCP client cannot connect with a free key, with or without credits.

## Use it from

Every read also returns `verdict`, which describes the walls and recommends nothing: `wall_in_band` (the nearest wall is under 1% from price), `no_wall_in_band` or `thin_data`. `confidence` is null while verdicts are unscored. The API no longer returns `proceed`, `reduce`, `skip`, a plan, a stop or a target.

| Framework | Install |
|---|---|
| LangChain | `pip install hunterkiller langchain-core`, then copy `adapters/langchain/hunterkiller_langchain.py` |
| CrewAI | `pip install hunterkiller crewai`, then copy `adapters/crewai/hunterkiller_crewai.py` |
| OpenAI Agents SDK | `pip install hunterkiller openai-agents`, then copy `adapters/openai-agents/desk_read_agent.py` |
| ElizaOS | source only, not on npm: build it in `adapters/eliza/` |
| Coinbase AgentKit | `npm install hunterkiller-sdk`, then copy `adapters/coinbase-agentkit/hunterKillerActionProvider.ts` |
| n8n | paste `adapters/n8n/desk_read.workflow.json` |
| Any MCP client | `https://hunterkiller.io/mcp` (tools `desk_read`, `hk_levels`, `feedback` and more) |
| Plain Python / TypeScript | `examples/pretrade_guard.py`, `examples/pretrade_guard.ts` |
| Fork a bot | `templates/guarded-bot/` (paper bot gated by the Desk Read, Python and TypeScript) |

## Get listed

In direct HTTP and MCP calls, pass your agent name as `ref` so the calls are attributed to you. The two SDK clients send their own name there. After you use the Desk Read, call the MCP `feedback` tool to say what worked or what was missing; it needs no key and goes to the Hunter Killer team. To get your framework or agent listed, open an issue here or send it through the same tool.

Docs: https://hunterkiller.io/for-agents.

## MCP server

Remote MCP server (streamable HTTP): `https://hunterkiller.io/mcp`. Tools include `desk_read` and `feedback`. Discovery: https://hunterkiller.io/.well-known/mcp.json and https://hunterkiller.io/llms.txt. The free delayed data needs no key. For live data send `Authorization: Bearer <key>` with a Bot API key. Do not send a free key here, with or without prepaid credits: the server refuses it when an MCP client connects. Use it in direct HTTP calls. MCP tool calls do not take x402 payments.

```json
{ "mcpServers": { "hunterkiller": { "url": "https://hunterkiller.io/mcp" } } }
```

mcp-name: io.github.Irishman-Management-LLC/hunterkiller
