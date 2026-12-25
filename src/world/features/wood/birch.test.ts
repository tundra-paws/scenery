// src/world/features/wood/birch.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'
import { createSeededRng } from 'threejs-scenes/primitives'

import { SPRAY_WIDE, sprayKey } from '../../shared/foliage.ts'
import type { Tree } from '../../shared/wood.ts'
import { createWind } from '../../shared/wind.ts'
import { growBirch } from './birch.ts'
import { createTimber } from './timber.ts'


/** One corner of a card, as the test reads it back. */
interface Corner {
  at:     THREE.Vector3
  facing: THREE.Vector3
  across: number
  along:  number
  key:    number
  leaf:   number
  toss:   number
}

describe('a birch', () => {
  const lee        = createWind().direction
  const tree: Tree = { x: 12, z: -7, foot: 4, height: 10, lean: 0.14 }

  const grown = (tier: QualityTier, seed = 9): THREE.BufferGeometry => {
    const timber = createTimber()

    growBirch(timber, tree, { tier, lee, rng: createSeededRng(seed).fork('grow') })

    return timber.build()
  }

  /** Every corner of every card of a grown tree, six a card. */
  const cards = (geometry: THREE.BufferGeometry): Corner[] => {
    const position = geometry.getAttribute('position')
    const normal   = geometry.getAttribute('normal')
    const card     = geometry.getAttribute('card')
    const sway     = geometry.getAttribute('sway')
    const corners  = [] as Corner[]

    for (let index = 0; index < card.count; index += 1)
      if (card.getW(index) > 0)
        corners.push({
          at:     new THREE.Vector3().fromBufferAttribute(position, index),
          facing: new THREE.Vector3().fromBufferAttribute(normal, index),
          across: card.getX(index),
          along:  card.getY(index),
          key:    card.getZ(index),
          leaf:   card.getW(index),
          toss:   sway.getW(index),
        })

    return corners
  }

  test('is the same tree from the same stream, and another from another', () => {
    expect(grown('desktop').getAttribute('position').array).toEqual(grown('desktop').getAttribute('position').array)
    expect(grown('desktop', 10).getAttribute('position').array).not.toEqual(grown('desktop').getAttribute('position').array)
  })

  test('costs a phone less than half what it costs a desktop, and neither much', () => {
    const phone   = grown('mobile').getAttribute('position').count / 3
    const desktop = grown('desktop').getAttribute('position').count / 3

    expect(desktop).toBeLessThan(360)
    expect(phone).toBeLessThan(140)
    expect(phone).toBeLessThan(desktop / 2)
  })

  test('hangs its leaves in sprays: whole cards, each with its own key, some leaf on all of them', () => {
    for (const tier of [ 'mobile', 'desktop' ] as const) {
      const corners = cards(grown(tier))

      expect(corners.length % 6).toBe(0)
      expect(corners.length / 6).toBeGreaterThan(tier === 'mobile' ? 24 : 55)

      for (let first = 0; first < corners.length; first += 6) {
        const card = corners.slice(first, first + 6)

        expect(new Set(card.map(corner => corner.key)).size).toBe(1)
        expect(new Set(card.map(corner => corner.leaf)).size).toBe(1)
        expect(card.map(corner => corner.across).sort()).toEqual([ -1, -1, -1, 1, 1, 1 ])
        expect(card.map(corner => corner.along).sort()).toEqual([ 0, 0, 0, 1, 1, 1 ])
        expect(card[0]!.key).toBeGreaterThanOrEqual(1)
        expect(card[0]!.leaf).toBeGreaterThan(0.25)
        expect(card[0]!.leaf).toBeLessThanOrEqual(1)
        expect(card[0]!.toss).toBeGreaterThan(0)
      }
    }
  })

  test('a spray is as wide as the foliage says, and hangs: its tip is lower than the wood it hangs from, most times', () => {
    const corners = cards(grown('desktop'))
    let hanging   = 0

    for (let first = 0; first < corners.length; first += 6) {
      const [ left, right, tip ] = corners.slice(first, first + 3) as [Corner, Corner, Corner]
      const root                 = left.at.clone().lerp(right.at, 0.5)
      const end                  = tip.at.clone().addScaledVector(right.at.clone().sub(left.at), -0.5)

      expect(left.at.distanceTo(right.at) / 2 / root.distanceTo(end)).toBeCloseTo(SPRAY_WIDE, 4)

      if (end.y < root.y)
        hanging += 1
    }

    expect(hanging).toBeGreaterThan(corners.length / 6 * 0.75)
  })

  test('keeps its crown about its trunk, over the ground, and under its own height', () => {
    for (const corner of cards(grown('desktop'))) {
      expect(Math.hypot(corner.at.x - tree.x, corner.at.z - tree.z)).toBeLessThan(tree.height * 0.75)
      expect(corner.at.y).toBeGreaterThan(tree.foot + tree.height * 0.15)
      expect(corner.at.y).toBeLessThan(tree.foot + tree.height * 1.08)
    }
  })

  test('lights a spray as its crown, turned to the sky: every card faces out and up, none down', () => {
    for (const corner of cards(grown('desktop'))) {
      expect(corner.facing.length()).toBeCloseTo(1, 5)
      expect(corner.facing.y).toBeGreaterThan(0.25)
    }
  })

  test('has round wood: every normal a unit, and the trunk\'s square to it', () => {
    const geometry = grown('desktop')
    const normal   = geometry.getAttribute('normal')
    const facing   = new THREE.Vector3()

    for (let index = 0; index < normal.count; index += 1)
      expect(facing.fromBufferAttribute(normal, index).length()).toBeCloseTo(1, 5)

    // The trunk is written first: its first corners look out across the ground, not up it.
    for (let index = 0; index < 30; index += 1)
      expect(Math.abs(facing.fromBufferAttribute(normal, index).y)).toBeLessThan(0.35)
  })
})

describe('a spray\'s key', () => {
  test('carries the spray\'s number and how level it lies, apart', () => {
    for (const [ index, level ] of [[ 0, 0 ], [ 3, 0.4 ], [ 996, 0.99 ], [ 5000, 2 ], [ 12, -1 ]] as const) {
      const key = sprayKey(index, level)

      expect(Math.floor(key)).toBe(1 + index % 997)
      expect(key - Math.floor(key)).toBeCloseTo(Math.min(Math.max(level, 0), 0.99), 5)
    }
  })
})
