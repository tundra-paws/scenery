// src/world/features/noost/gear.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'

import { board } from '../../shared/boards.ts'
import type { Ground } from '../../shared/ground.ts'
import { BOD_DEEP, BOD_DOOR, BOD_DOOR_HALF, BOD_EAVE, BOD_LONG, BOD_RIDGE, NOOST_RISE, SLIP } from '../../shared/noost.ts'
import type { Bod, Hollow, Noost } from '../../shared/noost.ts'
import { PALETTE } from '../../shared/palette.ts'
import { DARK, paint } from '../../shared/roof.ts'
import { DRAFT, ROPE, createHullGeometry } from '../boat/hull.ts'
import { barrel, creel } from '../pier/gear.ts'
import { CREEL } from '../pier/plan.ts'
import { BLOCKS, BOARDS, BOAT, DOOR_TOP, LOFT, ROPES, SPARS, WEIGHT } from './plan.ts'

/** Wood as it is left, the same gone grey with years ashore, and tarred; and the same where the tide covers it. */
const TIMBER = new THREE.Color(PALETTE.timber)
const GREYED = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.rock), 0.45)
const TARRED = new THREE.Color(PALETTE.timber).multiplyScalar(0.3)
const SODDEN = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.wrack), 0.5)
  .multiplyScalar(0.6)

/** The noost's floor: the beach's shingle, dug down to and trodden, the rock's grey toward the sand. */
const SHINGLE = new THREE.Color(PALETTE.rock).lerp(new THREE.Color(PALETTE.sand), 0.35)
  .multiplyScalar(0.55)

/** How far inside the böd's outer line the dark behind its stones stands. */
const INSET = 0.45

/** How far the old boat's colours have gone toward the rock's grey, and how much darker she is for it. */
const WEATHER = { grey: 0.38, dim: 0.86 } as const

/** Module-scope scratch. */
const grey  = new THREE.Color(PALETTE.rock)
const shade = new THREE.Color()
const place = new THREE.Object3D()

/** A geometry all of one colour. */
function dyed (geometry: THREE.BufferGeometry, colour: THREE.Color): THREE.BufferGeometry {
  return paint(geometry, () => colour)
}

/** The turn about the upright that lays something's own x along a unit direction on the ground. */
function heading ([ dx, dz ]: readonly [number, number]): number {
  return Math.atan2(-dz, dx)
}

/** A point at a place in the noost's frame, `up` over the world's zero. */
function inNoost (noost: Hollow, along: number, across: number, up: number): THREE.Vector3 {
  const { x, z } = noost.place(along, across)

  return new THREE.Vector3(x, up, z)
}

/** A point at a place in the böd's frame, `up` over the world's zero. */
function inBod (bod: Bod, across: number, along: number, up: number): THREE.Vector3 {
  const { x, z } = bod.place(across, along)

  return new THREE.Vector3(x, up, z)
}

/** A sheet hung between a run of feet and a run of heads, drawn from both sides. */
function curtain (feet: readonly THREE.Vector3[], heads: readonly THREE.Vector3[]): THREE.BufferGeometry {
  const corners = [] as number[]

  for (let index = 1; index < feet.length; index += 1) {
    const [ a, b, c, d ] = [ feet[index - 1]!, feet[index]!, heads[index]!, heads[index - 1]! ]

    corners.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray())
    corners.push(...a.toArray(), ...c.toArray(), ...b.toArray(), ...a.toArray(), ...d.toArray(), ...c.toArray())
  }

  const sheet = new THREE.BufferGeometry()

  sheet.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3))
  sheet.computeVertexNormals()

  return dyed(sheet, DARK)
}

