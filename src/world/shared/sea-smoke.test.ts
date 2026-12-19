// src/world/shared/sea-smoke.test.ts
import { describe, expect, test } from 'bun:test'
import { createSeededRng } from 'threejs-scenes/primitives'

import { elevationAt } from './daylight.ts'
import { LAYERS, RIM, WISPS, layOutWisps, smokingAt, spacingOf } from './sea-smoke.ts'


describe('the sea smoke', () => {
  test('is up at second ten, as the low sun goes, for every thumbnail', () => {
    expect(elevationAt(10)).toBeGreaterThan(0)
    expect(smokingAt(10)).toBeGreaterThan(0.9)
  })

  test('lies all night, and is gone by the short noon', () => {
    expect(smokingAt(120)).toBeCloseTo(1, 5)

    const noon = [ 300, 350, 400 ].map(smokingAt)

    expect(Math.max(...noon)).toBe(0)
  })

  test('comes and goes smoothly, never in a step', () => {
    for (let time = 0; time < 494; time += 1)
      expect(Math.abs(smokingAt(time + 1) - smokingAt(time))).toBeLessThan(0.2)
  })

  test('lays out as many wisps as the tier has, each inside its box', () => {
    for (const tier of [ 'mobile', 'desktop', 'highEnd' ] as const) {
      const wisps = layOutWisps(createSeededRng(7).fork('test'), tier)

      expect(wisps.length).toBe(WISPS[tier].reduce((sum, count) => sum + count, 0))

      for (const wisp of wisps) {
        const layer = LAYERS[wisp.layer]!

        expect(wisp.at[0]).toBeGreaterThanOrEqual(0)
        expect(wisp.at[1]).toBeLessThanOrEqual(layer.side)
        expect(wisp.tall).toBeGreaterThanOrEqual(layer.tall[0])
        expect(wisp.wide).toBeLessThanOrEqual(layer.wide[1])
        expect(wisp.phase).toBeLessThan(1)
      }
    }
  })

  test('is the same smoke from the same seed', () => {
    const one = layOutWisps(createSeededRng(7).fork('test'), 'mobile')
    const two = layOutWisps(createSeededRng(7).fork('test'), 'mobile')

    expect(two).toEqual(one)
  })

  test('the tall columns come in before the wisps round the eye have gone', () => {
    const near = LAYERS.find(layer => layer.name === 'near')!
    const far  = LAYERS.find(layer => layer.name === 'far')!

    expect(far.inside[0]).toBeLessThan(near.side * RIM[1] / 2)
    expect(far.inside[1]).toBeLessThan(far.side * RIM[0] / 2)
    expect(far.eye).toBe(false)
  })

  test('a phone keeps fewer wisps in every layer, spaced wider', () => {
    LAYERS.forEach((_layer, index) => {
      expect(WISPS.mobile[index]!).toBeLessThan(WISPS.desktop[index]!)
      expect(spacingOf(index, 'mobile')).toBeGreaterThan(spacingOf(index, 'desktop'))
    })
  })
})
