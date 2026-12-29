import type { Positions } from '../api/positions'
import { TURBO } from './roshan'

/** How long the Aegis lasts after pickup. */
export const AEGIS_SECONDS = 300

/**
 * Who holds the Aegis at `sec` and how many seconds it has left, or null when nobody does (or it
 * ran out). A holding ends at its `to` (used on death, or gone) if that comes before the 5 minutes.
 * Hidden in Turbo.
 */
export function aegisAt(
  holdings: Positions['aegis'],
  sec: number,
  gameMode: number,
): { playerId: number; left: number } | null {
  if (!holdings || gameMode === TURBO) return null
  for (const h of holdings) {
    const left = h.from + AEGIS_SECONDS - sec
    if (h.from <= sec && sec < (h.to ?? Infinity) && left > 0) return { playerId: h.playerId, left }
  }
  return null
}
