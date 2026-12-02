import type { Peer, SteamFriend } from '../api/types'

export interface FriendEntry {
  accountId: number
  name: string
  avatar: string | null
  gamesTogether: number
  isSteamFriend: boolean
}

/**
 * The friend picker's list: your Steam friends when we have them, else the
 * people OpenDota has seen you play with. Most games together first.
 */
export function buildFriendList(steam: SteamFriend[] | null, peers: Peer[]): FriendEntry[] {
  const peerById = new Map(peers.map((p) => [p.account_id, p]))

  const list: FriendEntry[] = steam
    ? steam.map((f) => {
        const peer = peerById.get(f.accountId)
        return {
          accountId: f.accountId,
          name: f.name ?? peer?.personaname ?? String(f.accountId),
          avatar: f.avatar ?? peer?.avatar ?? null,
          gamesTogether: peer?.with_games ?? 0,
          isSteamFriend: true,
        }
      })
    : peers.map((p) => ({
        accountId: p.account_id,
        name: p.personaname ?? String(p.account_id),
        avatar: p.avatar,
        gamesTogether: p.with_games,
        isSteamFriend: false,
      }))

  return list.sort(
    (a, b) =>
      b.gamesTogether - a.gamesTogether ||
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  )
}
