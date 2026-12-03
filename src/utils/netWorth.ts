/**
 * Per-minute net worth stacks for a team: `[minute][playerIndex]` from each player's per-minute
 * series (OpenDota's networth_t, or gold_t). A series that ends early holds its last value (a
 * disconnected hero keeps their items); a missing one counts as 0. Null when no player has data.
 */
export function netWorthColumns(series: Array<number[] | undefined>): number[][] | null {
  const length = Math.max(0, ...series.map((s) => s?.length ?? 0))
  if (length === 0) return null
  return Array.from({ length }, (_, m) =>
    series.map((s) => (s && s.length > 0 ? s[Math.min(m, s.length - 1)] : 0)),
  )
}

/** The highest column total, 0 without columns. */
export function columnsMax(cols: number[][] | null): number {
  if (!cols) return 0
  return Math.max(0, ...cols.map((c) => c.reduce((sum, v) => sum + v, 0)))
}
