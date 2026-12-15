// src/world/shared/shafts.test.ts
import { describe, expect, test } from 'bun:test'

import * as THREE from 'three'
import { createSeededRng } from 'threejs-scenes/primitives'

import { bakeCloudShadow } from './cloud-shadow.ts'
import { DAY, sunAt } from './daylight.ts'
import { createGround } from './ground.ts'
import type { Ground } from './ground.ts'
import { CAP, LOWEST, cloudShade, createCeiling, createRays, createVeil, risen, riseOf } from './shafts.ts'
import { ALOFT, WEATHER_SPAN } from './wind.ts'
import { WORLD_SEED } from '../world.ts'


/** A land that is one wall across x at `at`, `tall` high and a few units thick, in a flat sea. */
function wall (at: number, tall: number): Ground {
  const heightAt = (x: number): number => Math.abs(x - at) < 4 ? tall : -5
  const land     = { size: 260, relief: tall, waterLevel: 0, heightAt, slopeAt: () => 0 }

  return { ...land, bare: { ...land, bare: null as unknown as Ground }}
}

/** A direction so many degrees up, toward a bearing on the ground in degrees from +x toward +z. */
function toward (elevation: number, bearing: number): THREE.Vector3 {
  const up    = THREE.MathUtils.degToRad(elevation)
  const round = THREE.MathUtils.degToRad(bearing)

  return new THREE.Vector3(Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round))
}

describe('the light the shafts are cast by', () => {
  test('never comes from lower than the lowest it is taken to', () => {
    expect(riseOf(toward(30, 0))).toBeCloseTo(Math.tan(THREE.MathUtils.degToRad(30)), 6)
    expect(riseOf(toward(1, 0))).toBeCloseTo(Math.tan(THREE.MathUtils.degToRad(LOWEST)), 6)
    expect(riseOf(toward(-5, 0))).toBeCloseTo(Math.tan(THREE.MathUtils.degToRad(LOWEST)), 6)
  })

  test('is nothing under the horizon and all there a little over it', () => {
    expect(risen(-10)).toBe(0)
    expect(risen(-3)).toBe(0)
    expect(risen(0)).toBeGreaterThan(0.3)
    expect(risen(0)).toBeLessThan(0.7)
    expect(risen(3)).toBe(1)
    expect(risen(40)).toBe(1)
  })
})

describe('the land\'s shadow in the air', () => {
  test('a flat sea has none', () => {
    const ceiling = createCeiling(wall(1e6, 0), 0)

    ceiling.cast(toward(10, 180))

    expect(ceiling.heights.every(height => height === 0)).toBe(true)
    expect(ceiling.bytes.every(value => value === 0)).toBe(true)
  })

  test('falls away from the light, as far as the light is low', () => {
    const ceiling = createCeiling(wall(-40, 30), 0)
    const low     = Math.tan(THREE.MathUtils.degToRad(10))

    // The light in the west (-x): the shadow runs east.
    ceiling.cast(toward(10, 180))

    expect(ceiling.at(-40, 0)).toBeGreaterThan(26)
    expect(ceiling.at(20, 0)).toBeCloseTo(30 - 60 * low, 0)
    expect(ceiling.at(100, 0)).toBeCloseTo(30 - 140 * low, 0)

    // Past where it comes down to the sea, and on the lit side, there is none.
    expect(ceiling.at(30 / low + 20, 0)).toBe(0)
    expect(ceiling.at(-100, 0)).toBe(0)
  })

  test('turns with the light', () => {
    const ceiling = createCeiling(wall(0, 30), 0)

    ceiling.cast(toward(15, 0))
    expect(ceiling.at(-60, 10)).toBeGreaterThan(8)
    expect(ceiling.at(60, 10)).toBe(0)

    ceiling.cast(toward(15, 180))
    expect(ceiling.at(60, 10)).toBeGreaterThan(8)
    expect(ceiling.at(-60, 10)).toBe(0)
  })

  test('a light on a slant across the cells throws the same length of shadow', () => {
    const ceiling = createCeiling(wall(0, 30), 0)
    const low     = Math.tan(THREE.MathUtils.degToRad(12))

    // Thirty degrees off the wall's square: a place 50 east of the wall is 50 / cos(30) down the light's way.
    ceiling.cast(toward(12, 150))

    // (Give or take a cell: the wall is as wide as one.)
    expect(Math.abs(ceiling.at(50, 0) - (30 - 50 / Math.cos(Math.PI / 6) * low))).toBeLessThan(1.5)
  })

  test('the island\'s own, at second ten: the house in it, the hero\'s camera and the west beach out of it', () => {
    const ground  = createGround({ seed: WORLD_SEED })
    const ceiling = createCeiling(ground, -1.2)

    ceiling.cast(sunAt(10, new THREE.Vector3()))

    // Over the house the shadow's ceiling is well over the roof; out on the
    // water where `hero` stands, and on the beach the sun is over, there is none.
    expect(ceiling.at(56, 58) - ground.heightAt(56, 58)).toBeGreaterThan(6)
    expect(ceiling.at(84, 104)).toBeLessThan(1)
    expect(ceiling.at(-60, 60) - Math.max(ground.heightAt(-60, 60), -1.2)).toBeLessThan(1)
  })

  test('is the same however often it is cast, at any hour', () => {
    const ground = createGround({ seed: WORLD_SEED })
    const one    = createCeiling(ground, -1.2)
    const two    = createCeiling(ground, -1.2)
    const sun    = new THREE.Vector3()

    for (const time of [ 0, 10, DAY * 0.3, DAY * 0.5, DAY * 0.8 ])
      one.cast(sunAt(time, sun))

    one.cast(sunAt(10, sun))
    two.cast(sunAt(10, sun))

    expect(one.bytes).toEqual(two.bytes)
  })
})

