import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CampType, LaneCreepRow } from '../utils/creeps'

const PARSER_URL = import.meta.env.VITE_PARSER_URL as string | undefined

export interface Positions {
  matchId: number
  duration: number
  tickRate: number
  players: Array<{
    playerId: number
    heroName: string
    positions: Array<[number, number, number]> // [second, x, y]
    health?: Array<[number, number, number]> // [second, hp, maxHp]; missing in older parses
    stats?: Array<[number, number, number, number]> // [second, level, xp, gold]; missing in older parses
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
}

export interface PositionsError {
  code: 'disabled' | 'replay_unavailable' | 'parse_failed' | 'network'
  message: string
}

async function fetchPositions(matchId: string): Promise<Positions> {
  if (!PARSER_URL) {
    const err = new Error('Parser URL not configured') as Error & { code: PositionsError['code'] }
    err.code = 'disabled'
    throw err
  }

  const res = await fetch(`${PARSER_URL}/positions/${matchId}`)
  if (res.status === 410) {
    const err = new Error('Replay no longer available on Valve servers') as Error & { code: PositionsError['code'] }
    err.code = 'replay_unavailable'
    throw err
  }
  if (!res.ok) {
    const body = await res.text()
    const err = new Error(body || `Parser ${res.status}`) as Error & { code: PositionsError['code'] }
    err.code = 'parse_failed'
    throw err
  }
  return res.json()
}

export function useMatchPositions(matchId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['positions', matchId],
    queryFn: () => fetchPositions(matchId!),
    enabled: !!matchId && enabled && !!PARSER_URL,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 30,
    retry: false,
  })
}

// Asks the parser for positions it has already cached, without starting a parse.
// Resolves to null when nothing is cached (or the probe fails). A hit is also put
// into the ['positions', matchId] query, so turning live mode on fetches nothing.
async function fetchCachedPositions(matchId: string): Promise<Positions | null> {
  if (!PARSER_URL) return null
  try {
    const res = await fetch(`${PARSER_URL}/positions/${matchId}?cached=1`)
    if (res.status !== 200) return null
    return await res.json()
  } catch {
    return null
  }
}

export function useServerCachedPositions(matchId: string | undefined): boolean {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['positions', matchId, 'cached'],
    queryFn: async () => {
      const data = await fetchCachedPositions(matchId!)
      if (data) queryClient.setQueryData(['positions', matchId], data)
      return data
    },
    enabled: !!matchId && !!PARSER_URL,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 30,
    retry: false,
  })
  return !!query.data
}

export function isParserConfigured() {
  return !!PARSER_URL
}

/**
 * The positions already loaded for this match (by the map's live mode or the cache probe),
 * without ever starting a fetch or a parse itself.
 */
export function useLoadedPositions(matchId: string | undefined): Positions | undefined {
  return useQuery<Positions>({ queryKey: ['positions', matchId], queryFn: skipToken }).data
}
