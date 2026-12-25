"""OpenAI Agents SDK: Hunter Killer Desk Read as a function_tool."""
from typing import Optional

from agents import Agent, Runner, function_tool
from hunterkiller import desk_read


@function_tool
def hk_desk_read(symbol: str, side: Optional[str] = None, entry: Optional[float] = None,
                 leverage: Optional[float] = None) -> str:
    """Descriptive liquidation walls, cascade path, crowd and position distance for one perp
    pair. Call it before a leveraged order; send side, entry and leverage for your estimated
    liquidation. Free data is 2 hours behind. Not advice.
    Args:
        symbol: Perp pair, e.g. BTCUSDT.
        side: long or short.
        entry: Your entry price.
        leverage: Your leverage, e.g. 20.
    """
    r = desk_read(symbol, side=side, entry=entry, leverage=leverage)
    return f"verdict: {r.get('verdict')}\n{r.get('text', '')}"


agent = Agent(name="Trader", instructions="Run hk_desk_read before any leveraged order.", tools=[hk_desk_read])

if __name__ == "__main__":
    print(Runner.run_sync(agent, "What does the Desk Read say about BTCUSDT?").final_output)
