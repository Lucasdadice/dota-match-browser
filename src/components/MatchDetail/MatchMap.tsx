import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createWheelStepper } from '../../utils/wheelStep'
import type { Hero, Match } from '../../api/types'
import { HeroIcon } from '../common/HeroIcon'
import { coordToSvg, lanePostToHeatPoints, MAP_WORLD, mapImageForPatch } from '../../utils/mapCoords'
import { formatTime, isRadiant } from '../../utils/formatters'
import type { Positions } from '../../api/positions'
import { isParserConfigured, useMatchPositions, useServerCachedPositions } from '../../hooks/useMatchPositions'
import { useSquareSize } from '../../hooks/useSquareSize'
import { healthAt } from '../../utils/health'
import { deathAt, FOUNTAIN } from '../../utils/death'
import { advance, DEFAULT_SPEED, isLoadedAt, loadedFraction, PLAYBACK_SPEEDS, playFrom, onLiveTurnedOn, type PlaybackSpeed } from '../../utils/playback'
import { campColor, campCountAt, laneCreepsBetween, type LaneCreepRow } from '../../utils/creeps'
import { roshanAt, type RoshanState } from '../../utils/roshan'
import { aegisAt } from '../../utils/aegis'
import { wardsAt, type Ward } from '../../utils/wards'

/** The size every overlay used to be drawn at; overlay sizes scale from it. */
const BASE_SIZE = 520

function slotToParserPlayerId(slot: number): number {
  return slot < 128 ? slot : slot - 128 + 5
}

/** Parser playerId (Dire 5-9) back to the match's player_slot (Dire 128-132). */
function parserPlayerIdToSlot(playerId: number): number {
  return playerId < 5 ? playerId : playerId - 5 + 128
}

function positionAt(positions: Array<[number, number, number]>, second: number): [number, number] | null {
  if (positions.length === 0) return null
  const idx = Math.min(Math.max(0, Math.floor(second)), positions.length - 1)
  const p = positions[idx]
  return [p[1], p[2]]
}

interface Props {
  match: Match
  heroMap: Map<number, Hero> | undefined
  currentSec: number
  onSeek: (sec: number) => void
  visible: Set<number>
  colorMap: Map<number, string>
}

