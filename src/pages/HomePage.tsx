import { useMemo, useState } from 'react'
import { MatchCard } from '../components/MatchList/MatchCard'
import { FriendPicker } from '../components/Friends/FriendPicker'
import { useMatches } from '../hooks/useMatches'
import { useHeroes } from '../hooks/useConstants'
import { useMe, usePeers, useSteamFriends } from '../hooks/useSession'
import { loginHref, logoutHref } from '../api/session'
import { buildFriendList, type FriendEntry } from '../utils/friends'
import { savedAccountId } from '../utils/accountId'

export function HomePage() {
  const { data: me, isLoading: meLoading } = useMe()
  const [typedAccountId, setTypedAccountId] = useState(() => savedAccountId())
  const [input, setInput] = useState(typedAccountId)
  const [friend, setFriend] = useState<FriendEntry | null>(null)
  const [together, setTogether] = useState(false)
  const loginFailed = new URLSearchParams(window.location.search).get('login') === 'failed'

  // Signed in: your own account. Signed out: the id typed in, as before.
  const myAccountId = me ? String(me.accountId) : meLoading ? '' : typedAccountId
  const viewedAccountId = friend ? String(friend.accountId) : myAccountId
  const included = friend && together ? myAccountId : undefined

  const { data: matches, isLoading, error, refetch } = useMatches(viewedAccountId, 50, included)
  const { data: heroMap } = useHeroes()
  const { data: peers, isLoading: peersLoading } = usePeers(myAccountId)
  const { data: steam, isLoading: steamLoading } = useSteamFriends(!!me)

  const friends = useMemo(
    () => buildFriendList(steam?.status === 'ok' ? steam.friends : null, peers ?? []),
    [steam, peers],
  )

  let friendsNote: string | undefined
  if (!me) friendsNote = 'People you have played with. Sign in to see your Steam friends.'
  else if (steam?.status === 'private')
    friendsNote = 'Your Steam friends list is private, so this shows people you have played with.'
  else if (steam?.status === 'unavailable')
    friendsNote = 'Steam friends are unavailable right now, so this shows people you have played with.'

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed) return
    localStorage.setItem('dotaAccountId', trimmed)
    setTypedAccountId(trimmed)
    setFriend(null)
  }

  function selectFriend(next: FriendEntry | null) {
    setFriend(next)
    setTogether(false)
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white mb-1">Dota 2 Match Browser</h1>
            <p className="text-gray-500 text-sm">Powered by OpenDota API</p>
          </div>
          {me ? (
            <div className="flex items-center gap-3">
              {me.avatar && <img src={me.avatar} alt="" className="w-9 h-9 rounded-md" />}
              <div className="text-right">
                <div className="text-sm text-white">{me.name ?? `Account ${me.accountId}`}</div>
                <a href={logoutHref} className="text-xs text-gray-500 hover:text-gray-300">
                  Sign out
                </a>
              </div>
            </div>
          ) : (
            !meLoading && (
              <a
                href={loginHref}
                className="shrink-0 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                Sign in through Steam
              </a>
            )
          )}
        </header>

        {loginFailed && (
          <div className="mb-6 text-sm text-red-400 bg-red-950/20 rounded-lg border border-red-900/30 px-4 py-3">
            Steam sign-in did not complete. Try again.
          </div>
        )}

        {!me && !meLoading && (
          <form onSubmit={handleSubmit} className="flex gap-2 mb-8">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="OpenDota Account ID"
              className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition-colors"
            />
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-lg font-medium transition-colors"
            >
              Load
            </button>
          </form>
        )}

        <div className="grid gap-6 md:grid-cols-[16rem_1fr] items-start">
          <FriendPicker
            friends={friends}
            selectedId={friend?.accountId ?? null}
            onSelect={selectFriend}
            note={friendsNote}
            loading={peersLoading || (!!me && steamLoading)}
          />

          <main className="min-w-0">
            {friend && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-white">{friend.name}</h2>
                <div className="flex rounded-lg border border-gray-800 overflow-hidden text-sm" role="group">
                  {[
                    { label: 'All their matches', value: false },
                    { label: 'Together with me', value: true },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={together === opt.value}
                      onClick={() => setTogether(opt.value)}
                      className={`px-3 py-1.5 transition-colors ${
                        together === opt.value
                          ? 'bg-indigo-600 text-white'
                          : 'bg-gray-900 text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!viewedAccountId && !meLoading && (
              <div className="text-gray-500 text-center py-12 bg-gray-900 rounded-xl border border-gray-800 px-6">
                <div className="font-medium text-gray-300 mb-1">No account loaded</div>
                Enter your OpenDota account ID above, or sign in through Steam, to see your matches.
              </div>
            )}

            {isLoading && (
              <div className="text-gray-500 text-center py-16">
                <div className="animate-spin text-3xl mb-3">⟳</div>
                Loading matches…
              </div>
            )}

            {error && (
              <div className="text-red-400 text-center py-8 bg-red-950/20 rounded-lg border border-red-900/30">
                <div className="font-medium mb-1">Failed to load matches</div>
                <div className="text-sm text-red-500">{String(error)}</div>
                <button
                  onClick={() => refetch()}
                  className="mt-3 text-sm text-red-400 hover:text-red-300 underline"
                >
                  Retry
                </button>
              </div>
            )}

            {matches && matches.length === 0 && (
              <div className="text-gray-500 text-center py-12 bg-gray-900 rounded-xl border border-gray-800 px-6">
                {friend && !together
                  ? `No public matches for ${friend.name}. They may have "Expose Public Match Data" turned off in Dota 2.`
                  : 'No matches found.'}
              </div>
            )}

            {matches && matches.length > 0 && (
              <div>
                <div className="text-gray-500 text-sm mb-3">{matches.length} matches</div>
                <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
                  {matches.map((match) => (
                    <MatchCard key={match.match_id} match={match} heroMap={heroMap} />
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
