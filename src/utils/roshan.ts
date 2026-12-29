import { lastAtOrBefore } from './creeps'

/** One parser row: [game second, x, y, alive 1/0], each time Roshan dies, respawns or moves. */
export type RoshanRow = [number, number, number, 0 | 1]

/** Turbo's game_mode: its timers differ, so no respawn window or Aegis countdown is shown. */
export const TURBO = 23

/** 7.42's patch id: from it the respawn window shortens with each death. */
const PATCH_7_42 = 61

export type RoshanState =
  | { x: number; y: number; alive: true }
  | { x: number; y: number; alive: false; window: { minAt: number; maxAt: number } | null }

/**
 * When Roshan can respawn, in seconds after his death (`death` counts from 1). Before 7.42 it is
 * 8–11 minutes; from 7.42 (or an unknown patch) the earliest drops a minute per death, down to 5,
 * and the window is 3 minutes long.
 */
export function respawnWindow(death: number, patch: number | undefined): { min: number; max: number } {
  const minutes = patch !== undefined && patch < PATCH_7_42 ? 8 : Math.max(5, 9 - death)
  return { min: minutes * 60, max: (minutes + 3) * 60 }
}

/**
 * Roshan at `sec`: where he is and whether he is alive, or where he fell and when he can respawn
 * (absolute seconds; null in Turbo). Null without rows or before the first.
 */
export function roshanAt(
  rows: RoshanRow[] | undefined,
  sec: number,
  patch: number | undefined,
  gameMode: number,
): RoshanState | null {
  if (!rows) return null
  const i = lastAtOrBefore(rows, sec)
  if (i < 0) return null
  const [deathAt, x, y, alive] = rows[i]
  if (alive) return { x, y, alive: true }
  if (gameMode === TURBO) return { x, y, alive: false, window: null }
  let deaths = 0
  for (let j = 0; j <= i; j++) {
    if (rows[j][3] === 0 && (j === 0 || rows[j - 1][3] === 1)) deaths++
  }
  const { min, max } = respawnWindow(deaths, patch)
  return { x, y, alive: false, window: { minAt: deathAt + min, maxAt: deathAt + max } }
}