export function MatchMap({ match, heroMap, currentSec, onSeek, visible, colorMap }: Props) {
  const [boxRef, size] = useSquareSize()

  // null = no click yet: live mode is on exactly when the parser already has this match cached
  const [liveChoice, setLiveEnabled] = useState<boolean | null>(null)
  const cachedOnServer = useServerCachedPositions(String(match.match_id))
  const liveEnabled = liveChoice ?? cachedOnServer
  const positionsQuery = useMatchPositions(String(match.match_id), liveEnabled)
  const positions = positionsQuery.data
  // The last second live mode can show while the match loads (-1: none yet); undefined = no limit
  const loadedTo = !liveEnabled ? undefined : positions ? positions.loadedTo : positionsQuery.isFetching ? -1 : undefined

  // Mouse wheel over the slider panel: one game second per notch, up = forward. A native,
  // non-passive listener, because React's onWheel can't stop the page from scrolling.
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<PlaybackSpeed>(DEFAULT_SPEED)
  const latest = useRef({ currentSec, onSeek, duration: match.duration, speed, loadedTo })
  useLayoutEffect(() => {
    latest.current = { currentSec, onSeek, duration: match.duration, speed, loadedTo }
  })
  // A second the person moved to by hand while the replay plays; playback carries on from it.
  const movedTo = useRef<number | null>(null)
  // The fractional second while the replay plays (null when it doesn't), so lane creeps can glide between seconds.
  const playhead = useRef<number | null>(null)
  // Whether the person has moved the slider (or played): turning on live positions then leaves it there
  const touched = useRef(false)
  const seekByHand = useCallback((sec: number) => {
    touched.current = true
    movedTo.current = sec
    latest.current.onSeek(sec)
  }, [])
  const wheelCleanup = useRef<(() => void) | null>(null)
  const sliderPanelRef = useCallback((el: HTMLDivElement | null) => {
    wheelCleanup.current?.()
    wheelCleanup.current = null
    if (!el) return
    const step = createWheelStepper()
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const dir = step(e.deltaY, e.deltaMode)
      if (dir === 0) return
      const { currentSec: sec, duration } = latest.current
      seekByHand(Math.min(duration, Math.max(0, sec + dir)))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    wheelCleanup.current = () => el.removeEventListener('wheel', onWheel)
  }, [seekByHand])

  // Play: the slider moves at `speed` game seconds per real second, a whole second at a time, until the end.
  useEffect(() => {
    if (!playing) return
    let pos = playFrom(latest.current.currentSec, latest.current.duration)
    let shown = Math.floor(pos)
    movedTo.current = null
    latest.current.onSeek(shown)
    let last = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const { onSeek: seek, duration, speed: rate, loadedTo: limit } = latest.current
      if (movedTo.current !== null) {
        pos = shown = movedTo.current
        movedTo.current = null
      }
      const step = advance(pos, now - last, rate, duration, limit)
      last = now
      pos = step.sec
      playhead.current = step.ended ? null : pos
      if (Math.floor(pos) !== shown) {
        shown = Math.floor(pos)
        seek(shown)
      }
      if (step.ended) setPlaying(false)
      else frame = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(frame)
      playhead.current = null
    }
  }, [playing])
  const scale = size / BASE_SIZE

  const playersWithPos = match.players.filter((p) => p.lane_pos)
  const livePositionsByPlayerId = useMemo(() => {
    if (!positions) return null
    const map = new Map<number, Positions['players'][number]>()
    for (const p of positions.players) map.set(p.playerId, p)
    return map
  }, [positions])
  const showLive = liveEnabled && !!livePositionsByPlayerId
  // Live mode draws a moment only once it is loaded, never the last known positions in its place
  const showMoment = showLive && isLoadedAt(loadedTo, currentSec)
  const stopped = showLive && loadedTo !== undefined && positionsQuery.isError && !positionsQuery.isFetching
  const toggleLive = () => {
    if (!liveEnabled) {
      const start = onLiveTurnedOn(currentSec, touched.current)
      onSeek(start.sec)
      if (start.play) {
        touched.current = true
        setPlaying(true)
      }
    }
    setLiveEnabled(!liveEnabled)
  }
  const togglePlay = () => {
    touched.current = true
    setPlaying(!playing)
  }
  const parserConfigured = isParserConfigured()
  const iconSize = Math.max(8, Math.round(size / 42))
  const mapImage = mapImageForPatch(match.patch)

  return (
    <div className="flex flex-col h-full min-h-0 gap-2">
      {/* Map: the box takes all free space, the map is the largest square that fits */}
      <div ref={boxRef} className="aspect-square max-h-[85vh] xl:aspect-auto xl:max-h-none xl:flex-1 xl:min-h-0 flex items-center justify-center">
        {size > 0 && (
          <div
            className="relative rounded-lg overflow-hidden border border-gray-800 shadow-2xl shadow-black/50"
            style={{ width: size, height: size }}
          >
            <img
              src={mapImage.src}
              alt={`Dota 2 map (${mapImage.name})`}
              width={size}
              height={size}
              className="block"
            />
            <a
              href="https://github.com/sikleq/Oldgrowth"
              target="_blank"
              rel="noreferrer"
              className="absolute bottom-1 right-2 z-10 text-[10px] text-white/40 hover:text-white/80"
            >
              {mapImage.name} map: Oldgrowth · © Valve
            </a>
            {playersWithPos.length === 0 && !showLive && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-gray-400 text-sm text-center px-6">
                No position data.<br />Match may not be parsed by OpenDota.
              </div>
            )}

            {/* Heatmap overlay (aggregate mode) */}
            {!showLive && playersWithPos.length > 0 && (
              <svg className="absolute inset-0 pointer-events-none" width={size} height={size}>
                {match.players
                  .filter((p) => p.lane_pos && visible.has(p.player_slot))
                  .map((player) => (
                    <HeroHeatLayer
                      key={player.player_slot}
                      lanePos={player.lane_pos!}
                      color={colorMap.get(player.player_slot) ?? '#fff'}
                      mapSize={size}
                    />
                  ))}
              </svg>
            )}

            {/* Jungle camps and lane creeps (live mode), under buildings and heroes */}
            {showMoment && (positions?.camps || positions?.laneCreeps) && (
              <svg className="absolute inset-0 pointer-events-none" width={size} height={size}>
                {positions.camps?.map((c, i) => (
                  <CampMarker key={i} camp={c} sec={currentSec} mapSize={size} scale={scale} />
                ))}
                <LaneCreeps rows={positions.laneCreeps} sec={currentSec} playing={playing} playhead={playhead} mapSize={size} scale={scale} />
              </svg>
            )}

            {/* Buildings overlay (live mode), hidden once destroyed */}
            {showMoment && positions?.buildings && positions.buildings.length > 0 && (
              <svg className="absolute inset-0 pointer-events-none" width={size} height={size}>
                {positions.buildings
                  .filter((b) => b.destroyedAt == null || currentSec < b.destroyedAt)
                  .map((b, i) => {
                    const cx = coordToSvg(b.x, 'x', size)
                    const cy = coordToSvg(b.y, 'y', size)
                    const color = b.team === 2 ? '#10b981' : '#ef4444'
                    if (b.type === 'tower') {
                      return (
                        <circle key={i} cx={cx} cy={cy} r={4.5 * scale} fill={color} stroke="#0f172a" strokeWidth={1.5} />
                      )
                    }
                    const half = 4 * scale
                    return (
                      <rect
                        key={i}
                        x={cx - half}
                        y={cy - half}
                        width={half * 2}
                        height={half * 2}
                        fill={color}
                        stroke="#0f172a"
                        strokeWidth={1.5}
                      />
                    )
                  })}
              </svg>
            )}

            {/* Wards (live mode), over buildings and under heroes; hovering one shows its vision */}
            {showMoment && positions?.wards && (
              <svg className="absolute inset-0 pointer-events-none" width={size} height={size}>
                {wardsAt(positions.wards, currentSec).map((w) => (
                  <WardMarker key={`${w.placedAt}:${w.x}:${w.y}:${w.type}`} ward={w} mapSize={size} iconSize={iconSize} />
                ))}
              </svg>
            )}

            {/* Roshan and the Aegis countdown (live mode), under heroes */}
            {showMoment && (() => {
              const roshan = roshanAt(positions?.roshan, currentSec, match.patch, match.game_mode)
              if (!roshan) return null
              const aegis = aegisAt(positions?.aegis, currentSec, match.game_mode)
              const holder = aegis && match.players.find((p) => p.player_slot === parserPlayerIdToSlot(aegis.playerId))
              const left = coordToSvg(roshan.x, 'x', size)
              return (
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute" style={{ left, top: coordToSvg(roshan.y, 'y', size), transform: 'translate(-50%, -50%)' }}>
                    <RoshanMarker roshan={roshan} sec={currentSec} iconSize={iconSize} />
                    {aegis && (
                      <AegisBadge
                        hero={holder ? heroMap?.get(holder.hero_id) : undefined}
                        left={aegis.left}
                        iconSize={iconSize}
                        side={left > size * 0.75 ? 'left' : 'right'}
                      />
                    )}
                  </div>
                </div>
              )
            })()}

            {/* Live hero icons overlay (live mode) */}
            {showMoment && (() => {
              // Dead heroes wait at their fountain, side by side (toward the map's middle).
              const deadCount = { radiant: 0, dire: 0 }
              return (
              <div className="absolute inset-0 pointer-events-none">
                {match.players
                  .filter((p) => visible.has(p.player_slot))
                  .sort((a, b) => a.player_slot - b.player_slot)
                  .map((player) => {
                    const data = livePositionsByPlayerId!.get(slotToParserPlayerId(player.player_slot))
                    if (!data) return null
                    const pt = positionAt(data.positions, currentSec)
                    if (!pt) return null
                    const color = colorMap.get(player.player_slot) ?? '#fff'
                    const team = isRadiant(player.player_slot) ? 'radiant' : 'dire'
                    const dead = deathAt(data.health, currentSec)
                    const hp = dead ? null : healthAt(data.health, currentSec)
                    let left = coordToSvg(pt[0], 'x', size)
                    let top = coordToSvg(pt[1], 'y', size)
                    if (dead) {
                      const n = deadCount[team]++
                      const step = iconSize * 0.85 * (team === 'radiant' ? 1 : -1)
                      left = coordToSvg(FOUNTAIN[team][0], 'x', size) + n * step
                      top = coordToSvg(FOUNTAIN[team][1], 'y', size)
                    }
                    return (
                      <div
                        key={player.player_slot}
                        className="absolute transition-[left,top] duration-100 ease-linear"
                        style={{ left, top, transform: 'translate(-50%, -50%)', zIndex: dead ? 0 : 1 }}
                      >
                        <div
                          className="relative rounded-md overflow-hidden"
                          style={{
                            width: iconSize,
                            height: iconSize,
                            boxShadow: `0 0 0 2px ${dead ? '#4b5563' : color}, 0 2px 6px rgba(0,0,0,0.6)`,
                            filter: dead ? 'grayscale(1) brightness(0.55)' : undefined,
                          }}
                        >
                          <HeroIcon hero={heroMap?.get(player.hero_id)} size={iconSize} />
                        </div>
                        {dead && (
                          <span
                            className="absolute inset-0 flex items-center justify-center font-bold text-white"
                            style={{ fontSize: Math.round(iconSize * 0.5), textShadow: '0 1px 3px #000, 0 0 2px #000' }}
                            aria-label={dead.respawnIn !== null ? `Dead, respawns in ${dead.respawnIn}s` : 'Dead'}
                          >
                            {dead.respawnIn ?? '✕'}
                          </span>
                        )}
                        {hp !== null && (
                          <HealthBar
                            fraction={hp}
                            width={iconSize + 4}
                            height={Math.max(3, Math.round(iconSize / 7))}
                            fill={isRadiant(player.player_slot) ? '#22c55e' : '#ef4444'}
                          />
                        )}
                      </div>
                    )
                  })}
              </div>
              )
            })()}

            {liveEnabled && positionsQuery.isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-gray-200 text-sm text-center px-6">
                <div>
                  <div className="animate-pulse text-2xl mb-2">⟳</div>
                  Fetching replay &amp; parsing positions…<br />
                  <span className="text-xs text-gray-400">The first minutes appear in a few seconds. Cached after that.</span>
                </div>
              </div>
            )}
            {showLive && !showMoment && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-gray-200 text-sm text-center px-6">
                {stopped ? 'Not loaded' : `Loading this moment… (loaded to ${formatTime(loadedTo ?? 0)})`}
              </div>
            )}
            {stopped && (
              <div className="absolute bottom-6 inset-x-0 z-10 flex justify-center">
                <div role="alert" className="rounded bg-gray-950/90 border border-red-900 px-3 py-1.5 text-xs text-red-300">
                  Loading stopped at {formatTime(loadedTo)}
                  <button onClick={() => positionsQuery.refetch()} className="ml-3 text-indigo-400 hover:text-indigo-300 underline">
                    Retry
                  </button>
                </div>
              </div>
            )}
            {liveEnabled && !positions && positionsQuery.isError && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-red-300 text-sm text-center px-6">
                <div>
                  <div className="font-medium mb-1">
                    {(positionsQuery.error as Error & { code?: string }).code === 'replay_unavailable'
                      ? 'Replay no longer on Valve servers'
                      : 'Parser failed'}
                  </div>
                  <div className="text-xs text-red-400/80">
                    {(positionsQuery.error as Error & { code?: string }).code === 'replay_unavailable'
                      ? 'Valve expires replays ~2 weeks after the match. Heatmap is still available.'
                      : String((positionsQuery.error as Error).message)}
                  </div>
                  <button onClick={() => setLiveEnabled(false)} className="mt-2 text-xs text-indigo-400 hover:text-indigo-300 underline">
                    Back to heatmap
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Time slider + mode */}
      <div
        ref={sliderPanelRef}
        title="Scroll to move one second at a time"
        className="shrink-0 w-full mx-auto bg-gray-900/80 border border-gray-800 rounded-xl px-4 py-2"
        style={size > 0 ? { maxWidth: size } : undefined}
      >
        <div className="flex items-center gap-3">
          {parserConfigured && (
            <button
              onClick={toggleLive}
              disabled={positionsQuery.isLoading}
              title={
                showLive
                  ? `Parsed from replay · ${positions?.players.length ?? 0} heroes`
                  : playersWithPos.length > 0
                    ? 'Showing the heatmap: full-game movement, not time-specific.'
                    : undefined
              }
              className={`shrink-0 px-3 py-1 rounded text-xs font-medium transition-colors disabled:opacity-50 ${
                showLive ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {showLive ? '● Live' : 'Live positions'}
            </button>
          )}
          <button
            onClick={togglePlay}
            aria-label={playing ? 'Pause replay' : 'Play replay'}
            title={playing ? 'Pause' : currentSec >= match.duration ? 'Play from the start' : 'Play'}
            className="shrink-0 w-8 h-7 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
          >
            {playing ? '❚❚' : '▶'}
          </button>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value) as PlaybackSpeed)}
            aria-label="Playback speed"
            title="Game seconds per second"
            className="shrink-0 bg-gray-800 text-gray-200 text-xs rounded px-1 py-1 border border-gray-700"
          >
            {PLAYBACK_SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
          <span className="text-yellow-400 font-mono text-sm w-12 text-right">{formatTime(currentSec)}</span>
          <div className="relative flex-1 flex items-center">
            <input
              type="range"
              min={0}
              max={match.duration}
              step={1}
              value={currentSec}
              onChange={(e) => seekByHand(Number(e.target.value))}
              aria-label="Match time"
              className="w-full accent-indigo-500"
            />
            {loadedTo !== undefined && (
              <div
                role="progressbar"
                aria-label="Match loaded"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(loadedFraction(loadedTo, match.duration) * 100)}
                className="absolute inset-x-0 -bottom-1 h-0.5 rounded bg-gray-800 overflow-hidden pointer-events-none"
              >
                <div className="h-full bg-indigo-400 transition-[width] duration-300" style={{ width: `${loadedFraction(loadedTo, match.duration) * 100}%` }} />
              </div>
            )}
          </div>
          <span className="text-gray-500 font-mono text-sm w-12">{formatTime(match.duration)}</span>
        </div>
      </div>
    </div>
  )
}

function HeroHeatLayer({
  lanePos,
  color,
  mapSize,
}: {
  lanePos: Record<string, Record<string, number>>
  color: string
  mapSize: number
}) {
  const points = useMemo(() => lanePostToHeatPoints(lanePos), [lanePos])
  const maxCount = useMemo(() => Math.max(...points.map((p) => p.count), 1), [points])
  const r = (3.5 * mapSize) / BASE_SIZE

  return (
    <g>
      {points.map((pt, i) => (
        <circle
          key={i}
          cx={coordToSvg(pt.x, 'x', mapSize)}
          cy={coordToSvg(pt.y, 'y', mapSize)}
          r={r}
          fill={color}
          fillOpacity={Math.max(0.04, Math.min(pt.count / maxCount, 0.85))}
        />
      ))}
    </g>
  )
}

/** A small triangle: green small, orange medium, red large and ancient; grey while cleared. */
function CampMarker({
  camp,
  sec,
  mapSize,
  scale,
}: {
  camp: NonNullable<Positions['camps']>[number]
  sec: number
  mapSize: number
  scale: number
}) {
  const count = campCountAt(camp.alive, sec)
  const cx = coordToSvg(camp.x, 'x', mapSize)
  const cy = coordToSvg(camp.y, 'y', mapSize)
  const h = 3.5 * scale
  return (
    <polygon
      points={`${cx},${cy - h} ${cx + h},${cy + h * 0.75} ${cx - h},${cy + h * 0.75}`}
      fill={campColor(camp.type, count)}
      fillOpacity={count > 0 ? 1 : 0.7}
      stroke="#0f172a"
      strokeWidth={1}
    >
      <title>{`${camp.type} camp${count > 0 ? `: ${count} alive` : ': cleared'}`}</title>
    </polygon>
  )
}

/**
 * Every lane creep as a small dot, one path per team so ~100 dots stay two DOM nodes. While the
 * replay plays they follow the fractional playhead every frame and glide between seconds;
 * paused or scrubbed, they sit exactly where they were at `sec`.
 */
function LaneCreeps({
  rows,
  sec,
  playing,
  playhead,
  mapSize,
  scale,
}: {
  rows: LaneCreepRow[] | undefined
  sec: number
  playing: boolean
  playhead: { readonly current: number | null }
  mapSize: number
  scale: number
}) {
  const [smoothSec, setSmoothSec] = useState<number | null>(null)
  useEffect(() => {
    if (!playing) return
    let frame = requestAnimationFrame(function tick() {
      setSmoothSec(playhead.current)
      frame = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(frame)
      setSmoothSec(null)
    }
  }, [playing, playhead])
  const teams = laneCreepsBetween(rows, playing && smoothSec !== null ? smoothSec : sec)
  if (!teams) return null
  const r = 1.6 * scale
  const dots = (xy: number[]) => {
    let d = ''
    for (let i = 0; i + 1 < xy.length; i += 2) {
      const x = coordToSvg(xy[i], 'x', mapSize)
      const y = coordToSvg(xy[i + 1], 'y', mapSize)
      d += `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
    }
    return d
  }
  return (
    <g stroke="#0f172a" strokeWidth={0.6}>
      <path d={dots(teams[0])} fill="#4ade80" />
      <path d={dots(teams[1])} fill="#f87171" />
    </g>
  )
}

