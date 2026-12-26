"""Guarded paper bot: the Desk Read gates every paper trade. No real orders are ever sent.
Docs: https://hunterkiller.io/for-agents

Run:  pip install "git+https://github.com/Irishman-Management-LLC/hunterkiller-sdk#subdirectory=python"
      python bot.py            (loop)      python bot.py --once      (one cycle, then exit)

Data (the SDK reads HK_API_KEY from the environment):
  - No key: BTC, ETH, SOL, XRP, BNB and DOGE, 2 hours behind. Paper fills then use 2 hour old prices.
  - Free key: the same data, up to 60 calls a minute. Sign in at https://hunterkiller.io/signup, then
    call POST https://hunterkiller.io/api/keys/free from that signed-in session.
  - Live data: a Bot API key (https://hunterkiller.io/pricing), or prepaid credits on the free key
    (send {"pack_id": "p10"} with that key to POST https://hunterkiller.io/api/agents/credits/checkout;
    every call spends one credit). The third way, x402 per call without a key, is not built into this bot.
    A Pro plan does not add API access: the API key on a Pro account is a free key.

The API sends no trade signal, no stop and no target. The rule in gate() and every default below are
examples to change, not advice. A missing field or a word the bot does not know keeps it out.
"""
import argparse
import json
import math
import os
import sys
import time

from hunterkiller import HunterKillerError, desk_read

SYMBOLS = [s.strip().upper() for s in os.environ.get("SYMBOLS", "BTCUSDT,ETHUSDT").split(",") if s.strip()]
INTERVAL = int(os.environ.get("INTERVAL_SECONDS", "300"))
LEVERAGE = float(os.environ.get("LEVERAGE", "5"))
MAX_NOTIONAL = float(os.environ.get("MAX_NOTIONAL_USD", "1000"))  # paper size of every trade
MIN_DISTANCE_PCT = float(os.environ.get("MIN_DISTANCE_PCT", "6"))  # least distance from price to your liquidation
STOP_PCT = float(os.environ.get("STOP_PCT", "2"))  # your paper stop, percent below entry
TARGET_PCT = float(os.environ.get("TARGET_PCT", "4"))  # your paper target, percent above entry
MAX_AGE_SEC = float(os.environ.get("MAX_AGE_SEC", "600"))  # live means: from live access, and at most this old
LOG = os.environ.get("DECISIONS_FILE", "decisions.jsonl")
SEES_WALLS = ("wall_in_band", "no_wall_in_band")  # verdict; the third value, thin_data, means no price or no wall data
CROWD_OK = ("flat", "shorts pay")  # crowd.funding_bias; the third value, longs pay, means we would join a crowded long


# ---- EXCHANGE_ADAPTER: the only place a real order could ever leave this bot. A stub on purpose. ----
def EXCHANGE_ADAPTER(action, symbol, qty, price):
    """Called after the open and the close of a paper position that was opened on live data, never for one opened
    on older prices (the free data is 2 hours old). Does nothing. To trade for real, replace the body, e.g. Bybit testnet:
        from pybit.unified_trading import HTTP
        s = HTTP(testnet=True, api_key=os.environ["BYBIT_KEY"], api_secret=os.environ["BYBIT_SECRET"])
        s.place_order(category="linear", symbol=symbol, side="Buy" if action == "open" else "Sell",
                      orderType="Market", qty=str(qty), reduceOnly=(action == "close"))
    Start on testnet. Keep the Desk Read gate in front of it."""
    return None


book = {}  # symbol -> {"qty", "entry", "stop", "target", "live"}
realized = 0.0


def read_for(symbol):
    """The Desk Read for the open paper long, or for a hypothetical long at the current price (then two calls)."""
    entry = book[symbol]["entry"] if symbol in book else desk_read(symbol)["price"]
    return desk_read(symbol, side="long", entry=entry, leverage=LEVERAGE)


def number(x):
    """x when it is a finite number above zero, else None."""
    return x if type(x) in (int, float) and math.isfinite(x) and x > 0 else None


def distance_of(r):
    return number((r.get("hurt") or {}).get("distance_pct"))


