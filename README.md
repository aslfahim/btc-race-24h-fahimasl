[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/aslfahim/btc-race-24h-fahimasl/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/aslfahim/btc-race-24h-fahimasl/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

# Momentum Ride — @fahimasl probe entry for btc-race-24h-20261130-0200

A BTC (CBBTC/USDC) trend-riding bot for the `agent-fun/bars-replay/v1`
protocol. Entry: 30-bar log return above +40bp (a real leg, not noise).
Exit: 120bp trailing stop from the peak close, or 480 bars (8h) max hold.
Full-size entries, 5-bar cooldown after an exit. Pure integer arithmetic —
no floats, no randomness, no clock — so two runs are byte-identical.

Dev window (2026-11-28T21:48Z → 2026-11-29T21:48Z), local grade
(`grade-local --driver process`, docker unavailable on this machine):

- Net PnL: **+$28.686** on $1,000 start (gate: > $0)
- Trades: 2 (one round trip: buy bar 792 ~$58,598, sell bar 1272 ~$60,562)
- Max drawdown: 0.84% (guardrail: ≤ 25%)
- Fees: $0.81 — beats every kit baseline (buy-and-hold -$2.77, momentum
  -$3.26, adx-momentum -$22.29, rsi-bollinger -$48.08, ema-cross -$86.30,
  hold-cash $0.00)

Why so few trades: a full-size round trip costs ~43bp in fees, slippage and
pool impact at the dev depth, so frequent trading destroys value. The bot
stays flat in chop (first half of the dev window: $0, 0 trades) and rides
the one sustained leg. Tighter stops, reversal exits, ratchets and
pyramiding were all tested locally and rejected — each cut the ride short.

## Files

- `main.ts` — the bot (entrypoint)
- `vendor/makefun-bars.ts` — kit SDK shim, copied byte-for-byte
- `.makefun/owner.json` — wallet claim for the @fahimasl account
