// src/world/features/peats/body.ts
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { SeededRng } from 'threejs-scenes'

import { PALETTE } from '../../shared/palette.ts'
import type { PeatStack, Peats } from '../../shared/peats.ts'
import { DARK, paint } from '../../shared/roof.ts'
import { PEAT, cutBanks, finish } from './cutting.ts'
import { stackHalfAt } from './lay.ts'

/** How far inside a stack's skin of laid peats its heart is. */
const HEART = 0.12

/** How far under its foot a stack's heart goes, so a fall in the ground never shows under it. */
const SUNK = 0.4

/** Peats tumbled in, between the laid ones: a stack's heart, darker than its dried skin. */
const TUMBLED = PEAT.clone().lerp(new THREE.Color(PALETTE.path), 0.45)

/** The creel's straw, gone dark with the wet peat carried in it; the spade's shaft, and its iron. */
const CREEL = new THREE.Color(PALETTE.barley).lerp(new THREE.Color(PALETTE.groundFill), 0.75)
  .multiplyScalar(0.8)
const SHAFT = new THREE.Color(PALETTE.timber)

/** The creel: its radius at the foot and at the mouth, and its height. */
const BASKET = [ 0.26, 0.36, 0.52 ] as const

/** Which bank the spade was left in, and where along its face; how far back from the face, and how it leans. */
const SPADE = { bank: 0, along: 0.55, back: 0.35, lean: 0.3 } as const

/** Module-scope scratch. */
const toward = new THREE.Vector3()
const Y      = new THREE.Vector3(0, 1, 0)
const lie    = new THREE.Quaternion()

/**
 * A stack's heart: a long loaf the shape of the stack, a little inside the
 * skin of laid peats, so what shows between them is peat, not daylight. A
 * side against a wall goes straight up the wall.
 */
function heart (stack: PeatStack): THREE.BufferGeometry {
  const top   = stack.high - 0.1
  const eave  = stack.high * 0.64
  const right = [[ stackHalfAt(stack, 0) - HEART, -SUNK ], [ stackHalfAt(stack, eave) - HEART, eave ], [ stackHalfAt(stack, top) - HEART, top ]] as const
  const left  = stack.against ? [[ -stack.wide / 2, top ], [ -stack.wide / 2, -SUNK ]] : right.map(([ across, up ]) => [ -across, up ]).reverse()
  const shape = new THREE.Shape([ ...right, ...left ].map(([ across, up ]) => new THREE.Vector2(across, up)))
  const long  = stack.half * 2 - 0.2
  const loaf  = new THREE.ExtrudeGeometry(shape, { depth: long, bevelEnabled: false })

  // The shape's x is across the stack and its y up; it is drawn out along z.
  loaf.translate(0, 0, -long / 2)
  loaf.applyMatrix4(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(stack.across[0], 0, stack.across[1]),
    Y,
    new THREE.Vector3(stack.along[0], 0, stack.along[1]),
  ))
  loaf.translate(stack.x, stack.foot, stack.z)

  return paint(loaf, () => TUMBLED)
}

/** A rod from one place to another: a thin square bar. */
function rod (from: THREE.Vector3, to: THREE.Vector3, thick: number, colour: THREE.Color): THREE.BufferGeometry {
  const bar = new THREE.BoxGeometry(thick, from.distanceTo(to), thick)

  bar.applyQuaternion(lie.setFromUnitVectors(Y, toward.copy(to).sub(from)
    .normalize()))
  bar.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2)

  return paint(bar, () => colour)
}

/**
 * What was left at the banks: the spade stood in the top of the first bank
 * where its cutting stopped, its shaft leant back; and the creel at the
 * road's end, full, waiting for a back to carry it.
 */
function left (peats: Peats, surface: (x: number, z: number) => number): THREE.BufferGeometry[] {
  const bank   = peats.banks[SPADE.bank]!
  const foot   = peats.place(bank, -SPADE.back, bank.half * SPADE.along)
  const ground = surface(foot.x, foot.z)
  const blade  = new THREE.Vector3(foot.x, ground - 0.12, foot.z)
  const neck   = new THREE.Vector3(foot.x, ground + 0.18, foot.z)
  const head   = neck.clone().add(toward.set(-bank.face[0] * SPADE.lean, 1, -bank.face[1] * SPADE.lean)
    .normalize()
    .multiplyScalar(1.05))

  const end    = peats.road.at(-1)!
  const basket = new THREE.LatheGeometry([ new THREE.Vector2(0.001, 0), new THREE.Vector2(BASKET[0], 0), new THREE.Vector2(BASKET[1], BASKET[2]), new THREE.Vector2(BASKET[1] - 0.05, BASKET[2]) ], 7)
  const load   = new THREE.CylinderGeometry(BASKET[1] - 0.04, BASKET[1] - 0.04, 0.12, 7).translate(0, BASKET[2] - 0.02, 0)
  const at     = surface(end.x, end.z) - 0.04

  return [
    rod(blade, neck, 0.05, DARK),
    rod(new THREE.Vector3(foot.x, ground + 0.02, foot.z), new THREE.Vector3(foot.x, ground + 0.02, foot.z).addScaledVector(toward.set(bank.along[0], 0, bank.along[1]), 0.12), 0.05, DARK),
    rod(neck, head, 0.045, SHAFT),
    paint(basket.translate(end.x, at, end.z), () => CREEL),
    paint(load.translate(end.x, at, end.z), () => PEAT),
  ]
}

/**
 * Everything of the peats that is not a peat, as one geometry in the world's
 * frame, coloured per vertex: the banks' cuttings, the stacks' hearts, the
 * spade and the creel. `surface` is the land as it is drawn.
 */
export function createBodyGeometry (peats: Peats, surface: (x: number, z: number) => number, lay: SeededRng): THREE.BufferGeometry {
  const cuttings = { position: [] as number[], colour: [] as number[] }

  cutBanks(cuttings, peats, surface, lay)

  const parts = [ finish(cuttings), ...peats.stacks.map(heart), ...left(peats, surface) ]

  for (const part of parts) {
    part.deleteAttribute('uv')

    if (part.index)
      throw new Error('peats: every part of the body is unindexed')
  }

  const body = mergeGeometries(parts)

  for (const part of parts)
    part.dispose()

  body.computeVertexNormals()
  body.computeBoundingBox()
  body.computeBoundingSphere()

  return body
}

// perf: cheap — the cuttings' 2k triangles, the stacks' hearts 24, the spade
// and the creel under a hundred. Built once.
