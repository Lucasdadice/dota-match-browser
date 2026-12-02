import { useMemo, useState } from 'react'
import type { FriendEntry } from '../../utils/friends'

interface Props {
  friends: FriendEntry[]
  selectedId: number | null
  onSelect: (friend: FriendEntry | null) => void
  note?: string
  loading?: boolean
}

export function FriendPicker({ friends, selectedId, onSelect, note, loading }: Props) {
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? friends.filter((f) => f.name.toLowerCase().includes(q)) : friends
  }, [friends, query])

  const row = 'w-full flex items-center gap-3 px-3 py-2 text-left rounded-lg transition-colors'
  const idle = 'text-gray-300 hover:bg-gray-800'
  const active = 'bg-indigo-600/20 text-white ring-1 ring-indigo-500/40'

  return (
    <aside className="bg-gray-900 rounded-xl border border-gray-800 p-3 md:sticky md:top-4 md:max-h-[calc(100vh-2rem)] flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`${row} ${selectedId === null ? active : idle} font-medium`}
      >
        My matches
      </button>

      <div className="mt-3 mb-2 px-1 text-xs uppercase tracking-wide text-gray-500">Friends</div>
      {note && <p className="px-1 mb-2 text-xs text-gray-500">{note}</p>}

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search friends"
        aria-label="Search friends"
        className="mb-2 bg-gray-950 border border-gray-800 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"
      />

      <ul className="overflow-y-auto -mx-1 px-1 space-y-0.5">
        {loading && <li className="px-3 py-2 text-sm text-gray-500">Loading friends…</li>}
        {!loading && shown.length === 0 && (
          <li className="px-3 py-2 text-sm text-gray-500">No friends found</li>
        )}
        {shown.map((f) => (
          <li key={f.accountId}>
            <button
              type="button"
              onClick={() => onSelect(f)}
              className={`${row} ${selectedId === f.accountId ? active : idle}`}
            >
              {f.avatar ? (
                <img src={f.avatar} alt="" className="w-8 h-8 rounded-md shrink-0" loading="lazy" />
              ) : (
                <div className="w-8 h-8 rounded-md bg-gray-800 shrink-0" />
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm">{f.name}</span>
                <span className="block text-xs text-gray-500">
                  {f.gamesTogether > 0
                    ? `${f.gamesTogether} game${f.gamesTogether === 1 ? '' : 's'} together`
                    : 'No games together'}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
