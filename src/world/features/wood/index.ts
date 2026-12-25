// src/world/features/wood/index.ts
import * as THREE from 'three'
import { cos, dot, mix, normalWorldGeometry, positionLocal, sin, smoothstep, step, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { spray } from '../../shared/foliage.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import type { LitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { vec4Attribute } from '../../shared/nodes.ts'
import { birch, inItself } from '../../shared/surface.ts'
import type { Wind } from '../../shared/wind.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { growBirch } from './birch.ts'
import { cutStumps, stackLogs } from './cut.ts'
import { createFall } from './fall.ts'
import type { Fall } from './fall.ts'
import { createTimber } from './timber.ts'

/**
 * How far a tree's top goes downwind, as a part of its height: what a full
 * gust adds to the lean it grew with, and the slow rocking on top of that.
 */
const GIVE = 0.05
const ROCK = 0.012

/** How far a spray's tip is tossed, in world units, on top of what its tree does: it swings from the wood it hangs by, which is not. */
const FLUTTER = 0.2

/**
 * How much of the light on a leaf's far side comes through it, and how slowly
 * that falls off round a crown (`LitMaterial.letThrough`); and how much of
 * the sun still reaches a leaf in shade: a crown is thin, and the shadow
 * map knows only that a spray stands in the way, not how little of one.
 */
const THROUGH = 0.8
const ROUND   = 1.4
const LET_BY  = 0.34

/** How far a trunk's vertex travels with a gust (`sway.z`) below which it is the dark, rough foot of the tree. */
const FOOT = 0.5

/**
 * The snow in the wood (`shared/snow.ts`): how level a face must be to hold
 * it, from none to all it will take, and how much that is: a crown is laden,
 * not buried, and the gold shows under every white top.
 */
const LADEN = [ 0.3, 0.72 ] as const
const HELD  = 0.94

/** The frost in the wood (`shared/frost.ts`): how white it turns bark, a twig, and a leaf, where it forms. */
const HOAR = [ 0.5, 0.85, 0.42 ] as const

/**
 * Let the wood's material give to the wind. The wood is one mesh in world
 * space, so a vertex is pushed straight along the wind; its shadow is drawn
 * from the same place, so it gives with the tree.
 *
 * A tree reads the gust at its own foot (`sway.xy`), so a front is seen to
 * cross the wood from tree to tree, and it gives by the square of the
 * height: `sway.z` already holds that, in world units, and is nothing for
 * cut wood. Each spray of leaves (`sway.w`) swings from where it hangs
 * (`card.y`), out of step with the next.
 */
function swayInWind (material: LitMaterial, wind: Wind): void {
  const sway = vec4Attribute('sway')
  const air  = wind.nodes.frame(sway.xy)
  const gust = wind.nodes.gust(sway.xy)
  const give = gust.mul(GIVE).add(sin(dot(air, vec2(61, -47)).add(sway.x)).mul(ROCK)
    .mul(gust.mul(0.7).add(0.3)))
  const toss  = vec4Attribute('card').y.mul(FLUTTER)
    .mul(gust.mul(0.65).add(0.35))
  const turn  = dot(air, vec2(173, -131)).add(sway.w.mul(43))
  const along = give.mul(sway.z).add(toss.mul(sin(turn)))
  const lift  = toss.mul(0.6).mul(cos(turn.mul(1.3)))
    .sub(give.mul(give).mul(sway.z)
      .mul(0.5))

  material.positionNode = positionLocal.add(vec3(along.mul(wind.direction[0]), lift, along.mul(wind.direction[1])))
}

/**
 * The wood: a stand of downy birch on the low ground east of the shelter,
 * every tree bent the way the wind has always blown, and a few more alone
 * out on the open island, bent harder.
 *
 * The first thing on the island taller than grass that nobody put there,
 * and what the fire in the shelter burns: the trees nearest the door are
 * stumps, and their wood is stacked under the eave. Pale round trunks,
 * boughs that climb and hang, and from them sprays of leaves
 * (`shared/foliage.ts`), the meadow's greens most of them gone to gold, the
 * sky between; all of it one mesh, which leans and swings with the same
 * gusts as the grass under it; and the leaves coming down off it on the
 * wind (`fall.ts`).
 */
export function createWoodFeature (world: World): Feature {
  let mesh: THREE.Mesh | null = null
  let fall: Fall | null       = null

  return {
    name: 'wood',

    build ({ scene, rng }) {
      const { wood, wind, ground, shelter, quality } = world

      const timber = createTimber()
      const grow   = rng.fork('wood:grow')

      for (const tree of [ ...wood.trees, ...wood.outliers ])
        growBirch(timber, tree, { tier: quality.tier, lee: wind.direction, rng: grow })

      cutStumps(timber, wood.stumps, rng.fork('wood:stumps'))
      stackLogs(timber, shelter, ground, rng.fork('wood:stack'))

      const material = createLitMaterial(world, { name: 'wood', vertexColors: true, flatShading: false, side: THREE.DoubleSide })

      // Bark and leaves in one material: a vertex on a card is a spray's
      // (`shared/foliage.ts`), and one that hardly travels with a gust is
      // near the tree's foot.
      const sway    = vec4Attribute('sway')
      const card    = vec4Attribute('card')
      const leafy   = step(0.001, card.w)
      const sprayed = spray(card, world.snow.nodes.over)

      material.sheds()

      // A leaf sheds the rain, and a tree holds the snow all the same: along
      // the back of every bough, in pads on the sprays that lie level, on a
      // stump's cut face and a log's back.
      material.snows(world.snow.nodes, mix(world.snow.nodes.over.mul(smoothstep(LADEN[0], LADEN[1], normalWorldGeometry.y)).mul(HELD), sprayed.pad, leafy))

      // And the hoar: on the bark turned from the sun, and on the side of a
      // crown the sun has left, on every twig of it and thinner on the leaves.
      material.rimes(world.frost.nodes, world.frost.nodes.on(normalWorldGeometry).mul(mix(HOAR[0], mix(HOAR[1], HOAR[2], sprayed.leaf), leafy)), false)

      swayInWind(material, wind)

      // Read where the tree stands at rest, so the bark's pattern sways with it.
      material.finish(birch(inItself(quality.tier), smoothstep(0, FOOT, sway.z).oneMinus(), leafy, sprayed))

      // A spray is its twig and its leaves and the air between, and its
      // shadow lets as much light by; a leaf is thin, and a low sun behind
      // it comes through gold. Snow on it lets none through.
      material.maskNode       = mix(1, sprayed.shown, leafy).greaterThan(0.5)
      material.maskShadowNode = mix(1, sprayed.shade, leafy).greaterThan(0.5)
      material.letThrough(leafy.mul(sprayed.leaf).mul(sprayed.pad.oneMinus())
        .mul(THROUGH), ROUND)

      // three hands the shadow to this; its typings say it is handed nothing.
      material.receivedShadowNode = ((shadow: Node<'vec3'>) => mix(shadow, vec3(1, 1, 1), leafy.mul(LET_BY))) as unknown as () => Node

      mesh               = new THREE.Mesh(timber.build(), material)
      mesh.name          = 'wood'
      mesh.castShadow    = true
      mesh.receiveShadow = true

      // Behind the beach from most of the sea, and the island's costliest
      // mesh: a phone leaves it out of the sea's reflection.
      if (world.quality.tier === 'mobile')
        keepOutOfMirror(mesh)

      // The back end of the year: the turned leaves coming down.
      fall = createFall(world, rng.fork('wood:fall'))

      scene.add(mesh, fall.mesh)
    },

    update (_state, frame) {
      fall?.step(frame.frame * STEP)
    },

    dispose () {
      fall?.dispose()
      fall = null

      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      mesh?.removeFromParent()
      mesh = null
    },
  }
}

// perf: medium — the falling leaves' one draw call and a step's matrices
// (`fall.ts`), and one draw call and one shadow pass for all the rest: 72 birches
// (the wood's 52 and the island's 20) and the cut wood, 9k triangles on the
// mobile tier and 24k on desktop, drawn twice, and a third time in the sea
// on desktop. The cost is in the fragments: a spray's card is worked out a
// pixel (`shared/foliage.ts`) and most of it thrown away, in the picture, the
// mirror and, coarser, the shadow. The sway is five sines a vertex in the
// shader, from the wind's one uniform; nothing per frame on the CPU.