/**
 * Vision in world units, from the game's unit data for 7.42: an observer ward sees 1600 by day and
 * night (m_iDayTimeVisionRange / m_iNightTimeVisionRange in the replay), a sentry reveals
 * invisible units within 900 (item_ward_sentry's true_sight_range).
 */
const WARD_VISION = { observer: 1600, sentry: 900 }
const WARD_COLORS = { observer: '#facc15', sentry: '#60a5fa' }

/** A ward in its type's colour, ringed in its team's; its vision circle shows while hovered. */
function WardMarker({ ward, mapSize, iconSize }: { ward: Ward; mapSize: number; iconSize: number }) {
  const cx = coordToSvg(ward.x, 'x', mapSize)
  const cy = coordToSvg(ward.y, 'y', mapSize)
  const r = (iconSize * 0.55) / 2
  const vision = (WARD_VISION[ward.type] / (MAP_WORLD.maxX - MAP_WORLD.minX)) * mapSize
  const color = WARD_COLORS[ward.type]
  return (
    <g className="group" style={{ pointerEvents: 'auto' }}>
      <circle
        cx={cx}
        cy={cy}
        r={vision}
        fill={color}
        fillOpacity={0.12}
        stroke={color}
        strokeOpacity={0.5}
        className="opacity-0 group-hover:opacity-100"
        style={{ pointerEvents: 'none' }}
      />
      <circle cx={cx} cy={cy} r={r} fill={color} stroke={ward.team === 2 ? '#10b981' : '#ef4444'} strokeWidth={1.5} />
      <circle cx={cx} cy={cy} r={r * 0.35} fill="#0f172a" style={{ pointerEvents: 'none' }} />
      <title>{ward.type === 'observer' ? 'Observer ward' : 'Sentry ward'}</title>
    </g>
  )
}

