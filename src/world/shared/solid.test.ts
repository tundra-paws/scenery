// src/world/shared/solid.test.ts
import { describe, expect, test } from 'bun:test'

import { BODY, createSolids } from './solid.ts'
import type { Solids, Stood } from './solid.ts'


/** Walk from a place in a straight line, a pace at a time, and say where it ends. */
function walk (solids: Solids, from: readonly [number, number], heading: readonly [number, number], paces: number, pace = 0.15, feet = 0): Stood {
  const at = { x: from[0], z: from[1] }

  for (let step = 0; step < paces; step += 1)
    solids.keepOut(at.x, at.z, at.x + heading[0] * pace, at.z + heading[1] * pace, feet, at)

  return at
}

describe('what is solid', () => {
  // A wall along x from 0 to 10 with a doorway from 4 to 5.2, a round tower with a door on its west side, and a post.
  const solids = createSolids({
    walls:  [{ ax: 0, az: 0, bx: 4, bz: 0, half: 0.25, top: 3 }, { ax: 5.2, az: 0, bx: 10, bz: 0, half: 0.25, top: 3 }],
    rings:  [{ x: 20, z: 0, radius: 1, half: 0.2, top: 4, gap: { at: Math.PI, half: 0.5 }}],
    posts:  [{ x: 30, z: 0, radius: 0.5, top: 2 }],
    floors: [
      { x: 5, z: 3, along: [ 1, 0 ], halfAlong: 5, halfAcross: 3, height: 1 },
      { x: 40, z: 0, along: [ 0, 1 ], halfAlong: 2, halfAcross: 1, height: 1, dug: true },
    ],
  })

  test('a wall stops whoever walks at it, from either side, at its face', () => {
    expect(walk(solids, [ 2, -3 ], [ 0, 1 ], 60).z).toBeCloseTo(-0.25 - BODY, 9)
    expect(walk(solids, [ 2, 3 ], [ 0, -1 ], 60).z).toBeCloseTo(0.25 + BODY, 9)
  })

  test('nobody gets through it at a run, or by coming at it aslant', () => {
    const long = createSolids({ walls: [{ ax: -100, az: 0, bx: 100, bz: 0, half: 0.22, top: 3 }], rings: [], posts: [], floors: []})

    // A sprint is 26 units a second, sixty steps a second: 0.44 a step at most.
    for (const pace of [ 0.05, 0.15, 0.3, 0.44 ])
      for (const lean of [ -0.9, -0.3, 0, 0.3, 0.9 ]) {
        const far = Math.hypot(lean, 1)

        expect(walk(long, [ 0, -3 ], [ lean / far, 1 / far ], 80, pace).z).toBeCloseTo(-0.22 - BODY, 9)
      }
  })

  test('whoever walks at it aslant slides along its face', () => {
    const at = walk(solids, [ 6, -2 ], [ Math.SQRT1_2, Math.SQRT1_2 ], 30)

    expect(at.z).toBeCloseTo(-0.25 - BODY, 9)
    expect(at.x).toBeGreaterThan(8.5)
  })

  test('a door is a way through, and its jambs are not', () => {
    expect(walk(solids, [ 4.6, -3 ], [ 0, 1 ], 60).z).toBeGreaterThan(5)
    expect(walk(solids, [ 4.05, -3 ], [ 0, 1 ], 60).z).toBeLessThan(0)
    expect(walk(solids, [ 5.15, -3 ], [ 0, 1 ], 60).z).toBeLessThan(0)
  })

  test('whoever comes round the end of a wall is not thrown across it', () => {
    const at = walk(solids, [ -1.5, -0.1 ], [ 1, 0 ], 30)

    expect(at.x).toBeLessThanOrEqual(-BODY + 1e-9)
    expect(at.z).toBeCloseTo(-0.1, 9)
  })

  test('whoever flies over its top is not stopped', () => {
    expect(walk(solids, [ 2, -3 ], [ 0, 1 ], 60, 0.15, 3.5).z).toBeGreaterThan(5)
  })

  test('a round wall is entered by its door and nowhere else', () => {
    const through = walk(solids, [ 17, 0 ], [ 1, 0 ], 20)
    const refused = walk(solids, [ 20, -4 ], [ 0, 1 ], 40)
    const within  = walk(solids, [ 20, 0 ], [ 0, 1 ], 40)

    expect(Math.hypot(through.x - 20, through.z)).toBeLessThan(0.8)
    expect(Math.hypot(refused.x - 20, refused.z)).toBeCloseTo(1 + 0.2 + BODY, 9)
    expect(Math.hypot(within.x - 20, within.z)).toBeCloseTo(1 - 0.2 - BODY, 9)
  })

  test('a post is walked round, not through', () => {
    const at = walk(solids, [ 27, 0.05 ], [ 1, 0 ], 60)

    expect(at.x).toBeGreaterThan(31)
    expect(Math.abs(at.z)).toBeGreaterThan(0.5)
  })

  test('a floor is stood on where it is laid: over the land unless the land was dug for it', () => {
    expect(solids.floorAt(5, 3, 0.2)).toBe(1)
    expect(solids.floorAt(5, 3, 1.6)).toBe(1.6)
    expect(solids.floorAt(5, 6.5, 0.2)).toBeUndefined()
    expect(solids.floorAt(40.5, 1.5, 3)).toBe(1)
    expect(solids.floorAt(41.5, 0, 3)).toBeUndefined()
  })

  test('nothing it answers is ever not a number', () => {
    const at = { x: 0, z: 0 }

    for (const [ x, z ] of [[ 20, 0 ], [ 30, 0 ], [ 0, 0 ], [ 4, 0 ], [ 10, 0 ]] as const) {
      solids.keepOut(x, z, x, z, 0, at)
      expect(Number.isFinite(at.x) && Number.isFinite(at.z)).toBe(true)
    }
  })
})
