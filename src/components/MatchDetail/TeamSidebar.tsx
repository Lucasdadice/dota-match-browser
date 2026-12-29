import type { Hero, Item, Match, MatchPlayer } from '../../api/types'
import { HeroIcon } from '../common/HeroIcon'
import { ItemIcon } from '../common/ItemIcon'
import { formatGold, isRadiant } from '../../utils/formatters'
import { statAt } from '../../utils/matchTime'
import { interpolateAt, levelFromXp, sampleAt } from '../../utils/progress'
import { kdaAt } from '../../utils/kda'
import { estimateInventory } from '../../utils/inventory'
import { useElementSize } from '../../hooks/useElementSize'
import { netWorthAt } from '../../utils/netWorth'
import { tpAt, tpSweep, tpTitle, type TpRow } from '../../utils/tp'

interface Props {
  team: 'radiant' | 'dire'
  match: Match
  heroMap: Map<number, Hero> | undefined
  itemMap: Map<string, Item> | undefined
  /** OpenDota time: slider + the measured OpenDota/parser gap. */
  currentSec: number
  /** The slider's own second, the parser's timeline. */
  parserSec: number
  statsBySlot: Map<number, Array<[number, number, number, number]>>
  /** The parser's TP rows per player slot; empty when the match has none. */
  tpBySlot: Map<number, TpRow[]>
  xpTable: number[] | undefined
  visible: Set<number>
  onToggle: (slot: number) => void
  colorMap: Map<number, string>
  /** Shown between the team header and the player cards (the net worth bars on the left). */
  aboveCards?: React.ReactNode
}

/** Card size at scale 1 (measured): the sidebar width it was designed for, and its natural height. */
const BASE_CARD_WIDTH = 340
const BASE_CARD_HEIGHT = 150

export function TeamSidebar({ team, match, heroMap, itemMap, currentSec, parserSec, statsBySlot, tpBySlot, xpTable, visible, onToggle, colorMap, aboveCards }: Props) {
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
  // At xl, down to 0.7 so the five cards still fit under the net worth bars on a laptop screen.
  const scale = Math.min(1.8, Math.max(fixedHeight ? 0.7 : 1, Math.min(byWidth, byHeight)))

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
      {aboveCards}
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
            parserStat={sampleAt(statsBySlot.get(p.player_slot), parserSec)}
            tp={tpAt(tpBySlot.get(p.player_slot), parserSec)}
            xpTable={xpTable}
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
  parserStat,
  tp,
  xpTable,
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
  /** [second, level, xp, gold] from the parser at the slider's second, when the match has it. */
  parserStat: [number, number, number, number] | null
  /** The TP scroll at the slider's second, from the parser; null when the match has no TP rows. */
  tp: ReturnType<typeof tpAt>
  xpTable: number[] | undefined
  scale: number
  color: string
  shown: boolean
  onToggle: () => void
}) {
  const minute = Math.floor(currentSec / 60)
  // Net worth from OpenDota per minute, smoothed; unspent gold only exists in the parser's stats.
  const netWorth = netWorthAt(player, currentSec, duration)
  const gold = parserStat ? parserStat[3] : null
  // Level: exact from the parser; else from OpenDota's XP per minute; else the final level.
  const xp = parserStat ? parserStat[2] : hasTimeData ? interpolateAt(player.xp_t, currentSec) : null
  const lvl =
    xp !== null && xpTable
      ? levelFromXp(xp, xpTable)
      : { level: parserStat ? parserStat[1] : player.level, progress: null as number | null }
  const level = parserStat ? parserStat[1] : lvl.level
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
        <LevelPortrait hero={hero} size={px(36)} level={level} progress={lvl.progress} scale={scale} exact={!!parserStat} />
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
        {gold !== null && <Stat label="Gold" value={formatGold(gold)} color="text-yellow-400" />}
        <Stat label="NW" value={netWorth !== null ? formatGold(netWorth) : '—'} color="text-amber-200" />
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
          {tp && (
            <>
              <span className="text-gray-600 uppercase tracking-wider" style={{ fontSize: px(9), marginLeft: px(10) }}>
                TP
              </span>
              <TpSlot tp={tp} itemMap={itemMap} size={itemSize} scale={scale} />
            </>
          )}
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

/** The TP scroll slot, like the game's: charges in the corner, a dark clockwise sweep and the seconds left while it cools down. */
function TpSlot({
  tp,
  itemMap,
  size,
  scale,
}: {
  tp: { charges: number; cooldownLeft: number }
  itemMap: Map<string, Item> | undefined
  size: number
  scale: number
}) {
  const item = itemMap?.get('tpscroll')
  const title = tpTitle(tp, item?.dname ?? 'Town Portal Scroll')
  if (tp.charges <= 0) {
    return (
      <span title={title} className="opacity-40">
        <ItemIcon itemKey="0" size={size} />
      </span>
    )
  }
  const sweep = tpSweep(tp.cooldownLeft)
  return (
    <span title={title} className="relative inline-block" style={{ width: size, height: Math.round(size * 0.75) }}>
      <ItemIcon itemKey="tpscroll" imgPath={item?.img} size={size} title={title} />
      {sweep > 0 && (
        <span
          className="absolute inset-0 rounded flex items-center justify-center font-mono text-white"
          style={{
            background: `conic-gradient(rgba(0,0,0,0.7) ${sweep * 360}deg, transparent 0)`,
            fontSize: Math.round(11 * scale),
            textShadow: '0 0 2px #000',
          }}
        >
          {Math.ceil(tp.cooldownLeft)}
        </span>
      )}
      {tp.charges > 1 && (
        <span
          className="absolute right-0 bottom-0 font-mono text-white leading-none"
          style={{ fontSize: Math.round(9 * scale), padding: 1, textShadow: '0 0 2px #000' }}
        >
          {tp.charges}
        </span>
      )}
    </span>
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

/** Hero portrait with a level badge in its corner and a bar under it filling toward the next level. */
function LevelPortrait({
  hero,
  size,
  level,
  progress,
  scale,
  exact,
}: {
  hero: Hero | undefined
  size: number
  level: number
  progress: number | null
  scale: number
  exact: boolean
}) {
  const badge = Math.round(16 * scale)
  return (
    <div className="shrink-0 flex flex-col" style={{ width: size, gap: Math.round(3 * scale) }}>
      <div className="relative" style={{ width: size, height: size }}>
        <HeroIcon hero={hero} size={size} />
        <span
          className="absolute flex items-center justify-center rounded-full bg-gray-950 text-white font-semibold ring-1 ring-gray-600"
          style={{ width: badge, height: badge, right: -badge / 3, bottom: -badge / 3, fontSize: Math.round(10 * scale) }}
          title={exact ? `Level ${level}` : `Level ${level} (from XP per minute: may be up to a minute late)`}
        >
          {level}
        </span>
      </div>
      {progress !== null && (
        <div
          className="rounded-full bg-gray-800 overflow-hidden"
          style={{ height: Math.max(2, Math.round(3 * scale)) }}
          title={`${Math.round(progress * 100)}% to level ${level + 1}`}
        >
          <div className="h-full bg-cyan-400" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
    </div>
  )
}
