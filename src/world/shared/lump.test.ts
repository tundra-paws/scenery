// src/world/shared/lump.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { bird, createBirdGeometry, girthAt, mark, wing, wingAt } from './lump.ts'


describe('the lump a bird is made of', () => {
  test('a body is round at the breast, widest a quarter of the way along, and drawn out to a point', () => {
    expect(girthAt(0)).toBe(0)
    expect(girthAt(0.275)).toBeCloseTo(1, 6)
    expect(girthAt(1)).toBeCloseTo(0, 6)
    expect(girthAt(0.1)).toBeGreaterThan(0.7)

    for (let along = 0.3; along < 1; along += 0.05)
      expect(girthAt(along + 0.05)).toBeLessThan(girthAt(along))
  })

  test('a wing is broad to the wrist, which it carries ahead of the shoulder, and rakes back narrowing to the tip', () => {
    const wrist = wingAt(0.45)
    const tip   = wingAt(1)

    expect(wingAt(0).ahead).toBe(0)
    expect(wrist.ahead).toBeGreaterThan(0.25)
    expect(wrist.chord).toBeCloseTo(1, 6)
    expect(wrist.raised).toBeCloseTo(1, 6)
    expect(tip.ahead).toBeLessThan(-0.8)
    expect(tip.chord).toBeLessThan(0.2)
    expect(tip.raised).toBeCloseTo(0, 6)

    for (let along = 0.45; along < 1; along += 0.05) {
      expect(wingAt(along + 0.05).chord).toBeLessThan(wingAt(along).chord)
      expect(wingAt(along + 0.05).ahead).toBeLessThan(wingAt(along).ahead)
    }
  })

  test('is eight triangles a ring, one vertex for the body and the wing alike, inside the old lump\'s reach', () => {
    for (const rings of [ 1, 2, 3, 5 ]) {
      const geometry = createBirdGeometry(rings, 3)
      const spots    = geometry.getAttribute('position')
      const wings    = geometry.getAttribute('aWing')

      expect(geometry.getIndex()!.count).toBe(rings * 8 * 3)
      expect(spots.count).toBe(rings * 4 + 2)
      expect(wings.count).toBe(spots.count)
      expect(geometry.getAttribute('aMould').count).toBe(3)
      expect(geometry.getAttribute('aMarks').count).toBe(3)

      for (let index = 0; index < spots.count; index += 1) {
        expect(Math.abs(spots.getX(index)) + Math.abs(spots.getY(index))).toBeLessThanOrEqual(1 + 1e-6)
        expect(Math.abs(spots.getZ(index))).toBeLessThanOrEqual(1)
        expect(Math.abs(wings.getY(index))).toBeLessThanOrEqual(1)
        expect(Math.abs(wings.getZ(index))).toBeLessThanOrEqual(1)
      }

      // Every face looks outward: its normal away from the lump's axis, or along it at an end.
      const index  = geometry.getIndex()!
      const a      = new THREE.Vector3()
      const b      = new THREE.Vector3()
      const c      = new THREE.Vector3()
      const middle = new THREE.Vector3()

      for (let face = 0; face < index.count; face += 3) {
        a.fromBufferAttribute(spots, index.getX(face))
        b.fromBufferAttribute(spots, index.getX(face + 1))
        c.fromBufferAttribute(spots, index.getX(face + 2))
        middle.copy(a).add(b)
          .add(c)
          .divideScalar(3)

        const normal = b.sub(a).cross(c.sub(a))

        expect(normal.x * middle.x + normal.y * middle.y + normal.z * (middle.z - (rings === 1 ? -0.45 : 0)) * 0.2).toBeGreaterThan(0)
      }
    }
  })

  test('a lump is plain until it is told: a wing is unfolded, bent by its own length, turned over for a left one, and keeps its eye', () => {
    const mesh  = new THREE.InstancedMesh(createBirdGeometry(3, 2), new THREE.MeshBasicMaterial(), 2)
    const mould = mesh.geometry.getAttribute('aMould')
    const marks = mesh.geometry.getAttribute('aMarks')

    expect([ mould.getX(0), mould.getY(0), mould.getZ(0), mould.getW(0) ]).toEqual([ 0, 0, 1, 0 ])

    bird.identity()
    mark(mesh, 1, { tip: 0.25, under: 1, edge: -0.5, bars: 0.5, eye: true })
    wing(mesh, 1, [ 0, 0, 0.5 ], new THREE.Quaternion(), [ 0.2, 0.05, 0.5 ], -1, 0.75, 0.1)

    expect(mould.getX(1)).toBeCloseTo(0.75, 6)
    expect(mould.getY(1)).toBeCloseTo(-0.1 * 0.5 / 0.05, 5)
    expect(mould.getZ(1)).toBe(-1)
    expect(mould.getW(1)).toBe(1)
    expect([ marks.getX(1), marks.getY(1), marks.getZ(1), marks.getW(1) ]).toEqual([ 0.25, 1, -0.5, 0.5 ])
    expect([ marks.getX(0), marks.getY(0), marks.getZ(0), marks.getW(0) ]).toEqual([ 0, 0, 0, 0 ])
  })
})
