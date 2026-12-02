// src/world/features/yair/birds.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import type { Ground } from '../../shared/ground.ts'
import { commitInstances } from '../../shared/instances.ts'
import { createLumpGeometry } from '../../shared/lump.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { Yair } from '../../shared/yair.ts'

/** Which stakes a gull stands on, counted from the fence's east end. A phone gets the idea of them. */
const STOOD: Record<QualityTier, readonly number[]> = { mobile: [ 0, 5 ], desktop: [ 0, 3, 5 ], highEnd: [ 0, 2, 3, 5 ]}

/** The lumps a standing gull is drawn in (body, head, two folded wings), and a heron (body, its neck in two, head, bill, and two legs). */
const GULL  = 4
const HERON = 7

/** A gull's body and head, each as half its width, half its height and half its length: the pier's gulls' own measures. */
const BODY = [ 0.17, 0.15, 0.46 ] as const
const HEAD = [ 0.1, 0.1, 0.18 ] as const

/** How far over a stake's head the middle of a standing gull is. */
const STANDS = 0.2

/**
 * The heron: how deep it will wade, how far apart the land is read along
 * its line, how big it is against the measures below (as the gulls are,
 * larger than life, to be seen at all), and how tall it stands to the
 * shoulder at size 1.
 */
const WADES    = 0.2
const STRIDE   = 0.25
const TALL     = 1.45
const SHOULDER = 0.62

/**
 * Its neck, in the bird's own frame (ahead, and up from the shoulder):
 * where it leaves the body, its crook and the head on the end of it, drawn
 * up as it waits; and the crook and the head when it has struck.
 */
const NECK   = { root: [ 0.24, 0.14 ], crook: [ 0.16, 0.42 ], head: [ 0.3, 0.64 ]} as const
const STRUCK = { crook: [ 0.5, 0.14 ], head: [ 0.8, -0.16 ]} as const

/**
 * How it fishes: every so many seconds it strikes, its neck going from
 * drawn up to out and down in this part of that time and back in this.
 */
const STRIKE = { every: 23, down: 0.012, held: 0.02, up: 0.06 } as const

/** The gull's two colours, and the heron's: the gull's mantle a little darker for its back, the gull's white for its neck, and a bill and legs the colour of dry grass. */
const WHITE  = new THREE.Color(PALETTE.foam)
const MANTLE = new THREE.Color(PALETTE.foam).lerp(new THREE.Color(PALETTE.rock), 0.4)
const SLATE  = new THREE.Color(PALETTE.foam).lerp(new THREE.Color(PALETTE.rock), 0.6)
const HORN   = new THREE.Color(PALETTE.grassDry).lerp(new THREE.Color(PALETTE.rock), 0.25)

/** The turns that lay a lump's point toward a bird's tail, toward its bill, and down. */
const AFT  = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
const FORE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
const DOWN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)

/** Module-scope scratch, so a step allocates nothing. */
const bird  = new THREE.Matrix4()
const part  = new THREE.Matrix4()
const turn  = new THREE.Euler(0, 0, 0, 'YXZ')
const spin  = new THREE.Quaternion()
const tilt  = new THREE.Quaternion()
const place = new THREE.Vector3()
const size  = new THREE.Vector3()
const point = new THREE.Vector3(0, 0, 1)
const way   = new THREE.Vector3()

/** The birds at the yair, and the one thing they do. */
export interface Birds {
  mesh: THREE.InstancedMesh

  /** Stand, look about and fish as they do at `time` seconds, the sea standing at `level`. */
  keep (time: number, level: number): void
}

/** Where the heron stands when the water inside the wall is at `level`: as far down its line as it can wade. 0 at the deep end, 1 at the beach. */
export function wadeTo (falls: Float32Array, level: number): number {
  for (let index = 0; index < falls.length; index += 1)
    if (falls[index]! >= level - WADES)
      return index === 0 ? 0 : (index - 1 + (level - WADES - falls[index - 1]!) / Math.max(falls[index]! - falls[index - 1]!, 1e-6)) / (falls.length - 1)

  return 1
}

/** One lump of a bird, placed and turned in the bird's own frame (x ahead, y up, z to its right) and carried to where the bird is. */
function lump (mesh: THREE.InstancedMesh, index: number, at: readonly [number, number, number], turned: THREE.Quaternion, scale: readonly [number, number, number]): void {
  part.compose(place.set(...at), turned, size.set(...scale))
  mesh.setMatrixAt(index, part.premultiply(bird))
}

/** A lump from one place to another in the bird's own upright plane (ahead, up), blunt where it begins: a length of neck. */
function limb (mesh: THREE.InstancedMesh, index: number, from: readonly [number, number], to: readonly [number, number], thick: number): void {
  way.set(to[0] - from[0], to[1] - from[1], 0)

  const half = way.length() / 2

  lump(mesh, index, [ from[0] + way.x * 0.45, from[1] + way.y * 0.45, 0 ], tilt.setFromUnitVectors(point, way.normalize()), [ thick, thick, half * 1.15 ])
}

/**
 * The birds that wait on the yair: a few gulls, each on the head of a
 * stake, head to wind, looking about; and one heron, which wades the pool
 * the ebb leaves and goes up the strand before the flood, stock still but
 * for its head, and now and then strikes.
 *
 * One instanced mesh of the lump every bird here is made of, lit as the
 * pier's gulls are, and so their program. A pure function of the time and
 * the height of the sea.
 */
