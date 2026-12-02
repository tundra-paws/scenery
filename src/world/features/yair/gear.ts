// src/world/features/yair/gear.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'

import { board } from '../../shared/boards.ts'
import { PALETTE } from '../../shared/palette.ts'
import { DARK, paint } from '../../shared/roof.ts'
import type { Stake, Yair } from '../../shared/yair.ts'
import { CORE, HURDLE, STAKE } from './plan.ts'

/** Wood as the sea leaves it, the same where the tide covers it and the weed has it, and rope. */
const TIMBER = new THREE.Color(PALETTE.timber)
const SODDEN = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.wrack), 0.5)
  .multiplyScalar(0.6)

const ROPE = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.sand), 0.5)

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
 * Everything of the yair that is not stone or net and does not move, in
 * the world's frame, coloured a vertex, for the pier's gear to be joined
 * with: the dark inside the wall, the stakes and their rope, and the hurdle
 * in the eye.
 */
export function yairGear (yair: Yair, lay: SeededRng): THREE.BufferGeometry[] {
  return [ ...core(yair), ...fence(yair, lay), ...hurdle(yair) ]
}

// perf: trivial — some six hundred triangles in the pier's gear, built
// once. Nothing per frame.