/**
 * Roshan in his pit. Dead, he is greyed where he fell and counts down to the earliest respawn;
 * inside the respawn window he pulses and counts down to the latest. Turbo shows no window.
 */
function RoshanMarker({ roshan, sec, iconSize }: { roshan: RoshanState; sec: number; iconSize: number }) {
  const w = !roshan.alive ? roshan.window : null
  const inWindow = !!w && sec >= w.minAt && sec < w.maxAt
  const countdown = !w ? null : sec < w.minAt ? w.minAt - sec : inWindow ? w.maxAt - sec : null
  const label = roshan.alive
    ? 'Roshan, alive'
    : w
      ? `Roshan, dead. Respawns in ${formatTime(Math.max(0, w.minAt - sec))} to ${formatTime(Math.max(0, w.maxAt - sec))}`
      : 'Roshan, dead'
  return (
    <div className="relative" role="img" aria-label={label} title={label}>
      <div
        className={inWindow ? 'animate-pulse' : undefined}
        style={{ filter: roshan.alive ? undefined : 'grayscale(1) brightness(0.6)' }}
      >
        <RoshanIcon size={iconSize} />
      </div>
      {countdown !== null && (
        <span
          className="absolute left-1/2 -translate-x-1/2 font-mono font-bold text-white whitespace-nowrap"
          style={{ top: '100%', fontSize: Math.max(9, Math.round(iconSize * 0.45)), textShadow: '0 1px 3px #000, 0 0 2px #000' }}
        >
          {formatTime(countdown)}
        </span>
      )}
    </div>
  )
}

