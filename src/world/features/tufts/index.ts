// src/world/features/tufts/index.ts
import * as THREE from 'three'
import { clamp, dot, hash, instanceIndex, normalWorldGeometry, positionGeometry, sin, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'
import { createNoise3D } from 'threejs-scenes/primitives'

import { ROUND, createClumpGeometry, fanStrip } from '../../shared/clump.ts'
import { commitInstances, disposeInstances, tellHolds, tellReach } from '../../shared/instances.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import type { LitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { displaceInstances, floatAttribute, vec4Attribute } from '../../shared/nodes.ts'
import { PALETTE } from '../../shared/palette.ts'
import { FOOT, HABIT, HALF, by, plume } from '../../shared/plume.ts'
import type { Plumed } from '../../shared/plume.ts'
import { scatterOnGround } from '../../shared/scatter.ts'
import { growth } from '../../shared/surface.ts'
import type { Wind } from '../../shared/wind.ts'
import type { Feature, World } from '../../world.ts'
import { plantBracken } from './bracken.ts'
import { plantHeather } from './heather.ts'


const COUNT: Record<QualityTier, number> = { mobile: 800, desktop: 2600, highEnd: 4200 }

/** How far from the middle of the path the grass is trodden out, from the shelter's walls, and from the way to its door. */
const OFF_PATH    = 1.9
const OFF_SHELTER = 0.9
const OFF_SPUR    = 1.1

/** How much of the ground may be heather before the grass gives it up. */
const IN_HEATHER = 0.4

/** How far from the middle of a field wall the grass is kept: its foot, and the strip a scythe misses. */
const OFF_DYKE = 0.6

/** How far past the burn's own water its stones and its wet reach: no grass in either. */
const OFF_BURN = 0.55

/** Length of a blade before it is leant and scaled; the cards of blades a tussock is, and how far from upright they lean out. */
const BLADE                              = 0.8
const CARDS: Record<QualityTier, number> = { mobile: 3, desktop: 4, highEnd: 4 }
const SPLAY                              = 0.3

/**
 * How far a tuft's tip goes downwind, as a fraction of its height: what it
 * keeps even in a lull, what a full gust adds, and the shiver on top of both.
 */
const LEAN   = 0.16
const SWAY   = 0.5
const SHIVER = 0.08

/**
 * How much of a fall a tussock's blades hold against a bush of heather's
 * sprigs (`shared/plume.ts`: a blade holds none to speak of), how white
 * what is held is, and from how high up a clump, in its own measure, the
 * frost furs it.
 */
const HOLDS = 0.25
const HELD  = 0.94
const CAP   = [ 0.14, 0.36 ] as const

/**
 * How much of the light on a blade's far side comes through it, a sprig's
 * and a frond's, and how slowly that falls off round a clump
 * (`LitMaterial.letThrough`): a low sun behind a bed of bracken lights it.
 */
const THROUGH = [ 0.6, 0.45, 0.7 ] as const
const SLANT   = 1.6

/**
 * How many of the grass's tufts a whole fall buries (`snow.low`): the low
 * ones are under it, and are not sent to be drawn till it thaws off them.
 * The heather and the bracken stand higher, and all of them stand through.
 */
const BURIED = 0.5

/** How much of a crown's colour the frost takes where it is hardest (`shared/frost.ts`): less than the snow, it is a fur. */
const HOARY = 0.65

/** Module-scope scratch, so placing an instance allocates nothing. */
const dummy = new THREE.Object3D()
const tint  = new THREE.Color()

/** How high the island's rock may stand over the ground where a tuft still grows: none on a crag. */
const BARE = 0.05

/** One tussock: cards of blades (`shared/plume.ts`) leaning apart from one root. One triangle a card. */
function createTuftGeometry (tier: QualityTier): THREE.BufferGeometry {
  return createClumpGeometry(Array.from({ length: CARDS[tier] }, (_, card) => fanStrip(card * ROUND, BLADE * HALF[HABIT.grass], { long: BLADE, lean: SPLAY, foot: FOOT[HABIT.grass] })), HABIT.grass)
}

/** Whether feet go here, a wall stands here or the ground was dug: off every way, house, wall and bank, and out of the field. */
function trodden (world: World, x: number, z: number): boolean {
  const built = [ world.shelter, world.mill, world.yard, world.pier, world.peats, world.noost, world.kelp, world.catch ]

  return world.path.distanceTo(x, z) < OFF_PATH ||
    built.some(place => place.distanceTo(x, z) < OFF_SHELTER || place.distanceToSpur(x, z) < OFF_SPUR) ||
    world.infield.distanceTo(x, z) < OFF_DYKE ||
    world.burn.distanceTo(x, z) < world.burn.pool.half + OFF_BURN ||
    world.infield.inField(x, z) ||
    world.crags.standsAt(x, z) > BARE
}

/**
 * Let a tuft material lean and sway with the wind: the bend, as where each
 * vertex goes once its instance has been placed.
 *
 * The foot stays planted and the tip goes furthest, by the square of the
 * height. Every tuft reads the gust where it stands, so a front crossing the
 * meadow is seen to cross it, and shivers a little out of step with its
 * neighbours. `aReach` is how tall the instance was stretched (`tellReach`).
 */
function swayInWind (material: LitMaterial, wind: Wind): void {
  displaceInstances(material, placed => {
    const gust   = wind.nodes.gust(placed.xz)
    const shiver = sin(dot(wind.nodes.frame(placed.xz), vec2(149, -113)))
    const lean   = gust.mul(SWAY).add(LEAN)
      .add(shiver.mul(SHIVER).mul(gust.mul(0.6).add(0.4)))
    const up    = clamp(positionGeometry.y.div(BLADE), 0, 1)
    const reach = up.mul(up).mul(floatAttribute('aReach'))
      .mul(BLADE)

    return placed
      .add(vec3(wind.direction[0], 0, wind.direction[1]).mul(lean)
        .mul(reach))
      .sub(vec3(0, lean.mul(lean).mul(reach)
        .mul(0.35), 0))
  })
}

/** How much frost a clump's crown takes on its blades turned from the sun (`shared/frost.ts`): a fur on the tips, none at the foot. */
function rimed ({ frost }: World): Node<'float'> {
  return frost.nodes.on(normalWorldGeometry).mul(smoothstep(CAP[0], CAP[1], positionGeometry.y))
    .mul(HOARY)
}

/**
 * What a clump is on one fragment of one of its cards (`shared/plume.ts`):
 * every clump its own, by the number of its instance, and holding as much
 * of the hill's fall as its kind does (`aHolds`).
 */
function plumed ({ snow }: World): Plumed {
  const card = vec4Attribute('card')
  const one  = varying(hash(instanceIndex)) as unknown as Node<'float'>

  return plume(vec4(card.x, card.y, card.z.add(one.mul(911)), card.w), snow.nodes.over.mul(floatAttribute('aHolds')))
}

/** Grass tufts on the gentle, low ground, in patches, the heather on the hill above it (`heather.ts`) and the bracken between (`bracken.ts`): three instanced meshes in one material, leaning with the wind. */
export function createTufts (world: World): Feature {
  let mesh: THREE.InstancedMesh | null    = null
  let heather: THREE.InstancedMesh | null = null
  let bracken: THREE.InstancedMesh | null = null
  let planted                             = 0

  return {
    name: 'tufts',

    build ({ scene, rng }) {
      const { ground } = world
      const place      = rng.fork('tufts:place')
      const patches    = createNoise3D(rng.fork('tufts:patches').int(1, 1_000_000))

      const spots = scatterOnGround({
        ground,
        rng:   place,
        count: COUNT[world.quality.tier],

        accept (spot) {
          const above = spot.height - ground.waterLevel

          // Above the sand, below the bare tops, only where the patch noise
          // says grass grows (an even carpet reads as texture, clumps read as
          // plants), and off the steep ground. In order of cost: the slope is
          // fourteen times the patch lookup, so it is asked last.
          return above > 1.1 &&
            above < ground.relief * 0.5 &&
            patches.fbm(spot.x * 0.03, 9.1, spot.z * 0.03, 2) > -0.08 &&
            spot.slope < 0.2 &&
            world.moor.heatherAt(spot.x, spot.z, spot.height, spot.slope) < IN_HEATHER
        },
      })

      const geometry = createTuftGeometry(world.quality.tier)

      const material = createLitMaterial(world, { name: 'growth', flatShading: false, side: THREE.DoubleSide })
      const drawn    = plumed(world)
      const habit    = vec4Attribute('card').w

      // A blade sheds the rain; a sprig's top and a fallen frond's rib hold
      // the snow, in pads; the frost furs all three.
      material.sheds()
      material.snows(world.snow.nodes, drawn.pad.mul(HELD), { dusted: true })
      material.rimes(world.frost.nodes, rimed(world))

      swayInWind(material, world.wind)

      // Read on the card, which sways with its clump. What is no blade,
      // sprig or pinna is not drawn; what is, is thin, and a low sun shows
      // through it.
      material.finish(growth(habit, drawn, vec4Attribute('card').y))
      material.maskNode = drawn.shown.greaterThan(0.5)
      material.letThrough(by(habit, THROUGH).mul(drawn.pad.oneMinus()), SLANT)

      mesh = new THREE.InstancedMesh(geometry, material, spots.length)
      mesh.name          = 'tufts'
      mesh.receiveShadow = true

      // Thousands of blades, a hand high: the sea gives back the meadow's
      // colour from the ground under them, and the ripples would lose them.
      keepOutOfMirror(mesh)

      let kept = 0

      for (const spot of spots) {
        const size = place.range(0.7, 1.7)

        dummy.position.set(spot.x, spot.height - 0.05, spot.z)
        dummy.rotation.set(0, place.range(0, Math.PI * 2), 0)
        dummy.scale.set(size, size * place.range(0.8, 1.4), size)
        dummy.updateMatrix()
        tint.set(place.next() < 0.3 ? PALETTE.grassDry : PALETTE.grass).offsetHSL(0, 0, place.range(-0.05, 0.08))

        // Nothing grows where feet go, under a wall, or where the ground was
        // dug. Left out after its draws are taken, so every other tuft stays
        // where it was.
        if (trodden(world, spot.x, spot.z))
          continue

        mesh.setMatrixAt(kept, dummy.matrix)
        mesh.setColorAt(kept, tint)
        kept += 1
      }

      mesh.count = kept
      planted    = kept

      tellReach(mesh)
      tellHolds(mesh, HOLDS)
      commitInstances(mesh)

      // The hill's heather and the bracken under it share the grass's
      // material, and so its program.
      heather = plantHeather(world, rng, material)
      bracken = plantBracken(world, rng, material)
      scene.add(mesh, heather, bracken)
    },

    // They were set down in no order, so the first so many are a thinner
    // scatter of the same tufts.
    update () {
      if (mesh)
        mesh.count = Math.round(planted * (1 - BURIED * world.snow.low.value))
    },

    dispose () {
      heather?.geometry.dispose()
      heather?.removeFromParent()
      heather?.dispose()
      bracken?.geometry.dispose()
      bracken?.removeFromParent()
      bracken?.dispose()
      disposeInstances(mesh)
      mesh    = null
      heather = null
      bracken = null
    },
  }
}

// perf: cheap in triangles — three draw calls, no shadow pass. Four triangles
// a tussock, three on a phone: 2k on the mobile tier, 10k on desktop, half of
// that while a whole fall of snow lies, and the heather's bushes and the
// bracken's clumps (`heather.ts`, `bracken.ts`). The cost is in the fragments:
// a card is worked out a pixel (`shared/plume.ts`) and most of it thrown
// away. Placed once; the sway is four sines a vertex in the shader, from the
// wind's one uniform, and a step is one multiply on the CPU.