describe('the low clouds, as the light finds them', () => {
  const side = 200
  const lost = cloudShade(bakeCloudShadow([{ x: 100, z: -50, radius: 60 }], side), side, WEATHER_SPAN)

  test('take all of it under a cloud\'s heart and none in the open', () => {
    expect(lost(100, -50)).toBe(1)
    expect(lost(100 + 60, -50)).toBeGreaterThan(0.95)
    expect(lost(-300, 300)).toBe(0)
  })

  test('come round on the far side of the weather\'s square', () => {
    expect(lost(100 + WEATHER_SPAN, -50 - WEATHER_SPAN)).toBe(1)
  })
})

describe('the high cloud\'s bars', () => {
  const veil = createVeil(createSeededRng(7), ALOFT)

  test('are the same from the same seed, and cover some of the sky and not all of it', () => {
    const again = createVeil(createSeededRng(7), ALOFT)

    let covered = 0
    let count   = 0

    for (let x = -3000; x < 3000; x += 37)
      for (let z = -3000; z < 3000; z += 41) {
        const bar = veil.at(x, z)

        expect(bar).toBe(again.at(x, z))
        expect(bar).toBeGreaterThanOrEqual(0)
        expect(bar).toBeLessThanOrEqual(1)

        covered += bar
        count   += 1
      }

    expect(covered / count).toBeGreaterThan(0.12)
    expect(covered / count).toBeLessThan(0.5)
  })

  test('are drawn out along the wind aloft', () => {
    // How far a bar's value changes over a short step, along the wind and across it.
    let along  = 0
    let across = 0

    for (let step = 0; step < 400; step += 1) {
      const x = step * 53 % 2000 - 1000
      const z = step * 97 % 2000 - 1000

      along  += Math.abs(veil.at(x + ALOFT[0] * 60, z + ALOFT[1] * 60) - veil.at(x, z))
      across += Math.abs(veil.at(x - ALOFT[1] * 60, z + ALOFT[0] * 60) - veil.at(x, z))
    }

    expect(across).toBeGreaterThan(along * 1.5)
  })
})

describe('the rays', () => {
  const centre = toward(10, 180)

  test('a clear sky has none', () => {
    const rays = createRays(64, 20)

    rays.lay(() => 0, centre)

    expect(rays.bytes.every(value => value === 0)).toBe(true)
  })

  test('a light behind a cloud has no shafts at all', () => {
    const rays = createRays(64, 20)

    rays.lay(() => 1, centre)

    expect(rays.bytes.every(value => value === 255)).toBe(true)
  })

  test('a cloud beside the light throws a lane out from it on its own bearing, that fades as it goes', () => {
    const rays = createRays(128, 40)

    // Something straight over the light, between ten and sixteen degrees
    // from it: within eight degrees either side of straight up.
    rays.lay((x, y, z) => {
      const out  = THREE.MathUtils.radToDeg(Math.acos(Math.min(x * centre.x + y * centre.y + z * centre.z, 1)))
      const over = y > centre.y && Math.abs(z) < 0.035

      return over && out > 10 && out < 16 ? 1 : 0
    }, centre)

    const up = Math.PI / 2

    // Nothing nearer the light than the cloud; a lane beyond it; fainter further out.
    expect(rays.at(up, 5)).toBe(0)
    expect(rays.at(up, 20)).toBeGreaterThan(0.15)
    expect(rays.at(up, 60)).toBeGreaterThan(0.03)
    expect(rays.at(up, 60)).toBeLessThan(rays.at(up, 20))

    // And none on the other bearings: level either side, and under the light.
    expect(rays.at(0, 30)).toBe(0)
    expect(rays.at(Math.PI, 30)).toBe(0)
    expect(rays.at(-up, 30)).toBe(0)
  })

  test('what stands before the light itself dims every bearing alike, close round it', () => {
    const rays = createRays(64, 40)

    rays.lay((x, y, z) => x * centre.x + y * centre.y + z * centre.z > Math.cos(THREE.MathUtils.degToRad(0.5)) ? 1 : 0, centre)

    const first = rays.at(0, 1)

    expect(first).toBeGreaterThan(0.5)

    for (let round = 0; round < 64; round += 1)
      expect(rays.bytes[round]! / 255).toBeCloseTo(first, 2)

    expect(rays.at(0, CAP - 1)).toBeLessThan(first / 4)
  })
})