/** The dark inside the böd, so no light shows between its stones: a block to the eaves, and the roof's space over it. */
function core (bod: Bod, lowest: number): THREE.BufferGeometry[] {
  const long  = BOD_LONG / 2 - INSET
  const half  = BOD_DEEP / 2 - INSET
  const eave  = BOD_EAVE
  const ridge = BOD_RIDGE - 0.25
  const turn  = heading(bod.along)
  const block = new THREE.BoxGeometry(long * 2, bod.floor + eave - lowest, half * 2)

  block.rotateY(turn).translate(bod.x, (bod.floor + eave + lowest) / 2, bod.z)

  const corner = (along: number, across: number, up: number): number[] => [ along, up, across ]
  const ends   = [ -long, long ].flatMap(along => {
    const triangle = [ corner(along, -half, eave), corner(along, half, eave), corner(along, 0, ridge) ]

    return along < 0 ? [ triangle[0]!, triangle[2]!, triangle[1]! ] : triangle
  })

  const slopes = [ -1, 1 ].flatMap(side => {
    const [ a, b, c, d ] = [ corner(-long, side * half, eave), corner(long, side * half, eave), corner(long, 0, ridge), corner(-long, 0, ridge) ]

    return side > 0 ? [ a, c, b, a, d, c ] : [ a, b, c, a, c, d ]
  })

  const prism = new THREE.BufferGeometry()

  prism.setAttribute('position', new THREE.Float32BufferAttribute([ ...ends, ...slopes ].flat(), 3))
  prism.computeVertexNormals()
  prism.rotateY(turn).translate(bod.x, bod.floor, bod.z)

  return [ dyed(block, DARK), dyed(prism, DARK) ]
}

/**
 * Its roof: boards laid from the ridge down past the eaves on both sides,
 * each a shade of its own, tarred near black as the boat's bottom is, and
 * two along the ridge over their heads.
 */
function roof (bod: Bod, lay: SeededRng): THREE.BufferGeometry[] {
  const parts = [] as THREE.BufferGeometry[]
  const half  = BOD_DEEP / 2
  const pitch = Math.atan2(BOD_RIDGE - BOD_EAVE, half)
  const lift  = BOARDS.thick / 2 / Math.cos(pitch)
  const long  = BOD_LONG / 2 + BOARDS.verge
  const count = Math.round(long * 2 / BOARDS.wide)
  const down  = half + BOARDS.eaves
  const drop  = down * Math.tan(pitch)
  const ridge = bod.floor + BOD_RIDGE + lift

  for (const side of [ -1, 1 ])
    for (let index = 0; index < count; index += 1) {
      const along = -long + (index + 0.5) * long * 2 / count
      const sag   = lay.range(-0.03, 0.03)
      const plank = new THREE.BoxGeometry(long * 2 / count - 0.025, BOARDS.thick, down / Math.cos(pitch))
      const at    = inBod(bod, side * down / 2, along, ridge - drop / 2 + sag)

      place.position.copy(at)
      place.rotation.set(side * pitch, heading(bod.along), 0, 'YXZ')
      place.scale.setScalar(1)
      place.updateMatrix()

      parts.push(dyed(plank.applyMatrix4(place.matrix), shade.copy(TARRED).multiplyScalar(lay.range(0.85, 1.4))
        .clone()))
    }

  // Two boards along the ridge, one leant on each side's heads.
  for (const side of [ -1, 1 ]) {
    const cap = new THREE.BoxGeometry(long * 2 + 0.08, BOARDS.thick, BOARDS.ridge)

    place.position.copy(inBod(bod, side * BOARDS.ridge / 2 * Math.cos(pitch), 0, ridge + BOARDS.thick - BOARDS.ridge / 2 * Math.sin(pitch)))
    place.rotation.set(side * pitch, heading(bod.along), 0, 'YXZ')
    place.updateMatrix()

    parts.push(dyed(cap.applyMatrix4(place.matrix), TARRED))
  }

  return parts
}

/** Its door, shut, in the seaward wall, and the loft's in the gable toward the noost: boards, tarred. */
function doors (bod: Bod): THREE.BufferGeometry[] {
  const turn  = heading(bod.along)
  const door  = inBod(bod, BOD_DEEP / 2 - 0.2, BOD_DOOR, bod.floor + DOOR_TOP / 2)
  const loft  = inBod(bod, 0, BOD_LONG / 2 - 0.2, bod.floor + (LOFT.sill + LOFT.head) / 2)
  const board = (width: number, tall: number): THREE.BufferGeometry => new THREE.BoxGeometry(width, tall, 0.1)

  return [
    paint(board(BOD_DOOR_HALF * 2 + 0.1, DOOR_TOP).rotateY(turn)
      .translate(door.x, door.y, door.z), ({ y }) => shade.copy(TARRED).multiplyScalar(y > door.y + DOOR_TOP * 0.42 ? 1.5 : 1.2)),
    dyed(board(LOFT.half * 2 + 0.1, LOFT.head - LOFT.sill).rotateY(turn + Math.PI / 2)
      .translate(loft.x, loft.y, loft.z), GREYED),
  ]
}

