// src/world/features/clouds/crown.test.ts
import { describe, expect, test } from 'bun:test'
import { createSeededRng } from 'threejs-scenes/primitives'

import { createWind } from '../../shared/wind.ts'
import { crownClouds } from './crown.ts'
import { PUFF_FLOOR, layOutClouds } from './layout.ts'
import { SQUALL_HEFT } from './squall.ts'


describe('crownClouds', () => {
  const along = createWind().direction
  const sky   = layOutClouds({ rng: createSeededRng(5).fork('test'), count: 30, along })
  const crown = (seed = 3): ReturnType<typeof crownClouds> => crownClouds(sky, createSeededRng(seed).fork('crown'))

  test('the same stream is the same crown', () => {
    expect(crown()).toEqual(crown())
    expect(crown(4)).not.toEqual(crown())
  })

  test('keeps every cloud where it was, and every puff of its row as it was, first', () => {
    const crowned = crown()

    crowned.forEach((cloud, index) => {
      const was = sky[index]!

      expect([ cloud.x, cloud.y, cloud.z ]).toEqual([ was.x, was.y, was.z ])
      expect(cloud.puffs.slice(0, was.puffs.length)).toEqual(was.puffs)
      expect(cloud.puffs.slice(was.puffs.length).every(puff => puff.cap)).toBe(true)
    })
  })

  test('heaps heads on most clouds, and cuts every one at its cloud\'s floor, never under it', () => {
    const crowned = crown()
    const heads   = crowned.flatMap(cloud => cloud.puffs.filter(puff => puff.cap))

    expect(heads.length).toBeGreaterThan(sky.length * 2)

    for (const head of heads) {
      expect(head.floor).toBeDefined()
      expect(head.floor!).toBeCloseTo(0, 9)
      expect(head.offset[1]).toBeGreaterThan(0)
    }

    for (const cloud of sky)
      for (const puff of cloud.puffs)
        expect(puff.offset[1] - puff.scale[1] * PUFF_FLOOR).toBeCloseTo(0, 9)
  })

  test('leaves a squall\'s towers as they were', () => {
    const tower = { ...sky[0]!, heft: SQUALL_HEFT }

    expect(crownClouds([ tower ], createSeededRng(3))).toEqual([ tower ])
  })
})
