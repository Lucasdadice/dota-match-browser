/**
 * A per-minute series (OpenDota's xp_t, networth_t: index = minute) at `sec`, smoothed linearly
 * between minute marks. Holds the first value before the start and the last past the end.
 */
export function interpolateAt(series: number[] | undefined, sec: number): number | null {
  if (!series || series.length === 0) return null
  const m = sec / 60
  if (m <= 0) return series[0]
  if (m >= series.length - 1) return series[series.length - 1]
  const i = Math.floor(m)
  const f = m - i
  return series[i] + (series[i + 1] - series[i]) * f
}

/**
 * Level and progress (0..1) toward the next level for an amount of XP. `table[n]` is the XP
 * needed to reach level n + 1 (OpenDota's /constants/xp_level, starting at 0).
 */
export function levelFromXp(xp: number, table: number[]): { level: number; progress: number } {
  let level = 0
  while (level < table.length && table[level] <= xp) level++
  level = Math.max(1, level)
  if (level >= table.length) return { level, progress: 1 }
  const from = table[level - 1]
  const to = table[level]
  return { level, progress: Math.min(1, Math.max(0, (xp - from) / (to - from))) }
}

/** The latest per-second parser sample ([second, ...values]) at or before `sec`. */
export function sampleAt<T extends [number, ...number[]]>(samples: T[] | undefined, sec: number): T | null {
  if (!samples || samples.length === 0 || sec < samples[0][0]) return null
  let lo = 0
  let hi = samples.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (samples[mid][0] <= sec) lo = mid
    else hi = mid - 1
  }
  return samples[lo]
}
