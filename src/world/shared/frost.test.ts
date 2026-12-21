// src/world/shared/frost.test.ts
import { describe, expect, test } from 'bun:test'

import { createDaylight, elevationAt } from './daylight.ts'
import { createFrost, dustFor, hardFor, openFor } from './frost.ts'


describe('the frost', () => {
  const frost = createFrost(createDaylight().nodes)

  /** The first second after `from` at which the sun is over the horizon. */
  const sunrise = (from: number): number => {
    let time = from

    while (elevationAt(time) <= 0)
      time += 0.5

    return time
  }

  test('lies hard and everywhere at night', () => {
    const midnight = 120

    expect(elevationAt(midnight)).toBeLessThan(-15)
    expect(frost.hardAt(midnight)).toBeCloseTo(1, 5)
    expect(frost.openAt(midnight)).toBeCloseTo(1, 5)
  })

  test('at second ten, only on the faces turned from the low sun, and hard there', () => {
    expect(frost.openAt(10)).toBe(0)
    expect(frost.hardAt(10)).toBeGreaterThan(0.7)
  })

  test('goes off the lit faces through the first of the morning, not at once', () => {
    const up = sunrise(150)

    expect(frost.openAt(up + 8)).toBeGreaterThan(0.5)
    expect(frost.openAt(up + 50)).toBe(0)
  })

  test('the shade keeps some of it through noon', () => {
    expect(hardFor(44)).toBeGreaterThan(0.25)
    expect(hardFor(44)).toBeLessThan(hardFor(10))
    expect(openFor(44)).toBe(0)
  })

  test('is written into its uniforms each step', () => {
    frost.step(10)
    expect(frost.hard.value).toBeCloseTo(frost.hardAt(10), 6)
    expect(frost.open.value).toBe(0)
  })

  test('the air is full of ice at night and in the low sun of second ten, and clear at noon', () => {
    expect(frost.dustAt(120)).toBeCloseTo(1, 5)
    expect(frost.dustAt(10)).toBeGreaterThan(0.5)
    expect(dustFor(44)).toBe(0)
    expect(dustFor(20)).toBe(0)
  })

  test('the dust is written into its uniform each step', () => {
    frost.step(10)
    expect(frost.dust.value).toBeCloseTo(frost.dustAt(10), 6)
  })
})
