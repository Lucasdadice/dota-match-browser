import type { Hero, Item, Match, Peer, RecentMatch } from './types'

const BASE = 'https://api.opendota.com/api'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`OpenDota ${res.status}: ${path}`)
  return res.json()
}

export const api = {
  recentMatches: (accountId: string) =>
    get<RecentMatch[]>(`/players/${accountId}/recentMatches`),

  // includedAccountId narrows to matches that player was also in.
  matches: (accountId: string, limit = 50, includedAccountId?: string) =>
    get<RecentMatch[]>(
      `/players/${accountId}/matches?limit=${limit}` +
        (includedAccountId ? `&included_account_id=${includedAccountId}` : ''),
    ),

  peers: (accountId: string) =>
    get<Peer[]>(`/players/${accountId}/peers`),

  matchDetail: (matchId: number | string) =>
    get<Match>(`/matches/${matchId}`),

  heroes: () =>
    get<Record<string, Hero>>('/constants/heroes'),

  items: () =>
    get<Record<string, Item>>('/constants/items'),

  /** XP needed to reach each level: index n = XP for level n + 1, starting at 0. */
  xpLevels: () =>
    get<number[]>('/constants/xp_level'),
}
