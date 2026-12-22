// src/world/shared/floes.test.ts
import { describe, expect, test } from 'bun:test'

import { DRIFT, PACK, POOL, WANDER, coverFor } from './floes.ts'
import { SHOAL, SPLASH } from './gannets.ts'
import { DAY } from './daylight.ts'


describe('the pack', () => {
  test('lies over the whole shelf, wherever its edge has wandered', () => {
    for (const wander of [ -1, 0, 1 ])
      for (let depth = 0; depth <= PACK[0] - WANDER; depth += 0.25)
        expect(coverFor(depth, wander)).toBe(1)
  })

  test('is fields with open water between in the sound, where the sea is 7 deep', () => {
    expect(coverFor(7, -1)).toBeGreaterThan(0.5)
    expect(coverFor(7, 1)).toBe(0)
  })

  test('thins as the sea deepens, never thickens', () => {
    for (let depth = 0; depth < 10; depth += 0.1)
      expect(coverFor(depth + 0.1, 0)).toBeLessThanOrEqual(coverFor(depth, 0))
  })

  test('keeps open the water the gannets fold into', () => {
    expect(SHOAL.spread + SPLASH).toBeLessThan(POOL[0])
  })

  test('drifts no further in a whole day than a few lengths of the bay', () => {
    expect(DRIFT * DAY).toBeLessThan(20)
  })
})
