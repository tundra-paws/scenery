// src/world/features/peats/lay.ts
import * as THREE from 'three'
import type { QualityTier, SeededRng } from 'threejs-scenes'
import { createNoise3D } from 'threejs-scenes/primitives'

import { PALETTE } from '../../shared/palette.ts'
import { RICKLES, SPREAD, TURNED } from '../../shared/peats.ts'
import type { Bank, PeatStack, Peats } from '../../shared/peats.ts'
import { PEAT } from './cutting.ts'

/** A peat: as long as the spade is deep, a hand thick, the spade's width. */
const LONG  = 0.44
const THICK = 0.13
const WIDE  = 0.17

/** Room in the mesh, on the largest tier. Half as many again as this moss lays. */
const ROOM = 1100

/** How far apart the spread peats lie: across the bank's top, and along it. A phone has every other row. */
const ROW  = 0.46
const LINE = 0.5

/** How far from the middle of the road nothing is laid: its worn width, and a little. */
const ROAD = 1

/** How far apart the rickles stand along their row. */
const RICKLE: Record<QualityTier, number> = { mobile: 1.6, desktop: 1.1, highEnd: 1.1 }

/** How a peat is coloured by how long it has dried: the cut's wet black, to the grey-brown a dry one goes on the outside. */
const DRY = PEAT.clone().lerp(new THREE.Color(PALETTE.path), 0.8)
  .offsetHSL(0, -0.1, 0.02)

/** A stack's courses: their height, and where its walls give over to its roof, as a part of its height. */
const COURSE = 0.17
const EAVE   = 0.64

/** The roof's half width at its ridge. */
const RIDGE = 0.22

/** Module-scope scratch. */
const dummy = new THREE.Object3D()
const tint  = new THREE.Color()
const up    = new THREE.Vector3()
const turn  = new THREE.Quaternion()
const yaw   = new THREE.Quaternion()
const tilt  = new THREE.Quaternion()
const pitch = new THREE.Euler()
const Y     = new THREE.Vector3(0, 1, 0)

/** Where the peats go, and how many have gone. */
interface Hand {
  readonly mesh: THREE.InstancedMesh
  readonly lay:  SeededRng
  laid:          number
}

/** A peat, cut square and left a little out of square by the spade: a box whose corners are each pushed a little. */
export function createPeatGeometry (seed: number): THREE.BufferGeometry {
  const box      = new THREE.BoxGeometry(1, 1, 1)
  const noise    = createNoise3D(seed)
  const position = box.getAttribute('position')

  // Keyed on where a corner is, so a corner's three copies move together.
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)

    position.setXYZ(index, x * (1 + noise.sample(x, y, z) * 0.12), y * (1 + noise.sample(y + 3, z, x) * 0.2), z * (1 + noise.sample(z + 7, x, y) * 0.16))
  }

  box.computeVertexNormals()
  box.deleteAttribute('uv')

  return box
}

/** Put one peat: its middle, how it is turned, and how much it has dried. */
function put (hand: Hand, at: THREE.Vector3, rotation: THREE.Quaternion, dried: number): void {
  if (hand.laid >= hand.mesh.instanceMatrix.count)
    return

  dummy.position.copy(at)
  dummy.quaternion.copy(rotation)
  dummy.scale.set(LONG * hand.lay.range(0.85, 1.1), THICK * hand.lay.range(0.85, 1.15), WIDE * hand.lay.range(0.9, 1.1))
  dummy.updateMatrix()

  hand.mesh.setMatrixAt(hand.laid, dummy.matrix)
  hand.mesh.setColorAt(hand.laid, tint.copy(PEAT).lerp(DRY, Math.min(1, Math.max(0, dried + hand.lay.range(-0.12, 0.12))))
    .offsetHSL(0, 0, hand.lay.range(-0.03, 0.03)))
  hand.laid += 1
}

/** Which way is up from the drawn land at a place: its facet's normal, near enough. */
function uphill (surface: (x: number, z: number) => number, x: number, z: number): THREE.Vector3 {
  return up.set(surface(x - 0.3, z) - surface(x + 0.3, z), 0.6, surface(x, z - 0.3) - surface(x, z + 0.3)).normalize()
}

/**
 * The peats off the spade, thrown up onto the bank's top and left lying flat
 * in rows to dry their skins: blackest by the face, where they came off
 * today. A phone has every other row.
 */
function spread (hand: Hand, peats: Peats, surface: (x: number, z: number) => number, tier: QualityTier): void {
  const step = tier === 'mobile' ? ROW * 2 : ROW

  for (const bank of peats.banks) {
    for (let across = SPREAD[1] - 0.15; across > SPREAD[0]; across -= step)
      lie(hand, peats, bank, surface, across, (SPREAD[1] - across) / (SPREAD[1] - SPREAD[0]) * 0.5)

    for (let across = TURNED[0]; across < TURNED[1]; across += step)
      lie(hand, peats, bank, surface, across, 0.65 + (across - TURNED[0]) / (TURNED[1] - TURNED[0]) * 0.3)
  }
}

/** One row of peats lying flat along a bank, `across` from its face, all as dry as `dried`. None lies in another bank's cutting, or on the road. */
function lie (hand: Hand, peats: Peats, bank: Bank, surface: (x: number, z: number) => number, across: number, dried: number): void {
  const { lay } = hand

  for (let along = -bank.half + 0.25; along < bank.half - 0.2; along += LINE) {
    const { x, z } = peats.place(bank, across + lay.range(-0.08, 0.08), along + lay.range(-0.08, 0.08))

    if (lay.next() < 0.12 || peats.inCut(x, z) || peats.distanceToSpur(x, z) < ROAD)
      continue

    turn.setFromUnitVectors(Y, uphill(surface, x, z))
    yaw.setFromAxisAngle(Y, Math.atan2(-bank.face[1], bank.face[0]) + Math.PI / 2 + lay.range(-0.35, 0.35))
    put(hand, dummy.position.set(x, surface(x, z) + THICK * 0.45, z), turn.multiply(yaw), dried)
  }
}

