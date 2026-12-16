// src/world/features/flurry/index.ts
import * as THREE from 'three'
import { cameraPosition, cross, length, max, mix, mod, normalize, positionGeometry, sin, smoothstep, uniform, vec3, vec4 } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'
import type { QualityTier, SeededRng } from 'threejs-scenes'

import { HIGH_WATER } from '../../shared/ground.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { heldFloat, vec4Attribute } from '../../shared/nodes.ts'
import { printed } from '../../shared/output.ts'
import { SNOW_LINE } from '../../shared/snow.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'

/** Flakes in the air round whoever is looking, by tier. */
const FLAKES: Record<QualityTier, number> = { mobile: 900, desktop: 2600, highEnd: 3600 }

/** The box of air the flakes are gathered in, round the eye: its side and its height. */
const SIDE = 36
const TALL = 22

/** How fast a flake falls and how fast the wind carries it, in units a second: slower than the rain, and less slant. */
const FALL  = 2.3
const DRIFT = 2.6

/** How far a flake wanders aside as it falls, and how many times a second it does. */
const SWAY      = 0.45
const SWAY_RATE = 1.3

/** A flake's width, from and to; and the least it may be as a part of how far off it is, so the far ones are still a pixel. */
const WIDE = [ 0.018, 0.036 ] as const
const FINE = 0.003

/** How far under the hill's line a flake is still a flake: below that it is rain. */
const MELT = 2.5

/** How near the eye a flake may come before it is let go, from gone to whole: one on the lens is a white wall. */
const NEAR = [ 0.6, 2.2 ] as const

/** How much of the hour's light is in a flake's white, and how much of the horizon's colour over that: it is seen through the shower. */
const LIT  = 0.3
const PALE = 0.12

/** What the flakes are told each step: how far they have fallen and drifted, where in their sway they are, and how hard it is coming down. */
interface Fallen {
  gone:    { value: THREE.Vector3 }
  sway:    { value: number }
  falling: { value: number }
}

/**
 * The flakes: a diamond each, two triangles, scattered through a box of air.
 * `position` is where in the box one starts; `aFlake` is which corner of the
 * diamond a vertex is, where in its sway the flake is, and how wide it is.
 */
function createFlakeGeometry (count: number, rng: SeededRng): THREE.BufferGeometry {
  const position = new Float32Array(count * 12)
  const flake    = new Float32Array(count * 16)
  const index    = new Uint16Array(count * 6)
  const corners  = [[ 1, 0 ], [ 0, 1 ], [ -1, 0 ], [ 0, -1 ]] as const

  for (let each = 0; each < count; each += 1) {
    const at    = [ rng.range(0, SIDE), rng.range(0, TALL), rng.range(0, SIDE) ] as const
    const phase = rng.next()
    const wide  = rng.range(WIDE[0], WIDE[1])

    corners.forEach(([ across, up ], corner) => {
      position.set(at, each * 12 + corner * 3)
      flake.set([ across, up, phase, wide ], each * 16 + corner * 4)
    })

    index.set([ each * 4, each * 4 + 1, each * 4 + 2, each * 4, each * 4 + 2, each * 4 + 3 ], each * 6)
  }

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('aFlake', new THREE.BufferAttribute(flake, 4))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))

  return geometry
}

/**
 * What the flakes are drawn with. Nothing is simulated: a flake is a place
 * in a lattice that fills the world, falling and riding the wind, and the
 * box round the eye shows the part of it the eye is in. So the flakes stay
 * where they are as the camera moves through them, and shrink to nothing at
 * the box's rim. Each is turned to the eye and is the clouds' lit colour:
 * white, in the hour's light. It is a flake only over the hill's line (under
 * that it has melted, and is the rain's), and there are as many as the
 * shower is over the island: the first few as it comes on, all of them with
 * its middle over the land. Like the wet, the fall is the whole island's.
 */