/** The noost's floor, and the dark behind its lining up both sides and across its head, to the lip of the bank. */
function hollow (noost: Hollow, ground: Ground): THREE.BufferGeometry[] {
  const { length, half } = noost
  const floor            = board(inNoost(noost, 0.05, 0, noost.floorAt(0.05) - 0.03), inNoost(noost, length + 0.4, 0, noost.floorAt(length + 0.4) - 0.03), 0.06, half * 2 + 0.5)
  const parts            = [ dyed(floor, SHINGLE) ]
  const lip              = (along: number, across: number): number => {
    const { x, z } = noost.place(along, across)

    return ground.heightAt(x, z) + 0.06
  }

  for (const hand of [ -1, 1 ]) {
    const runs  = Array.from({ length: 12 }, (_, index) => length * index / 11)
    const feet  = runs.map(along => inNoost(noost, along, hand * (half + 0.3), noost.floorAt(along) - 0.1))
    const heads = runs.map(along => inNoost(noost, along, hand * (half + 0.3), lip(along, hand * (half + 0.3))))

    parts.push(curtain(feet, heads))
  }

  const across = Array.from({ length: 5 }, (_, index) => -half - 0.3 + (half + 0.3) * 2 * index / 4)

  parts.push(curtain(across.map(off => inNoost(noost, length + 0.35, off, noost.floorAt(length) - 0.1)), across.map(off => inNoost(noost, length + 0.35, off, lip(length + 0.35, off)))))

  return parts
}

/**
 * The old boat, hauled up into the noost bow to the sea, on blocks, her
 * colours gone toward the rock's grey with years ashore; and the ropes
 * thrown over her, a weight at each end.
 */
function boat (noost: Hollow): THREE.BufferGeometry[] {
  const middle = noost.length / 2 + BOAT.back
  const keel   = noost.floorAt(middle) + BOAT.blocks
  const hull   = createHullGeometry({ mast: false, sail: 'none', ropes: []})
  const colour = hull.getAttribute('color')
  const at     = inNoost(noost, middle, 0, keel + DRAFT * BOAT.size)
  const down   = [ -noost.up[0], -noost.up[1] ] as const

  for (let index = 0; index < colour.count; index += 1) {
    shade.fromBufferAttribute(colour, index).lerp(grey, WEATHER.grey)
      .multiplyScalar(WEATHER.dim)
    colour.setXYZ(index, shade.r, shade.g, shade.b)
  }

  place.position.copy(at)
  place.rotation.set(0, heading(down), -Math.atan(NOOST_RISE), 'YXZ')
  place.scale.setScalar(BOAT.size)
  place.updateMatrix()
  hull.applyMatrix4(place.matrix)

  const parts = [ hull ]

  for (let block = 0; block < BLOCKS.count; block += 1) {
    const along = middle - 1.6 + 3.2 * block / (BLOCKS.count - 1)
    const floor = noost.floorAt(along)
    const lift  = keel + (along - middle) * NOOST_RISE - floor

    parts.push(dyed(board(inNoost(noost, along, -BLOCKS.half, floor + lift / 2), inNoost(noost, along, BLOCKS.half, floor + lift / 2), Math.max(0.08, lift), 0.22), GREYED))
  }

  const gunwale = keel + (DRAFT + 0.66) * BOAT.size + 0.03
  const beam    = 0.88

  for (const off of ROPES) {
    const along = middle + off
    const rise  = off * NOOST_RISE
    const hang  = noost.floorAt(along) + WEIGHT.hang + WEIGHT.half * 1.2
    const knots = [ inNoost(noost, along, -WEIGHT.out, hang), inNoost(noost, along, -beam, gunwale + rise), inNoost(noost, along, beam, gunwale + rise), inNoost(noost, along, WEIGHT.out, hang) ]

    for (let index = 1; index < knots.length; index += 1)
      parts.push(dyed(board(knots[index - 1]!, knots[index]!, 0.04, 0.04), ROPE))
  }

  return parts
}

