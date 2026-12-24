// src/world/features/clouds/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { createCloudShadowTexture } from '../../shared/cloud-shadow.ts'
import type { Blot } from '../../shared/cloud-shadow.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { crownClouds } from './crown.ts'
import { PUFF_FLOOR, layOutClouds } from './layout.ts'
import type { Cloud } from './layout.ts'
import { createCloudMaterial } from './material.ts'
import { createRainGeometry, createRainMaterial } from './rain.ts'
import { ASTERN, MORNING, layOutPassing, layOutShowers, layOutStanding } from './showers.ts'
import { layOutSquall } from './squall.ts'


/**
 * Clouds over the whole of the weather's square. A dozen or so are in sight at
 * once, most of them far off. The same on every tier: the sky is one thing,
 * and a phone that drew fewer would have their shadows fall somewhere else.
 */
const COUNT = 60

/**
 * Showers among them: heavier clouds, lower, that trail rain to the sea.
 * Few, so that one in sight is an event; the same on every tier.
 */
const SHOWERS = 5

/** The second the postcards are taken at: the first shower is put where that moment wants it. */
const POSTCARD = 10

/** Texels a side of the picture the clouds' shadow is drawn from: eight world units each on a phone, four above. */
const SHADOW_SIDE: Record<QualityTier, number> = { mobile: 256, desktop: 512, highEnd: 512 }

/**
 * Every puff of every cloud as one card: four corners, square to the camera
 * (`material.ts`), each instance told where its cloud is at home (`aCloud`)
 * and how heavy (`aHeft`), where the puff is in its cloud and how wide
 * (`aPlace`), and its height, the floor it is cut at and a seed for its
 * lumps (`aBody`). Returns the cards and the blot each puff of a row lays
 * on the clouds' shadow: a head on a puff lays none, the puff under it does.
 */
type CreateCardsReturnType = { geometry: THREE.InstancedBufferGeometry, blots: Blot[] }

function createCards (clouds: readonly Cloud[]): CreateCardsReturnType {
  const count         = clouds.reduce((sum, cloud) => sum + cloud.puffs.length, 0)
  const homes         = new Float32Array(count * 3)
  const hefts         = new Float32Array(count)
  const places        = new Float32Array(count * 4)
  const bodies        = new Float32Array(count * 4)
  const blots: Blot[] = []

  let index = 0

  for (const cloud of clouds)
    for (const puff of cloud.puffs) {
      const [ x, y, z ]          = puff.offset
      const [ wide, high, deep ] = puff.scale

      homes.set([ cloud.x, cloud.y, cloud.z ], index * 3)
      hefts[index] = cloud.heft ?? 0
      places.set([ x, y, z, (wide + deep) / 2 ], index * 4)
      bodies.set([ high, puff.floor ?? y - high * PUFF_FLOOR, puff.turn * 7.3 + index * 0.618, 0 ], index * 4)
      index += 1

      if (!puff.cap)
        blots.push({ x: cloud.x + x, z: cloud.z + z, radius: (wide + deep) / 2 })
    }

  const geometry = new THREE.InstancedBufferGeometry()

  geometry.setAttribute('position', new THREE.Float32BufferAttribute([ -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0 ], 3))
  geometry.setIndex([ 0, 1, 2, 0, 2, 3 ])
  geometry.setAttribute('aCloud', new THREE.InstancedBufferAttribute(homes, 3))
  geometry.setAttribute('aHeft', new THREE.InstancedBufferAttribute(hefts, 1))
  geometry.setAttribute('aPlace', new THREE.InstancedBufferAttribute(places, 4))
  geometry.setAttribute('aBody', new THREE.InstancedBufferAttribute(bodies, 4))
  geometry.instanceCount = count

  return { geometry, blots }
}

