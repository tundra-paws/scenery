// src/world/features/wood/timber.ts
import * as THREE from 'three'

import type { SprayCard } from '../../shared/foliage.ts'

/** What is no spray says so: a card of nothing. */
const NO_CARD: SprayCard = [ 0, 0, 0, 0 ]

/** A card's corners: across it and along it, two triangles. */
const CORNERS = [[ -1, 0 ], [ 1, 0 ], [ 1, 1 ], [ -1, 0 ], [ 1, 1 ], [ -1, 1 ]] as const

/** Module-scope scratch. */
const UP    = new THREE.Vector3(0, 1, 0)
const EAST  = new THREE.Vector3(1, 0, 0)
const along = new THREE.Vector3()
const u     = new THREE.Vector3()
const v     = new THREE.Vector3()
const a     = new THREE.Vector3()
const b     = new THREE.Vector3()
const n     = new THREE.Vector3()

/** A cross-section of a limb: where its middle is and how thick it is there. */
export interface Ring {
  at:     THREE.Vector3
  radius: number
}

/** What a tree gives to the wind: where it is rooted, and how tall it stands over that. */
export interface Rooted {
  x:      number
  z:      number
  foot:   number
  height: number
}

/**
 * A spray of leaves (`shared/foliage.ts`): the wood it hangs from, where its
 * tip is, the way across it (a unit vector) and how wide half of it is; the
 * way the light is to take it, which is its crown's and not its own (a crown
 * is lit as one round thing, whichever way a card in it is turned); its key
 * and how much of its leaf it has; and the phase it is tossed in.
 */
export interface Hung {
  from:    THREE.Vector3
  to:      THREE.Vector3
  across:  THREE.Vector3
  half:    number
  facing:  THREE.Vector3
  key:     number
  leaf:    number
  flutter: number
}

/**
 * Everything of the wood, written triangle by triangle into one geometry.
 *
 * Coloured per vertex, in world space: a limb is round (its normals are a
 * tube's), a cut end flat, a spray a card. Beside its place and its colour
 * every vertex carries `sway`: the foot of the tree it belongs to (which
 * gust it reads), how far it goes with a gust (the square of its height up
 * the tree, so a foot stays planted and a top travels), and, for a leaf,
 * the phase it flutters in; and `card`, where on its spray it is
 * (`SprayCard`), nothing for wood. Wood that is cut and stacked sways none.
 */
export interface Timber {

  /** Whatever is written next belongs to this tree and sways with it. `null` for what lies still. */
  root (tree: Rooted | null): void

  /** A tapered tube through the rings, `sides` round. A ring of no radius closes it to a point. */
  limb (rings: readonly Ring[], sides: number, colourOf: (ring: number, side: number) => THREE.Color): void

  /** A flat end: a fan of `sides` triangles facing along `axis`. */
  disc (at: THREE.Vector3, axis: THREE.Vector3, radius: number, sides: number, colour: THREE.Color): void

  /** A spray of leaves: one card, two triangles. */
  spray (hung: Hung, colour: THREE.Color): void

  /** Triangles written so far. */
  readonly triangles: number

  /** The finished geometry: `position`, `normal`, `color`, `sway` and `card`. */
  build (): THREE.BufferGeometry
}

/** Two unit vectors square to `axis` and to each other, into `u` and `v`. */
function frame (axis: THREE.Vector3): void {
  u.crossVectors(axis, Math.abs(axis.y) > 0.9 ? EAST : UP).normalize()
  v.crossVectors(axis, u).normalize()
}

/** The point of a ring at `turn` round it, into `out`. Uses the frame in `u` and `v`. */
function rim (ring: Ring, turn: number, out: THREE.Vector3): THREE.Vector3 {
  return out.copy(ring.at)
    .addScaledVector(u, Math.cos(turn) * ring.radius)
    .addScaledVector(v, Math.sin(turn) * ring.radius)
}

export function createTimber (): Timber {
  const position: number[] = []
  const normal: number[]   = []
  const colour: number[]   = []
  const sway: number[]     = []
  const card: number[]     = []

  let rooted: Rooted | null = null

  /** One corner of a triangle: where, facing which way, what colour; and for a spray's, its phase and its place on its card. */
  function vertex (at: THREE.Vector3, facing: THREE.Vector3, tint: THREE.Color, flutter = 0, on: SprayCard = NO_CARD): void {
    position.push(at.x, at.y, at.z)
    normal.push(facing.x, facing.y, facing.z)
    colour.push(tint.r, tint.g, tint.b)
    card.push(...on)

    if (rooted) {
      const up = Math.max(0, (at.y - rooted.foot) / rooted.height)

      sway.push(rooted.x, rooted.z, up * up * rooted.height, flutter)
    }
    else
      sway.push(0, 0, 0, 0)
  }

  /** A flat triangle. */
  function triangle (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3, tint: THREE.Color): void {
    n.subVectors(q, p).cross(along.subVectors(r, p))
      .normalize()
    vertex(p, n, tint)
    vertex(q, n, tint)
    vertex(r, n, tint)
  }

  /** A corner of a limb: on a ring's rim, facing out from its middle. */
  function round (ring: Ring, turn: number, tint: THREE.Color): void {
    n.set(0, 0, 0).addScaledVector(u, Math.cos(turn))
      .addScaledVector(v, Math.sin(turn))
    vertex(rim(ring, turn, a), n, tint)
  }

  return {
    get triangles () {
      return position.length / 9
    },

    root (tree) {
      rooted = tree
    },

    limb (rings, sides, colourOf) {
      // One frame for the whole limb, from its foot to its tip, so its sides
      // run straight up it and do not twist.
      frame(along.subVectors(rings.at(-1)!.at, rings[0]!.at).normalize())

      for (let ring = 1; ring < rings.length; ring += 1) {
        const lower = rings[ring - 1]!
        const upper = rings[ring]!

        for (let side = 0; side < sides; side += 1) {
          const from = side / sides * Math.PI * 2
          const to   = (side + 1) / sides * Math.PI * 2
          const tint = colourOf(ring - 1, side)

          round(lower, from, tint)
          round(lower, to, tint)
          round(upper, from, tint)

          if (upper.radius > 0) {
            round(lower, to, tint)
            round(upper, to, tint)
            round(upper, from, tint)
          }
        }
      }
    },

    disc (at, axis, radius, sides, tint) {
      const ring = { at, radius }

      frame(axis)

      for (let side = 0; side < sides; side += 1)
        triangle(at, rim(ring, side / sides * Math.PI * 2, a), rim(ring, (side + 1) / sides * Math.PI * 2, b), tint)
    },

    spray ({ from, to, across, half, facing, key, leaf, flutter }, tint) {
      for (const [ side, far ] of CORNERS) {
        a.lerpVectors(from, to, far).addScaledVector(across, side * half)
        vertex(a, facing, tint, flutter, [ side, far, key, leaf ])
      }
    },

    build () {
      const geometry = new THREE.BufferGeometry()

      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3))
      geometry.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 4))
      geometry.setAttribute('card', new THREE.Float32BufferAttribute(card, 4))
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()

      return geometry
    },
  }
}

// perf: cheap — plain arrays filled once at build, seventeen numbers a
// corner, and copied into five attributes. Nothing here runs after that.
