// src/world/features/yair/gear.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'

import { board } from '../../shared/boards.ts'
import { createLumpGeometry } from '../../shared/lump.ts'
import { PALETTE } from '../../shared/palette.ts'
import { DARK, paint } from '../../shared/roof.ts'
import type { Stake, Yair } from '../../shared/yair.ts'
import { stillNet } from './net.ts'
import { BASKET, CORE, DIP_NET, HURDLE, STAKE } from './plan.ts'

/** Wood as the sea leaves it, the same where the tide covers it and the weed has it, and rope. */
const TIMBER = new THREE.Color(PALETTE.timber)
const SODDEN = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.wrack), 0.5)
  .multiplyScalar(0.6)

const ROPE = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.sand), 0.5)

/** Withies woven into a basket, a net steeped in bark as the pier's are, and fish fresh out of the pool: the sea's own white, as the gulls are, gone toward its grey. */
const WICKER = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.sand), 0.3)
const BARKED = new THREE.Color(PALETTE.timber).multiplyScalar(0.52)
const FRESH  = new THREE.Color(PALETTE.foam).lerp(new THREE.Color(PALETTE.rock), 0.3)

/** A geometry all of one colour. */
function dyed (geometry: THREE.BufferGeometry, colour: THREE.Color): THREE.BufferGeometry {
  return paint(geometry, () => colour)
}

/** Where the net's rope is made fast to a stake. */
export function hitch (yair: Yair, stake: Stake, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(stake.x, yair.crest + yair.rope, stake.z)
}

/** The dark behind the wall's stones, so no light shows between them: a low block along each stride of it. */
function core (yair: Yair): THREE.BufferGeometry[] {
  const parts = [] as THREE.BufferGeometry[]
  const top   = yair.crest - CORE.under

  for (let index = 4; index < yair.wall.length; index += 4) {
    const from = yair.wall[index - 4]!
    const to   = yair.wall[index]!
    const foot = Math.min(from.bed, to.bed) - 0.3
    const eyed = Math.abs((from.along + to.along) / 2 - yair.eye.along) < yair.eye.half + 0.6

    if (top - foot > 0.5 && !eyed)
      parts.push(dyed(board(new THREE.Vector3(from.x, (top + foot) / 2, from.z), new THREE.Vector3(to.x, (top + foot) / 2, to.z), top - foot, CORE.half * 2), DARK))
  }

  return parts
}

/** The stakes, each a little out of true, sodden to the tide's mark; and the rope from head to head the net hangs on. */
function fence (yair: Yair, lay: SeededRng): THREE.BufferGeometry[] {
  const parts = [] as THREE.BufferGeometry[]

  for (const stake of yair.stakes) {
    const foot  = new THREE.Vector3(stake.x + lay.range(-STAKE.lean, STAKE.lean), stake.foot - STAKE.sunk, stake.z + lay.range(-STAKE.lean, STAKE.lean))
    const head  = new THREE.Vector3(stake.x, stake.top, stake.z)
    const stood = board(foot, head, STAKE.half * 2, STAKE.half * 2)

    parts.push(paint(stood, at => at.y > yair.crest ? TIMBER : SODDEN))
  }

  for (let index = 1; index < yair.stakes.length; index += 1)
    parts.push(dyed(board(hitch(yair, yair.stakes[index - 1]!), hitch(yair, yair.stakes[index]!), 0.04, 0.04), ROPE))

  return parts
}

/**
 * The hurdle in the eye: rails from cheek to cheek, from the sand to the
 * height the pool is held at, and rods woven upright through them. The
 * burn goes out between them; the fish do not.
 */
function hurdle (yair: Yair): THREE.BufferGeometry[] {
  const { eye } = yair
  const parts   = [] as THREE.BufferGeometry[]
  const from    = yair.place(eye.along - eye.half - 0.2)
  const to      = yair.place(eye.along + eye.half + 0.2)
  const sill    = eye.bed - 0.05
  const at      = (part: number, up: number): THREE.Vector3 => new THREE.Vector3(from.x + (to.x - from.x) * part, up, from.z + (to.z - from.z) * part)

  for (let rail = 0; rail < HURDLE.rails; rail += 1) {
    const up = sill + (yair.held + 0.06 - sill) * (rail + 0.5) / HURDLE.rails

    parts.push(dyed(board(at(0, up), at(1, up), HURDLE.thick, HURDLE.thick), SODDEN))
  }

  for (let rod = 0; rod < HURDLE.rods; rod += 1) {
    const part = (rod + 0.5) / HURDLE.rods
    const off  = (rod & 1 ? 1 : -1) * HURDLE.thick * 0.8
    const foot = at(part, sill - 0.2)
    const head = at(part, yair.held + 0.16 + 0.05 * (rod % 3))

    for (const end of [ foot, head ]) {
      end.x += eye.out[0] * off
      end.z += eye.out[1] * off
    }

    parts.push(dyed(board(foot, head, HURDLE.thick * 0.8, HURDLE.thick * 0.8), SODDEN))
  }

  return parts
}

