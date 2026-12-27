// src/world/shared/cirrus.test.ts
import { describe, expect, test } from 'bun:test'

import { fieldToward } from './cirrus.ts'
import { ALOFT } from './wind.ts'

/** A unit direction so many degrees up, toward a bearing in degrees from +x toward +z. */
function toward (elevation: number, bearing: number): [number, number, number] {
  const up    = elevation * Math.PI / 180
  const round = bearing * Math.PI / 180

  return [ Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round) ]
}

describe('the high cloud\'s fields, as the light finds them', () => {
  test('are the same every time, and lie over some of the sky and not all of it', () => {
    let covered = 0
    let count   = 0

    for (let elevation = 20; elevation < 85; elevation += 4)
      for (let bearing = 0; bearing < 360; bearing += 5) {
        const field = fieldToward(...toward(elevation, bearing), 0, 0)

        expect(field).toBe(fieldToward(...toward(elevation, bearing), 0, 0))
        expect(field).toBeGreaterThanOrEqual(0)
        expect(field).toBeLessThanOrEqual(1)

        covered += field
        count   += 1
      }

    expect(covered / count).toBeGreaterThan(0.08)
    expect(covered / count).toBeLessThan(0.6)
  })

  test('are drawn out along the wind aloft, and carried by it', () => {
    // On the layer straight up, a step of the wind moves the field the
    // same way; and the field changes less along the wind than across it.
    let along  = 0
    let across = 0
    let moved  = 0

    for (let step = 0; step < 400; step += 1) {
      const [ x, y, z ] = toward(40 + step % 40, step * 37 % 360)
      const here        = fieldToward(x, y, z, 0, 0)

      along  += Math.abs(fieldToward(x, y, z, ALOFT[0] * 150, ALOFT[1] * 150) - here)
      across += Math.abs(fieldToward(x, y, z, -ALOFT[1] * 150, ALOFT[0] * 150) - here)
      moved  += Math.abs(fieldToward(x, y, z, 1e5, 0) - here)
    }

    expect(across).toBeGreaterThan(along * 1.5)
    expect(moved).toBeGreaterThan(0)
  })

  test('are none at the horizon', () => {
    for (let bearing = 0; bearing < 360; bearing += 10)
      expect(fieldToward(...toward(1, bearing), 0, 0)).toBe(0)
  })
})
