// src/world/shared/clump.ts
import * as THREE from 'three'

import type { PlumeCard } from './plume.ts'

/** How much of a card's own lean its light keeps: the rest is straight up, so a clump is lit nearly as the hill under it, and still has a sunny side. */
const TURNED = 0.3

/** The angle between one card and the next round a clump: the golden one, so no two stand over each other. */
export const ROUND = 2.4

/** A fan's card: how much wider than the fan its top is, so what leaves the outermost shoot is not cut, how far along it its top is, and how far under the ground its foot is sunk. */
const OVER = 1.16
const TOP  = 1.05
const SUNK = 0.04

/** Module-scope scratch. */
const UP     = new THREE.Vector3(0, 1, 0)
const across = new THREE.Vector3()
const lower  = new THREE.Vector3()
const upper  = new THREE.Vector3()
const facing = new THREE.Vector3()
const corner = new THREE.Vector3()

/**
 * One card of a clump: a strip from the ground out through `stations`,
 * each `[out, up, along, wide]`: how far from the clump's middle, how
 * high, how far along the card that is (0 at the ground to 1), and how
 * wide the strip is there, as a part of `half`. `bearing` is the way it
 * leans, round the clump; `half` is half its width, which lies level,
 * square to that. A station of no width is a point: what fans from its
 * foot, or is drawn in to its tip, is one triangle and not two.
 */
export interface Strip {
  bearing:  number
  half:     number
  stations: readonly (readonly [out: number, up: number, along: number, wide: number])[]
}

/** A fan's card: how long it is from the ground to its top, how far from upright it leans, how wide the fan is at the ground as a part of its top, and how far from the clump's middle it is rooted. */
export interface Fan {
  long:  number
  lean:  number
  foot:  number
  root?: number
}

/** A station of a strip, in the clump's own space. */
function stand (strip: Strip, station: number, into: THREE.Vector3): THREE.Vector3 {
  const [ out, up ] = strip.stations[station]!

  return into.set(Math.cos(strip.bearing) * out, up, Math.sin(strip.bearing) * out)
}

/**
 * A fan's card as one triangle: its point under the ground, so that it is
 * as wide as `foot` of its top where it leaves the ground. What grows in
 * a fan from one root (`shared/plume.ts`) fills it.
 */
export function fanStrip (bearing: number, half: number, { long, lean, foot, root = 0 }: Fan): Strip {
  const under = -foot / (OVER - foot)
  const at    = (along: number): [number, number] => [ root + Math.sin(lean) * long * along, Math.cos(lean) * long * along - SUNK ]

  return { bearing, half, stations: [[ ...at(under), under, 0 ], [ ...at(TOP), TOP, OVER ]]}
}

/**
 * A clump of low growth as cards (`shared/plume.ts`): every strip one or
 * two triangles a span, with `position`, a `normal` turned mostly to the
 * sky, and `card` (`PlumeCard`): the strip's own number as its key, and
 * the habit of what grows on it. Whatever stands in clumps (a tussock, a
 * bush, a fern) lays strips and is drawn by the one material.
 */
export function createClumpGeometry (strips: readonly Strip[], habit: number): THREE.BufferGeometry {
  const position: number[] = []
  const normal: number[]   = []
  const card: number[]     = []

  strips.forEach((strip, index) => {
    across.set(-Math.sin(strip.bearing), 0, Math.cos(strip.bearing))

    for (let span = 1; span < strip.stations.length; span += 1) {
      stand(strip, span - 1, lower)
      stand(strip, span, upper)

      // The light a span takes: its own upper face's, turned most of the way to the sky.
      facing.subVectors(upper, lower).cross(across)
        .normalize()

      if (facing.y < 0)
        facing.negate()

      facing.multiplyScalar(TURNED).addScaledVector(UP, 1 - TURNED)
        .normalize()

      // Two triangles, less the one a point leaves nothing of.
      const corners = [
        ...strip.stations[span - 1]![3] > 0 ? [[ -1, span - 1 ], [ 1, span - 1 ], [ 1, span ]] as const : [],
        ...strip.stations[span]![3] > 0 ? [[ -1, span - 1 ], [ 1, span ], [ -1, span ]] as const : [],
      ]

      for (const [ side, station ] of corners) {
        const [ , , along, wide ] = strip.stations[station]!
        const on: PlumeCard       = [ side * wide, along, index + 1, habit ]

        corner.copy(station === span ? upper : lower).addScaledVector(across, side * wide * strip.half)
        position.push(corner.x, corner.y, corner.z)
        normal.push(facing.x, facing.y, facing.z)
        card.push(...on)
      }
    }
  })

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('card', new THREE.Float32BufferAttribute(card, 4))
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()

  return geometry
}

// perf: trivial — a few dozen numbers a clump, built once and instanced.