/**
 * The clouds: flat-bottomed heaps of puffs that ride the wind across the sky,
 * the shadow they lay on the land and the sea, and the rain that a few of
 * them, the showers, let fall.
 *
 * One instanced mesh for every puff of every cloud, and one mesh of streaks
 * for all the rain. They are moved in the vertex shader by the wind's drift,
 * so nothing here runs per frame, and the shadow is the same layout painted
 * once from above into `world.clouds`: it is darker under a shower, as it
 * should be. The showers are laid out after the clouds, from a stream of
 * their own, so the fair-weather sky is the one it was.
 */
export function createClouds (world: World): Feature {
  let mesh: THREE.Mesh | null          = null
  let rain: THREE.Mesh | null          = null
  let shadow: THREE.DataTexture | null = null

  return {
    name: 'clouds',

    build ({ scene, rng }) {
      const { wind } = world
      const drift    = wind.driftAt(POSTCARD)
      const stream   = rng.fork('clouds:showers')
      const showers  = [
        ...layOutShowers({ rng: stream, count: SHOWERS, along: wind.direction, drift }),
        layOutPassing({ rng: stream, along: wind.direction, drift }),

        // The two a bow stands in (`features/bow`): after the others, so
        // every streak of theirs falls where it did.
        layOutStanding({ rng: stream, along: wind.direction, drift }, 'astern', ASTERN),
        layOutStanding({ rng: stream, along: wind.direction, drift: wind.driftAt(MORNING.at) }, 'morning', MORNING),
      ]
      // The squall line that brought the snow, going north: its own stream, so the rest are the sky they were.
      const squall              = layOutSquall({ rng: rng.fork('clouds:squall'), along: wind.direction, drift })
      const clouds              = [ ...layOutClouds({ rng: rng.fork('clouds:layout'), count: COUNT, along: wind.direction }), ...showers, ...squall ]
      const { geometry, blots } = createCards(crownClouds(clouds, rng.fork('clouds:crown')))

      // The lit face is the light's own colour and the far side the sky's,
      // whatever the hour makes of either, so a cloud belongs to the sky it
      // is in (`shared/daylight.ts`).
      mesh      = new THREE.Mesh(geometry, createCloudMaterial(world.wind.nodes, world.day.nodes))
      mesh.name = 'clouds'

      // The shader moves every card, so the box three would cull by is
      // nowhere near them. There is always some cloud in sight anyway.
      mesh.frustumCulled = false

      shadow = createCloudShadowTexture(blots, SHADOW_SIDE[world.quality.tier])

      world.clouds.cover(shadow)
      world.weather.fall(showers)

      // The squall's snow after the showers' rain, from the same stream: every streak of theirs falls where it did.
      rain               = new THREE.Mesh(createRainGeometry([ ...showers, ...squall ], rng.fork('clouds:rain')), createRainMaterial(wind.nodes, world.day.nodes, wind.direction))
      rain.name          = 'rain'
      rain.frustumCulled = false

      scene.add(mesh, rain)

      // The sea gives back the same cards, turned to its own camera: four
      // corners a puff cost it nothing to draw again. A phone's gives back
      // no rain: the streaks are a pixel wide.
      if (world.quality.tier === 'mobile')
        keepOutOfMirror(rain)
    },

    update (_state, frame) {
      world.weather.step(frame.frame * STEP)
      world.snow.step(frame.frame * STEP)
      world.frost.step(frame.frame * STEP)
    },

    dispose () {
      world.weather.fall([])
      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      mesh?.removeFromParent()
      rain?.geometry.dispose()

      if (rain?.material instanceof THREE.Material)
        rain.material.dispose()

      rain?.removeFromParent()
      shadow?.dispose()

      world.clouds.cover(null)

      mesh   = null
      rain   = null
      shadow = null
    },
  }
}

// perf: cheap — two draw calls and no shadow pass (the shadow is a texture).
// Some 1,100 puffs, heads and all, as cards of two triangles: 2.2k for the
// whole sky where the faceted puffs were 36k (16k on a phone), and the sea
// draws the same cards again for no more. 10k of rain and snow (`rain.ts`).
// The cost is in the fragments now: the sky's share of the picture, three
// noises a pixel (`material.ts`). Placed once; the drift is a uniform.
