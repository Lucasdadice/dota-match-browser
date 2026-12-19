import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import { loadPositions, type Positions } from '../api/positions'

const PARSER_URL = import.meta.env.VITE_PARSER_URL as string | undefined

export function useMatchPositions(matchId: string | undefined, enabled: boolean) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: ['positions', matchId],
    queryFn: () => loadPositions(queryClient, PARSER_URL!, matchId!),
    enabled: !!matchId && enabled && !!PARSER_URL,
    // Every segment is new data: comparing it all with the last version would only cost time
    structuralSharing: false,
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
  return useQuery<Positions>({ queryKey: ['positions', matchId], queryFn: skipToken, structuralSharing: false }).data
}
