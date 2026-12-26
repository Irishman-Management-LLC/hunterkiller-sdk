"""Refuse an order unless the Desk Read answers with live data of the last MAX_AGE_SEC seconds, sees the walls, and
puts your estimated liquidation at least MIN_DISTANCE_PCT from the current price. A missing or unknown answer refuses.
Live data needs HK_API_KEY: a Bot API key, or a free key with prepaid credits.
Docs: https://hunterkiller.io/for-agents"""
import math
import sys
import time

from hunterkiller import desk_read

MIN_DISTANCE_PCT = 3  # your own limits; the numbers are examples, not advice
MAX_AGE_SEC = 600  # new wall data arrives about every 5 minutes, but a live answer can be older or carry no time
SEES_WALLS = ("wall_in_band", "no_wall_in_band")  # the third value, thin_data, means no price or no wall data


def refusal(r, allow_old=False):
    """Why this answer is no basis for an order, or None."""
    if not allow_old:
        if (r.get("access") or {}).get("live") is not True:
            return "the answer is not live data (the free data is 2 hours old)"
        as_of = r.get("as_of")
        if type(as_of) not in (int, float) or not abs(time.time() - as_of) <= MAX_AGE_SEC:
            return f"the data is too old or has no time (as_of {as_of})"
    if r.get("verdict") not in SEES_WALLS:
        return f"no usable walls (verdict {r.get('verdict')})"
    distance = (r.get("hurt") or {}).get("distance_pct")
    if type(distance) not in (int, float) or not math.isfinite(distance):
        return f"no liquidation estimate ({r.get('hurt_reason')})"
    if distance < MIN_DISTANCE_PCT:
        return f"your estimated liquidation is {distance}% from the current price"
    return None


def ok_to_trade(symbol, side, entry, leverage, allow_old=False):
    """allow_old also accepts the free data. That is for a dry run only: leave it out before real orders."""
    try:
        r = desk_read(symbol, side=side, entry=entry, leverage=leverage)
        why = refusal(r, allow_old)
    except Exception as e:  # no answer, or one this code cannot read: no order
        why = f"no answer: {e}"
    if why:
        print("SKIP:", why)
        return False
    print("GO:", r.get("text"))
    return True


if __name__ == "__main__":
    price = desk_read("BTCUSDT")["price"]
    if ok_to_trade("BTCUSDT", "long", price, 20, allow_old=True):
        print("dry run: place_order(...) would go here")
    else:
        sys.exit(1)
