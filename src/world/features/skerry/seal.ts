// src/world/features/skerry/seal.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'
import { smoothstep } from 'threejs-scenes/primitives'

import type { Haul, Seal, Swim } from '../../shared/skerry.ts'

/** Half a seal's length at size 1, in its own frame (x to its nose, y up off the rock). */
const LONG = 1.5

/**
 * The seal's girth along it, tail (0) to nose (1): half its breadth and
 * half its depth at each place. A grey seal: hind flippers held together
 * behind a short tapering tail, the body fullest a little aft of the
 * middle, no neck to speak of but a fold, a round skull and a long muzzle,
 * the nose a little Roman.
 */
const GIRTH: readonly (readonly [number, number, number])[] = [
  [ 0, 0.03, 0.03 ],
  [ 0.07, 0.11, 0.08 ],
  [ 0.17, 0.22, 0.17 ],
  [ 0.3, 0.37, 0.31 ],
  [ 0.45, 0.45, 0.4 ],
  [ 0.6, 0.41, 0.37 ],
  [ 0.72, 0.29, 0.28 ],
  [ 0.79, 0.24, 0.25 ],
  [ 0.86, 0.21, 0.2 ],
  [ 0.93, 0.14, 0.13 ],
  [ 0.98, 0.09, 0.08 ],
  [ 1, 0.02, 0.03 ],
]

/** How much of its depth the belly is pressed flat on the rock by its weight. */
const PRESSED = 0.62

/** Rings along it and corners round each ring, by tier. */
const RINGS: Record<QualityTier, readonly [number, number]> = { mobile: [ 11, 6 ], desktop: [ 17, 9 ], highEnd: [ 19, 10 ]}

/** Where its neck bends and its tail, as a place along it (0 to 1), and how far either side of that the bend is spread. */
const NECK = { at: 0.74, spread: 0.1 } as const
const HIPS = { at: 0.22, spread: 0.12 } as const

/** The head's angle up from level, flat on the rock and lifted; and the hind flippers'. */
const NOD  = [ -0.12, 0.75 ] as const
const CURL = [ -0.05, 0.85 ] as const

/**
 * A hind flipper, in the tail's frame (x back along it from the tail's
 * end, z out to the side): root, spread and tip, as a fan; and a fore
 * flipper at the body's side, where along it, how long and how far out.
 */
const HIND = [[ 0.06, 0.02 ], [ 0.02, 0.15 ], [ -0.4, 0.34 ], [ -0.48, 0.06 ]] as const
const FORE = { at: 0.62, long: 0.36, out: 0.16 } as const

/** How much of the one in the water shows when it is up, and how far its nose is tipped back to breathe. */
const AFLOAT = 0.3
const TIPPED = 1.05

/** How much darker than its coat its back is, and paler its belly; and its muzzle and flippers, darkest. */
const BACK  = -0.06
const BELLY = 0.09
const ENDS  = -0.05

/** Corners of a flipper: four, both faces drawn. */
const FLAP = 4

/** Module-scope scratch, so a step allocates nothing. */
const ahead  = new THREE.Vector3()
const up     = new THREE.Vector3()
const aside  = new THREE.Vector3()
const stand  = new THREE.Matrix4()
const bend   = new THREE.Matrix4()
const turn   = new THREE.Euler(0, 0, 0, 'YZX')
const centre = new THREE.Vector3()
const corner = new THREE.Vector3()
const facing = new THREE.Vector3()
const pivot  = new THREE.Vector3()
const swung  = new THREE.Vector3()
const scale  = new THREE.Vector3()
const tint   = new THREE.Color()

/** The bodies of all the seals, drawn as one. */
export interface Seals {
  mesh: THREE.Mesh

  /** Lay one hauled-out seal, the `index`th, as it holds itself now. */
  lay (index: number, seal: Seal, haul: Haul): void

  /** The one in the water, as far out of the sea at `level` as it is up. */
  swim (swim: Swim, level: number): void

  /** Say every seal has been laid for this step. */
  commit (): void
  dispose (): void
}

