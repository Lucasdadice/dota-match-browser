import { describe, expect, it } from 'vitest'
import { createWheelStepper } from './wheelStep'

const PIXEL = 0
const LINE = 1

describe('createWheelStepper', () => {
  it('moves one second forward per wheel-up notch, whatever its size', () => {
    const step = createWheelStepper()
    expect(step(-100, PIXEL)).toBe(1)
    expect(step(-125, PIXEL)).toBe(1)
    expect(step(-240, PIXEL)).toBe(1)
  })

  it('moves one second back per wheel-down notch', () => {
    const step = createWheelStepper()
    expect(step(100, PIXEL)).toBe(-1)
  })

  it('treats a line-mode notch (Firefox) as one step', () => {
    const step = createWheelStepper()
    expect(step(-3, LINE)).toBe(1)
  })

  it('adds up small trackpad deltas into one step', () => {
    const step = createWheelStepper()
    const steps = Array.from({ length: 5 }, () => step(-10, PIXEL))
    expect(steps).toEqual([0, 0, 0, 0, 1])
  })

  it('starts over when the direction changes', () => {
    const step = createWheelStepper()
    step(-40, PIXEL)
    expect(step(10, PIXEL)).toBe(0)
    expect(step(40, PIXEL)).toBe(-1)
  })

  it('ignores a zero delta', () => {
    expect(createWheelStepper()(0, PIXEL)).toBe(0)
  })
})
