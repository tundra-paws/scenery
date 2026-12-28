// src/world/shared/lamplight.test.ts
import { describe, expect, test } from 'bun:test'
import { getQualitySettings } from 'threejs-scenes/core'

import { WORLD_SEED, createWorld } from '../world.ts'
import { POOL, paintLamplight } from './lamplight.ts'


describe('the picture of which lanterns are near', () => {
  const { lights }                        = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('desktop') }).lanterns
  const { texture, frame, columns, rows } = paintLamplight(lights)
  const { data, width, height }           = texture.image as { data: Float32Array, width: number, height: number }

  /** Where the picture says a lantern's wick is, counted from one. */
  const wick = (which: number): number[] => [ ...data.subarray((rows * width + which) * 4, (rows * width + which) * 4 + 3) ]

  /** The lanterns a place is told of. */
  const named = (x: number, z: number): number[] => {
    const column = Math.floor((x - frame.x) * frame.z * width)
    const row    = Math.floor((z - frame.y) * frame.w * height)

    return [ ...data.subarray((row * width + column) * 4, (row * width + column) * 4 + 4) ]
  }

  test('names every lantern first where it stands, pier and all', () => {
    for (const light of lights)
      expect(named(light.x, light.z)[0]).toBe(light.order + 1)
  })

  test('has a wick for each, in the order they are lit, and nowhere for none', () => {
    expect(width).toBe(columns)
    expect(height).toBe(rows + 1)
    expect(columns).toBeGreaterThan(lights.length)
    expect(wick(0)[1]).toBeLessThan(-1000)

    for (const light of lights) {
      expect(wick(light.order + 1)[0]).toBeCloseTo(light.x, 3)
      expect(wick(light.order + 1)[2]).toBeCloseTo(light.z, 3)
      expect(wick(light.order + 1)[1]).toBeGreaterThan(light.foot)
    }
  })

  test('names none past a pool, nor on its own edge', () => {
    for (let column = 0; column < width; column += 1)
      for (const row of [ 0, rows - 1 ])
        expect(data[(row * width + column) * 4]).toBe(0)

    for (let row = 0; row < rows; row += 1)
      for (const column of [ 0, width - 1 ])
        expect(data[(row * width + column) * 4]).toBe(0)

    const far = lights[0]!

    expect(named(far.x, far.z).every(which => which === 0 || Math.hypot(lights[which - 1]!.x - far.x, lights[which - 1]!.z - far.z) <= POOL + 1)).toBe(true)
  })

  test('is small', () => {
    expect(data.byteLength).toBeLessThan(1_000_000)
  })
})
