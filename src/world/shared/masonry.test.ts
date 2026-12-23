// src/world/shared/masonry.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { createSeededRng } from 'threejs-scenes/primitives'

import { jointsOf, runAround, runCourse } from './masonry.ts'
import type { Mason } from './masonry.ts'
import { BLOCK, SQUAT, createBlockGeometry, createStoneGeometry } from './stone.ts'

/** A mason with room for `room` stones, on level ground well under the wall. */
function masonOf (room: number, seed: number): Mason {
  const mesh = new THREE.InstancedMesh(createBlockGeometry(seed), new THREE.MeshBasicMaterial(), room)

  return { mesh, laid: 0, lay: createSeededRng(seed), course: 0.45, ground: () => -10 }
}

describe('a walling stone', () => {
  const block = createBlockGeometry(4711)

  test('is twelve triangles: fewer than the roughest boulder\'s twenty', () => {
    expect(block.index!.count / 3).toBe(12)
    expect(createStoneGeometry(4711, 0).getAttribute('position').count / 3).toBe(20)
  })

  test('is its measure, with no corner knocked further out of square than its arris is wide', () => {
    const position = block.getAttribute('position')

    for (let index = 0; index < position.count; index += 1) {
      expect(Math.abs(Math.abs(position.getX(index)) - BLOCK.x)).toBeLessThan(0.12)
      expect(Math.abs(Math.abs(position.getY(index)) - BLOCK.y)).toBeLessThan(0.12)
      expect(Math.abs(Math.abs(position.getZ(index)) - BLOCK.z)).toBeLessThan(0.12)
    }
  })

  test('is closed: the faces that meet at a corner moved it to one place', () => {
    const position = block.getAttribute('position')
    const corners  = new Set<string>()

    for (let index = 0; index < position.count; index += 1)
      corners.add([ position.getX(index), position.getY(index), position.getZ(index) ].map(value => value.toFixed(5)).join(' '))

    expect(position.count).toBe(24)
    expect(corners.size).toBe(8)
  })

  test('is the same stone from the same seed, and another from another', () => {
    const again = createBlockGeometry(4711).getAttribute('position').array
    const other = createBlockGeometry(4712).getAttribute('position').array

    expect([ ...again ]).toEqual([ ...block.getAttribute('position').array ])
    expect([ ...other ]).not.toEqual([ ...again ])
  })

  test('lies inside where a boulder bulged, and reaches into the course over it', () => {
    // A mason sets a stone's middle 0.55 of a course up, at a scale of a
    // course over 1.05: its top must pass the next course's foot, and no
    // daylight shows through a bed joint.
    expect(0.55 + BLOCK.y / 1.05).toBeGreaterThan(1.05)
    expect(0.55 - BLOCK.y / 1.05).toBeLessThan(0.05)
    expect(BLOCK.y).toBeLessThan(SQUAT)
    expect(BLOCK.x).toBeLessThanOrEqual(1)
    expect(BLOCK.z).toBeLessThan(1)
  })
})

describe('a course of a wall', () => {
  test('has its joints in order from one end to the other, no two stones a length', () => {
    for (const count of [ 1, 2, 5, 9, 16 ])
      for (const base of [ -0.9, 0, 0.45, 1.35 ]) {
        const joints = jointsOf(count, base)
        const spans  = joints.slice(1).map((joint, index) => joint - joints[index]!)

        expect(joints).toHaveLength(count + 1)
        expect(joints[0]).toBe(0)
        expect(joints.at(-1)).toBe(1)

        for (const span of spans) {
          expect(span).toBeGreaterThan(0.35 / count)
          expect(span).toBeLessThan(1.65 / count)
        }

        if (count >= 5)
          expect(Math.max(...spans) - Math.min(...spans)).toBeGreaterThan(0.1 / count)
      }
  })

  test('breaks joint: a course is not laid as the one under it was', () => {
    expect(jointsOf(9, 0)).not.toEqual(jointsOf(9, 0.45))
  })

  test('is laid without a gap: every stone reaches past the joint either side of it', () => {
    const matrix   = new THREE.Matrix4()
    const position = new THREE.Vector3()
    const turn     = new THREE.Quaternion()
    const scale    = new THREE.Vector3()

    for (const length of [ 3.1, 6.4, 11 ])
      for (const base of [ 0, 0.45, 0.9 ]) {
        const mason = masonOf(64, 7)

        runCourse(mason, [ 0, 0 ], [ length, 0 ], base)

        const joints = jointsOf(mason.laid, base)

        expect(mason.laid).toBeGreaterThanOrEqual(Math.round(length / 0.95))

        for (let stone = 0; stone < mason.laid; stone += 1) {
          mason.mesh.getMatrixAt(stone, matrix)
          matrix.decompose(position, turn, scale)

          // The hand sets a stone an inch off its place either way: no more than that may show.
          const reach = scale.x * BLOCK.x

          if (stone > 0)
            expect(position.x - reach).toBeLessThan(joints[stone]! * length + 0.06)

          if (stone < mason.laid - 1)
            expect(position.x + reach).toBeGreaterThan(joints[stone + 1]! * length - 0.06)
        }
      }
  })

  test('is built to a line at an opening: no stone stands in a doorway by more than the hand\'s inch', () => {
    const matrix   = new THREE.Matrix4()
    const position = new THREE.Vector3()
    const turn     = new THREE.Quaternion()
    const scale    = new THREE.Vector3()

    for (const base of [ 0, 0.45, 0.9, 1.35 ]) {
      const mason = masonOf(64, 11)

      runAround(mason, [ 0, 0 ], [ 9, 0 ], base, [[ 3.6, 0 ], [ 5, 0 ]])

      for (let stone = 0; stone < mason.laid; stone += 1) {
        mason.mesh.getMatrixAt(stone, matrix)
        matrix.decompose(position, turn, scale)

        const reach = scale.x * BLOCK.x

        if (position.x < 4.3)
          expect(position.x + reach).toBeLessThan(3.6 + 0.07)
        else
          expect(position.x - reach).toBeGreaterThan(5 - 0.07)
      }
    }
  })
})