export function createBirds (yair: Yair, ground: Ground, wind: readonly [number, number], tier: QualityTier, material: THREE.Material): Birds {
  const stood = STOOD[tier].map(stake => yair.stakes[Math.min(stake, yair.stakes.length - 1)]!)
  const mesh  = new THREE.InstancedMesh(createLumpGeometry(), material, stood.length * GULL + HERON)
  const first = stood.length * GULL

  // A bird at rest stands head to wind.
  const upwind = Math.atan2(wind[1], -wind[0])

  // The land along the heron's line, from the deep of the pool up to the beach, made to rise all the way.
  const [ deep, top ] = yair.wade
  const samples       = Math.max(2, Math.round(Math.hypot(top.x - deep.x, top.z - deep.z) / STRIDE) + 1)
  const falls         = Float32Array.from({ length: samples }, (_, index) => ground.heightAt(deep.x + (top.x - deep.x) * index / (samples - 1), deep.z + (top.z - deep.z) * index / (samples - 1)))

  for (let index = 1; index < samples; index += 1)
    falls[index] = Math.max(falls[index]!, falls[index - 1]! + 1e-4)

  // It looks down the strand toward the eye, where the fish go.
  const along = Math.atan2(-(yair.eye.z - deep.z), yair.eye.x - deep.x)

  mesh.name          = 'yair-birds'
  mesh.castShadow    = false
  mesh.receiveShadow = true
  mesh.frustumCulled = false

  stood.forEach((_, index) => {
    mesh.setColorAt(index * GULL, WHITE)
    mesh.setColorAt(index * GULL + 1, WHITE)
    mesh.setColorAt(index * GULL + 2, MANTLE)
    mesh.setColorAt(index * GULL + 3, MANTLE)
  })

  for (const [ index, colour ] of [ SLATE, WHITE, WHITE, WHITE, HORN, HORN, HORN ].entries())
    mesh.setColorAt(first + index, colour)

  const birds: Birds = {
    mesh,

    keep (time, level) {
      stood.forEach((stake, index) => {
        const looks = upwind + 0.5 * Math.sin(time * 0.13 + index * 2.1) + 0.2 * Math.sin(time * 0.47 + index)

        bird.compose(place.set(stake.x, stake.top + STANDS, stake.z), spin.setFromEuler(turn.set(0, looks, 0)), size.setScalar(0.9 + 0.08 * Math.sin(index * 3.7)))

        lump(mesh, index * GULL, [ 0, 0, 0 ], AFT, BODY)
        lump(mesh, index * GULL + 1, [ BODY[2] * 0.8, 0.12, 0 ], FORE, HEAD)

        for (const hand of [ -1, 1 ])
          lump(mesh, index * GULL + 2 + (hand + 1) / 2, [ -0.14, 0.06, hand * 0.07 ], AFT, [ 0.06, 0.08, 0.2 ])
      })

      // The water inside the wall is the sea's, or the pool's when the sea has gone from round it.
      const far = wadeTo(falls, Math.max(level, yair.held))
      const x   = deep.x + (top.x - deep.x) * far
      const z   = deep.z + (top.z - deep.z) * far
      const at  = Math.min(samples - 2, Math.floor(far * (samples - 1)))
      const y   = falls[at]! + (falls[at + 1]! - falls[at]!) * (far * (samples - 1) - at)

      // Drawn up, 0, to struck, 1: down in a blink, held, and slowly back.
      const beat   = time / STRIKE.every % 1
      const struck = Math.min(1, beat / STRIKE.down) * (1 - Math.min(1, Math.max(0, beat - STRIKE.down - STRIKE.held) / STRIKE.up))
      const looks  = along + 0.28 * Math.sin(time * 0.071) + 0.1 * Math.sin(time * 0.31 + 1)
      const bill   = 0.12 + 0.8 * struck
      const crook  = [ NECK.crook[0] + (STRUCK.crook[0] - NECK.crook[0]) * struck, SHOULDER + NECK.crook[1] + (STRUCK.crook[1] - NECK.crook[1]) * struck ] as const
      const head   = [ NECK.head[0] + (STRUCK.head[0] - NECK.head[0]) * struck, SHOULDER + NECK.head[1] + (STRUCK.head[1] - NECK.head[1]) * struck ] as const

      bird.compose(place.set(x, y, z), spin.setFromEuler(turn.set(0, looks, 0)), size.setScalar(TALL))

      // Its body, tail down; its neck from the shoulder by the crook to the head; and its bill out from that.
      lump(mesh, first, [ 0.03, SHOULDER + 0.02, 0 ], spin.setFromEuler(turn.set(0.32, -Math.PI / 2, 0)), [ 0.12, 0.14, 0.3 ])
      limb(mesh, first + 1, [ NECK.root[0], SHOULDER + NECK.root[1] ], crook, 0.05)
      limb(mesh, first + 2, crook, head, 0.04)

      tilt.setFromUnitVectors(point, way.set(Math.cos(bill), -Math.sin(bill), 0))
      lump(mesh, first + 3, [ head[0] + way.x * 0.03, head[1] + way.y * 0.03, 0 ], tilt, [ 0.05, 0.055, 0.1 ])
      lump(mesh, first + 4, [ head[0] + way.x * 0.2, head[1] + way.y * 0.2, 0 ], tilt, [ 0.02, 0.022, 0.15 ])

      for (const hand of [ -1, 1 ])
        lump(mesh, first + 5 + (hand + 1) / 2, [ -0.03, SHOULDER * 0.47, hand * 0.05 ], DOWN, [ 0.022, 0.022, SHOULDER * 0.5 ])

      mesh.instanceMatrix.needsUpdate = true
    },
  }

  birds.keep(0, yair.held)
  commitInstances(mesh)

  return birds
}

// perf: trivial — one draw call, eight triangles a lump: 150 on a desktop.
// A step is a dozen sines and nineteen matrices.
