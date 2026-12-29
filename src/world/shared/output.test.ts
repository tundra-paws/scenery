// src/world/shared/output.test.ts
import { describe, expect, test } from 'bun:test'

import { createDaylight, DAY } from './daylight.ts'
import { exposureFor } from './output.ts'


describe('the meter', () => {
  test('stops down in full day and opens as the light goes, never past its widest', () => {
    const day   = createDaylight()
    const taken = [] as { light: number, exposure: number }[]

    for (let time = 0; time < DAY; time += 2) {
      day.turn(time)

      const light = day.light.intensity + day.fill.intensity

      taken.push({ light, exposure: exposureFor(light) })
    }

    const brightest = taken.reduce((best, one) => one.light > best.light ? one : best)
    const darkest   = taken.reduce((least, one) => one.light < least.light ? one : least)

    expect(brightest.exposure).toBeCloseTo(0.7, 2)
    expect(darkest.exposure).toBeGreaterThan(brightest.exposure)

    for (const { exposure } of taken) {
      expect(exposure).toBeGreaterThanOrEqual(0.7)
      expect(exposure).toBeLessThanOrEqual(1.2)
    }
  })

  test('gives more light the less there is', () => {
    const lights = [ 0.5, 1, 2, 3, 4, 5 ]

    for (let index = 1; index < lights.length; index += 1)
      expect(exposureFor(lights[index]!)).toBeLessThanOrEqual(exposureFor(lights[index - 1]!))
  })
})
