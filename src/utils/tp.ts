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

/** The share of the card's cooldown sweep still dark: what's left out of 80 s, full past that. */
export function tpSweep(cooldownLeft: number): number {
  return Math.min(1, Math.max(0, cooldownLeft / TP_COOLDOWN))
}

/** The TP slot's hover text, e.g. "Town Portal Scroll ×2, 37 s left". */
export function tpTitle(tp: { charges: number; cooldownLeft: number }, name: string): string {
  if (tp.charges <= 0) return 'No TP scroll'
  const count = tp.charges > 1 ? ` ×${tp.charges}` : ''
  const state = tp.cooldownLeft > 0 ? `${Math.ceil(tp.cooldownLeft)} s left` : 'ready'
  return `${name}${count}, ${state}`
}
