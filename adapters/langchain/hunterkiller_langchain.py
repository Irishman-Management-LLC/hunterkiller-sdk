"""LangChain tool: the Hunter Killer Desk Read before a leveraged perp order."""
from typing import Optional, Type

from hunterkiller import desk_read
from langchain_core.tools import BaseTool
from pydantic import BaseModel, Field


class DeskReadInput(BaseModel):
    symbol: str = Field(description="Perp pair, e.g. BTCUSDT")
    side: Optional[str] = Field(None, description="long or short")
    entry: Optional[float] = Field(None, description="Your entry price")
    leverage: Optional[float] = Field(None, description="Your leverage, e.g. 20")


class HunterKillerDeskRead(BaseTool):
    name: str = "desk_read"
    description: str = (
        "Descriptive liquidation walls, cascade path, crowd and position distance for one perp "
        "pair. Call it before a leveraged order; send side, entry and leverage for your estimated "
        "liquidation. Free data is 2 hours behind. Not advice."
    )
    args_schema: Type[BaseModel] = DeskReadInput
    api_key: Optional[str] = None  # None uses HK_API_KEY, or the free data without a key

    def _run(self, symbol: str, side: Optional[str] = None, entry: Optional[float] = None,
             leverage: Optional[float] = None, **_) -> str:
        r = desk_read(symbol, side=side, entry=entry, leverage=leverage, key=self.api_key)
        return f"verdict: {r.get('verdict')}\n{r.get('text', '')}"
