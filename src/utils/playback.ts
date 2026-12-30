import type { Positions } from '../api/positions'

/** Game seconds per real second the replay can play at. */
export const PLAYBACK_SPEEDS = [1, 2, 4, 8, 16] as const
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]
export const DEFAULT_SPEED: PlaybackSpeed = 8

/**
 * Where the replay is after `elapsedMs` of real time at `speed`; it ends at the match's last second.
 * While the match loads, it waits at `loadedTo` (or where it is, if that is later) without ending.
 * It never goes back before `start`: a slider waiting before the data's first second plays on from there.
 */
export function advance(
  sec: number,
  elapsedMs: number,
  speed: number,
  duration: number,
  loadedTo = Infinity,
  start = -Infinity,
): { sec: number; ended: boolean } {
  const from = Math.max(sec, start)
  const next = Math.min(from + (elapsedMs / 1000) * speed, Math.max(from, loadedTo))
  return next >= duration ? { sec: duration, ended: true } : { sec: next, ended: false }
}

/** Whether `sec` can be shown yet; `loadedTo` is undefined once the whole match is loaded. */
export function isLoadedAt(loadedTo: number | undefined, sec: number): boolean {
  return loadedTo === undefined || sec <= loadedTo
}

/** How much of the slider, from `start`, is loaded, 0 to 1. The parser's seconds can run past the slider's end. */
export function loadedFraction(loadedTo: number | undefined, duration: number, start: number): number {
  if (loadedTo === undefined || duration <= start) return 1
  return Math.min(1, Math.max(0, (loadedTo - start) / (duration - start)))
}

/** The start of pre-game on the game clock, where a live timeline waits while nothing has loaded. */
export const PRE_GAME_SECONDS = -90

/** `loadedTo` while live mode is on and nothing has loaded: below every second, pre-game's included. */
export const NOT_LOADED = -Infinity

/**
 * Where the timeline starts: 0 with live positions off; with them on, the first second loaded
 * (heroes or lane creeps: heroes appear a second after pre-game starts), or pre-game's start
 * while it is still loading. An older parse starts at 0, and so does a match that never loads.
 */
export function timelineStart(
  positions: Pick<Positions, 'players' | 'laneCreeps'> | undefined,
  liveEnabled: boolean,
  loading: boolean,
): number {
  if (!liveEnabled) return 0
  const firsts = [
    ...(positions?.players ?? []).flatMap((p) => (p.positions.length > 0 ? [p.positions[0][0]] : [])),
    ...(positions?.laneCreeps?.length ? [positions.laneCreeps[0][0]] : []),
  ]
  if (firsts.length > 0) return Math.min(...firsts)
  return loading ? PRE_GAME_SECONDS : 0
}

/** A slider position no earlier than the timeline's start. */
export function clampToStart(sec: number, start: number): number {
  return Math.max(sec, start)
}

/**
 * What turning live positions on does: an untouched slider goes to the start and plays from there at once
 * (holding there until the first moment loads); a slider moved by hand stays put and waits for Play.
 */
export function onLiveTurnedOn(currentSec: number, touched: boolean, start: number): { sec: number; play: boolean } {
  return touched ? { sec: currentSec, play: false } : { sec: start, play: true }
}

/** Where Play starts: `start` when the slider is at the end (as the page opens), else where the slider is. */
export function playFrom(currentSec: number, duration: number, start: number): number {
  return currentSec >= duration ? start : currentSec
}
