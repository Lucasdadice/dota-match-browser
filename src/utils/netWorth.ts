import { interpolateAt } from './progress'

interface NetWorthSource {
  player_slot: number
  networth_t?: number[]
  gold_t?: number[]
  net_worth: number
}

/**
 * A player's net worth at OpenDota second `sec`: OpenDota's per-minute networth_t (or gold_t)
 * smoothed between minutes, and the final net worth at the end or when there is no series.
 */
export function netWorthAt(p: NetWorthSource, sec: number, duration: number): number {
  if (sec >= duration) return p.net_worth
  const v = interpolateAt(p.networth_t ?? p.gold_t, sec)
  return v === null ? p.net_worth : Math.round(v)
}

/** Every player's net worth at `sec`, richest first (slot order on ties). */
export function netWorthRanking(
  players: NetWorthSource[],
  sec: number,
  duration: number,
): Array<{ slot: number; netWorth: number }> {
  return players
    .map((p) => ({ slot: p.player_slot, netWorth: netWorthAt(p, sec, duration) }))
    .sort((a, b) => b.netWorth - a.netWorth || a.slot - b.slot)
}
