/** Game seconds per real second the replay can play at. */
export const PLAYBACK_SPEEDS = [1, 2, 4, 8, 16] as const
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]
export const DEFAULT_SPEED: PlaybackSpeed = 8

/** Where the replay is after `elapsedMs` of real time at `speed`; it ends at the match's last second. */
export function advance(sec: number, elapsedMs: number, speed: number, duration: number): { sec: number; ended: boolean } {
  const next = sec + (elapsedMs / 1000) * speed
  return next >= duration ? { sec: duration, ended: true } : { sec: next, ended: false }
}

/** Where Play starts: the beginning when the slider is at the end (as the page opens), else where the slider is. */
export function playFrom(currentSec: number, duration: number): number {
  return currentSec >= duration ? 0 : currentSec
}