function createFlakeMaterial (world: World, { gone, sway, falling }: Fallen): NodeMaterial {
  const material   = new NodeMaterial()
  const flake      = vec4Attribute('aFlake')
  const box        = vec3(SIDE, TALL, SIDE)
  const [ ax, az ] = world.wind.direction

  // Where it is in the lattice, and the copy of that nearest the eye.
  const aside = sin(heldFloat(sway).add(flake.z.mul(Math.PI * 2))).mul(SWAY)
  const free  = positionGeometry.add(uniform(gone.value)).add(vec3(-az, 0, ax).mul(aside))
  const at    = cameraPosition.add(mod(free.sub(cameraPosition).add(box.mul(0.5)), box)).sub(box.mul(0.5))

  const toEye = cameraPosition.sub(at)
  const away  = length(toEye)
  const rim   = smoothstep(SIDE * 0.5, SIDE * 0.36, length(toEye.xz)).mul(smoothstep(TALL * 0.5, TALL * 0.38, toEye.y.abs()))
  const snows = smoothstep(SNOW_LINE - MELT, SNOW_LINE + 1, at.y.sub(HIGH_WATER)).mul(smoothstep(flake.z.mul(0.9), flake.z.mul(0.9).add(0.1), heldFloat(falling)))
  const wide  = max(flake.w, away.mul(FINE)).mul(rim)
    .mul(snows)
    .mul(smoothstep(NEAR[0], NEAR[1], away))

  // Turned to the eye: a diamond, its corners along the eye's right and up.
  const right = normalize(cross(vec3(0, 1, 0), toEye))
  const up    = normalize(cross(toEye, right))

  material.positionNode = at.add(right.mul(flake.x).add(up.mul(flake.y))
    .mul(wide))

  material.name         = 'flurry'
  material.fragmentNode = vec4(printed(mix(mix(world.snow.nodes.white, world.day.nodes.cloudLit, LIT), world.day.nodes.horizon, PALE)), 1)
  material.fog          = false
  material.side         = THREE.DoubleSide

  return material
}

/**
 * The flurry: the shower falling as snow over the high ground.
 *
 * The rain that wets the landing is white on the top (`shared/snow.ts`), and
 * while a shower is crossing the island whoever is up there is in it: flakes
 * coming down slantwise on the wind, slower than rain, round the eye. One
 * mesh, drawn only while it rains on the island and only from where a flake
 * could be seen: not at all from the water, nor on a dry hill.
 */
export function createFlurryFeature (world: World): Feature {
  const fallen: Fallen = { gone: { value: new THREE.Vector3() }, sway: { value: 0 }, falling: { value: 0 }}

  let mesh: THREE.Mesh | null = null

  return {
    name: 'flurry',

    build ({ scene, rng }) {
      mesh               = new THREE.Mesh(createFlakeGeometry(FLAKES[world.quality.tier], rng.fork('flurry:flakes')), createFlakeMaterial(world, fallen))
      mesh.name          = 'flurry'
      mesh.frustumCulled = false
      mesh.visible       = false

      // No flake is lower than the box under the eye: from the shore, or
      // out on the water, none of them is over the line, and none is sent.
      mesh.onBeforeRender = (_renderer, _scene, camera, geometry) => {
        geometry.setDrawRange(0, camera.position.y - HIGH_WATER + TALL / 2 > SNOW_LINE - MELT ? Infinity : 0)
      }

      // A pixel each, and brief: the ripples would lose them.
      keepOutOfMirror(mesh)
      scene.add(mesh)
    },

    update (_state, frame) {
      if (!mesh)
        return

      const time       = frame.frame * STEP
      const [ ax, az ] = world.wind.direction

      // How far the lattice has moved, brought back into one box of it:
      // worked out here in doubles, so an hour in the flakes fall as finely
      // as in the first minute.
      fallen.gone.value.set(ax * DRIFT * time % SIDE, TALL - FALL * time % TALL, az * DRIFT * time % SIDE)
      fallen.sway.value    = time * SWAY_RATE * Math.PI * 2 % (Math.PI * 2)
      fallen.falling.value = world.weather.rainAt(time)
      mesh.visible         = fallen.falling.value > 0
    },

    dispose () {
      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      mesh?.removeFromParent()
      mesh = null
    },
  }
}

// perf: cheap, and usually nothing — one draw call of two triangles a flake
// (1.8k on a phone, 5.2k on desktop), no shadow pass, not in the mirror, and
// only while a shower is over the island and the eye is high enough to see
// a flake: never from `hero`. A `mod`, a sine and two cross products a
// vertex; a mix a fragment. A step is three remainders and the showers'
// fall on the CPU.
