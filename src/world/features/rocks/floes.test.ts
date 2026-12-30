// src/world/features/rocks/floes.test.ts
import { describe, expect, test } from 'bun:test'
import { createSeededRng } from 'threejs-scenes/primitives'

import { createGround } from '../../shared/ground.ts'
import { BAYS } from '../../shared/strand.ts'
import { RANGE } from '../../shared/tide.ts'
import { WORLD_SEED } from '../../world.ts'
import { FLOES, groundFloes } from './floes.ts'


const ground = createGround({ seed: WORLD_SEED })
const floes  = groundFloes({ ground, rng: createSeededRng(7).fork('floes'), count: FLOES.desktop, taken: () => false })

describe('the grounded ice', () => {
  test('lies on the strands, between low water and just over high water', () => {
    expect(floes.length).toBeGreaterThan(FLOES.desktop * 0.8)

    for (const floe of floes) {
      expect(floe.height).toBeGreaterThan(-RANGE)
      expect(floe.height).toBeLessThan(0.2)
      expect(BAYS.some(bay => Math.hypot(floe.x - bay.x, floe.z - bay.z) <= bay.reach)).toBe(true)
    }
  })

  test('keeps off whatever says a place is taken', () => {
    const none = groundFloes({ ground, rng: createSeededRng(7).fork('floes'), count: FLOES.desktop, taken: () => true })

    expect(none.length).toBe(0)
  })

  test('is the same ice every time', () => {
    const again = groundFloes({ ground, rng: createSeededRng(7).fork('floes'), count: FLOES.desktop, taken: () => false })

    expect(again.map(floe => floe.x)).toEqual(floes.map(floe => floe.x))
  })
})
