// src/world/features/shafts/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { CLOUD_BASE } from '../../shared/cloud-shadow.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { CAP, cloudShade, createCeiling, createRays, createVeil, risen, riseOf } from '../../shared/shafts.ts'
import { ALOFT, WEATHER_SPAN } from '../../shared/wind.ts'
import type { Feature, World } from '../../world.ts'
import { DWINDLE } from '../clouds/material.ts'
import { createShaftMaterial } from './material.ts'
import type { ShaftUniforms } from './material.ts'


/** Shells of air round the camera, by tier: each is the whole picture drawn over once more where it looks toward the light. */
const SHELLS: Record<QualityTier, number> = { mobile: 8, desktop: 16, highEnd: 20 }

/** How far out the nearest shell is and the furthest, in world units: each stands so many times further out than the last. */
const NEAREST  = 10
const FURTHEST = 700

/**
 * World units of lit air, straight toward the light through the thick of
 * the haze, that give back all of `GLOW`, and the distance over which the
 * air between takes two thirds of it back: the shafts are the island's own
 * air's, not the horizon's.
 */
const DEPTH  = 150
const FADING = 210

/** How much of the light's own colour the air gives back at its most, for a light as strong as noon's. */
const GLOW = 1

/** The power of the light's strength the shafts go by: a faint light's are fainter, but an eye in the dark sees more of them than that. */
const FAINT = 0.6

/** How much of what is behind it the air in a shadow takes away, through all of it, for a light as strong as noon's. */
const DIM = 0.9

/**
 * The shafts are a low light's: the heights, in degrees, between which they
 * thin as the body climbs, and what is left of them under a high one, which
 * lights the haze from above and shows little of it.
 */
const LOW_LIGHT = [ 12, 34 ] as const
const HIGH      = 0.3

/** The strength of the light on the land at noon (`shared/daylight.ts`): what `GLOW` is a share of. */
const NOON = 3.2

/** A cap's rings out from its middle, and the segments round it. */
const RINGS    = 4
const SEGMENTS = 16

/** Bearings and rings of the rays (`Rays`), by tier. */
const ROUNDS: Record<QualityTier, number>  = { mobile: 160, desktop: 320, highEnd: 320 }
const REACHES: Record<QualityTier, number> = { mobile: 24, desktop: 40, highEnd: 40 }

/** How far over the top of a low cloud's flat base its heap is looked for again: a cloud low on the sky is seen from the side. */
const HEAPED = 16

/**
 * The high cloud's bars: how high their layer is taken to lie, how much of
 * the light a bar takes, and the heights of a line of sight (as its
 * direction's y) between which they come in over the horizon.
 */
const VEIL_HEIGHT  = 700
const VEIL         = 0.85
const VEIL_HORIZON = [ 0.02, 0.1 ] as const

/** Module-scope scratch, so a frame allocates nothing. */
const eye = new THREE.Vector3()

/**
 * The shells: caps of spheres about the camera, all facing the light, each
 * corner a unit direction in the light's frame (z toward it) with its
 * shell's radius and the share of the air between its neighbours (`aShell`).
 */
function createShells (count: number): THREE.BufferGeometry {
  const grow     = (FURTHEST / NEAREST) ** (1 / (count - 1))
  const position = [] as number[]
  const shell    = [] as number[]
  const index    = [] as number[]

  for (let layer = 0; layer < count; layer += 1) {
    const radius = NEAREST * grow ** layer
    const thick  = radius * (Math.sqrt(grow) - 1 / Math.sqrt(grow))
    const first  = position.length / 3

    for (let ring = 0; ring <= RINGS; ring += 1) {
      const out = THREE.MathUtils.degToRad(CAP) * ring / RINGS

      for (let segment = 0; segment <= SEGMENTS; segment += 1) {
        const round = Math.PI * 2 * segment / SEGMENTS

        position.push(Math.cos(round) * Math.sin(out), Math.sin(round) * Math.sin(out), Math.cos(out))
        shell.push(radius, thick / DEPTH * Math.exp(-radius / FADING), 0)

        if (ring < RINGS && segment < SEGMENTS) {
          const at = first + ring * (SEGMENTS + 1) + segment

          index.push(at, at + SEGMENTS + 1, at + 1, at + 1, at + SEGMENTS + 1, at + SEGMENTS + 2)
        }
      }
    }
  }

  const shells = new THREE.BufferGeometry()

  shells.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  shells.setAttribute('aShell', new THREE.Float32BufferAttribute(shell, 3))
  shells.setIndex(index)

  return shells
}

/** A picture a shader reads that is written again as the light and the eye move: one byte a cell. */
function createPicture (name: string, bytes: Uint8Array<ArrayBuffer>, width: number, height: number): THREE.DataTexture {
  const picture = new THREE.DataTexture(bytes, width, height, THREE.RedFormat, THREE.UnsignedByteType)

  picture.name        = name
  picture.magFilter   = THREE.LinearFilter
  picture.minFilter   = THREE.LinearFilter
  picture.needsUpdate = true

  return picture
}

/** 0 under `from`, 1 over `to`, eased between. */
function eased (from: number, to: number, value: number): number {
  return THREE.MathUtils.smoothstep(value, from, to)
}

/**
 * The shafts: the low sun's light seen in the air itself, where the land
 * and the clouds let it through, and the moon's after it.
 *
 * The air over the island is a little hazy. Where the light reaches it, it
 * shines; where a cloud, a bar of the high cloud or the hill stands in the
 * way, it does not, and the edge between the two runs straight back to the
 * sun. So the light fans out from the sun in shafts, between the lanes the
 * clouds beside it throw, and comes over the western shoulder with the
 * hill's own shadow under it; and they turn with the hour and move with
 * the clouds.
 *
 * It is drawn as shells of air round the camera (`material.ts`), laid over
 * the picture and hidden by what stands nearer than they are, so a shaft
 * passes behind the house and in front of the hill. Nothing places it: the
 * land's shadow is swept again for where the light is, and the rays are
 * read from what stands round the sun on the sky (`shared/shafts.ts`), both
 * as each frame is drawn, for the camera that draws it.
 */
