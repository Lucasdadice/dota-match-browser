import type { HealthSample } from './health'

/**
 * Each team's fountain in the parser's map coordinates: where its heroes reappear after
 * respawning (measured on match 9114625019).
 */
export const FOUNTAIN = {
  radiant: [73, 80] as [number, number],
  dire: [181, 172] as [number, number],
}

/**
 * Whether a hero is dead at `sec`, from the parser's per-second health: dead while the latest
 * sample at or before `sec` has 0 hp. `respawnIn` is the seconds until health returns, or null
 * when it never does in the data.
 */
export function deathAt(health: HealthSample[] | undefined, sec: number): { respawnIn: number | null } | null {
  if (!health || health.length === 0) return null
  let i = -1
  for (let j = 0; j < health.length && health[j][0] <= sec; j++) i = j
  if (i < 0 || health[i][1] > 0) return null
  for (let j = i + 1; j < health.length; j++) {
    if (health[j][1] > 0) return { respawnIn: Math.max(0, Math.ceil(health[j][0] - sec)) }
  }
  return { respawnIn: null }
}