/** Roshan's head: a dark red disc with two horns. */
function RoshanIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.6))' }}>
      <circle cx="16" cy="17" r="13" fill="#7c2d12" stroke="#fbbf24" strokeWidth="2" />
      <path d="M8 12 C5 8 5 4 7 2 C8 6 10 8 12 9 Z" fill="#fde68a" />
      <path d="M24 12 C27 8 27 4 25 2 C24 6 22 8 20 9 Z" fill="#fde68a" />
      <circle cx="12" cy="16" r="2" fill="#fbbf24" />
      <circle cx="20" cy="16" r="2" fill="#fbbf24" />
      <path d="M11 23 Q16 26 21 23" stroke="#fde68a" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** Next to Roshan: the Aegis holder's hero and the time the Aegis has left. */
function AegisBadge({ hero, left, iconSize, side }: { hero: Hero | undefined; left: number; iconSize: number; side: 'left' | 'right' }) {
  const heroSize = Math.round(iconSize * 0.7)
  const label = `Aegis: ${hero?.localized_name ?? 'unknown hero'}, ${formatTime(left)} left`
  return (
    <div
      role="img"
      aria-label={label}
      title={label}
      className="absolute top-1/2 -translate-y-1/2 flex items-center gap-1 rounded bg-gray-950/80 ring-1 ring-amber-400/70 px-1 py-0.5"
      style={side === 'right' ? { left: 'calc(100% + 4px)' } : { right: 'calc(100% + 4px)' }}
    >
      <div className="rounded-sm overflow-hidden" style={{ width: heroSize, height: heroSize }}>
        <HeroIcon hero={hero} size={heroSize} />
      </div>
      <span className="font-mono font-bold text-amber-300 whitespace-nowrap" style={{ fontSize: Math.max(9, Math.round(iconSize * 0.45)) }}>
        {formatTime(left)}
      </span>
    </div>
  )
}

/** Sits just above the hero icon (outside its 2px ring), so the icon stays centred on the hero. */
function HealthBar({ fraction, width, height, fill }: { fraction: number; width: number; height: number; fill: string }) {
  return (
    <div
      role="meter"
      aria-label="Health"
      aria-valuenow={Math.round(fraction * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="absolute left-1/2 -translate-x-1/2 rounded-sm overflow-hidden bg-black/75 ring-1 ring-black"
      style={{ width, height, bottom: `calc(100% + 4px)` }}
    >
      <div className="h-full" style={{ width: `${fraction * 100}%`, background: fill }} />
    </div>
  )
}
