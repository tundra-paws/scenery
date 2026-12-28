// src/world/shared/crags.test.ts
import { describe, expect, test } from 'bun:test'
import { getQualitySettings } from 'threejs-scenes/core'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { VIEWS, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED, createWorld } from '../world.ts'
import type { World } from '../world.ts'
import { createCrags } from './crags.ts'

/** How far over the rock the tour's camera must pass, and how far from the middle of the path the rock keeps. */
const OVER     = 0.6
const OFF_PATH = 1.5

/** The world on a tier, built once. */
function worldOn (tier: 'mobile' | 'desktop'): World {
  return createWorld({ seed: WORLD_SEED, quality: getQualitySettings(tier) })
}

describe('the crags', () => {
  const world                   = worldOn('desktop')
  const { crags, ground, path } = world

  test('are cut the same every time from the same seed', () => {
    const again = createCrags(ground, WORLD_SEED, 'desktop', () => 10)
    const twice = createCrags(ground, WORLD_SEED, 'desktop', () => 10)

    expect(again.rock.length).toBeGreaterThan(0)
    expect(Array.from(twice.rock)).toEqual(Array.from(again.rock))
  })

  test('stand over the ground, and are drawn by their faces only', () => {
    expect(crags.rock.length % 9).toBe(0)
    expect(crags.crags.length).toBeGreaterThan(15)

    for (const crag of crags.crags)
      expect(crags.standsAt(crag.x + crag.up[0] * 2, crag.z + crag.up[1] * 2)).toBeGreaterThanOrEqual(0)

    // Every triangle kept has a corner over the land: nothing buried is drawn.
    for (let at = 0; at < crags.rock.length; at += 9) {
      const over = [ 0, 3, 6 ].some(corner => crags.rock[at + corner + 1]! > ground.heightAt(crags.rock[at + corner]!, crags.rock[at + corner + 2]!) - 0.05)

      expect(over).toBe(true)
    }
  })

  test('keep off the path', () => {
    for (const point of path.points)
      for (const [ dx, dz ] of [[ 0, 0 ], [ OFF_PATH, 0 ], [ -OFF_PATH, 0 ], [ 0, OFF_PATH ], [ 0, -OFF_PATH ]])
        expect(crags.standsAt(point.x + dx!, point.z + dz!)).toBe(0)
  })

  test('leave every postcard standing clear', () => {
    for (const view of VIEWS) {
      const { position } = resolveView(view, ground)

      expect(crags.standsAt(position[0], position[2])).toBe(0)
    }
  })

  test('are flown over, never through, on the tour', () => {
    const tour       = createWorldTour(ground, path)
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}

    for (let time = 0; time < tourDuration(tour); time += 0.1) {
      tourPose(tour, time, pose)

      const [ x, y, z ] = pose.position
      const stands      = crags.standsAt(x, z)

      if (stands > 0)
        expect(y).toBeGreaterThan(ground.heightAt(x, z) + stands + OVER)
    }
  })

  test('a phone gets the same crags, cut coarser', () => {
    const phone = worldOn('mobile').crags

    expect(phone.crags.length).toBe(crags.crags.length)
    expect(phone.rock.length).toBeLessThan(crags.rock.length)
    expect(phone.rock.length).toBeGreaterThan(crags.rock.length / 4)
  })
})
