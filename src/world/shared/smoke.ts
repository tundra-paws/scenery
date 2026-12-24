// src/world/shared/smoke.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'
import { cameraProjectionMatrix, cameraWorldMatrix, dot, length, max, mx_noise_float, normalize, positionGeometry, positionView, positionWorld, smoothstep as fading, sqrt, step, uniform, varying, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { hash2, smoothstep } from 'threejs-scenes/primitives'

import { createLitMaterial } from './lit.ts'
import type { LitMaterial } from './lit.ts'
import { displaceInstances, heldColour, vec4Attribute } from './nodes.ts'
import { PALETTE } from './palette.ts'
import type { Wind } from './wind.ts'


/** Puffs in the air at once. Fewer on a phone, and the plume is the same length: they are only further apart. */
const PUFFS: Record<QualityTier, number> = { mobile: 16, desktop: 26, highEnd: 34 }

/** Seconds a puff lasts, from the chimney to nothing. */
const LIFE = 8

/** How fast a puff leaves the chimney, upward, and the part of that it has lost by the end. */
const RISE = 1.25
const TIRE = 0.55

/** How fast a puff is carried off once the air has hold of it, as a part of the wind's own speed: in a lull, and what a full gust adds. */
const CARRY = 0.1
const GUST  = 0.34

/** Seconds a puff takes to be caught up by the air. */
const CATCH = 1.6

/** A puff's radius as it leaves the chimney, and at its fullest. */
const BORN = 0.18
const FULL = 0.9

/** How far a puff may wander from the plume's line by the end of its life. */
const STRAY = 0.9

/** How much of its own colour a puff gives off unlit: smoke is thin, and the light goes through it. */
const THIN = 0.42

/**
 * The reek of a peat fire: the horizon's pale gone toward the sky's blue.
 * Smoke has no colour of its own, but what peat sends up is fine enough to
 * turn the light blue, as the far hills are: so it is a little sky.
 */
export const REEK = new THREE.Color(PALETTE.skyFill).lerp(new THREE.Color(PALETTE.zenith), 0.3)

/** What the reek does to the haze that shows through it: takes the warmth out, and keeps the blue. */
const COOLS = [ 0.62, 0.8, 1.08 ] as const

/** How far over the land a puff carried along it keeps its middle, as a part of its size: so it rolls on the land, its foot a little in it. */
const CLEAR = 0.45

/** What a plume of no colour of its own takes from the material: all of it. */
const WHITE = new THREE.Color(1, 1, 1)

/** How much bigger than its puff a card is drawn, so the lumps of its outline have room. */
const MARGIN = 1.35

/** A puff's outline: how far its lumps stand out from the round, and how many go round it. */
const LUMPS = 0.22
const LUMPY = 1.8

/** How hard the curls of smoke turn the light on a puff's face, and how fine they are; and how much of a ball's turn its face has toward its outline. */
const CURLS  = 0.32
const CURLED = 2.2
const LIMB   = 0.75

/** Module-scope scratch, so moving a puff allocates nothing. */
const dummy = new THREE.Object3D()
const at    = new THREE.Vector3()
const span  = new THREE.Vector3()

/**
 * One fire's smoke among several in the one mesh: where it leaves the fire,
 * how big a fire it is, how many puffs it has to the house's one, how much
 * of the time a fire that size would keep a puff it keeps it, and how much
 * of a chimney's lift it has: a smoke that is heavy with wet and salt is
 * held down, and rolls along the land, kept over it (`rolls`, by the
 * smoke's `floor`). And its colour, where smokes of more than one kind of
 * fire share a mesh: the material's own, if not said.
 */
export interface Plume {
  from:    THREE.Vector3
  fire:    number
  thick:   number
  last:    number
  rise:    number
  rolls?:  true
  colour?: THREE.Color
}

/**
 * An open fire under a smoke, which lights it from below: where the fire's
 * top is, how far up from there a puff is still lit, and how bright the
 * lowest are, in the lamp's amber.
 */
export interface Underlit {
  from:  THREE.Vector3
  reach: number
  gain:  number
}

/** The smoke: its mesh, and the one thing done to it every step. */
export interface Smoke {
  mesh: THREE.InstancedMesh

  /** Put every puff where it is at `time` seconds. */
  drift (time: number): void
}

interface SmokeOptions {
  tier: QualityTier
  seed: number
  wind: Wind

  /** The top of the chimney, in the world; or every fire this smoke is the smoke of. */
  from: THREE.Vector3 | readonly Plume[]

  /** What the puffs are drawn with (`createSmokeMaterial`). */
  material: THREE.Material

  /** The mesh's name. The house's own, unless said. */
  name?: string

  /**
   * How much of a hearth's smoke this is: 1 is the house's fire. A smaller
   * fire sends up smaller puffs that are gone sooner, as many of them, so
   * its plume is thinner and shorter and still one thing.
   */
  fire?: number

  /**
   * The land under the smoke, where it may be carried over rising ground: a
   * puff of a plume that rolls is kept over it, so the plume climbs a brae
   * and does not go into it.
   */
  floor?: (x: number, z: number) => number
}

/**
 * Puffs as cards, the clouds' way (`features/clouds/material.ts`): four
 * corners each, held square to the camera, the round and the lumps of a
 * puff drawn on them per pixel (`createSmokeMaterial`). Where each puff is
 * and its seed (`aPuff`), and how wide, high and deep (`aSpan`), are
 * written with its matrix (`placePuff`): the matrix is what the CPU and
 * the tests read, the two attributes what the shader does.
 */
export function createPuffGeometry (count: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  const puffs    = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const spans    = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)

  puffs.setUsage(THREE.DynamicDrawUsage)
  spans.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([ -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0 ], 3))
  geometry.setIndex([ 0, 1, 2, 0, 2, 3 ])
  geometry.setAttribute('aPuff', puffs)
  geometry.setAttribute('aSpan', spans)

  return geometry
}