/**
 * The catch: a basket stood on the wall's top by the end of the fence, the
 * fish lifted out of the pool heaped in it, their tails over its rim.
 */
function basket (yair: Yair, lay: SeededRng): THREE.BufferGeometry[] {
  const { x, z } = yair.place(BASKET.along)
  const foot     = yair.crest + 0.03
  const sides    = [[ 0.001, 0 ], [ BASKET.foot, 0 ], [ BASKET.rim, BASKET.tall ], [ BASKET.rim - 0.05, BASKET.tall - 0.02 ], [ 0.001, BASKET.tall * 0.72 ]] as const
  const parts    = [ dyed(new THREE.LatheGeometry(sides.map(([ out, up ]) => new THREE.Vector2(out, up)), 7).translate(x, foot, z), WICKER) ]

  for (let fish = 0; fish < BASKET.fish; fish += 1) {
    const turn = fish / BASKET.fish * Math.PI * 2 + lay.range(-0.3, 0.3)
    const out  = BASKET.rim * (fish === 0 ? 0 : 0.48)
    const lain = createLumpGeometry().scale(0.055, 0.03, lay.range(0.2, 0.26))
      .rotateX(lay.range(-0.3, 0.1))
      .rotateY(turn)
      .translate(x + Math.sin(turn) * out, foot + BASKET.tall * 0.8 + fish * 0.012, z + Math.cos(turn) * out)

    // Indexed, like every board it is joined with.
    lain.setIndex(Array.from({ length: lain.getAttribute('position').count }, (_, index) => index))
    parts.push(dyed(lain, FRESH))
  }

  return parts
}

/**
 * The net they were lifted with: a hoop on a long shaft, its bag hanging,
 * left leaning on the wall beside the basket, its foot on the sand within.
 */
function dipNet (yair: Yair): THREE.BufferGeometry[] {
  const within   = yair.place(DIP_NET.along, -DIP_NET.reach)
  const { x, z } = yair.place(DIP_NET.along)
  const bed      = yair.wall.reduce((best, point) => Math.abs(point.along - DIP_NET.along) < Math.abs(best.along - DIP_NET.along) ? point : best).bed
  const foot     = new THREE.Vector3(within.x, bed, within.z)
  const rest     = new THREE.Vector3(x, yair.crest + 0.06, z)
  const head     = foot.clone().add(rest.clone().sub(foot)
    .setLength(DIP_NET.shaft))
  const lean     = head.clone().sub(foot)
    .normalize()

  // The hoop stands square to the shaft, its bag hanging from it.
  const hoop = new THREE.TorusGeometry(DIP_NET.hoop, 0.022, 4, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(lean.z, 0, -lean.x).normalize()))
    .translate(head.x + lean.x * DIP_NET.hoop, head.y + lean.y * DIP_NET.hoop, head.z + lean.z * DIP_NET.hoop)

  const bag = new THREE.ConeGeometry(DIP_NET.hoop * 0.86, DIP_NET.bag, 6, 1).rotateX(Math.PI)
    .translate(head.x + lean.x * DIP_NET.hoop, head.y + lean.y * DIP_NET.hoop - DIP_NET.bag / 2, head.z + lean.z * DIP_NET.hoop)

  return [ dyed(board(foot, head, 0.05, 0.05), TIMBER), dyed(hoop, TIMBER), dyed(bag, BARKED) ]
}

/**
 * Everything of the yair that is not stone or net and does not move, in
 * the world's frame, coloured a vertex, for the pier's gear to be joined
 * with: the dark inside the wall, the stakes and their rope, the hurdle in
 * the eye, and what was left on the wall: the basket of the catch and the
 * net it was lifted with. `spare` is a phone's: no dip net, and the net on
 * the stakes is here too, still (`net.ts`).
 */
export function yairGear (yair: Yair, lay: SeededRng, spare: boolean): THREE.BufferGeometry[] {
  return [ ...core(yair), ...fence(yair, lay), ...hurdle(yair), ...basket(yair, lay), ...spare ? [ dyed(stillNet(yair), BARKED) ] : dipNet(yair) ]
}

// perf: trivial — some eight hundred triangles in the pier's gear, built
// once. Nothing per frame.
