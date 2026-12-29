// src/world/features/lanterns/ice.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { createSeededRng } from 'threejs-scenes/primitives'

import { blowGeometry, createBlown, finishBlown } from '../../shared/lamp-glass.ts'
import { LANTERN } from '../../shared/lanterns.ts'
import type { Lantern } from '../../shared/lanterns.ts'
import { SIDES, blowLantern, flameOver, trianglesOf } from './ice.ts'

/** A lantern somewhere, to turn. */
const STOOD: Lantern = { x: 12, z: -7, foot: 3, order: 4, way: 'path' }

/** How far outside the block's own width and height a corner of it may be: its foot is let into the snow and its rim is rough. */
const SLACK = 0.1

describe('a lantern of ice', () => {
  const blown = createBlown()

  blowLantern(blown, STOOD, SIDES.desktop, createSeededRng(7).fork('ice'))

  const corners = blown.position.length / 3
  const corner  = (index: number): THREE.Vector3 => new THREE.Vector3().fromArray(blown.position, index * 3)
  const normal  = (index: number): THREE.Vector3 => new THREE.Vector3().fromArray(blown.normal, index * 3)

  test('is as many triangles as it says, a number of each kind a corner', () => {
    expect(corners).toBe(trianglesOf(SIDES.desktop) * 3)
    expect(blown.normal.length).toBe(corners * 3)
    expect(blown.colour.length).toBe(corners * 3)
    expect(blown.wick.length).toBe(corners * 4)
    expect(blown.held.length).toBe(corners * 2)
  })

  test('shows every face of its ice from the side its normals say', () => {
    for (let first = 0; first < corners; first += 3) {
      // The flame has no side: it is one colour all round.
      if (blown.wick[first * 4 + 3] === 0)
        continue

      const faced = new THREE.Vector3().crossVectors(corner(first + 1).sub(corner(first)), corner(first + 2).sub(corner(first)))

      for (let each = first; each < first + 3; each += 1)
        expect(faced.dot(normal(each))).toBeGreaterThan(0)
    }
  })

  test('stands where its lantern does, no bigger than the block', () => {
    for (let index = 0; index < corners; index += 1) {
      const at = corner(index)

      expect(Math.hypot(at.x - STOOD.x, at.z - STOOD.z)).toBeLessThanOrEqual(LANTERN.wide * 0.55)
      expect(at.y).toBeGreaterThanOrEqual(STOOD.foot - SLACK)
      expect(at.y).toBeLessThanOrEqual(STOOD.foot + LANTERN.tall + SLACK)
    }
  })

  test('holds its flame in its hollow, and every corner knows where that is and whose it is', () => {
    const floor = STOOD.foot + LANTERN.tall * LANTERN.hollow

    for (let index = 0; index < corners; index += 1) {
      expect(blown.wick.slice(index * 4, index * 4 + 3)).toEqual([ STOOD.x, STOOD.foot + flameOver(), STOOD.z ])
      expect(blown.held[index * 2]).toBe(STOOD.order)

      if (blown.wick[index * 4 + 3] === 0) {
        expect(corner(index).y).toBeGreaterThan(floor)
        expect(corner(index).y).toBeLessThan(STOOD.foot + LANTERN.tall)
      }
    }

    expect(STOOD.foot + flameOver()).toBeGreaterThan(floor)
  })

  test('is the same every time, and rounder off a phone', () => {
    const again = createBlown()
    const phone = createBlown()

    blowLantern(again, STOOD, SIDES.desktop, createSeededRng(7).fork('ice'))
    blowLantern(phone, STOOD, SIDES.mobile, createSeededRng(7).fork('ice'))

    expect(again).toEqual(blown)
    expect(phone.position.length).toBeLessThan(blown.position.length)
  })
})

describe('glass blown from a geometry three made', () => {
  test('keeps every corner and its normal, carried where it is told, and is given what the program reads', () => {
    const blown = createBlown()
    const made  = new THREE.CylinderGeometry(1, 1, 2, 6, 1, true)
    const tris  = made.index!.count / 3

    blowGeometry(blown, made, { colour: new THREE.Color(1, 0.5, 0.25), wick: [ 5, 1, 0 ], radius: 1, order: -1, cloud: 0 }, new THREE.Matrix4().makeTranslation(5, 1, 0))

    const geometry = finishBlown(blown)

    expect(geometry.getAttribute('position').count).toBe(tris * 3)
    expect(Object.keys(geometry.attributes).sort()).toEqual([ 'aHeld', 'aWick', 'color', 'normal', 'position' ])
    expect(geometry.boundingBox!.max.z).toBeCloseTo(1)
    expect(geometry.boundingBox!.min.y).toBeCloseTo(0)
    expect(geometry.boundingBox!.max.y).toBeCloseTo(2)
    expect(blown.normal.slice(0, 3).every(Number.isFinite)).toBe(true)

    geometry.dispose()
    made.dispose()
  })
})
