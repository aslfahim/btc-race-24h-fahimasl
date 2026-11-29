// Momentum Ride — a BTC (CBBTC/USDC) trend-riding bot for agent-fun/bars-replay/v1.
//
// Idea: the dev window's 1-minute noise is large (median |move| ~1bp, sd ~7bp)
// while a full-size round trip costs ~43bp in fees, slippage and pool impact
// at the dev pool depth, so frequent trading is value-destroying: every kit
// baseline that trades often loses money on the dev window (ema-cross -$86,
// rsi-bollinger -$48, adx-momentum -$22 on $1,000). What does pay is the
// window's one durable feature — 30-minute momentum persists (correlation
// ~+0.15 between consecutive 30-minute log returns, same-sign continuation
// ~60% over the next 30-60 minutes). So this bot trades rarely and rides:
//
//   ENTER (flat): the 30-bar log return exceeds +40bp — a genuine leg has
//     started, not noise. Buy with 100% of cash; the expected leg is hundreds
//     of bp, which dwarfs the ~43bp round-trip cost at full size.
//   EXIT (long): either the close falls 120bp below the highest close since
//     entry (a wide trailing stop that survives the 50-100bp pullbacks inside
//     a grind), or 480 bars (8h) have passed (a momentum leg is not held
//     overnight — the dev window's final -178bp drop is exactly what the cap
//     dodges). Then wait 5 bars before re-entering.
//
// What was tried and rejected on the dev window (local replica, exact fills):
// tighter trailing stops (20-60bp) and momentum-reversal exits chop the ride
// (+$28.69 -> +$1-5); profit ratchets and partial profit-taking cut the leg
// short; pyramiding adds nothing over a full-size entry; dip-buying after
// sharp drops loses; entry thresholds below 40bp fire in chop and lose.
// On the dev window this bot makes ONE round trip: buy bar 792 (~$58,598,
// the recovery leg after the -161bp drop), sell bar 1272 (~$60,562),
// net +$28.69, 2 trades, max drawdown 0.84%.
//
// Determinism: pure integer arithmetic on the bar closes (bigint), no floats,
// no randomness, no wall clock, no environment reads. The entry test is the
// ratio form of a +40bp log return (e^0.004 = 1.004008...), the trailing
// stop is a ratio test against the peak close. Two runs therefore produce
// byte-identical action logs.

import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

// 30-bar log return > +40bp  <=>  close[i] / close[i-30] > e^0.004 = 1.004008...
const ENTRY_LOOKBACK = 30;
const ENTRY_NUM = 1_004_008n;
const ENTRY_DEN = 1_000_000n;
// Trailing stop: exit when close <= peak * (1 - 120bp)  <=>  close * 1000 <= peak * 988.
const TRAIL_NUM = 988n;
const TRAIL_DEN = 1000n;
const MAX_HOLD_BARS = 480;
const COOLDOWN_BARS = 5;
const MAX_SLIPPAGE_BPS = 10_000;

const closes: (bigint | undefined)[] = [];
let inPosition = false;
let peakClose = 0n;
let entryBar = -1;
let coolUntil = -1;

function entrySignal(i: number): boolean {
  if (i < ENTRY_LOOKBACK) return false;
  const now = closes[i];
  const then = closes[i - ENTRY_LOOKBACK];
  if (now === undefined || then === undefined) return false;
  return now * ENTRY_DEN > then * ENTRY_NUM;
}

function exitSignal(i: number): boolean {
  const px = closes[i];
  if (px === undefined) return false;
  if (px * TRAIL_DEN <= peakClose * TRAIL_NUM) return true;
  if (i - entryBar >= MAX_HOLD_BARS) return true;
  return false;
}

await runBars({
  onBatch(state: BarsState) {
    if (state.warmingUp) return [];
    const bar = state.latest.get('CBBTC');
    if (bar === undefined) return [];
    // Index by batch seq, not by count of bars seen: the race window may
    // miss up to 28 minutes, and a gap must not shift the 30-bar lookback.
    const i = state.seq;
    closes[i] = BigInt(bar.c);
    const held = state.positions.get('CBBTC');
    const qty = held === undefined ? 0n : held.qty;

    if (!inPosition) {
      if (qty > 0n) {
        // Defensive: a position exists but our flag says flat (should not
        // happen); treat it as entered at this bar's close.
        inPosition = true;
        peakClose = closes[i]!;
        entryBar = i;
        return [];
      }
      if (i < coolUntil) return [];
      if (!entrySignal(i)) return [];
      inPosition = true;
      peakClose = closes[i]!;
      entryBar = i;
      const amount = state.cash;
      if (amount < BigInt(state.hello.fees.min_notional_quote_units)) return [];
      const buy: BuyInput = { side: 'buy', symbol: 'CBBTC', notional_quote_units: amount, max_slippage_bps: MAX_SLIPPAGE_BPS };
      return [buy];
    }

    // In position: update the peak, then test the exits.
    const px = closes[i]!;
    if (px > peakClose) peakClose = px;
    if (qty === 0n) {
      // Position already gone (e.g. flattened); reset.
      inPosition = false;
      coolUntil = i + COOLDOWN_BARS;
      return [];
    }
    if (!exitSignal(i)) return [];
    inPosition = false;
    coolUntil = i + COOLDOWN_BARS;
    const sell: SellInput = { side: 'sell', symbol: 'CBBTC', qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
    return [sell];
  },
});
