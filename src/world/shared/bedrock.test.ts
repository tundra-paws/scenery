// src/world/shared/bedrock.test.ts
import { describe, expect, test } from 'bun:test'
import { createSeededRng } from 'threejs-scenes/primitives'

import { cutRock, layJoints } from './bedrock.ts'
import type { Quarry } from './bedrock.ts'

/** A triangle's three corners, each three numbers. */
type Triangle = [number[], number[], number[]]

/** A cut's triangles, taken apart. */
function trianglesOf (flat: Float32Array): Triangle[] {
  const list = [] as Triangle[]

  for (let at = 0; at < flat.length; at += 9)
    list.push([ 0, 3, 6 ].map(corner => Array.from(flat.subarray(at + corner, at + corner + 3))) as Triangle)

  return list
}

/** How many triangles meet at each edge of a cut: two everywhere, if it is closed. */
function edgesOf (triangles: readonly Triangle[]): number[] {
  const edges = new Map<string, number>()
  // To a tenth of a millimetre, and a nothing that came out negative is nothing.
  const key   = (point: number[]): string => point.map(value => (Math.round(value * 1e4) / 1e4 + 0).toFixed(4)).join(',')

  for (const triangle of triangles)
    for (let corner = 0; corner < 3; corner += 1) {
      const edge = [ key(triangle[corner]!), key(triangle[(corner + 1) % 3]!) ].sort().join('|')

      edges.set(edge, (edges.get(edge) ?? 0) + 1)
    }

  return [ ...edges.values() ]
}

/** Which way a triangle looks, not normalised. */
function facing ([ a, b, c ]: Triangle): number[] {
  const ab = [ b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]! ]
  const ac = [ c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]! ]

  return [ ab[1]! * ac[2]! - ab[2]! * ac[1]!, ab[2]! * ac[0]! - ab[0]! * ac[2]!, ab[0]! * ac[1]! - ab[1]! * ac[0]! ]
}

/** A lattice of unit blocks, `nx` by `ny` by `nz`, knocked about. */
function lattice (nx: number, ny: number, nz: number, more: Partial<Quarry> = {}): Quarry {
  const lines = (count: number): number[] => Array.from({ length: count + 1 }, (_, index) => index)

  return { xs: lines(nx), ys: lines(ny), zs: lines(nz), solid: () => true, knocked: { x: 0.2, y: 0.1, z: 0.2 }, seed: 7, ...more }
}


