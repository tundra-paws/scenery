// src/world/shared/clump.test.ts
import { describe, expect, test } from 'bun:test'

import { ROUND, createClumpGeometry, fanStrip } from './clump.ts'
import type { Strip } from './clump.ts'
import { FOOT, HABIT, HALF } from './plume.ts'

/** A frond as the bracken lays it: a point at the ground, its full width at the knee, a point at its tip. */
const FROND: Strip = { bearing: 0.7, half: 0.3, stations: [[ 0.05, -0.05, 0, 0 ], [ 0.3, 0.46, 0.4, 1.1 ], [ 1, 0.1, 1.04, 0 ]]}

function cardsOf (strips: readonly Strip[], habit: number): number[][] {
  const card = createClumpGeometry(strips, habit).getAttribute('card')

  return Array.from({ length: card.count }, (_, index) => [ card.getX(index), card.getY(index), card.getZ(index), card.getW(index) ])
}

describe('a clump of low growth', () => {
  test('a fan is one triangle a card, its point under the ground', () => {
    const strips   = Array.from({ length: 5 }, (_, card) => fanStrip(card * ROUND, 0.4, { long: 0.62, lean: 0.4, foot: FOOT[HABIT.heather] }))
    const geometry = createClumpGeometry(strips, HABIT.heather)
    const position = geometry.getAttribute('position')

    expect(position.count).toBe(5 * 3)

    for (let corner = 0; corner < position.count; corner += 3)
      expect(position.getY(corner)).toBeLessThan(0)
  })

  test('a fan is as wide as its plant where it leaves the ground, and wider than it at the top', () => {
    for (const habit of [ HABIT.grass, HABIT.heather ]) {
      const [ point, , top ] = cardsOf([ fanStrip(0, 1, { long: 1, lean: 0, foot: FOOT[habit] }) ], habit)
      const wideAtGround     = Math.abs(top![0]!) * (0 - point![1]!) / (top![1]! - point![1]!)

      expect(point![0]).toBeCloseTo(0, 9)
      expect(wideAtGround).toBeGreaterThan(FOOT[habit] * 0.9)
      expect(Math.abs(top![0]!)).toBeGreaterThan(1)
      expect(top![1]).toBeGreaterThan(1)
    }
  })

  test('a station of no width leaves one triangle of its span, and the card says where it is', () => {
    const cards = cardsOf([ FROND ], HABIT.bracken)

    expect(cards).toHaveLength(6)
    expect(cards.every(card => card[3] === HABIT.bracken && card[2] === 1)).toBe(true)
    expect(Math.max(...cards.map(card => Math.abs(card[0]!)))).toBeCloseTo(1.1, 6)
    expect(Math.min(...cards.map(card => card[1]!))).toBe(0)
    expect(Math.max(...cards.map(card => card[1]!))).toBeCloseTo(1.04, 6)
  })

  test('every card of a clump has its own number, and its light is mostly the sky\'s', () => {
    const strips   = Array.from({ length: 4 }, (_, card) => fanStrip(card * ROUND, 0.36, { long: 0.8, lean: 0.3, foot: FOOT[HABIT.grass] }))
    const geometry = createClumpGeometry(strips, HABIT.grass)
    const normal   = geometry.getAttribute('normal')
    const keys     = new Set(cardsOf(strips, HABIT.grass).map(card => card[2]))

    expect(keys.size).toBe(4)

    for (let corner = 0; corner < normal.count; corner += 1) {
      expect(normal.getY(corner)).toBeGreaterThan(0.7)
      expect(Math.hypot(normal.getX(corner), normal.getY(corner), normal.getZ(corner))).toBeCloseTo(1, 6)
    }
  })

  test('a card is cut to its habit: half its width is a part of its length', () => {
    expect(HALF).toHaveLength(Object.keys(HABIT).length)
    expect(FOOT).toHaveLength(Object.keys(HABIT).length)

    for (const half of HALF) {
      expect(half).toBeGreaterThan(0.2)
      expect(half).toBeLessThan(0.7)
    }
  })
})
