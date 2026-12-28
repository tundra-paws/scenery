// src/world/features/tufts/bracken.ts
import * as THREE from 'three'
import type { QualityTier, SeededRng } from 'threejs-scenes'

import { ROUND, createClumpGeometry } from '../../shared/clump.ts'
import type { Strip } from '../../shared/clump.ts'
import { commitInstances, tellHolds, tellReach } from '../../shared/instances.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { HABIT, HALF } from '../../shared/plume.ts'
import { scatterOnGround } from '../../shared/scatter.ts'
import type { World } from '../../world.ts'


/** Clumps tried for, by tier. Fewer stand: each is kept by the bracken's share where it falls. */
const COUNT: Record<QualityTier, number> = { mobile: 900, desktop: 2400, highEnd: 3400 }

/**
 * A frond, on a unit clump, as `[out, up]`: where its stalk leaves the
 * ground, the knee where the blade begins and falls over, and its tip; how
 * much the tips of a clump differ in height; and how far along its card
 * the knee is: where the pattern's first pinnae leave the rib
 * (`shared/plume.ts`). A dying frond stands on its stalk and hangs from
 * there.
 */
const FOOT  = [ 0.05, -0.05 ] as const
const KNEE  = [ 0.3, 0.46 ] as const
const TIP   = [ 1.04, 0.1 ] as const
const DROOP = 0.08
const BLADE = 0.4

/** How wide the card is at the knee, as a part of the frond's own width: the lowest pinnae are the longest, and are not to be cut. */
const BROAD = 1.12

/** Fronds in a clump, by tier: a phone's clumps are fewer-fronded, and the bed's rust on the land carries the rest. */
const FRONDS: Record<QualityTier, number> = { mobile: 3, desktop: 5, highEnd: 5 }

/** How much of a fall a frond holds, against a tussock's: it is thin and springy and sheds most of it, so a bed stands rust through the white. */
const HOLDS = 0.3

/** How far a clump keeps from the house, the mill, the yard and their ways, and from the cairn. */
const OFF_HOUSE = 1.6
const OFF_CAIRN = 5

/** A clump's spread, from the smallest to the largest, and its height against that. */
const WIDTH = [ 0.75, 1.35 ] as const
const RISE  = [ 0.7, 1.05 ] as const

/** Module-scope scratch, so placing a clump allocates nothing. */
const dummy = new THREE.Object3D()
const tint  = new THREE.Color()
const dark  = new THREE.Color(PALETTE.face)
const gold  = new THREE.Color(PALETTE.barley)
const green = new THREE.Color(PALETTE.grassDry)

/** How high the island's rock may stand over the ground where a clump still grows: none on a crag. */
const BARE = 0.05

/**
 * One clump of bracken: a few fronds round a crown, each a card
 * (`shared/plume.ts`) that climbs its stalk and falls over at the knee, the
 * rib and its pinnae drawn on it: a triangle for the stalk, a point at the
 * ground, and one for the blade, a point at its tip.
 */
export function createFrondGeometry (fronds: number): THREE.BufferGeometry {
  const strips: Strip[] = Array.from({ length: fronds }, (_, frond) => {
    const reach = 0.85 + 0.15 * Math.sin(frond * 1.7)
    const tip   = [ TIP[0] * reach, TIP[1] + DROOP * Math.sin(frond * 2.9) ] as const
    const long  = Math.hypot(KNEE[0] - FOOT[0], KNEE[1] - FOOT[1]) + Math.hypot(tip[0] - KNEE[0], tip[1] - KNEE[1])

    return { bearing: frond * ROUND, half: long * HALF[HABIT.bracken], stations: [[ ...FOOT, 0, 0 ], [ ...KNEE, BLADE, BROAD ], [ ...tip, 1.04, 0 ]]}
  })

  return createClumpGeometry(strips, HABIT.bracken)
}

/** Whether a clump may stand here: off the buildings, the yard and the ways to their doors, clear of the cairn and off the crags. */
function clear (world: World, x: number, z: number): boolean {
  const { shelter, summit, mill, yard, peats, noost, kelp } = world

  return [ shelter, mill, yard, peats, noost, kelp, world.catch ].every(built => built.distanceTo(x, z) > OFF_HOUSE && built.distanceToSpur(x, z) > OFF_HOUSE) &&
    Math.hypot(x - summit.x, z - summit.z) > OFF_CAIRN &&
    world.crags.standsAt(x, z) <= BARE
}

/** The colour of one clump: rust, some of it browner, some still going over from the yellow, a few the barley's gold. */
function turned (rng: SeededRng, out: THREE.Color): THREE.Color {
  const late = rng.next()

  out.set(PALETTE.bracken)

  if (late < 0.18)
    out.lerp(green, rng.range(0.35, 0.6))
  else if (late < 0.34)
    out.lerp(gold, rng.range(0.3, 0.55))
  else
    out.lerp(dark, rng.range(0, 0.25))

  return out.offsetHSL(0, rng.range(-0.04, 0.04), rng.range(-0.03, 0.06))
}

/**
 * The bracken on the lower hill as one instanced mesh, in the grass's
 * material, so it is the same program and leans in the same wind.
 *
 * Clumps stand where the bracken's rule says it grows, thickest in the
 * middle of a bed, and the land under them is the same rust
 * (`terrain/land.ts`), so a bed reads from across the sound.
 */
export function plantBracken (world: World, rng: SeededRng, material: THREE.Material): THREE.InstancedMesh {
  const { ground, bracken } = world
  const place               = rng.fork('bracken:place')
  const keep                = rng.fork('bracken:keep')

  const spots = scatterOnGround({
    ground,
    rng:   place,
    count: COUNT[world.quality.tier],

    accept (spot) {
      return bracken.brackenAt(spot.x, spot.z, spot.height, spot.slope) > keep.next()
    },
  })

  const mesh = new THREE.InstancedMesh(createFrondGeometry(FRONDS[world.quality.tier]), material, spots.length)
  let kept   = 0

  for (const spot of spots) {
    const width = place.range(WIDTH[0], WIDTH[1])

    dummy.position.set(spot.x, spot.height - 0.05, spot.z)
    dummy.rotation.set(place.range(-0.1, 0.1), place.range(0, Math.PI * 2), place.range(-0.1, 0.1))
    dummy.scale.set(width, width * place.range(RISE[0], RISE[1]), width)
    dummy.updateMatrix()
    turned(place, tint)

    if (!clear(world, spot.x, spot.z))
      continue

    mesh.setMatrixAt(kept, dummy.matrix)
    mesh.setColorAt(kept, tint)
    kept += 1
  }

  mesh.count         = kept
  mesh.name          = 'bracken'
  mesh.receiveShadow = true

  // Knee-high fronds by the thousand: the sea gives back the beds from the
  // land's own rust under them.
  keepOutOfMirror(mesh)
  tellReach(mesh)
  tellHolds(mesh, HOLDS)
  commitInstances(mesh)

  return mesh
}

// perf: cheap — one draw call, no shadow pass, in the grass's program.
// Ten triangles a clump on desktop, six on a phone: 2.4k clumps and 24k
// triangles on desktop, 900 and 5k on a phone. Placed once; the lean is
// the grass's own shader, the fronds its fragments' (`shared/plume.ts`).
