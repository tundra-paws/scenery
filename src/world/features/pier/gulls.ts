// src/world/features/pier/gulls.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { elevationAt } from '../../shared/daylight.ts'
import type { Bird, Flock, Glide, Perch } from '../../shared/gulls.ts'
import { commitInstances } from '../../shared/instances.ts'
import { bird, createBirdGeometry, lump, mark, posed, wing } from '../../shared/lump.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { Pier } from '../../shared/pier.ts'
import { POST, POSTS } from './plan.ts'

/** The lumps a gull is drawn in: its body, its head, and a wing each side. */
export const LUMPS = 4

/** How many rings each lump is cut in (`createBirdGeometry`): enough for a wing's shoulder, wrist and hand, and on a phone for its shoulder and wrist. */
export const RINGS: Record<QualityTier, number> = { mobile: 2, desktop: 3, highEnd: 4 }

/**
 * A gull's measures, for a bird of size 1. Its body and its head, each as
 * half its width, half its height and half its length; and a wing: its
 * length from root to tip, half its width fore and aft, half its thickness,
 * and how far out from the middle its root is.
 */
const BODY = [ 0.17, 0.15, 0.46 ] as const
const HEAD = [ 0.1, 0.1, 0.18 ] as const
const WING = { span: 1.25, chord: 0.17, thick: 0.03, root: 0.08 } as const

/** How far a spread wing is held up from level, in radians, and how far a slow beat lifts and drops it. */
const DIHEDRAL = 0.1
const BEAT     = 0.13

/** How far a spread wing's wrist stands over the line from its shoulder to its tip, as a share of half its length, and how much more as the wing comes up: a gull's wings are an M from ahead. */
const BENT = 0.16
const FLEX = 0.07

/** The gull's two colours: the sea's one cold white, and for its wings and back that white gone toward the rock's grey. */
const WHITE  = new THREE.Color(PALETTE.foam)
const MANTLE = new THREE.Color(PALETTE.foam).lerp(new THREE.Color(PALETTE.rock), 0.4)

/**
 * A gull's feathers (`shared/plumage.ts`): a grey back, white fore and aft
 * of it and under; a white head with an eye and a bill of horn; and grey
 * wings, white under and along the trailing edge, their tips dipped in
 * black.
 */
const PLUMAGE = [
  [ MANTLE, { under: 1, edge: 1 }],
  [ WHITE, { tip: -0.3, eye: true }],
  [ MANTLE, { tip: 0.2, under: 1, edge: 1, bars: 0.45 }],
  [ MANTLE, { tip: 0.2, under: 1, edge: 1, bars: 0.45 }],
] as const

/** The way a bird looks, in its own frame: a wing is lifted by turning it about this. */
const AHEAD = new THREE.Vector3(1, 0, 0)

/** The turns that lay a lump's point toward the bird's tail, and toward its bill. */
const AFT  = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
const FORE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)

/** Module-scope scratch, so a step allocates nothing. */
const glide: Glide = { x: 0, y: 0, z: 0, yaw: 0, bank: 0, pitch: 0, spread: 0 }
const turn         = new THREE.Euler(0, 0, 0, 'YXZ')
const spin         = new THREE.Quaternion()
const place        = new THREE.Vector3()
const size         = new THREE.Vector3()

/**
 * Other birds drawn with a flight, in its mesh: so many lumps after the
 * gulls' own, coloured once and placed every step (the yair's, `features/yair/birds.ts`).
 */
export interface Guests {
  readonly lumps: number
  colour (mesh: THREE.InstancedMesh, first: number): void
  place (mesh: THREE.InstancedMesh, first: number, time: number): void
}

/** The gulls as they are drawn, and the one thing they do. */
export interface Flight {
  mesh: THREE.InstancedMesh

  /** Fly, or stand, as they do at `time` seconds. */
  fly (time: number): void
}

/** Several lots of guests as one, each drawn after the one before it. */
export function together (...lots: readonly Guests[]): Guests {
  return {
    lumps: lots.reduce((sum, lot) => sum + lot.lumps, 0),

    colour (mesh, first) {
      let from = first

      for (const lot of lots) {
        lot.colour(mesh, from)
        from += lot.lumps
      }
    },

    place (mesh, first, time) {
      let from = first

      for (const lot of lots) {
        lot.place(mesh, from, time)
        from += lot.lumps
      }
    },
  }
}

/**
 * Where a gull can stand, best first: the post on the pier's head, then
 * turn about the net poles and the other posts, so the two that never fly
 * are on the pier and on the nets.
 */
