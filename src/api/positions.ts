import type { QueryClient } from '@tanstack/react-query'
import type { CampType, LaneCreepRow } from '../utils/creeps'
import type { RoshanRow } from '../utils/roshan'
import type { TpRow } from '../utils/tp'
import type { Ward } from '../utils/wards'
import { joinSegment, readLines, type Segment } from '../utils/positionsStream'

export interface Positions {
  matchId: number
  duration: number
  /** The last second loaded so far, while the match is still loading; missing once it is whole. */
  loadedTo?: number
  tickRate: number
  players: Array<{
    playerId: number
    heroName: string
    positions: Array<[number, number, number]> // [second, x, y]
    health?: Array<[number, number, number]> // [second, hp, maxHp]; missing in older parses
    stats?: Array<[number, number, number, number]> // [second, level, xp, gold]; missing in older parses
    tp?: TpRow[] // [second, charges, cooldownEnd]; missing in older parses
  }>
  buildings?: Array<{
    type: 'tower' | 'barracks'
    team: number // 2 = Radiant, 3 = Dire
    x: number
    y: number
    destroyedAt: number | null
    unitName?: string
  }>
  /** Per second: [second, Radiant xy, Dire xy], xy flattened [x1, y1, x2, y2, ...]; missing in older parses. */
  laneCreeps?: LaneCreepRow[]
  /** Neutral camps; `alive` has a [second, living count] row each time the count changes. Missing in older parses. */
  camps?: Array<{
    type: CampType
    side: number // 2 = Radiant, 3 = Dire
    x: number
    y: number
    alive: Array<[number, number]>
  }>
  /** Roshan's rows: first sight, each death, respawn and walk between pits. Missing in older parses. */
  roshan?: RoshanRow[]
  /** One row per Aegis holding; `to` is null while held. Missing in older parses. */
  aegis?: Array<{ playerId: number; from: number; to: number | null }>
  /** Every ward placed so far. Missing in older parses. */
  wards?: Ward[]
}

export interface PositionsError {
  code: 'disabled' | 'replay_unavailable' | 'parse_failed' | 'network'
  message: string
}

type StreamLine =
  | { type: 'start' }
  | ({ type: 'segment' } & Segment)
  | { type: 'end'; duration: number }
  | { type: 'error'; message: string }

function positionsError(code: PositionsError['code'], message: string) {
  return Object.assign(new Error(message), { code })
}

/**
 * Loads a match's positions into the ['positions', matchId] query. The parser sends a match it has
 * to parse in segments, and each is put into the query as it arrives, with `loadedTo` saying how
 * far it is. When loading breaks, the query keeps that part, and the next load carries on from it.
 * A match the parser has cached (or any match, from an older parser) comes whole.
 */
export async function loadPositions(queryClient: QueryClient, parserUrl: string, matchId: string): Promise<Positions> {
  const res = await fetch(`${parserUrl}/positions/${matchId}?stream=1`)
  if (res.status === 410) throw positionsError('replay_unavailable', 'Replay no longer available on Valve servers')
  if (!res.ok) throw positionsError('parse_failed', (await res.text()) || `Parser ${res.status}`)
  if (!res.body || !res.headers.get('Content-Type')?.includes('ndjson')) return res.json()

  const queryKey = ['positions', matchId]
  const inQuery = () => queryClient.getQueryData<Positions>(queryKey)
  const isWhole = (p: Positions | undefined) => !!p && p.loadedTo === undefined

  let loaded = isWhole(inQuery()) ? undefined : inQuery()
  try {
    for await (const line of readLines(res.body)) {
      const msg = JSON.parse(line) as StreamLine
      if (msg.type === 'segment') {
        loaded = joinSegment(loaded, Number(matchId), msg)
        // The cache probe can deliver the whole match meanwhile: keep showing that
        if (!isWhole(inQuery())) queryClient.setQueryData(queryKey, loaded)
      } else if (msg.type === 'end') {
        const whole: Positions = { matchId: Number(matchId), tickRate: 0, players: [], ...loaded, duration: msg.duration }
        delete whole.loadedTo
        return whole
      } else if (msg.type === 'error') {
        throw new Error(msg.message)
      }
    }
  } catch (err) {
    throw positionsError('parse_failed', err instanceof Error ? err.message : String(err))
  }
  throw positionsError('parse_failed', 'The connection to the parser was lost')
}
