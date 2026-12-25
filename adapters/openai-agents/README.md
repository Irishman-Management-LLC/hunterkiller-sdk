# Hunter Killer Desk Read for the OpenAI Agents SDK

The [Desk Read](https://hunterkiller.io/for-agents) as a tool for the Agents SDK and for function calling.

```
pip install hunterkiller openai-agents
```
`desk_read_agent.py` is a ready `function_tool`: copy it into your project. For Chat Completions function calling, pass the `tools` array of `tools.openai.json`; the current version is at https://hunterkiller.io/agents/tools.openai.json. The Responses API takes the same fields without the `function` level: `{"type": "function", "strict": False, **tool["function"]}`. With strict mode on, side, entry and leverage would no longer be optional.

The tool returns a line with `verdict`, then the Desk Read in plain words. `verdict` is `wall_in_band`, `no_wall_in_band` or `thin_data`: it describes the walls and recommends nothing. With side, entry and leverage the text adds your estimated liquidation.

## Free and live data

Without a key the data covers BTC, ETH, SOL, XRP, BNB and DOGE and is 2 hours behind. For live data set `HK_API_KEY` to a Bot API key, or to a free key with prepaid credits. A Pro plan does not add API access. Prices, terms and where to buy: [Free and paid access](../../README.md#free-and-paid-access).

Smoke test: `python test_smoke_openai_agents.py`.
Descriptive data, not a forecast.
