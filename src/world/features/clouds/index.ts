// src/world/features/clouds/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'
import { createNoise3D } from 'threejs-scenes/primitives'

import { createCloudShadowTexture } from '../../shared/cloud-shadow.ts'
import type { Blot } from '../../shared/cloud-shadow.ts'
import { disposeInstances } from '../../shared/instances.ts'
import { keepOutOfMirror, showOnlyInMirror } from '../../shared/mirror.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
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

/** What a phone's puff is cut as: twelve faces, not twenty split in four. Its clouds were 30k of its 264k triangles. */
const COARSE = -1

/** Module-scope scratch, so placing an instance allocates nothing. */
const dummy = new THREE.Object3D()

/**
 * One puff: an icosahedron, barely lumpy, cut flat underneath (a
 * dodecahedron, for `detail` under nought: a phone's).
 *
 * The stone's recipe with the noise turned down. A cloud should read as soft
 * from the same facets a boulder reads as hard from, and the flat cut is what
 * makes a heap of them a cumulus and not a rock in the sky.
 */
function createPuffGeometry (seed: number, detail: number = 1): THREE.BufferGeometry {
  const geometry = detail < 0 ? new THREE.DodecahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, detail)
  const noise    = createNoise3D(seed)
  const position = geometry.getAttribute('position')

  for (let index = 0; index < position.count; index += 1) {
    const x    = position.getX(index)
    const y    = position.getY(index)
    const z    = position.getZ(index)
    const bump = 1 + noise.sample(x * 1.1, y * 1.1, z * 1.1) * 0.14

    position.setXYZ(index, x * bump, Math.max(y * bump, -PUFF_FLOOR), z * bump)
  }

  geometry.computeVertexNormals()

  return geometry
}

/** The same puffs in the same places from a coarser puff, with the clouds' own material: what the sea gives back on all but the largest tier. */
function createCoarseCopy (clouds: THREE.InstancedMesh, puff: THREE.BufferGeometry): THREE.InstancedMesh {
  const copy = new THREE.InstancedMesh(puff, clouds.material, clouds.count)

  copy.name          = 'clouds, in the sea'
  copy.frustumCulled = false

  copy.instanceMatrix.copyArray(clouds.instanceMatrix.array)
  puff.setAttribute('aCloud', clouds.geometry.getAttribute('aCloud').clone())
  puff.setAttribute('aHeft', clouds.geometry.getAttribute('aHeft').clone())
  copy.instanceMatrix.needsUpdate = true

  return copy
}

/**
 * Every puff of every cloud into its instance: its place in its cloud in the
 * matrix, where its cloud is at home (`aCloud`) and how heavy (`aHeft`) as
 * attributes. Returns the blot each lays on the clouds' shadow.
 */
function placePuffs (mesh: THREE.InstancedMesh, clouds: readonly Cloud[]): Blot[] {
  const homes         = new Float32Array(mesh.count * 3)
  const hefts         = new Float32Array(mesh.count)
  const blots: Blot[] = []

  let index = 0

  for (const cloud of clouds)
    for (const puff of cloud.puffs) {
      dummy.position.set(...puff.offset)
      dummy.rotation.set(0, puff.turn, 0)
      dummy.scale.set(...puff.scale)
      dummy.updateMatrix()

      mesh.setMatrixAt(index, dummy.matrix)
      homes.set([ cloud.x, cloud.y, cloud.z ], index * 3)
      hefts[index] = cloud.heft ?? 0
      index += 1

      blots.push({
        x:      cloud.x + puff.offset[0],
        z:      cloud.z + puff.offset[2],
        radius: (puff.scale[0] + puff.scale[2]) / 2,
      })
    }

  mesh.geometry.setAttribute('aCloud', new THREE.InstancedBufferAttribute(homes, 3))
  mesh.geometry.setAttribute('aHeft', new THREE.InstancedBufferAttribute(hefts, 1))

  return blots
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
  let mesh: THREE.InstancedMesh | null = null
  let far: THREE.InstancedMesh | null  = null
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
      const squall = layOutSquall({ rng: rng.fork('clouds:squall'), along: wind.direction, drift })
      const clouds = [ ...layOutClouds({ rng: rng.fork('clouds:layout'), count: COUNT, along: wind.direction }), ...showers, ...squall ]
      const puffs  = clouds.reduce((sum, cloud) => sum + cloud.puffs.length, 0)

      const seed     = rng.fork('clouds:puff').int(1, 1_000_000)
      const geometry = createPuffGeometry(seed, world.quality.tier === 'mobile' ? COARSE : 1)

      // The lit face is the light's own colour and the far side the sky's,
      // whatever the hour makes of either, so a cloud belongs to the sky it
      // is in (`shared/daylight.ts`).
      const material = createCloudMaterial(world.wind.nodes, world.day.nodes)

      mesh      = new THREE.InstancedMesh(geometry, material, puffs)
      mesh.name = 'clouds'

      // The shader moves every instance, so the box three would cull by is
      // nowhere near them. There is always some cloud in sight anyway.
      mesh.frustumCulled = false

      const blots = placePuffs(mesh, clouds)

      mesh.instanceMatrix.needsUpdate = true

      shadow = createCloudShadowTexture(blots, SHADOW_SIDE[world.quality.tier])

      world.clouds.cover(shadow)
      world.weather.fall(showers)

      // The squall's snow after the showers' rain, from the same stream: every streak of theirs falls where it did.
      rain               = new THREE.Mesh(createRainGeometry([ ...showers, ...squall ], rng.fork('clouds:rain')), createRainMaterial(wind.nodes, world.day.nodes, wind.direction))
      rain.name          = 'rain'
      rain.frustumCulled = false

      scene.add(mesh, rain)

      // The sea gives back a coarser copy of the cloud, a quarter of the
      // facets on the same places: its mirror is half the picture's size
      // (a third on a phone) and the ripples take the rest. Only the
      // largest tier's sea is given every facet. A phone's gives back no
      // rain either: the streaks are a pixel wide.
      if (world.quality.tier !== 'highEnd') {
        far = createCoarseCopy(mesh, createPuffGeometry(seed, 0))

        keepOutOfMirror(mesh)
        showOnlyInMirror(far)
        scene.add(far)
      }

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
      // The copy in the sea shares the clouds' material: only its facets are its own.
      far?.geometry.dispose()
      far?.removeFromParent()
      far?.dispose()
      disposeInstances(mesh)
      rain?.geometry.dispose()

      if (rain?.material instanceof THREE.Material)
        rain.material.dispose()

      rain?.removeFromParent()
      shadow?.dispose()

      world.clouds.cover(null)

      mesh   = null
      far    = null
      rain   = null
      shadow = null
    },
  }
}

// perf: cheap — two draw calls and no shadow pass (the shadow is a texture).
// Some 450 puffs of 80 triangles, 36k (36 and 16k on a phone), the squall's
// eighty of them, and 10k of rain and snow (`rain.ts`): the sky is one
// thing, like the cairn. The sea draws them again: 9k of them (the coarser
// copy), all 36k on the largest tier. Placed once; the drift is a uniform
// the environment writes.
