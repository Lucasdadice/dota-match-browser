import type { Match } from '../api/types'
import { isRadiant } from './formatters'

const RADIANT_COLORS = ['#34d399', '#10b981', '#059669', '#047857', '#065f46']
const DIRE_COLORS = ['#f87171', '#ef4444', '#dc2626', '#b91c1c', '#991b1b']

/** One colour per player slot: greens for Radiant, reds for Dire, in slot order. */
export function buildColorMap(match: Match): Map<number, string> {
  const map = new Map<number, string>()
  let ri = 0, di = 0
  for (const p of match.players) {
    map.set(p.player_slot, isRadiant(p.player_slot)
      ? RADIANT_COLORS[ri++ % RADIANT_COLORS.length]
      : DIRE_COLORS[di++ % DIRE_COLORS.length])
  }
  return map
}