describe('the living rock\'s cutter', () => {
  test('cuts one block as six faces, closed, each looking out of it', () => {
    const triangles = trianglesOf(cutRock(lattice(1, 1, 1)).triangles)

    expect(triangles.length).toBe(12)
    expect(edgesOf(triangles).every(count => count === 2)).toBe(true)

    for (const triangle of triangles) {
      const out    = facing(triangle)
      const middle = [ 0, 1, 2 ].map(axis => (triangle[0][axis]! + triangle[1][axis]! + triangle[2][axis]!) / 3 - 0.5)

      expect(out[0]! * middle[0]! + out[1]! * middle[1]! + out[2]! * middle[2]!).toBeGreaterThan(0)
    }
  })

  test('draws no face between two blocks, and stays closed however it is hollowed', () => {
    expect(cutRock(lattice(2, 1, 1)).triangles.length / 9).toBe(20)

    // A stair, a hole through it and an overhang.
    const stepped = cutRock(lattice(5, 5, 4, { solid: (i, j, k) => j <= i && !(i === 3 && j === 1) && !(k === 2 && j === 0 && i > 1) }))
    const again   = cutRock(lattice(5, 5, 4, { solid: (i, j, k) => j <= i && !(i === 3 && j === 1) && !(k === 2 && j === 0 && i > 1) }))

    expect(edgesOf(trianglesOf(stepped.triangles)).every(count => count % 2 === 0)).toBe(true)
    expect(again.triangles).toEqual(stepped.triangles)
    expect(stepped.rock(4, 4, 0)).toBe(true)
    expect(stepped.rock(0, 1, 0)).toBe(false)
    expect(stepped.rock(-1, 0, 0)).toBe(false)
  })

  test('knocks no corner far enough to turn a block inside out', () => {
    const cut = cutRock(lattice(4, 4, 4, { knocked: { x: 9, y: 9, z: 9 }}))

    for (let i = 0; i < 4; i += 1)
      for (let j = 0; j < 4; j += 1)
        for (let k = 0; k < 4; k += 1) {
          expect(cut.corner(i + 1, j, k)[0] - cut.corner(i, j, k)[0]).toBeGreaterThan(0.3)
          expect(cut.corner(i, j + 1, k)[1] - cut.corner(i, j, k)[1]).toBeGreaterThan(0.3)
          expect(cut.corner(i, j, k + 1)[2] - cut.corner(i, j, k)[2]).toBeGreaterThan(0.3)
        }
  })

  test('leaves out what is under a footed rock and on top of a capped one', () => {
    const whole  = cutRock(lattice(3, 2, 3)).triangles.length / 9
    const footed = trianglesOf(cutRock(lattice(3, 2, 3, { footed: true })).triangles)
    const capped = trianglesOf(cutRock(lattice(3, 2, 3, { capped: true })).triangles)

    expect(footed.length).toBe(whole - 18)
    expect(capped.length).toBe(whole - 18)
    expect(footed.some(triangle => facing(triangle)[1]! < -0.5)).toBe(false)
    expect(capped.some(triangle => facing(triangle)[1]! > 0.5)).toBe(false)
  })

  test('closes a lattice laid out round a pillar on itself', () => {
    const round = 7
    const ring  = cutRock({
      xs:      [ 1, 2 ],
      ys:      [ 0, 1, 2 ],
      zs:      Array.from({ length: round + 1 }, (_, index) => index / round * Math.PI * 2),
      knocked: { x: 0.1, y: 0.1, z: 0.05 },
      closed:  true,
      seed:    3,
      solid:   () => true,
      place:   (out, height, angle) => [ Math.cos(angle) * out, height, Math.sin(angle) * out ],
    })
    const triangles = trianglesOf(ring.triangles)

    // Its inside, its outside, its top and its underside: no face at the seam.
    expect(triangles.length).toBe(round * 2 * 2 + round * 2 * 2 + round * 2 * 2)
    expect(edgesOf(triangles).every(count => count === 2)).toBe(true)
    expect(ring.rock(0, 0, round)).toBe(true)

    // Every face of its outside looks away from the middle.
    for (const triangle of triangles) {
      const out = facing(triangle)
      const far = Math.hypot(triangle[0][0]!, triangle[0][2]!) > 1.5 && Math.hypot(triangle[1][0]!, triangle[1][2]!) > 1.5 && Math.hypot(triangle[2][0]!, triangle[2][2]!) > 1.5

      if (far && Math.abs(out[1]!) < 0.2)
        expect(out[0]! * triangle[0][0]! + out[2]! * triangle[0][2]!).toBeGreaterThan(0)
    }
  })

  test('lays joints in order, end to end, no two the same distance apart', () => {
    const joints = layJoints(createSeededRng(5).fork('joints'), -4, 9, [ 0.7, 1.5 ])
    const gaps   = joints.slice(1).map((joint, index) => joint - joints[index]!)

    expect(joints[0]).toBe(-4)
    expect(joints.at(-1)).toBe(9)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.35)
    expect(Math.max(...gaps)).toBeLessThanOrEqual(1.85)
    expect(new Set(gaps.map(gap => gap.toFixed(3))).size).toBeGreaterThan(gaps.length / 2)
    expect(layJoints(createSeededRng(5).fork('joints'), -4, 9, [ 0.7, 1.5 ])).toEqual(joints)
  })
})
