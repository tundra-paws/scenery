// src/world/features/tufts/heather.ts
import * as THREE from 'three'
import type { QualityTier, SeededRng } from 'threejs-scenes'

import { ROUND, createClumpGeometry, fanStrip } from '../../shared/clump.ts'
import { commitInstances, tellHolds, tellReach } from '../../shared/instances.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { MOOR_FOOT } from '../../shared/moor.ts'
import { PALETTE } from '../../shared/palette.ts'
import { FOOT, HABIT, HALF } from '../../shared/plume.ts'
import { scatterOnGround } from '../../shared/scatter.ts'
import type { World } from '../../world.ts'


/** Bushes tried for, by tier. Fewer stand: each is kept by the heather's share where it falls. */
const COUNT: Record<QualityTier, number> = { mobile: 1700, desktop: 5200, highEnd: 7000 }

/**
 * A bush, on a unit width: the cards of sprigs it is (`shared/plume.ts`),
 * how long each is, how far from the bush's middle the ones round it are
 * rooted, and how far from upright they lean out, from and to. The first
 * stands in the middle, all but upright.
 */
const CARDS: Record<QualityTier, number> = { mobile: 4, desktop: 5, highEnd: 6 }
const SPRIG                              = 0.62
const ROOT                               = 0.1
const LEAN                               = [ 0.28, 0.56 ] as const

/** How far a bush keeps from the path, the house and the way to its door, the walls, and the cairn. */
const OFF_PATH  = 2.2
const OFF_HOUSE = 1.4
const OFF_DYKE  = 0.8
const OFF_CAIRN = 5
const OFF_BURN  = 0.7

/** A bush's width, from the smallest to the largest, and how high it stands on that. */
const WIDTH = [ 0.8, 1.6 ] as const
const RISE  = [ 0.8, 1.2 ] as const

/** Module-scope scratch, so placing a bush allocates nothing. */
const dummy = new THREE.Object3D()
const tint  = new THREE.Color()
const dark  = new THREE.Color(PALETTE.face)
const straw = new THREE.Color(PALETTE.grassDry)

/** How high the island's rock may stand over the ground where a bush still grows: none on a crag. */
const BARE = 0.05

/**
 * One bush of heather: cards of sprigs rooted round its middle and leaning
 * out of it, so from any side some face the eye and from above none is on
 * edge. One triangle a card: a fan, its point under the ground.
 */
export function createBushGeometry (tier: QualityTier): THREE.BufferGeometry {
  const strips = Array.from({ length: CARDS[tier] }, (_, card) => fanStrip(card * ROUND, SPRIG * HALF[HABIT.heather], {
    long: SPRIG,
    lean: card === 0 ? 0.08 : LEAN[0] + (LEAN[1] - LEAN[0]) * (0.5 + 0.5 * Math.sin(card * 1.7)),
    foot: FOOT[HABIT.heather],
    root: card === 0 ? 0 : ROOT,
  }))

  return createClumpGeometry(strips, HABIT.heather)
}

/** Whether a bush may stand here: off every way and wall and the peat banks, clear of the cairn and off the crags. */
function clear (world: World, x: number, z: number): boolean {
  const { path, shelter, infield, summit, burn, mill, yard, peats } = world

  return path.distanceTo(x, z) > OFF_PATH &&
    shelter.distanceTo(x, z) > OFF_HOUSE &&
    shelter.distanceToSpur(x, z) > OFF_HOUSE &&
    mill.distanceTo(x, z) > OFF_HOUSE &&
    mill.distanceToSpur(x, z) > OFF_HOUSE &&
    yard.distanceTo(x, z) > OFF_HOUSE &&
    yard.distanceToSpur(x, z) > OFF_HOUSE &&
    peats.distanceTo(x, z) > OFF_HOUSE &&
    peats.distanceToSpur(x, z) > OFF_HOUSE &&
    infield.distanceTo(x, z) > OFF_DYKE &&
    burn.distanceTo(x, z) > burn.pool.half + OFF_BURN &&
    !infield.inField(x, z) &&
    Math.hypot(x - summit.x, z - summit.z) > OFF_CAIRN &&
    world.crags.standsAt(x, z) <= BARE
}

/** Pick the colour of one bush's bloom: browned or darkened by its age. */
function bloom (rng: SeededRng, out: THREE.Color): THREE.Color {
  return out.set(PALETTE.heather)
    .lerp(dark, rng.range(0, 0.15))
    .lerp(straw, rng.next() < 0.25 ? rng.range(0.2, 0.5) : 0)
    .offsetHSL(0, 0, rng.range(0, 0.08))
}

/**
 * The heather on the hill as one instanced mesh, in the grass's material so
 * the two are one program and lean in one wind.
 *
 * Bushes stand where the moor's rule says heather grows, thickest where it
 * has the hill to itself, and only on the open hill: never on a way, under a
 * wall, in the field or on the cairn's spill.
 */
export function plantHeather (world: World, rng: SeededRng, material: THREE.Material): THREE.InstancedMesh {
  const { ground, moor } = world
  const place            = rng.fork('heather:place')
  const keep             = rng.fork('heather:keep')

  const spots = scatterOnGround({
    ground,
    rng:   place,
    count: COUNT[world.quality.tier],

    accept (spot) {
      return (spot.height - ground.waterLevel) / ground.relief > MOOR_FOOT &&
        moor.heatherAt(spot.x, spot.z, spot.height, spot.slope) > keep.next()
    },
  })

  const mesh = new THREE.InstancedMesh(createBushGeometry(world.quality.tier), material, spots.length)
  let kept   = 0

  for (const spot of spots) {
    const width = place.range(WIDTH[0], WIDTH[1])

    dummy.position.set(spot.x, spot.height - 0.04, spot.z)
    dummy.rotation.set(place.range(-0.12, 0.12), place.range(0, Math.PI * 2), place.range(-0.12, 0.12))
    dummy.scale.set(width, width * place.range(RISE[0], RISE[1]), width * place.range(0.8, 1.1))
    dummy.updateMatrix()
    bloom(place, tint)

    if (!clear(world, spot.x, spot.z))
      continue

    mesh.setMatrixAt(kept, dummy.matrix)
    mesh.setColorAt(kept, tint)
    kept += 1
  }

  mesh.count         = kept
  mesh.name          = 'heather'
  mesh.receiveShadow = true

  // A few thousand knee-high bushes: the sea gives back the hill's bloom
  // from the land's own colour under them.
  keepOutOfMirror(mesh)
  tellReach(mesh)
  tellHolds(mesh, 1)
  commitInstances(mesh)

  return mesh
}

// perf: cheap — one draw call, no shadow pass, in the grass's program. Five
// triangles a bush on desktop, four on a phone, and some three bushes in
// five of those tried for stand: about 16k triangles on desktop, 4k on a phone. Placed once; the lean is
// the grass's own shader, the sprigs its fragments' (`shared/plume.ts`).
