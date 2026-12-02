/** One parser sample: [game second, hp, max hp]. */
export type HealthSample = [number, number, number]

/**
 * A hero's health at `sec` as a fraction of max (0..1), from the latest sample at or before it.
 * Null when there is no data yet, or the sample has no max health.
 */
export function healthAt(samples: HealthSample[] | undefined, sec: number): number | null {
  if (!samples || samples.length === 0 || sec < samples[0][0]) return null
  // Samples are per second and sorted, so binary-search the last one at or before `sec`.
  let lo = 0
  let hi = samples.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (samples[mid][0] <= sec) lo = mid
    else hi = mid - 1
  }
  const [, hp, max] = samples[lo]
  if (max <= 0) return null
  return Math.min(1, Math.max(0, hp / max))
}
