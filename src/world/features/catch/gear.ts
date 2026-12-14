// src/world/features/catch/gear.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'

import { board } from '../../shared/boards.ts'
import type { Catch, Flake } from '../../shared/catch.ts'
import type { Ground } from '../../shared/ground.ts'
import { PALETTE } from '../../shared/palette.ts'
import { paint } from '../../shared/roof.ts'
import type { Waypoint } from '../../shared/path.ts'
import { lump } from '../kelp/gear.ts'
import { BARKED, FISH, barrel } from '../pier/gear.ts'
import { onFlake, railsOf } from './plan.ts'

/** Wood as it is left: the boat's, and every pole's. */
const TIMBER = new THREE.Color(PALETTE.timber)

/** Fish as they come out of the sea, in a heap: bellies near the foam's white, backs the stone's grey silvered with it. */
const BELLY = new THREE.Color(PALETTE.fleece).lerp(new THREE.Color(PALETTE.foam), 0.7)
const SKIN  = new THREE.Color(PALETTE.rock).lerp(new THREE.Color(PALETTE.foam), 0.3)

/** How far a trestle's legs go into the land, how far they cross over the top rail, and how thick they and the rails are. */
const LEG = { sunk: 0.2, over: 0.2, thick: 0.09, rail: 0.07 } as const

/** The table: how high its board is, how broad, and how far its legs are spread. */
const TABLE = { high: 0.86, broad: 0.72, thick: 0.06, spread: 0.3 } as const

/** A basket for carrying the split fish up to the flakes: its mouth, its foot, and its height. */
const BASKET = { mouth: 0.3, foot: 0.2, tall: 0.42 } as const

/** Module-scope scratch. */
const shade = new THREE.Color()

/** A geometry all of one colour. */
function dyed (geometry: THREE.BufferGeometry, colour: THREE.Color): THREE.BufferGeometry {
  return paint(geometry, () => colour)
}

/**
 * A flake's timber: a trestle of two legs leant together at each place
 * along it, their feet on the land wherever it is, and the three rails.
 */
function timber (flake: Flake, ground: Ground): THREE.BufferGeometry[] {
  const parts = [] as THREE.BufferGeometry[]

  for (const along of flake.trestles)
    for (const hand of [ -1, 1 ]) {
      const stood = onFlake(flake, along, hand * flake.splay, 0)

      stood.y = ground.heightAt(stood.x, stood.z) - LEG.sunk
      parts.push(dyed(board(stood, onFlake(flake, along, -hand * 0.07, flake.tall + LEG.over), LEG.thick, LEG.thick), TIMBER))
    }

  for (const { from, to } of railsOf(flake))
    parts.push(dyed(board(from, to, LEG.rail, LEG.rail), TIMBER))

  return parts
}

/** One split fish laid flat at `at`, its tail along `turn`: a kite, a finger over what it lies on. */
function laid (at: THREE.Vector3, turn: number, long: number, broad: number): THREE.BufferGeometry {
  const kite = new THREE.BufferGeometry()
  const ax   = Math.cos(turn)
  const az   = Math.sin(turn)
  const tail = [ at.x - ax * long * 0.5, at.y, at.z - az * long * 0.5 ]
  const nose = [ at.x + ax * long * 0.5, at.y, at.z + az * long * 0.5 ]
  const left = [ at.x + ax * long * 0.12 - az * broad, at.y, at.z + az * long * 0.12 + ax * broad ]
  const rite = [ at.x + ax * long * 0.12 + az * broad, at.y, at.z + az * long * 0.12 - ax * broad ]

  kite.setAttribute('position', new THREE.Float32BufferAttribute([ ...tail, ...left, ...rite, ...left, ...nose, ...rite ], 3))
  kite.computeVertexNormals()

  return dyed(kite, FISH)
}

/**
 * The table the fish are split on: a board on two crossed pairs of legs,
 * level on whatever the land does under it, and a few fish left on it.
 */
function table ({ x, z, run, half }: Catch['table'], ground: Ground, lay: SeededRng, spare: boolean): THREE.BufferGeometry[] {
  const top  = ground.heightAt(x, z) + TABLE.high
  const at   = (along: number, aside: number): THREE.Vector3 => new THREE.Vector3(x + run[0] * along - run[1] * aside, top, z + run[1] * along + run[0] * aside)
  const turn = Math.atan2(-run[1], run[0])
  const slab = new THREE.BoxGeometry(half * 2, TABLE.thick, TABLE.broad).rotateY(turn)
    .translate(x, top - TABLE.thick / 2, z)
  const parts = [ dyed(slab, TIMBER) ]

  for (const end of [ -1, 1 ])
    for (const hand of [ -1, 1 ]) {
      const foot = at(end * (half - 0.18), hand * TABLE.spread)

      foot.y = ground.heightAt(foot.x, foot.z) - 0.15
      parts.push(dyed(board(foot, at(end * (half - 0.18), -hand * TABLE.spread * 0.6).setY(top - TABLE.thick), 0.07, 0.07), TIMBER))
    }

  if (!spare)
    for (const along of [ -0.45, 0.05, 0.5 ])
      parts.push(laid(at(along * half * 1.4, lay.range(-0.12, 0.12)).setY(top + 0.012), turn + Math.PI / 2 + lay.range(-0.4, 0.4), 0.7, 0.18))

  return parts
}

/** A basket set down at a place, heaped with split fish. */
function basket ({ x, z }: Waypoint, ground: Ground, lay: SeededRng): THREE.BufferGeometry[] {
  const foot = ground.heightAt(x, z) - 0.03
  const wall = new THREE.CylinderGeometry(BASKET.mouth, BASKET.foot, BASKET.tall, 7, 1, true).translate(x, foot + BASKET.tall / 2, z)
  const heap = heapOf(new THREE.Vector3(x, foot + BASKET.tall * 0.86, z), BASKET.mouth * 0.9, 0.16, lay)

  return [ dyed(wall, BARKED), heap ]
}

/** A heap of fish about a place: a low faceted lump, most of its faces a belly's white and a few a back's grey. */
export function heapOf (at: THREE.Vector3, radius: number, tall: number, lay: SeededRng): THREE.BufferGeometry {
  return lump(at, radius, tall, lay, () => shade.copy(lay.next() < 0.3 ? SKIN : BELLY).multiplyScalar(lay.range(0.92, 1.12)))
}

/**
 * The catch's timber, in the world's frame, coloured a vertex, for the
 * pier's gear mesh: every flake's trestles and rails (the old rack's among
 * them), the splitting table, the barrels of salt beside it, and two
 * baskets of split fish: one by the table, one set down at the end of the
 * flake being filled. `spare` is a phone's: no baskets, and nothing on
 * the table.
 */
export function catchGear (landed: Catch, ground: Ground, lay: SeededRng, spare: boolean): THREE.BufferGeometry[] {
  const parts = landed.flakes.flatMap(flake => timber(flake, ground))

  parts.push(...table(landed.table, ground, lay, spare))

  for (const { x, z } of landed.barrels)
    parts.push(barrel(new THREE.Vector3(x, ground.heightAt(x, z) - 0.05, z)))

  if (!spare) {
    const last  = landed.flakes.at(-1)!
    const ended = onFlake(last, last.half + 0.5, 0.9, 0)

    parts.push(...basket({ x: landed.table.x - landed.table.run[1] * 0.9, z: landed.table.z + landed.table.run[0] * 0.9 }, ground, lay))
    parts.push(...basket(ended, ground, lay))
  }

  return parts
}

// perf: trivial — some 900 triangles (700 on a phone) into the pier's gear
// mesh, built once.
