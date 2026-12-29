/** A placed ward; goneAt is null while it stands. */
export interface Ward {
  type: 'observer' | 'sentry'
  team: number // 2 = Radiant, 3 = Dire
  x: number
  y: number
  placedAt: number
  goneAt: number | null
}

/** The wards standing at `sec`. */
export function wardsAt(wards: Ward[] | undefined, sec: number): Ward[] {
  return wards?.filter((w) => w.placedAt <= sec && (w.goneAt == null || sec < w.goneAt)) ?? []
}
