import type { Hero, Item, Match, MatchPlayer } from '../../api/types'
import { HeroIcon } from '../common/HeroIcon'
import { ItemIcon } from '../common/ItemIcon'
import { formatGold, isRadiant } from '../../utils/formatters'
import { statAt } from '../../utils/matchTime'
import { kdaAt } from '../../utils/kda'
import { estimateInventory } from '../../utils/inventory'
import { useElementSize } from '../../hooks/useElementSize'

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

/** Card size at scale 1 (measured): the sidebar width it was designed for, and its natural height. */
const BASE_CARD_WIDTH = 340
const BASE_CARD_HEIGHT = 150

export function TeamSidebar({ team, match, heroMap, itemMap, currentSec, visible, onToggle, colorMap }: Props) {
  const radiant = team === 'radiant'
  const players = match.players
    .filter((p) => isRadiant(p.player_slot) === radiant)
    .sort((a, b) => a.player_slot - b.player_slot)
  const won = radiant ? match.radiant_win : !match.radiant_win
  const score = (radiant ? match.radiant_score : match.dire_score) ?? players.reduce((s, p) => s + p.kills, 0)
  const hasTimeData = match.players.some((p) => p.gold_t && p.gold_t.length > 0)
  const accent = radiant ? 'text-emerald-400' : 'text-red-400'
  // Cards scale with the sidebar: 1 at the 340px it was designed for, up to 1.8 on big screens.
  // At xl the card list has a fixed height, so the five cards must also fit it.
  const [listRef, list] = useElementSize()
  const byWidth = list.width / BASE_CARD_WIDTH
  const fixedHeight = typeof window !== 'undefined' && window.innerWidth >= 1280
  const byHeight = fixedHeight ? (list.height - 4 * 8) / 5 / BASE_CARD_HEIGHT : Infinity
  const scale = Math.min(1.8, Math.max(1, Math.min(byWidth, byHeight)))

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
      <div ref={listRef} className="flex flex-col gap-2 min-h-0 overflow-y-auto pr-1 xl:flex-1">
        {players.map((p) => (
          <PlayerCard
            key={p.player_slot}
            player={p}
            hero={heroMap?.get(p.hero_id)}
            itemMap={itemMap}
            currentSec={currentSec}
            hasTimeData={hasTimeData}
            duration={match.duration}
            scale={scale}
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
  duration,
  scale,
  color,
  shown,
  onToggle,
}: {
  player: MatchPlayer
  hero: Hero | undefined
  itemMap: Map<string, Item> | undefined
  currentSec: number
  hasTimeData: boolean
  duration: number
  scale: number
  color: string
  shown: boolean
  onToggle: () => void
}) {
  const minute = Math.floor(currentSec / 60)
  const gold = hasTimeData ? statAt(player.gold_t, minute) : player.gold
  const xp = hasTimeData ? statAt(player.xp_t, minute) : null
  const lh = hasTimeData ? statAt(player.lh_t, minute) : player.last_hits
  const inv = estimateInventory({
    purchaseLog: player.purchase_log,
    neutralHistory: player.neutral_item_history,
    sec: currentSec,
    duration,
    final: {
      items: [player.item_0, player.item_1, player.item_2, player.item_3, player.item_4, player.item_5],
      backpack: [player.backpack_0, player.backpack_1, player.backpack_2],
      neutral: player.item_neutral,
    },
    itemMap,
  })
  const heroName = hero?.localized_name ?? `Hero ${player.hero_id}`
  const kda = kdaAt(player, currentSec)
  const px = (n: number) => Math.round(n * scale)
  const itemSize = px(32)

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      title={shown ? `Hide ${heroName} on the map` : `Show ${heroName} on the map`}
      className={`text-left w-full xl:flex-1 flex flex-col justify-between bg-gray-900 hover:bg-gray-800/80 border border-gray-800 rounded-lg transition-opacity ${
        shown ? 'opacity-100' : 'opacity-40'
      }`}
      style={{ borderLeft: `3px solid ${color}`, padding: `${px(10)}px ${px(12)}px`, gap: px(8) }}
    >
      <div className="flex items-center w-full" style={{ gap: px(10) }}>
        <HeroIcon hero={hero} size={px(36)} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-white font-medium truncate" style={{ fontSize: px(14) }}>{heroName}</div>
          <div className="text-gray-500 truncate" style={{ fontSize: px(12) }}>
            {player.personaname ?? player.name ?? 'Anonymous'}
          </div>
        </div>
        <div className="font-mono shrink-0" style={{ fontSize: px(14) }} title="Kills / deaths / assists at this time">
          <span className="text-emerald-400">{kda.kills}</span>
          <span className="text-gray-600">/</span>
          <span className="text-red-400">{kda.deaths}</span>
          <span className="text-gray-600">/</span>
          <span className="text-gray-300">{kda.assists}</span>
        </div>
      </div>

      <div className="flex font-mono" style={{ fontSize: px(12), gap: px(16) }}>
        <Stat label="Gold" value={gold !== null ? formatGold(gold) : '—'} color="text-yellow-400" />
        {xp !== null && <Stat label="XP" value={formatGold(xp)} color="text-cyan-400" />}
        <Stat label="LH" value={lh !== null ? String(lh) : '—'} color="text-gray-300" />
        {!inv.exact && (
          <span
            className="ml-auto text-gray-600 font-sans"
            title="Items are estimated from purchases: OpenDota doesn't record moves to the backpack or sales. Exact at the end of the match."
          >
            ~ items estimated
          </span>
        )}
      </div>

      <div className="flex flex-col" style={{ gap: px(4) }}>
        <SlotRow label="Inventory" slots={inv.items} itemMap={itemMap} size={itemSize} scale={scale} />
        <SlotRow label="Backpack" slots={inv.backpack} itemMap={itemMap} size={itemSize} scale={scale}>
          <span className="text-gray-600 uppercase tracking-wider" style={{ fontSize: px(9), marginLeft: px(10) }}>
            Neutral
          </span>
          <Slot itemKey={inv.neutral} itemMap={itemMap} size={itemSize} round />
        </SlotRow>
      </div>
    </button>
  )
}

function SlotRow({
  label,
  slots,
  itemMap,
  size,
  scale,
  children,
}: {
  label: string
  slots: (string | null)[]
  itemMap: Map<string, Item> | undefined
  size: number
  scale: number
  children?: React.ReactNode
}) {
  return (
    <div className="flex items-center" style={{ gap: Math.round(2 * scale) }}>
      <span
        className="text-gray-600 uppercase tracking-wider shrink-0"
        style={{ fontSize: Math.round(9 * scale), width: Math.round(62 * scale) }}
      >
        {label}
      </span>
      {slots.map((key, i) => (
        <Slot key={i} itemKey={key} itemMap={itemMap} size={size} />
      ))}
      {children}
    </div>
  )
}

function Slot({
  itemKey,
  itemMap,
  size,
  round = false,
}: {
  itemKey: string | null
  itemMap: Map<string, Item> | undefined
  size: number
  round?: boolean
}) {
  const item = itemKey ? itemMap?.get(itemKey) : undefined
  return (
    <ItemIcon
      itemKey={itemKey ?? '0'}
      imgPath={item?.img}
      size={size}
      title={item?.dname ?? itemKey ?? 'Empty'}
      className={round ? 'rounded-full' : ''}
    />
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
