import type { Hero, Item, Match, MatchPlayer } from '../../api/types'
import { HeroIcon } from '../common/HeroIcon'
import { ItemIcon } from '../common/ItemIcon'
import { formatGold, formatTime, isRadiant } from '../../utils/formatters'
import { itemsBoughtBy, statAt } from '../../utils/matchTime'

interface Props {
  team: 'radiant' | 'dire'
  match: Match
  heroMap: Map<number, Hero> | undefined
  itemMap: Map<string, Item> | undefined
  currentSec: number
  visible: Set<number>
  onToggle: (slot: number) => void
  colorMap: Map<number, string>
}

export function TeamSidebar({ team, match, heroMap, itemMap, currentSec, visible, onToggle, colorMap }: Props) {
  const radiant = team === 'radiant'
  const players = match.players
    .filter((p) => isRadiant(p.player_slot) === radiant)
    .sort((a, b) => a.player_slot - b.player_slot)
  const won = radiant ? match.radiant_win : !match.radiant_win
  const score = (radiant ? match.radiant_score : match.dire_score) ?? players.reduce((s, p) => s + p.kills, 0)
  const hasTimeData = match.players.some((p) => p.gold_t && p.gold_t.length > 0)
  const accent = radiant ? 'text-emerald-400' : 'text-red-400'

  return (
    <aside className="flex flex-col gap-2 min-h-0 h-full" aria-label={radiant ? 'Radiant' : 'Dire'}>
      <div className={`flex items-baseline justify-between px-1 ${radiant ? '' : 'flex-row-reverse'}`}>
        <div className={`text-sm font-semibold uppercase tracking-wider ${accent}`}>
          {radiant ? 'Radiant' : 'Dire'}
          <span className={`ml-2 text-[10px] normal-case tracking-normal ${won ? accent : 'text-gray-600'}`}>
            {won ? 'Victory' : 'Defeat'}
          </span>
        </div>
        <div className="font-mono text-2xl text-white">{score}</div>
      </div>
      {!hasTimeData && (
        <div className="text-[11px] text-amber-500/70 px-1">Match not parsed: final stats shown.</div>
      )}
      <div className="flex flex-col gap-2 min-h-0 overflow-y-auto pr-1">
        {players.map((p) => (
          <PlayerCard
            key={p.player_slot}
            player={p}
            hero={heroMap?.get(p.hero_id)}
            itemMap={itemMap}
            currentSec={currentSec}
            hasTimeData={hasTimeData}
            color={colorMap.get(p.player_slot) ?? '#fff'}
            shown={visible.has(p.player_slot)}
            onToggle={() => onToggle(p.player_slot)}
          />
        ))}
      </div>
    </aside>
  )
}

function PlayerCard({
  player,
  hero,
  itemMap,
  currentSec,
  hasTimeData,
  color,
  shown,
  onToggle,
}: {
  player: MatchPlayer
  hero: Hero | undefined
  itemMap: Map<string, Item> | undefined
  currentSec: number
  hasTimeData: boolean
  color: string
  shown: boolean
  onToggle: () => void
}) {
  const minute = Math.floor(currentSec / 60)
  const gold = hasTimeData ? statAt(player.gold_t, minute) : player.gold
  const xp = hasTimeData ? statAt(player.xp_t, minute) : null
  const lh = hasTimeData ? statAt(player.lh_t, minute) : player.last_hits
  const items = itemsBoughtBy(player.purchase_log, currentSec)
  const heroName = hero?.localized_name ?? `Hero ${player.hero_id}`

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      title={shown ? `Hide ${heroName} on the map` : `Show ${heroName} on the map`}
      className={`text-left w-full bg-gray-900 hover:bg-gray-800/80 border border-gray-800 rounded-lg px-3 py-2.5 transition-opacity ${
        shown ? 'opacity-100' : 'opacity-40'
      }`}
      style={{ borderLeft: `3px solid ${color}` }}
    >
      <div className="flex items-center gap-2.5">
        <HeroIcon hero={hero} size={36} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-white text-sm font-medium truncate">{heroName}</div>
          <div className="text-gray-500 text-xs truncate">{player.personaname ?? player.name ?? 'Anonymous'}</div>
        </div>
        <div className="font-mono text-sm shrink-0" title="Kills / deaths / assists (final)">
          <span className="text-emerald-400">{player.kills}</span>
          <span className="text-gray-600">/</span>
          <span className="text-red-400">{player.deaths}</span>
          <span className="text-gray-600">/</span>
          <span className="text-gray-300">{player.assists}</span>
        </div>
      </div>

      <div className="flex gap-4 mt-2 text-xs font-mono">
        <Stat label="Gold" value={gold !== null ? formatGold(gold) : '—'} color="text-yellow-400" />
        {xp !== null && <Stat label="XP" value={formatGold(xp)} color="text-cyan-400" />}
        <Stat label="LH" value={lh !== null ? String(lh) : '—'} color="text-gray-300" />
      </div>

      <div className="flex flex-wrap gap-0.5 mt-2 min-h-[22px]">
        {items.length === 0 ? (
          <span className="text-gray-700 text-xs italic">no items yet</span>
        ) : (
          items.map((p, i) => {
            const item = itemMap?.get(p.key)
            return (
              <ItemIcon
                key={`${p.time}-${p.key}-${i}`}
                itemKey={p.key}
                imgPath={item?.img}
                size={22}
                title={`${item?.dname ?? p.key} @ ${formatTime(p.time)}`}
              />
            )
          })
        )}
      </div>
    </button>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div>
      <span className="text-gray-600 mr-1">{label}</span>
      <span className={color}>{value}</span>
    </div>
  )
}