/**
 * Last week's peats, raised off the wet into rickles on the old cut-over
 * below the floor: four stood on end and leant together, and one laid over
 * their heads, for the wind to go through. Drier than the spread.
 */
function rickle (hand: Hand, peats: Peats, surface: (x: number, z: number) => number, tier: QualityTier): void {
  const { lay } = hand

  for (const bank of peats.banks)
    for (let along = -bank.half + 0.4; along < bank.half - 0.3; along += RICKLE[tier]) {
      const { x, z } = peats.place(bank, RICKLES + lay.range(-0.25, 0.25), along + lay.range(-0.15, 0.15))
      const ground   = surface(x, z)

      if (peats.inCut(x, z) || peats.distanceToSpur(x, z) < ROAD)
        continue

      const round    = lay.range(0, Math.PI)

      for (let side = 0; side < 4; side += 1) {
        const angle = round + side * Math.PI / 2

        // Stood on end, its foot out from the middle, its head leant in.
        tilt.setFromAxisAngle(up.set(-Math.sin(angle), 0, Math.cos(angle)), 0.32)
        yaw.setFromAxisAngle(Y, -angle)
        turn.setFromAxisAngle(up.set(0, 0, 1), Math.PI / 2)
        put(hand, dummy.position.set(x + Math.cos(angle) * 0.13, ground + LONG * 0.45, z + Math.sin(angle) * 0.13), tilt.multiply(yaw).multiply(turn), 0.75)
      }

      yaw.setFromAxisAngle(Y, round + lay.range(-0.2, 0.2))
      put(hand, dummy.position.set(x, ground + LONG * 0.92, z), yaw, 0.85)
    }
}

/** A stack's half width at a height over its foot: straight walls, then a roof of courses stepping in to the ridge. */
export function stackHalfAt (stack: PeatStack, height: number): number {
  const eave = stack.high * EAVE

  return height <= eave ? stack.wide / 2 : stack.wide / 2 - (stack.wide / 2 - RIDGE) * (height - eave) / (stack.high - eave)
}

/**
 * A stack's skin, laid as a wall is, each course leant the other way to the
 * one under it so the rain runs off the outside, and the roof's courses
 * stepping in to a ridge. Only the sides that can be seen: a side against a
 * wall is not laid.
 */
function build (hand: Hand, stack: PeatStack, tier: QualityTier): void {
  const { lay } = hand
  const where   = (across: number, along: number, height: number): THREE.Vector3 => dummy.position.set(
    stack.x + stack.across[0] * across + stack.along[0] * along,
    stack.foot + height,
    stack.z + stack.across[1] * across + stack.along[1] * along,
  )
  const facing = Math.atan2(-stack.along[1], stack.along[0])
  const every  = tier === 'mobile' ? 2 : 1
  const eave   = stack.high * EAVE
  const sides  = stack.against ? [ 1 ] : [ 1, -1 ]

  for (let course = 0; course * COURSE < stack.high - COURSE * 0.5; course += every) {
    const height = course * COURSE + COURSE * 0.5
    const half   = stackHalfAt(stack, height)
    const lean   = (course & 1 ? 1 : -1) * 0.28
    const roof   = height > eave ? -0.5 : 0
    const length = stack.half - (height > eave ? (height - eave) * 0.5 : 0)
    const inner  = stack.against ? -stack.wide / 2 + WIDE : -half + WIDE * 0.5

    // The long sides, stretchers end to end, leant one way or the other.
    for (const side of sides)
      for (let along = -length + LONG / 2; along <= length - LONG / 2 + 0.01; along += LONG * 1.04) {
        yaw.setFromAxisAngle(Y, facing + (side < 0 ? Math.PI : 0))
        turn.setFromEuler(pitch.set(roof, 0, lean))
        put(hand, where(side * (half - WIDE * 0.4), along + lay.range(-0.03, 0.03), height), yaw.multiply(turn), 0.9)
      }

    // The two ends, headers across them.
    for (const end of [ -1, 1 ])
      for (let across = inner; across <= half - WIDE * 0.5; across += WIDE * 2.6) {
        yaw.setFromAxisAngle(Y, facing + Math.PI / 2)
        turn.setFromEuler(pitch.set(0, 0, lean))
        put(hand, where(across, end * (length - WIDE * 0.4), height), yaw.multiply(turn), 0.9)
      }
  }
}

/**
 * Every peat on the island as one instanced mesh, in the world's own frame:
 * spread on the banks' tops, raised in rickles below them, and built into
 * the stacks at the house and the kiln. `surface` is the land as it is drawn.
 */
export function layPeats (geometry: THREE.BufferGeometry, material: THREE.Material, peats: Peats, surface: (x: number, z: number) => number, lay: SeededRng, tier: QualityTier): THREE.InstancedMesh {
  const hand = { mesh: new THREE.InstancedMesh(geometry, material, ROOM), lay, laid: 0 }

  spread(hand, peats, surface, tier)
  rickle(hand, peats, surface, tier)
  for (const stack of peats.stacks)
    build(hand, stack, tier)

  hand.mesh.name          = 'peats'
  hand.mesh.count         = hand.laid
  hand.mesh.castShadow    = true
  hand.mesh.receiveShadow = true

  return hand.mesh
}

// perf: cheap — one draw call (two with its shadow pass). Some 720 peats of
// 12 triangles on desktop (8.7k), under 400 on a phone. Laid once.
