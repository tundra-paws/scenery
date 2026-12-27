// src/world/features/geese/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { createGeese } from '../../shared/geese.ts'
import type { Geese, Wingbeat } from '../../shared/geese.ts'
import { commitInstances, disposeInstances } from '../../shared/instances.ts'
import { bird, createBirdGeometry, lump, mark, posed, wing } from '../../shared/lump.ts'
import type { Marks } from '../../shared/lump.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { createFeathers } from '../../shared/plumage.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'

/** The lumps a goose is drawn in: its body, its neck held out before it, and a wing each side; and the rings each is cut in: they are far off, and on a phone a wing is its wrist and its tip. */
const LUMPS                              = 4
const RINGS: Record<QualityTier, number> = { mobile: 1, desktop: 2, highEnd: 3 }

/** How much over life-size a goose is drawn: they are only ever seen from far below, and a skein has to read as birds. */
const DRAWN = 1.3

/**
 * A goose's measures, for a bird of size 1. Its body and its neck, each as
 * half its width, half its height and half its length; and a wing: half its
 * length from root to tip, half its width fore and aft, half its thickness,
 * and how far out from the middle its root is.
 */
const BODY = [ 0.21, 0.19, 0.62 ] as const
const NECK = [ 0.075, 0.075, 0.47 ] as const
const WING = { half: 0.76, chord: 0.26, thick: 0.035, root: 0.12 } as const

/** How far a wing's wrist stands over the line from shoulder to tip, as a share of half its length, and how much more with the wing low, about to come up. */
const BENT = 0.12
const FLEX = 0.2

/**
 * The grey goose's two colours, both the island's own: the rock's grey gone
 * toward the brown of a moorit fleece, and for its wings that taken darker,
 * toward the near black of the flock's faces.
 */
const GREY  = new THREE.Color(PALETTE.rock).lerp(new THREE.Color(PALETTE.moorit), 0.45)
const WINGS = new THREE.Color(PALETTE.rock).lerp(new THREE.Color(PALETTE.moorit), 0.45)
  .lerp(new THREE.Color(PALETTE.face), 0.4)

/**
 * A goose's feathers (`shared/plumage.ts`), a lump each: a barred body,
 * pale under and white at the stern; a neck with a bill of horn on the end
 * of it; and wings whose flight feathers are darker than their coverts.
 */
const PLUMAGE: readonly (readonly [THREE.Color, Marks])[] = [
  [ GREY, { under: 0.6, edge: 0.5, bars: 0.9 }],
  [ GREY, { tip: -0.16, bars: 0.4 }],
  [ WINGS, { edge: -0.8, bars: 0.8 }],
  [ WINGS, { edge: -0.8, bars: 0.8 }],
]

/** The way a bird looks, in its own frame: a wing is lifted by turning it about this. */
const AHEAD = new THREE.Vector3(1, 0, 0)

/** The turns that lay a lump's point toward the bird's tail, and toward its bill. */
const AFT  = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
const FORE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)

/** Module-scope scratch, so a step allocates nothing. */
const held: Wingbeat = { x: 0, y: 0, z: 0, beat: 0, shown: 0 }
const turn           = new THREE.Euler(0, 0, 0, 'YXZ')
const spin           = new THREE.Quaternion()
const place          = new THREE.Vector3()
const size           = new THREE.Vector3()

/** Put one goose where it is: body, neck, and the two wings at this moment of their beat. */
function poseGoose (mesh: THREE.InstancedMesh, index: number, yaw: number, scale: number, { x, y, z, beat }: Wingbeat): void {
  // A wing's stroke rocks the body the other way, a little.
  bird.compose(place.set(x, y - 0.12 * Math.sin(beat), z), spin.setFromEuler(turn.set(0, yaw, 0)), size.setScalar(scale))

  lump(mesh, index, [ 0, 0, 0 ], AFT, BODY)
  lump(mesh, index + 1, [ BODY[2] * 0.72 + NECK[2], 0.04, 0 ], FORE, NECK)

  for (const hand of [ -1, 1 ]) {
    spin.setFromAxisAngle(AHEAD, hand > 0 ? -beat : Math.PI + beat)
    wing(mesh, index + 2 + (hand + 1) / 2, [ 0.06, 0.08 + WING.half * Math.sin(beat), hand * (WING.root + WING.half * Math.cos(beat)) ], spin, [ WING.chord, WING.thick, WING.half ], hand, 1, BENT - FLEX * Math.sin(beat))
  }
}

/** Every goose of every skein, where it is at `time` seconds. */
function fly (mesh: THREE.InstancedMesh, geese: Geese, time: number): void {
  let index = 0

  for (const skein of geese.skeins)
    for (const goose of skein.birds) {
      geese.at(skein, goose, time, held)
      poseGoose(mesh, index, skein.yaw, goose.size * held.shown * DRAWN, held)
      index += LUMPS
    }

  posed(mesh)
}

/**
 * The wild geese (`shared/geese.ts`): skeins going over on their way south,
 * each a ragged chevron with its wings beating in a wave that runs back
 * along its arms.
 *
 * The back end of the year, overhead: nobody's birds, bound somewhere else,
 * and gone over the bay before the next is in sight. One instanced mesh,
 * four lumps to a bird (the gulls' own, `shared/lump.ts`): a round body, a
 * neck, and wings unfolded from lumps, bending as they beat; in the
 * feathers every bird is drawn in (`shared/plumage.ts`), and their program.
 */
export function createGeeseFeature (world: World): Feature {
  let mesh: THREE.InstancedMesh | null = null
  let geese: Geese | null              = null

  return {
    name: 'geese',

    build ({ scene }) {
      geese = createGeese(world.seed, world.quality.tier)

      const count = geese.skeins.reduce((sum, skein) => sum + skein.birds.length, 0)

      mesh               = new THREE.InstancedMesh(createBirdGeometry(RINGS[world.quality.tier], count * LUMPS), createFeathers(world, 'geese'), count * LUMPS)
      mesh.name       = 'geese'
      mesh.castShadow = false

      // Nothing is over them to shade them: but a mesh that takes no shadow is a program of its own.
      mesh.receiveShadow = true
      mesh.frustumCulled = false

      for (let index = 0; index < count * LUMPS; index += 1) {
        mesh.setColorAt(index, PLUMAGE[index % LUMPS]![0])
        mark(mesh, index, PLUMAGE[index % LUMPS]![1])
      }

      // The sea does not give them back: they are high, small and soon gone.
      keepOutOfMirror(mesh)

      fly(mesh, geese, 0)
      commitInstances(mesh)
      scene.add(mesh)
    },

    update (_state, frame) {
      if (mesh && geese)
        fly(mesh, geese, frame.frame * STEP)
    },

    dispose () {
      disposeInstances(mesh)
      mesh  = null
      geese = null
    },
  }
}

// perf: cheap — one draw call and no shadow pass, nor any in the sea's
// mirror: 64 triangles a bird, 3.5k for the 55 on desktop; 32 on a phone,
// 1k for its 33. A step is four sines and four matrices a bird.
