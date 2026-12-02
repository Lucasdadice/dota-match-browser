import type { PurchaseLogEntry } from '../api/types'

export const CONSUMABLES = new Set([
  'tpscroll', 'clarity', 'flask', 'enchanted_mango', 'faerie_fire',
  'ward_observer', 'ward_sentry', 'smoke_of_deceit', 'dust',
  'blood_grenade', 'tome_of_knowledge',
])

/** Value of a per-minute series (gold_t, xp_t, lh_t) at `minute`, clamped to its last entry. */
export function statAt(series: number[] | undefined, minute: number): number | null {
  if (!series || series.length === 0) return null
  return series[Math.min(Math.max(0, minute), series.length - 1)]
}

/** Non-consumable purchases made at or before `sec`, the last `limit` of them. */
export function itemsBoughtBy(
  log: PurchaseLogEntry[] | undefined,
  sec: number,
  limit = 10,
): PurchaseLogEntry[] {
  if (!log) return []
  return log.filter((p) => p.time <= sec && !CONSUMABLES.has(p.key)).slice(-limit)
}