/** Put puff `index` of a card mesh at `x, y, z`, `wide`, `high` and `deep`, with a seed for its lumps. */
export function placePuff (mesh: THREE.InstancedMesh, index: number, at: THREE.Vector3, span: THREE.Vector3, seed: number): void {
  dummy.position.copy(at)
  dummy.rotation.set(0, 0, 0)
  dummy.scale.copy(span)
  dummy.updateMatrix()
  mesh.setMatrixAt(index, dummy.matrix)

  const puffs = mesh.geometry.getAttribute('aPuff') as THREE.InstancedBufferAttribute
  const spans = mesh.geometry.getAttribute('aSpan') as THREE.InstancedBufferAttribute

  puffs.setXYZW(index, at.x, at.y, at.z, seed)
  spans.setXYZW(index, span.x, span.y, span.z, 0)
}

/** Say every puff of a card mesh has been placed: its matrices and its cards go to the GPU. */
export function puffsPlaced (mesh: THREE.InstancedMesh): void {
  mesh.instanceMatrix.needsUpdate                 = true
  mesh.geometry.getAttribute('aPuff').needsUpdate = true
  mesh.geometry.getAttribute('aSpan').needsUpdate = true
}

/**
 * A puff's card, for a lit material: its corners square to the camera,
 * its outline lumpy and cut out, and its face turned as a heap's would be,
 * curled, so the sun lights one side of a puff and the sky the other.
 */
