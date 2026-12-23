// src/world/shared/snowpack.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { createDaylight } from './daylight.ts'
import { HOURS, PALETTE } from './palette.ts'
import { DEPTH, bounced } from './snowpack.ts'

/** How bright a colour in linear light is to the eye. */
function bright (colour: THREE.Color): number {
  return 0.2126 * colour.r + 0.7152 * colour.g + 0.0722 * colour.b
}

describe('the light a white island gives back', () => {
  const white = new THREE.Color(PALETTE.foam)
  const day   = createDaylight()

  /** The land's share of the fill at `time`, with so much of a fall on the high ground and on the low. */
  const groundAt = (time: number, lying: number, low: number): THREE.Color => {
    day.turn(time)

    return bounced(day.fill.ground.clone(), white, { sky: day.fill.sky, colour: day.light.colour, intensity: day.light.intensity, fill: day.fill.intensity, height: day.light.direction.y }, lying, low)
  }

  test('with no snow the land gives back what it always did', () => {
    for (const time of [ 10, 150, 330 ]) {
      day.turn(time)

      expect(groundAt(time, 0, 0).equals(day.fill.ground)).toBe(true)
    }
  })

  test('under a whole fall every wall is lit from below: the ground gives back more than twice the bare earth\'s light, at every hour', () => {
    for (let time = 0; time < 494; time += 13) {
      day.turn(time)

      const bare = bright(day.fill.ground)

      expect(bright(groundAt(time, 1, 1))).toBeGreaterThan(bare * 2)
    }
  })

  test('and never more than the sky and the sun put on it: snow is white, not a lamp', () => {
    for (let time = 0; time < 494; time += 13) {
      day.turn(time)

      const fallen = (day.fill.sky.r + day.fill.sky.g + day.fill.sky.b) / 3 +
        day.light.intensity * Math.max(day.light.direction.y, 0) / day.fill.intensity

      expect(bright(groundAt(time, 1, 1))).toBeLessThan(fallen)
    }
  })

  test('it is the sky\'s colour, not the earth\'s: bluer than it is red in the gold hour, where the bare ground is brown', () => {
    const bare = new THREE.Color(HOURS.gold.ground)
    const lit  = groundAt(10, 1, 1)

    expect(bare.r).toBeGreaterThan(bare.b)
    expect(lit.b).toBeGreaterThan(lit.r * 0.95)
  })

  test('the high ground alone, white after the thaw, gives back a little; the low ground is most of the island', () => {
    const none = bright(groundAt(330, 0, 0))
    const high = bright(groundAt(330, 1, 0))
    const all  = bright(groundAt(330, 1, 1))

    expect(high).toBeGreaterThan(none)
    expect(high - none).toBeLessThan((all - none) * 0.4)
  })

  test('a fall is a hand or two deep: a step the light can find at its hem, and no wall', () => {
    expect(DEPTH).toBeGreaterThan(0.08)
    expect(DEPTH).toBeLessThan(0.3)
  })
})
