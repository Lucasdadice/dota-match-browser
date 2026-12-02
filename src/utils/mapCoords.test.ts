import { describe, expect, it } from 'vitest'
import { coordToSvg, mapImageForPatch, MAP_WORLD } from './mapCoords'

const SIZE = 1000
const SPAN = MAP_WORLD.maxX - MAP_WORLD.minX

/** Where a real world position lands on a SIZE-px map, the same way the map pictures are cut. */
function worldToPx(x: number, y: number): [number, number] {
  return [((x - MAP_WORLD.minX) / SPAN) * SIZE, ((MAP_WORLD.maxY - y) / SPAN) * SIZE]
}

// Towers of match 9114625019 (7.42) as the parser reports them (cells), next to the same
// towers' real positions in 7.42's map file (sikleq/Oldgrowth versions/7.42/mapdata.json).
const towers: Array<{ cell: [number, number]; world: [number, number] }> = [
  { cell: [97, 80], world: [-3952, -6112] }, // Radiant bottom T3
  { cell: [165, 78], world: [4860, -6379] }, // Radiant bottom T1 (moved in 7.42)
  { cell: [78, 142], world: [-6336, 1856] }, // Radiant top T1
  { cell: [86, 175], world: [-5275, 6036] }, // Dire top T1
  { cell: [149, 145], world: [2704, 2272] }, // Dire mid T2
]

describe('coordToSvg', () => {
  it('puts each tower within half a cell of its real 7.42 position', () => {
    const halfCellPx = (64 / SPAN) * SIZE
    for (const { cell, world } of towers) {
      const [ex, ey] = worldToPx(...world)
      expect(Math.abs(coordToSvg(cell[0], 'x', SIZE) - ex)).toBeLessThanOrEqual(halfCellPx)
      expect(Math.abs(coordToSvg(cell[1], 'y', SIZE) - ey)).toBeLessThanOrEqual(halfCellPx)
    }
  })

  it('keeps the whole walkable area (x -8768..8832, y -8832..8768) on the map', () => {
    const cellOf = (w: number) => (w - 64) / 128 + 128
    for (const w of [-8768, 8832]) {
      const px = coordToSvg(cellOf(w), 'x', SIZE)
      expect(px).toBeGreaterThan(0)
      expect(px).toBeLessThan(SIZE)
    }
    for (const w of [-8832, 8768]) {
      const py = coordToSvg(cellOf(w), 'y', SIZE)
      expect(py).toBeGreaterThan(0)
      expect(py).toBeLessThan(SIZE)
    }
  })
})

describe('mapImageForPatch', () => {
  it("picks the match's own patch", () => {
    expect(mapImageForPatch(59).src).toBe('/maps/7.40.webp')
    expect(mapImageForPatch(60).src).toBe('/maps/7.41.webp')
    expect(mapImageForPatch(61).src).toBe('/maps/7.42.webp')
  })

  it('uses the newest map for later or unknown patches, and 7.40 for older ones', () => {
    expect(mapImageForPatch(62).src).toBe('/maps/7.42.webp')
    expect(mapImageForPatch(undefined).src).toBe('/maps/7.42.webp')
    expect(mapImageForPatch(55).src).toBe('/maps/7.40.webp')
  })
})
