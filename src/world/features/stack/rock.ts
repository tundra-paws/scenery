// src/world/features/stack/rock.ts
import * as THREE from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSeededRng } from 'threejs-scenes/primitives'

import { PALETTE } from '../../shared/palette.ts'
import { PILLAR } from '../../shared/stack-site.ts'
import type { Stack } from '../../shared/stack.ts'

/**
 * The angle under which two faces of the rock that meet are shaded as one
 * surface: a block's face the weather has bent (`Quarry.weathered`), and the
 * next block's on the same bed, round into each other; a bed's edge on its
 * ledge, or a joint's corner, stays sharp.
 */
const CREASE = THREE.MathUtils.degToRad(38)

/** Facets round the cap. */
const ROUND = 13


/** The cap: how far its lip hangs out over the rock and down, and how high its crown stands over the top bed. */
const LIP        = { out: 1.07, down: 0.45 } as const
const CROWN_TURF = 0.9

/** Turf colours on the cap: the meadow's two greens, the drier where the wind takes it. */
const GREEN = new THREE.Color(PALETTE.grass)
const DRY   = new THREE.Color(PALETTE.grassDry)
const EARTH = new THREE.Color(PALETTE.peat).lerp(new THREE.Color(PALETTE.grass), 0.35)

/** Module-scope scratch. */
const ab     = new THREE.Vector3()
const ac     = new THREE.Vector3()
const facing = new THREE.Vector3()
const shade  = new THREE.Color()

type Point = readonly [number, number, number]

/** Triangles as a flat list, each turned so its face looks `out`. */
class Facets {
  readonly positions: number[] = []

  readonly colours: number[] = []

  triangle (a: Point, b: Point, c: Point, out: Point, colour?: THREE.Color): void {
    ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])
    facing.crossVectors(ab, ac)

    const [ second, third ] = facing.x * out[0] + facing.y * out[1] + facing.z * out[2] < 0 ? [ c, b ] : [ b, c ]

    this.positions.push(...a, ...second, ...third)

    if (colour)
      for (let corner = 0; corner < 3; corner += 1)
        this.colours.push(colour.r, colour.g, colour.b)
  }

  quad (a: Point, b: Point, c: Point, d: Point, out: Point, colour?: THREE.Color): void {
    this.triangle(a, b, c, out, colour)
    this.triangle(a, c, d, out, colour)
  }

  geometry (): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry()

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))

    if (this.colours.length > 0)
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3))

    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()

    return geometry
  }
}

/**
 * All the island's living rock as one geometry, in the world's own frame:
 * the stack's pillar, door and stumps, as the layout cut them into their
 * blocks (`stack.rock`, `shared/bedrock.ts`), and the crags where the same
 * beds break out of the hill (`crags.rock`). A bed's edge stands dark and
 * the ledge at its foot holds the snow, each its own facet; what the
 * weather has only bent is shaded round (`CREASE`).
 */
export function createRockGeometry (...bodies: readonly Float32Array[]): THREE.BufferGeometry {
  const geometry  = new THREE.BufferGeometry()
  const positions = new Float32Array(bodies.reduce((sum, body) => sum + body.length, 0))

  bodies.reduce((at, body) => {
    positions.set(body, at)

    return at + body.length
  }, 0)

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))

  const creased = toCreasedNormals(geometry, CREASE)

  geometry.dispose()
  creased.computeBoundingBox()
  creased.computeBoundingSphere()

  return creased
}

/**
 * The turf on the pillar's top, which nobody has stood on: a lip hung over
 * the rock's edge, and a low crown, the meadow's greens in patches, the
 * earth showing at the lip where it has torn.
 */
export function createCapGeometry (stack: Stack, level: number): THREE.BufferGeometry {
  const facets     = new Facets()
  const rng        = createSeededRng(stack.seed).fork('stack:cap')
  const [ mx, mz ] = stack.middleAt(PILLAR.tall)

  const ring = (height: number, out: number, rise: number): Point[] => Array.from({ length: ROUND }, (_, step) => {
    const angle  = step / ROUND * Math.PI * 2
    const radius = stack.radiusAt(angle, PILLAR.tall - 0.01) * out

    return [ mx + Math.cos(angle) * radius, level + height + rise, mz + Math.sin(angle) * radius ] as const
  })

  const lip    = ring(PILLAR.tall - LIP.down, LIP.out, 0)
  const brow   = ring(PILLAR.tall + 0.2, LIP.out * 0.99, 0)
  const crown  = ring(PILLAR.tall + 0.2, 0.55, CROWN_TURF * 0.7)
  const middle = [ mx, level + PILLAR.tall + 0.2 + CROWN_TURF, mz ] as const
  const under  = [ mx, level + PILLAR.tall - LIP.down, mz ] as const

  for (let step = 0; step < ROUND; step += 1) {
    const next  = (step + 1) % ROUND
    const angle = (step + 0.5) / ROUND * Math.PI * 2
    const out   = [ Math.cos(angle), 0.3, Math.sin(angle) ] as const

    facets.quad(lip[step]!, lip[next]!, brow[next]!, brow[step]!, out, shade.copy(EARTH).lerp(GREEN, rng.range(0, 0.6)))
    facets.quad(brow[step]!, brow[next]!, crown[next]!, crown[step]!, [ out[0], 1, out[2] ], shade.copy(GREEN).lerp(DRY, rng.range(0, 0.9)))
    facets.triangle(crown[step]!, crown[next]!, middle, [ 0, 1, 0 ], shade.copy(GREEN).lerp(DRY, rng.range(0.2, 1)))

    // Its underside, where it hangs out past the blocks under it: earth.
    facets.triangle(lip[step]!, lip[next]!, under, [ 0, -1, 0 ], EARTH)
  }

  return facets.geometry()
}

// perf: built once: the rock is the layouts' own triangles, handed to the
// GPU as they are, the stack's and the crags' in one buffer, and 78 of turf.
