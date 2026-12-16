// src/world/shared/surge.test.ts
import { describe, expect, test } from 'bun:test'

import { createGround } from './ground.ts'
import type { Puff } from './spray.ts'
import { createStack } from './stack.ts'
import { surgeAt, surgeReach, throughOf } from './surge.ts'
import { PERIOD } from './swell.ts'
import { RANGE } from './tide.ts'
import { createWind } from './wind.ts'
import { WORLD_SEED } from '../world.ts'


describe('the surge through the door', () => {
  const wind     = createWind()
  const ground   = createGround({ seed: WORLD_SEED })
  const { hole } = createStack(ground, WORLD_SEED)

  test('runs through the hole with the swell, not against it', () => {
    const [ tx, tz ] = throughOf(hole, wind.direction)

    expect(tx * wind.direction[0] + tz * wind.direction[1]).toBeGreaterThan(0.5)
    expect(Math.hypot(tx, tz)).toBeCloseTo(1, 2)
  })

  test('goes through every few seconds, under the arch, within its reach, and is the same at the same moment', () => {
    const out: Puff   = { x: 0, y: 0, z: 0, size: 0, turn: 0 }
    const again: Puff = { ...out }
    const reach       = surgeReach(hole)

    let through = 0

    for (let time = 0; time < PERIOD * 10; time += 0.05)
      for (let which = 0; which < 36; which += 1) {
        surgeAt(hole, wind.direction, which, 36, time, RANGE, -RANGE, out)
        surgeAt(hole, wind.direction, which, 36, time, RANGE, -RANGE, again)

        expect(again).toEqual(out)

        if (out.size === 0)
          continue

        through += 1
        expect(Math.hypot(out.x - hole.x, out.z - hole.z)).toBeLessThan(reach)
        expect(out.y).toBeGreaterThanOrEqual(-RANGE)

        // In the hole itself, nothing stands higher than its crown.
        const [ tx, tz ] = throughOf(hole, wind.direction)
        const along      = (out.x - hole.x) * tx + (out.z - hole.z) * tz

        if (Math.abs(along) < hole.thick / 2)
          expect(out.y + out.size * 0.5).toBeLessThan(hole.rise)
      }

    expect(through).toBeGreaterThan(1000)
  })
})
