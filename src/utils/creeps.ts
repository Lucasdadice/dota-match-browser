/** One parser row: [game second, Radiant creeps [x1, y1, x2, y2, ...], Dire creeps likewise]. */
export type LaneCreepRow = [number, number[], number[]]

export type CampType = 'small' | 'medium' | 'large' | 'ancient'

/** Index of the last row whose second is at or before `sec`, or -1. Rows are sorted by second. */
function lastAtOrBefore(rows: ReadonlyArray<readonly [number, ...unknown[]]>, sec: number): number {
  if (rows.length === 0 || sec < rows[0][0]) return -1
  let lo = 0
  let hi = rows.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (rows[mid][0] <= sec) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** The lane creeps on the map at `sec`: the latest row at or before it, or null without data. */
export function laneCreepsAt(rows: LaneCreepRow[] | undefined, sec: number): LaneCreepRow | null {
  if (!rows) return null
  const i = lastAtOrBefore(rows, sec)
  return i < 0 ? null : rows[i]
}

/**
 * How many creeps a camp holds at `sec`. The parser writes a row only when the count changes,
 * so it is the count of the last row at or before `sec`; 0 means cleared (or not spawned yet).
 */
export function campCountAt(alive: Array<[number, number]>, sec: number): number {
  const i = lastAtOrBefore(alive, sec)
  return i < 0 ? 0 : alive[i][1]
}

const CAMP_COLORS: Record<CampType, string> = {
  small: '#22c55e',
  medium: '#f97316',
  large: '#ef4444',
  ancient: '#ef4444',
}
const CLEARED_COLOR = '#6b7280'

/** Green for small, orange for medium, red for large and ancient; grey once cleared. */
export function campColor(type: CampType, count: number): string {
  return count > 0 ? CAMP_COLORS[type] : CLEARED_COLOR
}