function cardOf (material: LitMaterial): void {
  const puff  = vec4Attribute('aPuff')
  const span  = vec4Attribute('aSpan')
  const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
  const up    = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz
  const wide  = span.x.add(span.z).mul(0.5)

  displaceInstances(material, () => puff.xyz.add(right.mul(positionGeometry.x).mul(wide)
    .add(up.mul(positionGeometry.y).mul(span.y))
    .mul(MARGIN)))

  const at    = varying(positionGeometry.xy).mul(MARGIN)
  const seed  = varying(puff.w)
  const reach = mx_noise_float(vec3(at.mul(LUMPY), seed)).mul(LUMPS)
    .add(1)
  const flat  = at.div(reach)
  const depth = sqrt(max(dot(flat, flat).oneMinus(), 0))
  const round = normalize(vec3(flat.mul(LIMB), depth.add(1 - LIMB)))
  const grain = round.mul(CURLED).add(seed.mul(2.3))

  // Three of the one noise and not three's vector noise, whose helpers the
  // picture's build and the sea's write out in different orders: two
  // programs for one (`features/clouds/material.ts` does the same).
  const curl  = vec3(mx_noise_float(grain), mx_noise_float(grain.add(vec3(19.1, 0, 0))), mx_noise_float(grain.add(vec3(0, 37.3, 0))))

  // The camera's own frame is the view's: the face is a view normal as it stands.
  material.normalNode  = normalize(round.add(curl.mul(CURLS)))
  material.opacityNode = step(length(at), reach)
  material.alphaTest   = 0.5

  // And as deep as a heap: each pixel's depth is the puff's front there,
  // not the card's, so a puff that rolls on the land meets it in a curve
  // and not along a ruled line. Through the camera's own projection, the
  // sea's tilted one too.
  const front = cameraProjectionMatrix.mul(vec4(positionView.xy, positionView.z.add(depth.mul(varying(wide))), 1))

  material.depthNode = front.z.div(front.w).mul(0.5)
    .add(0.5)
}

/**
 * What smoke is drawn with. No colour of its own, like the clouds: a little
 * sky (`REEK`), which the light's colour lights on one side and the sky's
 * fills on the other. What shows through it is the haze of the hour (`haze`,
 * the same colour object whoever turns the day keeps, not a copy), cooled,
 * so smoke at night is not lit from within by the day's sky, and peat smoke
 * at sunset is still blue.
 *
 * And the light of the fire under it, if it has one open to the sky
 * (`underlit`): the puffs nearest the flames are amber. Every smoke carries
 * the term, with nothing in it where there is no such fire, so the smoke
 * and the spray are still one program.
 */
export function createSmokeMaterial (air: Parameters<typeof createLitMaterial>[0], haze: THREE.Color, colour: THREE.Color = REEK, underlit?: Underlit): LitMaterial {
  const material = createLitMaterial(air, { name: 'smoke', color: colour })
  const fire     = uniform(new THREE.Vector4(underlit?.from.x ?? 0, underlit?.from.y ?? 0, underlit?.from.z ?? 0, underlit?.reach ?? 1))
  const amber    = uniform(new THREE.Color(PALETTE.lamp).multiplyScalar(underlit?.gain ?? 0)) as unknown as Node<'vec3'>

  material.emissiveNode = heldColour({ value: haze }).mul(vec3(...COOLS))
    .mul(THIN)
    .add(amber.mul(fading(fire.w, 0, positionWorld.sub(fire.xyz).length()).pow(2)))

  // Smoke is not rained on, nor rimed, nor snowed on: it is in the air, and warm.
  material.wets(null)
  material.rimes(null)
  material.snows(null)
  cardOf(material)

  return material
}

/**
 * Smoke from a chimney: the first thing in the world to read the wind on
 * the CPU. The house's fire sends it up, and the kiln's a thinner one.
 *
 * A puff is not simulated. Where it is depends only on the time and on which
 * puff it is: it left the chimney a known while ago, into air that was
 * blowing as hard as `wind.gustAt` says it was then, and that air has carried
 * it since. So a gust lays the plume over and a lull lets it stand, the plume
 * bends where one followed the other, and second ten is the same picture
 * whenever it is asked for. Puffs are opaque, like the clouds: they come from
 * nothing and thin to nothing by size, not by fading.
 */
