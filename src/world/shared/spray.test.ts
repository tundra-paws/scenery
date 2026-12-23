// src/world/shared/spray.test.ts
import { describe, expect, test } from 'bun:test'

import { PERIOD } from './swell.ts'
import { findSites, heftOf, puffsFor, sprayAt } from './spray.ts'
import type { Puff, Site } from './spray.ts'
import { RANGE } from './tide.ts'
import { createWind } from './wind.ts'


describe('the spray', () => {
  const wind = createWind()

  /** A sea floor that falls away to the south-east, deeper the further out. */
  const depth = (x: number, z: number): number => (x + z) * 0.05

  const footings = [
    { x: 40, z: 40, radius: 1.6, ebbed: 1.8 },
    { x: 41, z: 41, radius: 1.2, ebbed: 1.4 },
    { x: 60, z: 60, radius: 0.8, ebbed: 1 },
    { x: 0, z: 0, radius: 2, ebbed: 2 },
    { x: 80, z: 80, radius: 1, ebbed: 0 },
  ]

  test('is thrown off stones in open water, no two together, and none that the ebb leaves dry', () => {
    const sites = findSites(footings, depth, wind.direction, 8)

    expect(sites.length).toBeGreaterThan(0)
    expect(sites.some(site => site.x === 0)).toBe(false)
    expect(sites.some(site => site.x === 80)).toBe(false)

    for (const one of sites)
      for (const two of sites)
        if (one !== two)
          expect(Math.hypot(one.x - two.x, one.z - two.z)).toBeGreaterThanOrEqual(3.2)

    expect(findSites(footings, depth, wind.direction, 1)).toHaveLength(1)
  })

  test('stays near its stone, over the sea, and is the same at the same moment', () => {
    const site: Site  = { x: 50, z: 50, radius: 1.8, ebbed: 2, open: 1, heft: 1 }
    const out: Puff   = { x: 0, y: 0, z: 0, size: 0, turn: 0 }
    const again: Puff = { ...out }

    let thrown = 0

    for (let time = 0; time < PERIOD * 12; time += 0.05)
      for (let which = 0; which < 30; which += 1) {
        sprayAt(site, which, 30, wind, time, RANGE, -RANGE, out)
        sprayAt(site, which, 30, wind, time, RANGE, -RANGE, again)

        expect(again).toEqual(out)

        if (out.size === 0)
          continue

        thrown += 1
        expect(Math.hypot(out.x - site.x, out.z - site.z) + out.size).toBeLessThan(6)
        expect(out.y).toBeGreaterThanOrEqual(-RANGE)
        expect(out.y).toBeLessThan(-RANGE + 7)
      }

    expect(thrown).toBeGreaterThan(0)
  })

  test('throws nothing off a stone the sea has left', () => {
    const dry: Site = { x: 50, z: 50, radius: 1, ebbed: 0, open: 1, heft: 1 }
    const out: Puff = { x: 0, y: 0, z: 0, size: 0, turn: 0 }

    for (let time = 0; time < PERIOD * 4; time += 0.1)
      expect(sprayAt(dry, 0, 10, wind, time, RANGE, -RANGE, out).size).toBe(0)
  })

  test('throws a heavier sea off a rock as wide as the stack: higher, in more puffs, and never over its top', () => {
    const stone: Site  = { x: 50, z: 50, radius: 1.2, ebbed: 1.4, open: 1, heft: heftOf({ radius: 1.2, ebbed: 1.4 }) }
    const pillar: Site = { x: 50, z: 50, radius: 4.6, ebbed: 5.7, open: 1, heft: heftOf({ radius: 4.6, ebbed: 5.7 }) }
    const out: Puff    = { x: 0, y: 0, z: 0, size: 0, turn: 0 }

    expect(stone.heft).toBe(1)
    expect(pillar.heft).toBeGreaterThan(2.5)
    expect(puffsFor(pillar, 30)).toBeGreaterThan(puffsFor(stone, 30) * 2)

    const highest = (site: Site): number => {
      const puffs = puffsFor(site, 30)

      let top = -Infinity

      for (let time = 0; time < PERIOD * 12; time += 0.1)
        for (let which = 0; which < puffs; which += 1)
          if (sprayAt(site, which, puffs, wind, time, RANGE, -RANGE, out).size > 0)
            top = Math.max(top, out.y)

      return top
    }

    expect(highest(pillar)).toBeGreaterThan(highest(stone) * 1.8)
    expect(highest(pillar)).toBeLessThan(28)
  })

  test('under the pack throws less, and lower: the plates take the break out of the swell', () => {
    const open: Site   = { x: 50, z: 50, radius: 4.6, ebbed: 5.7, open: 1, heft: heftOf({ radius: 4.6, ebbed: 5.7 }) }
    const packed: Site = { ...open, packed: 1 }
    const out: Puff    = { x: 0, y: 0, z: 0, size: 0, turn: 0 }
    const puffs        = puffsFor(open, 30)

    type ThrownReturnType = { top: number, count: number }

    const thrown = (site: Site): ThrownReturnType => {
      let top   = -Infinity
      let count = 0

      for (let time = 0; time < PERIOD * 12; time += 0.1)
        for (let which = 0; which < puffs; which += 1)
          if (sprayAt(site, which, puffs, wind, time, RANGE, -RANGE, out).size > 0) {
            top    = Math.max(top, out.y)
            count += 1
          }

      return { top, count }
    }

    const free = thrown(open)
    const iced = thrown(packed)

    expect(iced.count).toBeLessThan(free.count * 0.75)
    expect(iced.top + RANGE).toBeLessThan((free.top + RANGE) * 0.3)
  })
})