export function createShaftsFeature (world: World): Feature {
  let mesh: THREE.Mesh | null         = null
  let shade: THREE.DataTexture | null = null
  let fan: THREE.DataTexture | null   = null

  const uniforms: ShaftUniforms = {
    uShaftCentre: { value: new THREE.Vector3(0, 1, 0) },
    uShaftGlow:   { value: new THREE.Color() },
    uShaftLight:  { value: 0 },
    uShaftDim:    { value: 0 },
  }

  /** Turn the shafts to the body that is up, as strong as its light is. */
  function aim (): void {
    const { day } = world
    const body    = day.uniforms.uBodyDirection.value
    const flat    = Math.max(Math.hypot(body.x, body.z), 1e-6)
    const height  = THREE.MathUtils.radToDeg(Math.asin(body.y))
    const strong  = risen(height) * THREE.MathUtils.lerp(1, HIGH, eased(LOW_LIGHT[0], LOW_LIGHT[1], height)) * (day.light.intensity / NOON) ** FAINT

    uniforms.uShaftCentre.value.set(body.x / flat, riseOf(body), body.z / flat).normalize()
    uniforms.uShaftGlow.value.copy(day.light.colour)
    uniforms.uShaftLight.value = GLOW * strong
    uniforms.uShaftDim.value   = DIM * Math.min(strong, 1)

    if (mesh)
      mesh.visible = strong > 0.002
  }

  return {
    name: 'shafts',

    build ({ scene, rng }) {
      const { tier } = world.quality
      const ceiling  = createCeiling(world.ground, world.tide.low)
      const rays     = createRays(ROUNDS[tier], REACHES[tier])
      const veil     = createVeil(rng.fork('shafts:veil'), ALOFT)

      let read: THREE.Texture | null            = null
      let low: (x: number, z: number) => number = () => 0

      shade = createPicture('land-shade', ceiling.bytes, ceiling.cells, ceiling.cells)
      fan   = createPicture('rays', rays.bytes, rays.rounds, rays.reaches)

      // Round the light a bearing comes back to where it began.
      fan.wrapS = THREE.RepeatWrapping

      mesh = new THREE.Mesh(createShells(SHELLS[tier]), createShaftMaterial({ uniforms, tide: world.tide.nodes, ceiling, shade, rays: fan, dust: world.frost.nodes.dust }))

      mesh.name          = 'shafts'
      mesh.frustumCulled = false

      // After the sea and the bow: light in the air between the eye and both.
      mesh.renderOrder = 2

      // As it is drawn, for the camera that draws it: where the land's
      // shadow lies now, and what stands round the light on that eye's sky.
      mesh.onBeforeRender = (_renderer, _scene, camera) => {
        const picture = world.clouds.uniforms.uCloudShadow.value
        const drift   = world.wind.uniforms.uWindDrift.value
        const aloft   = world.wind.uniforms.uWindAloft.value

        ceiling.cast(world.day.uniforms.uBodyDirection.value)

        if (shade)
          shade.needsUpdate = true

        if (!(picture instanceof THREE.DataTexture && picture.image.data instanceof Uint8Array && fan))
          return

        if (picture !== read) {
          read = picture
          low  = cloudShade(picture.image.data, picture.image.width, WEATHER_SPAN)
        }

        camera.getWorldPosition(eye)

        const under = Math.max(CLOUD_BASE - eye.y, 0)
        const clear = low

        rays.lay((x, y, z) => {
          if (y < VEIL_HORIZON[0])
            return 0

          // A low cloud that way: where the line of sight comes to their
          // base, and again a little over it, if it is still a cloud so far out.
          const baseX = eye.x + x * under / y
          const baseZ = eye.z + z * under / y
          const heapX = eye.x + x * (under + HEAPED) / y
          const heapZ = eye.z + z * (under + HEAPED) / y
          const there = 1 - eased(DWINDLE[0], DWINDLE[1], Math.hypot(baseX, baseZ))
          const cloud = Math.max(clear(baseX - drift.x, baseZ - drift.y), clear(heapX - drift.x, heapZ - drift.y)) * there

          // And a bar of the high cloud, far over it.
          const reach = (VEIL_HEIGHT - eye.y) / y
          const bar   = veil.at(eye.x + x * reach - aloft.x, eye.z + z * reach - aloft.y) * eased(VEIL_HORIZON[0], VEIL_HORIZON[1], y)

          return 1 - (1 - cloud) * (1 - VEIL * bar)
        }, uniforms.uShaftCentre.value)

        fan.needsUpdate = true
      }

      // The sea gives back the sky and the land, not the air between.
      keepOutOfMirror(mesh)
      scene.add(mesh)
      aim()
    },

    update () {
      aim()
    },

    dispose () {
      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      mesh?.removeFromParent()
      shade?.dispose()
      fan?.dispose()

      mesh  = null
      shade = null
      fan   = null
    },
  }
}

// perf: one draw call, 2k triangles on a desktop and 1k on a phone, no
// shadow pass, not in the sea's mirror. A frame drawn sweeps the land's
// shadow (16k cells), reads the rays (13k looks at the sky; 4k on a phone)
// and writes both pictures again, 29 KB. The cost is the fill: every shell
// is drawn over the picture where the camera looks toward the light, two
// lookups each, so a phone has half the shells.
