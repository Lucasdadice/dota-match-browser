/** One parser row: [game second, Radiant creeps [x1, y1, x2, y2, ...], Dire creeps likewise]. */
export type LaneCreepRow = [number, number[], number[]]

export type CampType = 'small' | 'medium' | 'large' | 'ancient'

/** Index of the last row whose second is at or before `sec`, or -1. Rows are sorted by second. */
export function lastAtOrBefore(rows: ReadonlyArray<readonly [number, ...unknown[]]>, sec: number): number {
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

/**
 * How far (in 128-unit cells) a creep can move in one second and still count as the same creep.
 * Lane creeps walk about 2.5 cells a second; this leaves room for hastes and pushes.
 */
const MAX_STEP_CELLS = 8

/**
 * For each creep in `a`, the index of the same creep in `b`, or -1. The parser rows carry no creep
 * IDs and their order shifts as creeps die and spawn, so the closest pairs are matched first.
 */
function pairCreeps(a: number[], b: number[]): Int32Array {
  const na = a.length >> 1
  const nb = b.length >> 1
  const pairs: Array<[number, number, number]> = []
  const max = MAX_STEP_CELLS * MAX_STEP_CELLS
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nb; j++) {
      const dx = a[2 * i] - b[2 * j]
      const dy = a[2 * i + 1] - b[2 * j + 1]
      const d = dx * dx + dy * dy
      if (d <= max) pairs.push([d, i, j])
    }
  }
  pairs.sort((p, q) => p[0] - q[0])
  const toB = new Int32Array(na).fill(-1)
  const taken = new Uint8Array(nb)
  for (const [, i, j] of pairs) {
    if (toB[i] !== -1 || taken[j]) continue
    toB[i] = j
    taken[j] = 1
  }
  return toB
}

/** Pairings per row, for the move to the row after it; computed once per second of the replay. */
const pairCache = new WeakMap<LaneCreepRow, [Int32Array, Int32Array]>()

function lerpTeam(a: number[], b: number[], toB: Int32Array, t: number): number[] {
  const out = new Array<number>(a.length)
  for (let i = 0; i < toB.length; i++) {
    const j = toB[i]
    // A creep with no partner in the next second (it died) stays where it was until then.
    const bx = j < 0 ? a[2 * i] : b[2 * j]
    const by = j < 0 ? a[2 * i + 1] : b[2 * j + 1]
    out[2 * i] = a[2 * i] + (bx - a[2 * i]) * t
    out[2 * i + 1] = a[2 * i + 1] + (by - a[2 * i + 1]) * t
  }
  return out
}

/**
 * The lane creeps at a fractional `sec` while the replay plays: each creep moved part of the way
 * to where it is a second later, so the dots glide instead of jumping once a second. At a whole
 * second it is exactly that row. A creep that spawns in the next second appears with that row.
 * Returns [Radiant xy, Dire xy], or null without data.
 */
export function laneCreepsBetween(rows: LaneCreepRow[] | undefined, sec: number): [number[], number[]] | null {
  if (!rows) return null
  const i = lastAtOrBefore(rows, sec)
  if (i < 0) return null
  const a = rows[i]
  const b = rows[i + 1]
  const t = b ? (sec - a[0]) / (b[0] - a[0]) : 0
  if (!b || t <= 0) return [a[1], a[2]]
  let pairing = pairCache.get(a)
  if (!pairing) {
    pairing = [pairCreeps(a[1], b[1]), pairCreeps(a[2], b[2])]
    pairCache.set(a, pairing)
  }
  return [lerpTeam(a[1], b[1], pairing[0], t), lerpTeam(a[2], b[2], pairing[1], t)]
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