/** The slip: timbers bedded across the beach below the noost's mouth, sodden where the tide covers them. */
function slip (noost: Hollow, ground: Ground): THREE.BufferGeometry[] {
  const parts = [] as THREE.BufferGeometry[]

  for (let along = -0.5; along > -SLIP.reach; along -= SLIP.apart) {
    const ends = [ -1, 1 ].map(hand => {
      const { x, z } = noost.place(along, hand * 0.85)

      return new THREE.Vector3(x, ground.heightAt(x, z) + 0.03, z)
    })

    parts.push(dyed(board(ends[0]!, ends[1]!, 0.12, 0.17), ends[0]!.y < ground.waterLevel + 0.15 ? SODDEN : GREYED))
  }

  return parts
}

/** The oars and the mast, laid across the noost's lining over her where the next gale cannot take them. */
function spars (noost: Hollow, ground: Ground): THREE.BufferGeometry[] {
  return SPARS.map((off, index) => {
    const along = noost.length / 2 + BOAT.back + off
    const ends  = [ -1, 1 ].map(hand => {
      const { x, z } = noost.place(along + hand * 0.12 * index, hand * (noost.half + 0.75))

      return new THREE.Vector3(x, 0, z)
    })

    const top = Math.max(...ends.map(({ x, z }) => ground.heightAt(x, z))) + 0.12

    for (const end of ends)
      end.y = top

    return dyed(board(ends[0]!, ends[1]!, index === 2 ? 0.16 : 0.08, index === 2 ? 0.16 : 0.11), index === 2 ? GREYED : TIMBER)
  })
}

/** By the böd's door: creels stacked against the wall, a barrel, and two oars leant up beside it. */
function byTheDoor (bod: Bod, ground: Ground, lay: SeededRng, spare: boolean): THREE.BufferGeometry[] {
  const out  = BOD_DEEP / 2 + 0.55
  const foot = (across: number, along: number, up: number): THREE.Vector3 => {
    const at = inBod(bod, across, along, 0)

    at.y = ground.heightAt(at.x, at.z) + up

    return at
  }

  const parts = [
    barrel(foot(out, BOD_DOOR + 1.25, -0.06)),
    ...[ -0.9, -0.55 ].map(along => dyed(board(foot(out + 0.35, along, -0.1), inBod(bod, BOD_DEEP / 2 + 0.14, along + 0.25, bod.floor + 2.5), 0.07, 0.11), TIMBER)),
  ]

  if (!spare)
    for (const [ along, up ] of [[ -2.4, 0 ], [ -1.4, 0 ], [ -1.9, 1 ]] as const)
      parts.push(...creel(foot(out - 0.05, along, up * (CREEL.high + 0.05) - 0.04), heading(bod.along) + lay.range(-0.12, 0.12)))

  return parts
}

/**
 * Everything of the shore the boats are kept on that is wood, rope or the
 * dark behind stone, as parts for the pier's gear: one mesh in the world's
 * own frame, coloured a vertex. `spare` is a phone's: no creels.
 */
export function noostGear ({ bod, noost }: Noost, ground: Ground, lay: SeededRng, spare: boolean): THREE.BufferGeometry[] {
  let lowest = bod.floor

  for (const across of [ -BOD_DEEP / 2, BOD_DEEP / 2 ])
    for (let along = -BOD_LONG / 2; along <= BOD_LONG / 2; along += 0.5) {
      const { x, z } = bod.place(across, along)

      lowest = Math.min(lowest, ground.heightAt(x, z) - 0.3)
    }

  return [
    ...core(bod, lowest),
    ...roof(bod, lay),
    ...doors(bod),
    ...hollow(noost, ground),
    ...boat(noost),
    ...slip(noost, ground),
    ...spars(noost, ground),
    ...byTheDoor(bod, ground, lay, spare),
  ]
}

// perf: cheap — some 1.2k triangles (the boat 450 of them), joined into
// the pier's gear: no draw call of its own. Built once; nothing per frame.
