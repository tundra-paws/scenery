// src/world/shared/wreck.test.ts
import { describe, expect, test } from 'bun:test'
import { getQualitySettings } from 'threejs-scenes/core'

import { EYE } from '../../rig/step.ts'
import { VIEWS, resolveView } from '../views.ts'
import { WORLD_SEED, createWorld } from '../world.ts'
import { LIP } from './strand.ts'
import { createWreck } from './wreck.ts'


describe('the wreck', () => {
  const world                   = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('desktop') })
  const { ground, pier, wreck } = world

  test('lies on the strand: her keel between high water and the lip, her stem over the flood', () => {
    for (const [ x, , z ] of wreck.keel) {
      expect(ground.heightAt(x, z)).toBeLessThan(ground.waterLevel)
      expect(ground.heightAt(x, z)).toBeGreaterThan(ground.waterLevel - LIP - 1.2)
    }

    expect(ground.heightAt(wreck.x, wreck.z)).toBeLessThan(ground.waterLevel)
    expect(ground.heightAt(wreck.x, wreck.z)).toBeGreaterThan(ground.waterLevel - LIP)
    expect(wreck.stem.at(-1)![1]).toBeGreaterThan(ground.waterLevel + 1)
  })

  test('is laid out the same every time', () => {
    expect(createWreck(ground, WORLD_SEED)).toEqual(expect.objectContaining({ frames: wreck.frames, strakes: wreck.strakes, mast: wreck.mast }))
  })

  const every = [ ...wreck.frames.flatMap(frame => [ ...frame.high, ...frame.low ]), ...wreck.stem, ...wreck.stern, ...wreck.mast, ...wreck.yard ]

  test('is clear of the pier, the small boat in its lee, and the way to it', () => {
    for (const [ x, , z ] of every) {
      expect(pier.distanceTo(x, z)).toBeGreaterThan(0.6)
      expect(Math.hypot(x - pier.tender.x, z - pier.tender.z)).toBeGreaterThan(2)
    }
  })

  test('stands in front of no camera', () => {
    for (const view of VIEWS) {
      const [ cx, cy, cz ] = resolveView(view, ground).position

      for (const [ x, y, z ] of every)
        expect(Math.hypot(x - cx, y - cy, z - cz)).toBeGreaterThan(EYE + 1)
    }
  })
})
