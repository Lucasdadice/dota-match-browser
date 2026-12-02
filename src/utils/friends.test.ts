import { describe, expect, it } from 'vitest'
import { buildFriendList } from './friends'
import type { Peer, SteamFriend } from '../api/types'

const peers: Peer[] = [
  { account_id: 1, personaname: 'Often', avatar: 'a1', with_games: 500, last_played: 200 },
  { account_id: 2, personaname: 'Rarely', avatar: 'a2', with_games: 3, last_played: 100 },
  { account_id: 9, personaname: 'Stranger', avatar: 'a9', with_games: 1, last_played: 50 },
]

const steam: SteamFriend[] = [
  { steamId: 's2', accountId: 2, name: 'Rarely', avatar: 'b2', friendSince: 0 },
  { steamId: 's3', accountId: 3, name: 'Never', avatar: 'b3', friendSince: 0 },
  { steamId: 's1', accountId: 1, name: 'Often', avatar: 'b1', friendSince: 0 },
]

describe('buildFriendList', () => {
  it('lists Steam friends, most games together first, with counts from peers', () => {
    const list = buildFriendList(steam, peers)
    expect(list.map((f) => [f.accountId, f.gamesTogether])).toEqual([
      [1, 500],
      [2, 3],
      [3, 0],
    ])
    expect(list.every((f) => f.isSteamFriend)).toBe(true)
  })

  it('falls back to peers when there is no Steam list', () => {
    const list = buildFriendList(null, peers)
    expect(list.map((f) => f.accountId)).toEqual([1, 2, 9])
    expect(list.some((f) => f.isSteamFriend)).toBe(false)
  })

  it('sorts friends with no games together by name', () => {
    const list = buildFriendList(
      [
        { steamId: 'x', accountId: 10, name: 'zed', avatar: null, friendSince: 0 },
        { steamId: 'y', accountId: 11, name: 'Amy', avatar: null, friendSince: 0 },
      ],
      [],
    )
    expect(list.map((f) => f.name)).toEqual(['Amy', 'zed'])
  })
})
