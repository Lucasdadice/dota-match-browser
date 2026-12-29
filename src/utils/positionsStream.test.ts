import { describe, expect, it } from 'vitest'
import { joinSegment, readLines, type Segment } from './positionsStream'

const hero = (playerId: number, from: number, to: number): Segment['players'][number] => {
  const secs = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  return {
    playerId,
    heroName: `Hero${playerId}`,
    positions: secs.map((s) => [s, 1, 2]),
    health: secs.map((s) => [s, 500, 600]),
    stats: secs.map((s) => [s, 1, 0, 600]),
  }
}

const tower = (destroyedAt: number | null) => ({ type: 'tower' as const, team: 2, x: 1, y: 2, destroyedAt })
const camp = (alive: Array<[number, number]>) => ({ type: 'small' as const, side: 2, x: 5, y: 6, alive })

const first: Segment = {
  from: 0, to: 1, tickRate: 30,
  players: [hero(0, 0, 1)],
  buildings: [tower(null)],
  laneCreeps: [[0, [1, 1], []], [1, [2, 2], []]],
  camps: [camp([[0, 3]])],
}
const second: Segment = {
  from: 2, to: 3, tickRate: 30,
  players: [hero(0, 2, 3), hero(1, 2, 3)],
  buildings: [tower(3)],
  laneCreeps: [[2, [3, 3], []], [3, [4, 4], []]],
  camps: [camp([])],
}

describe('joinSegment', () => {
  it('starts a match from its first segment, marked with how far it is loaded', () => {
    expect(joinSegment(undefined, 42, first)).toEqual({
      matchId: 42, duration: 1, loadedTo: 1, tickRate: 30,
      players: first.players, buildings: first.buildings, laneCreeps: first.laneCreeps, camps: first.camps,
    })
  })

  it('appends rows per player, creep second and camp, and replaces buildings', () => {
    const joined = joinSegment(joinSegment(undefined, 42, first), 42, second)
    expect(joined.loadedTo).toBe(3)
    expect(joined.duration).toBe(3)
    expect(joined.players[0]).toEqual(hero(0, 0, 3))
    expect(joined.laneCreeps?.map((r) => r[0])).toEqual([0, 1, 2, 3])
    expect(joined.camps).toEqual([camp([[0, 3]])])
    expect(joined.buildings).toEqual([tower(3)])
  })

  it('appends TP rows, and leaves them missing when an older parser sends none', () => {
    const withTp = (seg: Segment, tp: Array<[number, number, number]>): Segment => ({
      ...seg, players: seg.players.map((p) => (p.playerId === 0 ? { ...p, tp } : p)),
    })
    const joined = joinSegment(joinSegment(undefined, 42, withTp(first, [[0, 1, 0]])), 42, withTp(second, [[2, 1, 82]]))
    expect(joined.players[0].tp).toEqual([[0, 1, 0], [2, 1, 82]])
    expect(joined.players[1].tp).toBeUndefined()
  })

  it('adds a player first seen in a later segment', () => {
    const joined = joinSegment(joinSegment(undefined, 42, first), 42, second)
    expect(joined.players.map((p) => p.playerId)).toEqual([0, 1])
    expect(joined.players[1]).toEqual(hero(1, 2, 3))
  })

  it('does not change the previous object', () => {
    const prev = joinSegment(undefined, 42, first)
    const before = structuredClone(prev)
    joinSegment(prev, 42, second)
    expect(prev).toEqual(before)
  })

  it('appends Roshan rows and replaces the Aegis holdings and wards', () => {
    const ward = (x: number) => ({ type: 'observer' as const, team: 2, x, y: 140, placedAt: 0, goneAt: null })
    const a: Segment = { ...first, roshan: [[900, 101, 151, 0]], aegis: [{ playerId: 3, from: 905, to: null }], wards: [ward(90)] }
    const b: Segment = { ...second, roshan: [[1400, 160, 95, 1]], aegis: [{ playerId: 3, from: 905, to: 1010 }], wards: [ward(90), ward(95)] }
    const joined = joinSegment(joinSegment(undefined, 42, a), 42, b)
    expect(joined.roshan).toEqual([[900, 101, 151, 0], [1400, 160, 95, 1]])
    expect(joined.aegis).toEqual(b.aegis)
    expect(joined.wards).toEqual(b.wards)
  })

  it('leaves Roshan, the Aegis and wards missing when an older parser sends none', () => {
    const joined = joinSegment(joinSegment(undefined, 42, first), 42, second)
    expect(joined.roshan).toBeUndefined()
    expect(joined.aegis).toBeUndefined()
    expect(joined.wards).toBeUndefined()
  })

  it('skips a segment that is already loaded', () => {
    const prev = joinSegment(joinSegment(undefined, 42, first), 42, second)
    expect(joinSegment(prev, 42, first)).toBe(prev)
    expect(joinSegment(prev, 42, second)).toBe(prev)
  })
})

describe('readLines', () => {
  const streamOf = (chunks: Uint8Array[]) =>
    new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(c) {
        for (const chunk of chunks) c.enqueue(new Uint8Array(chunk))
        c.close()
      },
    })
  const read = async (chunks: Uint8Array[]) => {
    const out: string[] = []
    for await (const line of readLines(streamOf(chunks))) out.push(line)
    return out
  }
  const encode = (s: string) => new TextEncoder().encode(s)

  it('reads lines split anywhere, also inside a character', async () => {
    const bytes = encode('{"a":"é"}\n{"b":1}\n')
    expect(await read([...bytes].map((b) => Uint8Array.of(b)))).toEqual(['{"a":"é"}', '{"b":1}'])
  })

  it('reads several lines from one chunk', async () => {
    expect(await read([encode('1\n2\n3\n')])).toEqual(['1', '2', '3'])
  })

  it('reads a last line without a newline', async () => {
    expect(await read([encode('1\n2')])).toEqual(['1', '2'])
  })
})
