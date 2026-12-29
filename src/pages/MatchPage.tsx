import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Hero, Item, Match } from '../api/types'
import { MatchMap } from '../components/MatchDetail/MatchMap'
import { TeamSidebar } from '../components/MatchDetail/TeamSidebar'
import { useMatchDetail } from '../hooks/useMatchDetail'
import { useHeroes, useItems, useXpLevels } from '../hooks/useConstants'
import { formatDate, formatDuration } from '../utils/formatters'
import { buildColorMap } from '../utils/teamColors'
import { openDotaOffset } from '../utils/kda'
import { useLoadedPositions } from '../hooks/useMatchPositions'
import { isLoadedAt } from '../utils/playback'
import { NetWorthBars } from '../components/MatchDetail/NetWorthBars'
import type { TpRow } from '../utils/tp'

export function MatchPage() {
  const { matchId } = useParams<{ matchId: string }>()
  const { data: match, isLoading, error } = useMatchDetail(matchId)
  const { data: heroMap } = useHeroes()
  const { data: itemMap } = useItems()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-gray-500 text-center">
          <div className="text-4xl mb-3 animate-pulse">⟳</div>
          <div>Loading match {matchId}…</div>
        </div>
      </div>
    )
  }

  if (error || !match) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-400 mb-2">Failed to load match</div>
          <Link to="/" className="text-indigo-400 hover:text-indigo-300 underline text-sm">
            ← Back to matches
          </Link>
        </div>
      </div>
    )
  }

  // keyed so slider and hero toggles reset when navigating to another match
  return <MatchView key={match.match_id} match={match} heroMap={heroMap} itemMap={itemMap} />
}

/** For a second the parser hasn't reached: the cards then use OpenDota's numbers. */
const NO_STATS: Map<number, Array<[number, number, number, number]>> = new Map()
const NO_TP: Map<number, TpRow[]> = new Map()

function MatchView({
  match,
  heroMap,
  itemMap,
}: {
  match: Match
  heroMap: Map<number, Hero> | undefined
  itemMap: Map<string, Item> | undefined
}) {
  const [currentSec, setCurrentSec] = useState(match.duration)
  // The slider runs on the parser's seconds (the map); OpenDota's stats run ~8 s later.
  // Shift the cards by the gap measured from deaths, so they change when the map does.
  const positions = useLoadedPositions(String(match.match_id))
  const offset = useMemo(() => {
    if (!positions) return 0
    const byParserId = new Map(positions.players.map((p) => [p.playerId, p.health]))
    return openDotaOffset(
      match.players.map((p) => ({
        deathTimes: (p.deaths_log ?? []).map((d) => d.time),
        health: byParserId.get(p.player_slot < 128 ? p.player_slot : p.player_slot - 128 + 5),
      })),
    )
  }, [positions, match])
  const xpTable = useXpLevels().data
  const statsBySlot = useMemo(() => {
    const map = new Map<number, Array<[number, number, number, number]>>()
    for (const p of positions?.players ?? []) {
      if (p.stats) map.set(p.playerId < 5 ? p.playerId : p.playerId - 5 + 128, p.stats)
    }
    return map
  }, [positions])
  const tpBySlot = useMemo(() => {
    const map = new Map<number, TpRow[]>()
    for (const p of positions?.players ?? []) {
      if (p.tp) map.set(p.playerId < 5 ? p.playerId : p.playerId - 5 + 128, p.tp)
    }
    return map
  }, [positions])
  const [visible, setVisible] = useState<Set<number>>(() => new Set(match.players.map((p) => p.player_slot)))
  const colorMap = useMemo(() => buildColorMap(match), [match])

  const toggle = (slot: number) =>
    setVisible((prev) => {
      const next = new Set(prev)
      if (next.has(slot)) next.delete(slot)
      else next.add(slot)
      return next
    })

  const sidebar = (team: 'radiant' | 'dire') => (
    <TeamSidebar
      team={team}
      match={match}
      heroMap={heroMap}
      itemMap={itemMap}
      currentSec={currentSec + offset}
      parserSec={currentSec}
      statsBySlot={isLoadedAt(positions?.loadedTo, currentSec) ? statsBySlot : NO_STATS}
      tpBySlot={isLoadedAt(positions?.loadedTo, currentSec) ? tpBySlot : NO_TP}
      xpTable={xpTable}
      visible={visible}
      onToggle={toggle}
      colorMap={colorMap}
      aboveCards={
        team === 'radiant' ? <NetWorthBars match={match} heroMap={heroMap} currentSec={currentSec + offset} /> : undefined
      }
    />
  )

  return (
    <div className="bg-gray-950 min-h-screen xl:h-screen flex flex-col">
      <header className="shrink-0 flex items-center gap-4 px-4 py-2 border-b border-gray-900 text-sm">
        <Link to="/" className="text-gray-500 hover:text-gray-300 transition-colors">← Back</Link>
        <div className="flex-1 flex items-center justify-center gap-3">
          <span className={match.radiant_win ? 'text-emerald-400 font-semibold' : 'text-gray-500'}>Radiant</span>
          <span className="font-mono text-white text-lg">
            {match.radiant_score} <span className="text-gray-600">–</span> {match.dire_score}
          </span>
          <span className={!match.radiant_win ? 'text-red-400 font-semibold' : 'text-gray-500'}>Dire</span>
        </div>
        <div className="text-gray-500 text-xs text-right">
          {formatDate(match.start_time)} · {formatDuration(match.duration)}
          <span className="hidden sm:inline text-gray-700"> · #{match.match_id}</span>
        </div>
      </header>

      {/* At xl the map column is as wide as the height allows (viewport minus header, padding and
          slider block: ~7.75rem), and the sidebars share whatever width is left. */}
      <main className="flex-1 min-h-0 grid gap-3 p-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_min(calc(100dvh-7.75rem),calc(100vw-520px-3rem))_minmax(260px,1fr)]">
        <div className="sm:col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-1 min-h-0">
          <MatchMap
            match={match}
            heroMap={heroMap}
            currentSec={currentSec}
            onSeek={setCurrentSec}
            visible={visible}
            colorMap={colorMap}
          />
        </div>
        <div className="xl:col-start-1 xl:row-start-1 min-h-0">{sidebar('radiant')}</div>
        <div className="xl:col-start-3 xl:row-start-1 min-h-0">{sidebar('dire')}</div>
      </main>
    </div>
  )
}
