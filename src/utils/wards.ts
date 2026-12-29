/** A placed ward; goneAt is null while it stands. */
export interface Ward {
  type: 'observer' | 'sentry'
  team: number // 2 = Radiant, 3 = Dire
  x: number
  y: number
  placedAt: number
  goneAt: number | null
}
