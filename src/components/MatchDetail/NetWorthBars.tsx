import type { Hero, Match } from '../../api/types'
import { HeroIcon } from '../common/HeroIcon'
import { formatGold, isRadiant } from '../../utils/formatters'
import { netWorthRanking } from '../../utils/netWorth'

interface Props {
  match: Match
  heroMap: Map<number, Hero> | undefined
  /** OpenDota second the slider is at. */
  currentSec: number
}

const ICON = 20

/** All ten heroes' net worth at the slider's time, richest first, bars scaled to the richest. */
export function NetWorthBars({ match, heroMap, currentSec }: Props) {
  const rows = netWorthRanking(match.players, currentSec, match.duration)
  const max = Math.max(1, ...rows.map((r) => r.netWorth))
  const bySlot = new Map(match.players.map((p) => [p.player_slot, p]))

  return (
    <div className="flex flex-col gap-0.5 rounded bg-gray-900/60 p-1.5" aria-label="Net worth">
      {rows.map(({ slot, netWorth }) => {
        const p = bySlot.get(slot)!
        const hero = heroMap?.get(p.hero_id)
        const radiant = isRadiant(slot)
        return (
          <div key={slot} className="flex items-center gap-1.5" title={`${hero?.localized_name ?? `Hero ${p.hero_id}`}: ${netWorth.toLocaleString()}`}>
            <HeroIcon hero={hero} size={ICON} className="shrink-0" />
            <div className="flex-1 h-3 rounded-sm bg-gray-800/70 overflow-hidden">
              <div
                className={`h-full rounded-sm transition-[width] duration-200 ease-linear ${radiant ? 'bg-emerald-500/80' : 'bg-red-500/80'}`}
                style={{ width: `${(netWorth / max) * 100}%` }}
              />
            </div>
            <span className="w-11 shrink-0 text-right font-mono text-[11px] text-amber-200">{formatGold(netWorth)}</span>
          </div>
        )
      })}
    </div>
  )
}