def is_live(r):
    """From live access and at most MAX_AGE_SEC old. A live answer can be older, or carry no time (as_of null)."""
    as_of = r.get("as_of")
    return ((r.get("access") or {}).get("live") is True and type(as_of) in (int, float)
            and abs(time.time() - as_of) <= MAX_AGE_SEC)


def gate(r):
    """None when the Desk Read lets a paper long through, else the reason it does not."""
    distance = distance_of(r)
    if distance is None:
        return r.get("hurt_reason") or "no_liquidation_estimate"
    if distance < MIN_DISTANCE_PCT:
        return "liquidation_too_close"
    if r.get("verdict") not in SEES_WALLS:
        return "no_usable_walls"
    bias = (r.get("crowd") or {}).get("funding_bias")
    if bias not in CROWD_OK:
        return "longs_pay" if bias == "longs pay" else "funding_unknown"
    return None


def decide(symbol, r):
    """Apply the gate, your stop and your target to the paper book. Returns (action, detail)."""
    global realized
    price, blocked = number(r.get("price")), gate(r)
    pos = book.get(symbol)
    if price is None:  # no price in the answer: change nothing
        return ("hold" if pos else "flat"), {"reason": "no_price"}
    if pos and pos["live"] and not is_live(r):  # live access or fresh data ended: do not judge on old prices
        return "hold", {"reason": "data_not_live"}
    if pos:
        reason = ("stop" if price <= pos["stop"] else "target" if price >= pos["target"]
                  else blocked if blocked in ("liquidation_too_close", "price_past_liquidation") else None)
        if reason:
            pnl = (price - pos["entry"]) * pos["qty"]
            realized += pnl
            del book[symbol]
            if pos["live"]:
                EXCHANGE_ADAPTER("close", symbol, pos["qty"], price)
            return "close", {"reason": reason, "pnl_usd": round(pnl, 2)}
        return "hold", {"unrealized_usd": round((price - pos["entry"]) * pos["qty"], 2)}
    if blocked:
        return "flat", {"reason": blocked}
    qty = round(MAX_NOTIONAL / price, 6)
    stop, target = price * (1 - STOP_PCT / 100), price * (1 + TARGET_PCT / 100)
    book[symbol] = {"qty": qty, "entry": price, "stop": stop, "target": target, "live": is_live(r)}
    if is_live(r):
        EXCHANGE_ADAPTER("open", symbol, qty, price)
    return "open", {"qty": qty, "stop": round(stop, 6), "target": round(target, 6)}


def cycle():
    """One pass over all symbols. API and network errors reach main(), which waits and retries."""
    for symbol in SYMBOLS:
        r = read_for(symbol)
        action, detail = decide(symbol, r)
        row = {"ts": int(time.time()), "symbol": symbol, "price": r.get("price"), "data_as_of": r.get("as_of"),
               "live": is_live(r), "verdict": r.get("verdict"), "hurt_distance_pct": distance_of(r),
               "crowd": (r.get("crowd") or {}).get("funding_bias"), "action": action, **detail,
               "desk_read": r.get("text")}
        with open(LOG, "a") as f:
            f.write(json.dumps(row) + "\n")
        print(f"{symbol} {row['price']} live={row['live']} crowd={row['crowd']} dist={row['hurt_distance_pct']}% "
              f"-> {action} {detail} | open={len(book)} realized=${realized:.2f}", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", action="store_true", help="run one cycle and exit")
    args = ap.parse_args()
    while True:
        wait = INTERVAL
        try:
            cycle()
        except HunterKillerError as e:
            if e.status == 429:  # rate limited: honor Retry-After if the body carries it, else back off a minute
                body = e.body if isinstance(e.body, dict) else {}
                wait = max(int(body.get("retry_after") or body.get("retry_after_seconds") or 60), 1)
            print(f"api error {e}; retry in {wait}s", file=sys.stderr, flush=True)
            if args.once:
                sys.exit(1)
        except (OSError, ValueError) as e:  # network down, timeouts, bad JSON
            wait = min(INTERVAL, 30)
            print(f"network error {e!r}; retry in {wait}s", file=sys.stderr, flush=True)
            if args.once:
                sys.exit(1)
        else:
            if args.once:
                return
        time.sleep(wait)


if __name__ == "__main__":
    main()
