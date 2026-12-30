/**
 * A hero's [x, y] at `second`, from rows with one per second ([second, x, y]); the first or last
 * row outside them. The first row's second can be below 0 (pre-game).
 */
export function positionAt(positions: Array<[number, number, number]>, second: number): [number, number] | null {
  if (positions.length === 0) return null
  const idx = Math.min(Math.max(0, Math.floor(second) - positions[0][0]), positions.length - 1)
  const p = positions[idx]
  return [p[1], p[2]]
}
