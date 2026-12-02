// src/world/shared/waders.test.ts
import { describe, expect, test } from 'bun:test'

import { VIEWS } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { DAY } from './daylight.ts'
import { createBurn } from './burn.ts'
import { createGround } from './ground.ts'
import { createInfield } from './infield.ts'
import { createPath } from './path.ts'
import { createPier } from './pier.ts'
import { createTide } from './tide.ts'
import { createWaders } from './waders.ts'
import type { Stance } from './waders.ts'
import { createShelter } from './shelter.ts'
import { createWind } from './wind.ts'
import { createYair } from './yair.ts'


const ground = createGround({ seed: WORLD_SEED })
const path   = createPath(ground)
const wind   = createWind()
const pier   = createPier(ground, path, wind)
const tide   = createTide(ground.waterLevel)
const yair   = createYair(ground, createBurn(ground, path, [ createInfield(createShelter(ground, path)).fold ]))
const waders = createWaders(ground, path, { pier, yair }, wind.direction, WORLD_SEED, 'desktop')

function blank (): Stance {
  return { x: 0, y: 0, z: 0, yaw: 0, peck: 0 }
}

describe('the waders', () => {
  test('are the same birds from the same seed, fewer on a phone, and on both sides of the pier', () => {
    const again = createWaders(ground, path, { pier, yair }, wind.direction, WORLD_SEED, 'desktop')
    const phone = createWaders(ground, path, { pier, yair }, wind.direction, WORLD_SEED, 'mobile')
    const sides = waders.birds.map(bird => {
      const { x, z } = waders.at(bird, 10, tide.at(10), blank())

      return Math.sign((x - pier.jetty.root.x) * pier.lee[0] + (z - pier.jetty.root.z) * pier.lee[1])
    })

    expect(again.birds).toEqual(waders.birds)
    expect(waders.birds.length).toBeGreaterThan(30)
    expect(phone.birds.length).toBeGreaterThan(12)
    expect(phone.birds.length).toBeLessThan(waders.birds.length)
    expect(sides.filter(side => side > 0).length).toBeGreaterThan(3)
    expect(sides.filter(side => side < 0).length).toBeGreaterThan(12)
  })

  test('stand on the strand the ebb has bared at second ten, out on the flat, with their feet on it', () => {
    const held = blank()

    for (const bird of waders.birds) {
      waders.at(bird, 10, tide.low, held)

      const land = ground.heightAt(held.x, held.z)

      // Below the last tide's mark and above the sea, or in it to the knee, standing on the land that is there.
      expect(land).toBeLessThan(tide.high - 0.4)
      expect(held.y).toBeGreaterThan(tide.low - 0.08)
      expect(Math.abs(held.y - Math.max(land, tide.low - 0.07))).toBeLessThan(0.12)
    }
  })

  test('go down the strand after the tide and come back up before it, never at more than a run', () => {
    const held   = blank()
    const last   = waders.birds.map(() => ({ x: 0, z: 0 }))
    const depths = { low: 0, high: 0 }

    for (let frame = 0; frame < DAY * 60; frame += 1) {
      const time  = frame / 60
      const level = tide.at(time)

      waders.birds.forEach((bird, index) => {
        waders.at(bird, time, level, held)

        if (frame > 0)
          expect(Math.hypot(held.x - last[index]!.x, held.z - last[index]!.z) * 60).toBeLessThan(1.2)

        // Never out of its depth, whatever the tide.
        expect(held.y).toBeGreaterThan(level - 0.08)

        last[index]!.x = held.x
        last[index]!.z = held.z
      })
    }

    // Farther down the land at low water than at high.
    for (const bird of waders.birds) {
      depths.low  += waders.at(bird, 10, tide.low, held).y
      depths.high += waders.at(bird, 10 + DAY / 4, tide.high, held).y
    }

    expect(depths.high / waders.birds.length - depths.low / waders.birds.length).toBeGreaterThan(0.8)
  })

  test('feed while the strand is bare and roost, bills up, when the sea has it', () => {
    const held = blank()
    let pecked = 0

    for (let time = 0; time < 30; time += 0.1)
      for (const bird of waders.birds) {
        pecked = Math.max(pecked, waders.at(bird, time, tide.low, held).peck)

        expect(waders.at(bird, time, tide.high, held).peck).toBe(0)
      }

    expect(pecked).toBeGreaterThan(0.9)
  })

  test('keep off the pier, off the way in, and out from under every camera', () => {
    const held              = blank()
    const { x, z, seaward } = path.landing

    for (let time = 0; time < DAY; time += 0.5)
      for (const bird of waders.birds) {
        waders.at(bird, time, tide.at(time), held)

        // A stride off the stones, and off a pole of the nets, which the roost is under.
        expect(pier.distanceTo(held.x, held.z)).toBeGreaterThan(1.2)
        expect(Math.abs((held.x - x) * seaward[1] - (held.z - z) * seaward[0])).toBeGreaterThan(1.8)

        for (const view of VIEWS) {
          const eye = Math.max(ground.heightAt(view.at[0], view.at[1]), ground.waterLevel) + view.height

          expect(Math.hypot(held.x - view.at[0], held.y + 0.5 - eye, held.z - view.at[1])).toBeGreaterThan(1.5)
        }
      }
  })
})
