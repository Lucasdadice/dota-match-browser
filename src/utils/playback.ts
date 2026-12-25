/** Game seconds per real second the replay can play at. */
export const PLAYBACK_SPEEDS = [1, 2, 4, 8, 16] as const
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]
export const DEFAULT_SPEED: PlaybackSpeed = 8

/**
 * Where the replay is after `elapsedMs` of real time at `speed`; it ends at the match's last second.
 * While the match loads, it waits at `loadedTo` (or where it is, if that is later) without ending.
 */
export function advance(
  sec: number,
  elapsedMs: number,
  speed: number,
  duration: number,
  loadedTo = Infinity,
): { sec: number; ended: boolean } {
  const next = Math.min(sec + (elapsedMs / 1000) * speed, Math.max(sec, loadedTo))
  return next >= duration ? { sec: duration, ended: true } : { sec: next, ended: false }
}

/** Whether `sec` can be shown yet; `loadedTo` is undefined once the whole match is loaded. */
export function isLoadedAt(loadedTo: number | undefined, sec: number): boolean {
  return loadedTo === undefined || sec <= loadedTo
}

/** How much of the slider is loaded, 0 to 1. The parser's seconds can run past the slider's end. */
export function loadedFraction(loadedTo: number | undefined, duration: number): number {
  if (loadedTo === undefined || duration <= 0) return 1
  return Math.min(1, Math.max(0, loadedTo / duration))
}

/**
 * What turning live positions on does: an untouched slider goes to the start and plays from there at once
 * (holding at 0:00 until the first moment loads); a slider moved by hand stays put and waits for Play.
 */
export function onLiveTurnedOn(currentSec: number, touched: boolean): { sec: number; play: boolean } {
  return touched ? { sec: currentSec, play: false } : { sec: 0, play: true }
}

/** Where Play starts: the beginning when the slider is at the end (as the page opens), else where the slider is. */
export function playFrom(currentSec: number, duration: number): number {
  return currentSec >= duration ? 0 : currentSec
}
