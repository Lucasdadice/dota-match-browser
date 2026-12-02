interface TimedEvent {
  time: number
}

export interface KdaSource {
  kills: number
  deaths: number
  assists: number
  kills_log?: TimedEvent[]
  deaths_log?: TimedEvent[]
  assists_log?: TimedEvent[]
}

export interface Kda {
  kills: number
  deaths: number
  assists: number
}

/** K/D/A counted up to `sec` (OpenDota time). Without the logs, the final totals. */
export function kdaAt(p: KdaSource, sec: number): Kda {
  const count = (log: TimedEvent[] | undefined, total: number) =>
    log ? log.filter((e) => e.time <= sec).length : total
  return {
    kills: count(p.kills_log, p.kills),
    deaths: count(p.deaths_log, p.deaths),
    assists: count(p.assists_log, p.assists),
  }
}

/** How far apart an OpenDota death and a parser death can be and still be the same death. */
const MATCH_WINDOW = 20

/**
 * Seconds that OpenDota's event times run later than the parser's game seconds (about 8),
 * measured from deaths: each OpenDota death is paired with the nearest moment the parser's
 * health for that hero hits 0, and the median gap wins. 0 when there is nothing to pair.
 */
export function openDotaOffset(
  players: Array<{ deathTimes: number[]; health: Array<[number, number, number]> | undefined }>,
): number {
  const gaps: number[] = []
  for (const { deathTimes, health } of players) {
    if (!health) continue
    const parserDeaths = deathStarts(health)
    for (const t of deathTimes) {
      let best: number | null = null
      for (const d of parserDeaths) {
        const gap = t - d
        if (Math.abs(gap) <= MATCH_WINDOW && (best === null || Math.abs(gap) < Math.abs(best))) best = gap
      }
      if (best !== null) gaps.push(best)
    }
  }
  if (gaps.length === 0) return 0
  gaps.sort((a, b) => a - b)
  const mid = gaps.length >> 1
  return Math.round(gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2)
}

/** Seconds at which health drops to 0 from above 0. */
function deathStarts(health: Array<[number, number, number]>): number[] {
  const out: number[] = []
  let alive = true
  for (const [sec, hp] of health) {
    if (hp <= 0 && alive) out.push(sec)
    alive = hp > 0
  }
  return out
}
