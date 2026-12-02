import type { LanePos } from '../api/types'

export interface HeatPoint {
  x: number
  y: number
  count: number
}

export function lanePostToHeatPoints(lanePos: LanePos): HeatPoint[] {
  const points: HeatPoint[] = []
  for (const [xStr, yMap] of Object.entries(lanePos)) {
    for (const [yStr, count] of Object.entries(yMap)) {
      points.push({ x: parseInt(xStr), y: parseInt(yStr), count })
    }
  }
  return points
}

/**
 * The world square every map picture in public/maps shows: the walkable area of 7.40-7.42
 * (x -8768..8832, y -8832..8768, from the maps' walk grids) plus 128 units of margin.
 * scripts/maps/crop.py cuts the pictures to it.
 */
export const MAP_WORLD = { minX: -8896, maxX: 8960, minY: -8960, maxY: 8896 }
const SPAN = MAP_WORLD.maxX - MAP_WORLD.minX

/** OpenDota's lane_pos and the parser both give 128-unit cells, cell 128 starting at world 0. */
function cellToWorld(cell: number): number {
  return (cell - 128) * 128 + 64
}

/** A cell coordinate (lane_pos or parser position) as pixels on a square map of `mapSize`. */
export function coordToSvg(coord: number, axis: 'x' | 'y', mapSize: number): number {
  const world = cellToWorld(coord)
  const fraction = axis === 'x' ? (world - MAP_WORLD.minX) / SPAN : (MAP_WORLD.maxY - world) / SPAN
  return fraction * mapSize
}

/** OpenDota patch ids: 59 = 7.40, 60 = 7.41, 61 = 7.42. */
const MAPS = [
  { patch: 61, name: '7.42' },
  { patch: 60, name: '7.41' },
  { patch: 59, name: '7.40' },
]

/**
 * The map picture for a match's patch: its own when we have it, the newest for later or unknown
 * patches, 7.40 for older ones. Renders by sikleq/Oldgrowth (see public/maps/README.md).
 */
export function mapImageForPatch(patch: number | undefined): { src: string; name: string } {
  const map =
    patch === undefined ? MAPS[0] : (MAPS.find((m) => patch >= m.patch) ?? MAPS[MAPS.length - 1])
  return { src: `/maps/${map.name}.webp`, name: map.name }
}
