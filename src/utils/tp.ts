import { sampleAt } from './progress'

/** [second, charges, cooldownEnd] from the parser; charges 0 = empty slot, cooldownEnd ≤ second = ready. */
export type TpRow = [number, number, number]

/** A TP scroll's cooldown in seconds: what the card's sweep is measured against. */
export const TP_COOLDOWN = 80

/** The hero's TP scroll at `sec`, or null when the parser has no TP rows up to then. */
export function tpAt(rows: TpRow[] | undefined, sec: number): { charges: number; cooldownLeft: number } | null {
  const row = sampleAt(rows, sec)
  if (!row) return null
  return { charges: row[1], cooldownLeft: Math.max(0, row[2] - sec) }
}