/** Half its breadth and half its depth at `along` (0 tail to 1 nose). */
function girthAt (along: number): [number, number] {
  const next = GIRTH.findIndex(([ at ]) => at >= along)

  if (next <= 0)
    return [ GIRTH[0]![1], GIRTH[0]![2] ]

  const [ a, wideA, deepA ] = GIRTH[next - 1]!
  const [ b, wideB, deepB ] = GIRTH[next]!
  const t                   = smoothstep(a, b, along)

  return [ wideA + (wideB - wideA) * t, deepA + (deepB - deepA) * t ]
}

/** Where the rings lie along the body: closer at the head and the tail, where it bends and narrows. */
function ringsAlong (count: number): number[] {
  return Array.from({ length: count }, (_, ring) => {
    const t = ring / (count - 1)

    return t - 0.06 * Math.sin(Math.PI * 2 * t)
  })
}

/**
 * The hauled-out seals and the one in the water, as one mesh whose every
 * vertex is placed each step: a seal is a body swept along its spine,
 * ring by ring, that bends at the neck to lift its head and at the hips
 * to lift its flippers, as a seal on a rock makes a banana of itself; a
 * pair of fans for its hind flippers, and a paddle at each side.
 *
 * `bodies` is how many it draws, the swimmer the last of them. Coloured
 * by vertex: darker along the back, pale under, the muzzle and flippers
 * darkest; `coats` says each one's colour.
 */