export function findPerches (pier: Pier): Perch[] {
  const posts = POSTS.map(({ along, across }): Perch => {
    const { x, z } = pier.place(along, across)

    return [ x, pier.jetty.deck + POST.tall, z ]
  })
  const poles = pier.poles.map(({ x, z, top }): Perch => [ x, top, z ])

  return [ posts.at(-1)!, poles[1]!, poles.at(-1)!, posts[0]!, poles[0]!, posts[1]!, ...poles.slice(2, -1) ]
}

/** Give one gull its colours and its feathers, once: the mesh's `index`th four lumps. */
export function dressGull (mesh: THREE.InstancedMesh, index: number): void {
  PLUMAGE.forEach(([ colour, marks ], part) => {
    mesh.setColorAt(index * LUMPS + part, colour)
    mark(mesh, index * LUMPS + part, marks)
  })
}

/** Put one gull where it is: body, head, and the two wings, spread or folded. Its four lumps are the mesh's `index`th four. */
export function poseGull (mesh: THREE.InstancedMesh, index: number, gull: Bird, held: Glide, time: number): void {
  const { spread } = held
  const stroke     = time * 2.6 + gull.phase * 3
  const beat       = DIHEDRAL + BEAT * Math.sin(stroke)
  const bent       = BENT + FLEX * Math.cos(stroke)

  bird.compose(place.set(held.x, held.y, held.z), spin.setFromEuler(turn.set(held.bank, held.yaw, held.pitch)), size.setScalar(gull.size * (1 - (held.gone ?? 0))))

  lump(mesh, index * LUMPS, [ 0, 0, 0 ], AFT, BODY)
  lump(mesh, index * LUMPS + 1, [ BODY[2] * 0.8, 0.12, 0 ], FORE, HEAD)

  // A wing spread is long and thin, its root at the shoulder, held a little
  // up and beating slowly, bent at the wrist and most as it rises; folded,
  // it is a short flat lump along the back.
  const half = WING.span / 2 * spread + 0.2 * (1 - spread)
  const up   = beat * spread

  for (const hand of [ -1, 1 ]) {
    // Spread, it points out to its own side and a little up; it folds by swinging back to point aft.
    spin.setFromAxisAngle(AHEAD, hand > 0 ? -up : Math.PI + up).slerp(AFT, 1 - spread)

    const out = (WING.root + half * Math.cos(up)) * spread + 0.07 * (1 - spread)

    wing(mesh, index * LUMPS + 2 + (hand + 1) / 2, [ -0.14 * (1 - spread), 0.06 + half * Math.sin(up) * spread, hand * out ], spin, [ WING.chord * spread + 0.06 * (1 - spread), WING.thick + 0.05 * (1 - spread), half ], hand, spread, bent)
  }
}

/**
 * The gulls (`shared/gulls.ts`): one instanced mesh, four lumps to a bird
 * (`shared/lump.ts`): a round body, a head, and two wings unfolded from
 * lumps, bent at the wrist. White, with a grey back and wings dipped in
 * black: the foam's white is the only white there is, and they are the sea's.
 *
 * `material` is the feathers every bird is drawn in (`shared/plumage.ts`).
 * The gulls that follow the boat are drawn by this too (`boat/followers.ts`),
 * and `guests` are drawn in this same mesh: one draw where one will do.
 */
export function createFlight<Kind extends Bird> (gulls: Flock<Kind>, material: THREE.Material, tier: QualityTier, name = 'pier-gulls', guests?: Guests): Flight {
  const first = gulls.birds.length * LUMPS
  const count = first + (guests?.lumps ?? 0)
  const mesh  = new THREE.InstancedMesh(createBirdGeometry(RINGS[tier], count), material, count)

  mesh.name          = name
  mesh.castShadow    = false
  mesh.receiveShadow = true
  mesh.frustumCulled = false

  gulls.birds.forEach((_, index) => {
    dressGull(mesh, index)
  })

  guests?.colour(mesh, first)

  const flight: Flight = {
    mesh,

    fly (time) {
      const elevation = elevationAt(time)

      let shown = false

      gulls.birds.forEach((gull, index) => {
        glide.gone = 0
        poseGull(mesh, index, gull, gulls.at(gull, time, elevation, glide), time)
        shown ||= glide.gone < 1
      })

      guests?.place(mesh, first, time)

      // Nothing is drawn of birds that are none of them there.
      mesh.visible = shown || guests !== undefined
      posed(mesh)
    },
  }

  flight.fly(0)
  commitInstances(mesh)

  return flight
}

// perf: trivial — one draw call (two with the sea's mirror), 96 triangles a
// bird, 64 on a phone. A step is the sun's height once, and for each bird a dozen sines and
// four matrices, and what its wings are told sent with them.
