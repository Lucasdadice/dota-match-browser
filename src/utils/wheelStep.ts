/** Pixels that count as one wheel notch; smaller (trackpad) deltas add up to this. */
const NOTCH_PX = 50
/** Firefox reports wheel deltas in lines (deltaMode 1): roughly this many pixels each. */
const LINE_PX = 33

/**
 * Turns wheel events into whole time steps: +1 (wheel up, forward), -1 (wheel down, back) or 0.
 * A mouse notch is one step whatever its size; small trackpad deltas add up to one.
 */
export function createWheelStepper(): (deltaY: number, deltaMode: number) => -1 | 0 | 1 {
  let acc = 0
  return (deltaY, deltaMode) => {
    const px = deltaMode === 1 ? deltaY * LINE_PX : deltaY
    if (px === 0) return 0
    if (Math.sign(px) !== Math.sign(acc)) acc = 0
    acc += px
    if (Math.abs(acc) < NOTCH_PX) return 0
    acc = 0
    return px < 0 ? 1 : -1
  }
}