export function createSmoke ({ tier, seed, wind, from, material, name = 'shelter-smoke', fire = 1, floor }: SmokeOptions): Smoke {
  const plumes = from instanceof THREE.Vector3 ? [{ from, fire, thick: 1, last: 1, rise: 1 }] : from
  const counts = plumes.map(plume => Math.round(PUFFS[tier] * plume.thick))
  const firsts = counts.map((_, index) => counts.slice(0, index).reduce((sum, count) => sum + count, 0))
  const count  = counts.reduce((sum, each) => sum + each, 0)

  const mesh = new THREE.InstancedMesh(createPuffGeometry(count), material, count)

  mesh.name = name
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)

  // A colour a puff, where the plumes are of more than one kind: the same puff is always the same fire's.
  if (plumes.some(plume => plume.colour))
    plumes.forEach((plume, index) => {
      for (let puff = 0; puff < counts[index]!; puff += 1)
        mesh.setColorAt(firsts[index]! + puff, plume.colour ?? WHITE)
    })

  // The puffs move every step, so the sphere three culls by is given once,
  // wide enough for every plume wherever the wind lays it.
  const middle = plumes.reduce((sum, plume) => sum.add(plume.from), new THREE.Vector3()).divideScalar(plumes.length)
  const reach  = Math.max(...plumes.map(plume => middle.distanceTo(plume.from) + LIFE * plume.fire * plume.last * (RISE * plume.rise + wind.speed * (CARRY + GUST)) + (plume.rolls && floor ? FULL * plume.fire : 0)))

  mesh.boundingSphere = new THREE.Sphere(middle, reach)

  return {
    mesh,

    drift (time) {
      plumes.forEach((plume, index) => {
        drift(mesh, plume, firsts[index]! + seed % 997, firsts[index]!, counts[index]!, wind, time, floor)
      })

      puffsPlaced(mesh)
    },
  }
}

/** Put the puffs of one plume where they are at `time`: `first` is its first puff in the mesh, and it has `count`; `lumps` seeds their outlines. */
function drift (mesh: THREE.InstancedMesh, { from, fire, last, rise, rolls }: Plume, lumps: number, first: number, count: number, wind: Wind, time: number, floor?: (x: number, z: number) => number): void {
  const life = LIFE * fire * last

  for (let each = 0; each < count; each += 1) {
    const puff = first + each
    const turn = time / life + each / count
    const born = Math.floor(turn)
    const age  = turn - born
    const gone = age * life

    // How hard it was blowing over the chimney when this puff left it.
    const gust  = wind.gustAt(from.x, from.z, time - gone)
    const speed = wind.speed * (CARRY + GUST * gust)

    // Every puff that has ever left has its own shape and its own way of
    // wandering, from which puff it is and how many times it has left.
    // It swells as it leaves, and only near the end does it thin away, so
    // the plume is one thing for most of its length and crumbs at its tip.
    const size  = fire * (BORN + (FULL - BORN) * smoothstep(0, 0.35, age)) * smoothstep(0, 0.03, age) * (1 - smoothstep(0.62, 1, age))
    const far   = speed * (gone - CATCH * (1 - Math.exp(-gone / CATCH)))
    const stray = STRAY * fire * Math.sqrt(age)

    at.set(
      from.x + wind.direction[0] * far + (hash2(born, puff + 0.3) - 0.5) * stray,
      from.y + RISE * rise * gone * (1 - TIRE * age) + (hash2(born + 0.7, puff) - 0.5) * stray,
      from.z + wind.direction[1] * far + (hash2(puff + 0.6, born + 0.2) - 0.5) * stray,
    )

    if (rolls && floor)
      at.y = Math.max(at.y, floor(at.x, at.z) + size * CLEAR)

    // Its lumps are its own, and turn slowly as it goes up.
    span.set(size * (0.8 + 0.6 * hash2(puff, born)), size * (0.7 + 0.4 * hash2(born + 0.5, puff)), size * (0.8 + 0.6 * hash2(puff + 0.5, born)))
    placePuff(mesh, puff, at, span, hash2(puff + lumps, born + 0.4) * 40 + gone * 0.12)
  }
}

// perf: cheap — one draw call, no shadow pass, 36 triangles a puff (80 on
// the largest tier, 20 on a phone): 320 on the mobile tier, 940 on desktop, for each plume as thick as
// the house's. A step is three sines, one exponential and
// six hashes a puff on the CPU, and one small buffer sent to the GPU.
