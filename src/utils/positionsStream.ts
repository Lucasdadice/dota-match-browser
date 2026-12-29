import type { Positions } from '../api/positions'

/**
 * A stretch of the match: the seconds from..to of every row list, and all buildings, Aegis holdings
 * and wards as known at `to`.
 */
export type Segment = Pick<Positions, 'tickRate' | 'players' | 'buildings' | 'laneCreeps' | 'camps' | 'roshan' | 'aegis' | 'wards'> & {
  from: number
  to: number
}

/**
 * The match with one more segment on its end, as a new object. `prev` is what is loaded so far;
 * a segment it already holds (a retry starts from the beginning again) changes nothing.
 */
export function joinSegment(prev: Positions | undefined, matchId: number, segment: Segment): Positions {
  if (prev?.loadedTo !== undefined && segment.to <= prev.loadedTo) return prev
  const known = new Map(prev?.players.map((p) => [p.playerId, p]))
  for (const p of segment.players) {
    const before = known.get(p.playerId)
    known.set(p.playerId, before ? {
      ...p,
      positions: [...before.positions, ...p.positions],
      health: [...(before.health ?? []), ...(p.health ?? [])],
      stats: [...(before.stats ?? []), ...(p.stats ?? [])],
      ...(before.tp || p.tp ? { tp: [...(before.tp ?? []), ...(p.tp ?? [])] } : {}),
    } : p)
  }
  return {
    matchId,
    duration: segment.to,
    loadedTo: segment.to,
    tickRate: segment.tickRate,
    players: [...known.values()],
    buildings: segment.buildings,
    laneCreeps: [...(prev?.laneCreeps ?? []), ...(segment.laneCreeps ?? [])],
    camps: segment.camps?.map((c, i) => ({ ...c, alive: [...(prev?.camps?.[i]?.alive ?? []), ...c.alive] })),
    roshan: segment.roshan ? [...(prev?.roshan ?? []), ...segment.roshan] : prev?.roshan,
    aegis: segment.aegis,
    wards: segment.wards,
  }
}

/** The lines of a text response, each as soon as it has arrived. */
export async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let rest = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      rest += value ? decoder.decode(value, { stream: true }) : decoder.decode()
      const lines = rest.split('\n')
      rest = lines.pop()!
      yield* lines
      if (done) break
    }
    if (rest) yield rest
  } finally {
    reader.cancel().catch(() => {})
  }
}
