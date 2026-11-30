// src/world/shared/strand.test.ts
import { describe, expect, test } from 'bun:test'

import { WORLD_SEED } from '../world.ts'
import { createGround } from './ground.ts'
import { createSkerry } from './skerry.ts'
import { BAYS, LIP, breadthAt, shelve } from './strand.ts'
import { RANGE } from './tide.ts'


const ground = createGround({ seed: WORLD_SEED })
const level  = ground.waterLevel
const flat   = (): number => 0
const rough  = (x: number, z: number): number => Math.sin(x * 12.9898 + z * 78.233)

describe('the strand', () => {
  test('moves nothing that was dry at high water', () => {
    for (const bay of BAYS)
      for (let step = 0; step < 200; step += 1) {
        const x = bay.x + Math.sin(step * 1.7) * bay.reach
        const z = bay.z + Math.cos(step * 2.3) * bay.reach

        for (const height of [ level, level + 0.001, level + 0.4, level + 12 ])
          expect(shelve(x, z, height, level, rough)).toBe(height)
      }
  })

  test('only ever lifts the bottom, and never out of the sea', () => {
    for (const bay of BAYS)
      for (let step = 0; step < 400; step += 1) {
        const x    = bay.x + Math.sin(step * 1.7) * bay.reach * 1.2
        const z    = bay.z + Math.cos(step * 2.3) * bay.reach * 1.2
        const sunk = 0.01 + step % 37 / 36 * 8
        const made = shelve(x, z, level - sunk, level, rough)

        expect(made).toBeGreaterThanOrEqual(level - sunk)
        expect(made).toBeLessThan(level)
      }
  })

  test('is bared by the bottom of the ebb from the beach to its lip, in the middle of each bay', () => {
    expect(LIP).toBeLessThan(RANGE)

    for (const bay of BAYS)
      for (let sunk = 0.05; sunk <= bay.deep; sunk += 0.05)
        expect(shelve(bay.x, bay.z, level - sunk, level, flat)).toBeGreaterThan(level - RANGE)
  })

  test('falls from its lip to the bottom there was without a step', () => {
    for (const bay of BAYS) {
      let last = shelve(bay.x, bay.z, level, level, flat)

      for (let sunk = 0.01; sunk <= bay.deep * 2; sunk += 0.01) {
        const made = shelve(bay.x, bay.z, level - sunk, level, flat)

        expect(made).toBeLessThanOrEqual(last)
        expect(last - made).toBeLessThan(0.05)
        last = made
      }

      expect(last).toBeCloseTo(level - bay.deep * 2, 6)
    }
  })

  test('is broad in the bay: twenty paces of sand where there were six', () => {
    // Out from the landing's beach, the way the pier runs.
    const [ x, z, dx, dz ] = [ 36, 86, 0.68, 0.73 ]
    let wet                = 0

    while (ground.heightAt(x + dx * wet, z + dz * wet) > level)
      wet += 0.25

    let far = wet

    while (ground.heightAt(x + dx * far, z + dz * far) > level - RANGE)
      far += 0.25

    expect(far - wet).toBeGreaterThan(9)
  })

  test('lies over the bottom there was, which the ground still knows, and is the land wherever that is dry', () => {
    let lifted = 0

    for (let x = -120; x <= 120; x += 3)
      for (let z = -120; z <= 120; z += 3) {
        const rock = ground.bare.heightAt(x, z)
        const sand = ground.heightAt(x, z)

        expect(sand).toBeGreaterThanOrEqual(rock)

        if (rock >= level || breadthAt(x, z) === 0) {
          expect(sand).toBe(rock)
          expect(ground.slopeAt(x, z) === ground.bare.slopeAt(x, z) || breadthAt(x, z) > 0 || Math.abs(rock - level) < 1).toBe(true)
        }

        lifted += sand > rock ? 1 : 0
      }

    expect(lifted).toBeGreaterThan(40)
    expect(ground.bare.bare).toBe(ground.bare)
  })

  test('leaves the skerry in the water it stood in', () => {
    const skerry = createSkerry(ground, WORLD_SEED, 'desktop')

    for (const rock of skerry.rocks)
      expect(breadthAt(rock.x, rock.z)).toBe(0)
  })
})
