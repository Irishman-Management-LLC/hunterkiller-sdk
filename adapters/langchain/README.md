# Hunter Killer Desk Read for LangChain

The [Desk Read](https://hunterkiller.io/for-agents) as a LangChain tool.

```
pip install hunterkiller langchain-core
```
Copy `hunterkiller_langchain.py` into your project:
```python
from hunterkiller_langchain import HunterKillerDeskRead
tools = [HunterKillerDeskRead()]   # pass to any agent; uses HK_API_KEY when it is set
```
The tool returns a line with `verdict`, then the Desk Read in plain words. `verdict` is `wall_in_band`, `no_wall_in_band` or `thin_data`: it describes the walls and recommends nothing. With side, entry and leverage the text adds your estimated liquidation.

## Free and live data

Without a key the data covers BTC, ETH, SOL, XRP, BNB and DOGE and is 2 hours behind. For live data set `HK_API_KEY` to a Bot API key, or to a free key with prepaid credits. A Pro plan does not add API access. Prices, terms and where to buy: [Free and paid access](../../README.md#free-and-paid-access).

Smoke test: `python test_smoke_langchain.py`.
Descriptive data, not a forecast.