export function createSeals (tier: QualityTier, coats: readonly THREE.Color[], material: THREE.Material): Seals {
  const [ rings, round ] = RINGS[tier]
  const along            = ringsAlong(rings)
  const tube             = rings * round
  const each             = tube + FLAP * 4
  const bodies           = coats.length
  const position         = new Float32Array(bodies * each * 3)
  const normal           = new Float32Array(bodies * each * 3)
  const colour           = new Float32Array(bodies * each * 3)
  const index: number[]  = []

  coats.forEach((coat, body) => {
    const first = body * each

    for (let ring = 0; ring < rings; ring += 1)
      for (let side = 0; side < round; side += 1) {
        const angle = side / round * Math.PI * 2
        const under = Math.max(0, -Math.sin(angle))
        const ends  = smoothstep(0.86, 1, along[ring]!) + smoothstep(0.12, 0, along[ring]!)

        tint.copy(coat).offsetHSL(0, 0, BACK * Math.max(0, Math.sin(angle)) + BELLY * under + ENDS * ends)
        tint.toArray(colour, (first + ring * round + side) * 3)

        if (ring < rings - 1) {
          const a = first + ring * round + side
          const b = first + ring * round + (side + 1) % round

          index.push(a, b + round, b, a, a + round, b + round)
        }
      }

    for (let flap = 0; flap < 4; flap += 1) {
      const at = first + tube + flap * FLAP

      for (let point = 0; point < FLAP; point += 1)
        tint.copy(coat).offsetHSL(0, 0, ENDS * 1.5)
          .toArray(colour, (at + point) * 3)

      index.push(at, at + 1, at + 2, at, at + 2, at + 3, at, at + 2, at + 1, at, at + 3, at + 2)
    }
  })

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3))
  geometry.setIndex(index)

  const mesh = new THREE.Mesh(geometry, material)

  mesh.name          = 'seals'
  mesh.castShadow    = true
  mesh.receiveShadow = true

  // They lift and turn: never culled.
  mesh.frustumCulled = false

  const put = (at: number, point: THREE.Vector3): void => {
    point.applyMatrix4(stand)
    position[at * 3]     = point.x
    position[at * 3 + 1] = point.y
    position[at * 3 + 2] = point.z
  }

  const aim = (at: number, way: THREE.Vector3): void => {
    way.transformDirection(stand)
    normal[at * 3]     = way.x
    normal[at * 3 + 1] = way.y
    normal[at * 3 + 2] = way.z
  }

  /** The bend at `t` along the body: the neck's above it, the hips' below, each about its own pivot. */
  const bendAt = (t: number, lift: number, look: number, tail: number): THREE.Matrix4 => {
    const neck = smoothstep(NECK.at - NECK.spread, NECK.at + NECK.spread, t)
    const hips = smoothstep(HIPS.at + HIPS.spread, HIPS.at - HIPS.spread, t)

    if (neck > 0) {
      pivot.set(-LONG + 2 * LONG * NECK.at, girthAt(NECK.at)[1] * PRESSED, 0)
      turn.set(0, look * neck, (NOD[0] + (NOD[1] - NOD[0]) * lift) * neck)
    }
    else if (hips > 0) {
      pivot.set(-LONG + 2 * LONG * HIPS.at, girthAt(HIPS.at)[1] * PRESSED, 0)
      turn.set(0, 0, -(CURL[0] + (CURL[1] - CURL[0]) * tail) * hips)
    }
    else
      return bend.identity()

    return bend.makeRotationFromEuler(turn).setPosition(swung.copy(pivot).applyEuler(turn)
      .negate()
      .add(pivot))
  }

  /** One body, the `body`th, in the frame `stand` is set to. */
  const shape = (body: number, lift: number, look: number, tail: number): void => {
    const first = body * each

    along.forEach((t, ring) => {
      const [ wide, deep ] = girthAt(t)
      const curve          = bendAt(t, lift, look, tail)

      centre.set(-LONG + 2 * LONG * t, deep * PRESSED, 0)

      for (let side = 0; side < round; side += 1) {
        const angle = side / round * Math.PI * 2
        const y     = Math.max(Math.sin(angle), -PRESSED) * deep
        const at    = first + ring * round + side

        put(at, corner.set(centre.x, centre.y + y, Math.cos(angle) * wide).applyMatrix4(curve))
        aim(at, facing.set(0, Math.sin(angle) * wide, Math.cos(angle) * deep).transformDirection(curve))
      }
    })

    // The hind flippers, held together behind the tail and lifted with it; and the fore flippers, flat at its sides.
    const root = bendAt(0, lift, look, tail)

    for (let flap = 0; flap < 2; flap += 1) {
      const side           = flap * 2 - 1
      const hind           = first + tube + flap * FLAP
      const fore           = first + tube + (flap + 2) * FLAP
      const [ wide, deep ] = girthAt(FORE.at)
      const x              = -LONG + 2 * LONG * FORE.at

      HIND.forEach(([ back, out ], point) => {
        put(hind + point, corner.set(-LONG + back, 0.04 + out * 0.08, side * out).applyMatrix4(root))
        aim(hind + point, facing.set(0, 1, 0).transformDirection(root))
      })

      const paddle = [[ x + 0.08, 0.5, 0.9 ], [ x - 0.06, 0.45, 0.95 ], [ x - FORE.long, 0.02, 1 ], [ x - FORE.long + 0.12, 0.02, 1 ]] as const

      paddle.forEach(([ px, py, pz ], point) => {
        put(fore + point, corner.set(px, deep * py * PRESSED, side * (wide * pz + (point > 1 ? FORE.out : 0))))
        aim(fore + point, facing.set(0, 0.6, side * 0.8))
      })
    }
  }

  return {
    mesh,

    lay (body, seal, { lift, turn: look, tail }) {
      // Its frame: up is the way the rock's face looks, ahead is its heading laid on that face.
      up.set(...seal.lie)
      ahead.set(Math.cos(seal.yaw), 0, Math.sin(seal.yaw)).addScaledVector(up, -up.x * Math.cos(seal.yaw) - up.z * Math.sin(seal.yaw))
        .normalize()
      aside.crossVectors(ahead, up)
      stand.makeBasis(ahead, up, aside).setPosition(seal.x, seal.y, seal.z)
        .scale(scale.setScalar(seal.size))
      shape(body, lift, look, tail)
    },

    swim (swim, level) {
      // Stood on its tail in the water, nose back to breathe: as far up as it is, the head out and the rest under.
      turn.set(0, -swim.yaw, TIPPED)
      stand.makeRotationFromEuler(turn)
      corner.set(LONG * (2 * NECK.at - 1), 0, 0).applyMatrix4(stand)
      stand.setPosition(swim.x - corner.x, level - corner.y + AFLOAT * (swim.up * 2 - 1) - 0.25, swim.z - corner.z)

      if (swim.up <= 0.01)
        stand.makeScale(0, 0, 0)

      shape(bodies - 1, 0, 0, 0)
    },

    commit () {
      geometry.getAttribute('position').needsUpdate = true
      geometry.getAttribute('normal').needsUpdate   = true
    },

    dispose () {
      geometry.dispose()
      mesh.removeFromParent()
    },
  }
}

// perf: cheap — one mesh of every seal, some 300 triangles each (a phone:
// 140); a step places its 170 vertices (a phone: 80) through a matrix or
// two, and a bend's matrix a ring.
