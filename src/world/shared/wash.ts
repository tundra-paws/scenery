// src/world/shared/wash.ts
import * as THREE from 'three'


/**
 * How many seconds ago each of the four places a boat's wake is drawn
 * through was hers (`Wash.trail`), latest first; and the pace, in world
 * units a second, at which she leaves all the white she ever does.
 */
export const WAKE_AGO  = [ 1.5, 3.6, 6.2, 9.2 ] as const
export const WAKE_BEST = 2.4

/** Something standing in the sea, as the water sees it: a disc at the waterline, at high water and at low. Nothing where it is then dry, or under. */
export interface Footing {
  readonly x:      number
  readonly z:      number
  readonly radius: number
  readonly ebbed:  number
}

/** The boat on the water, as the sea's shader reads it. */
export interface WashUniforms {

  /** The middle of its waterline, and the way its bow points: x, z, cos, sin. */
  uBoat: { value: THREE.Vector4 }

  /** Half its waterline's length and half its beam there. */
  uBoatHull: { value: THREE.Vector2 }

  /** How far its shadow on the water lies from it, along the light, in its own frame: toward its bow, and to starboard. */
  uBoatShade: { value: THREE.Vector2 }

  /** Where its middle was a moment ago, and three moments before that, each as x and z, two to a vector: its wake lies along them. All its own place when it has no way on. */
  uBoatWake: readonly [{ value: THREE.Vector4 }, { value: THREE.Vector4 }]

  /** Where the shadows of its sail's four corners fall on the water, in its own frame, two to a vector, in the order that turns from its bow to starboard. */
  uSailShade: readonly [{ value: THREE.Vector4 }, { value: THREE.Vector4 }]

  /** A lamp over the water, which the sea gives back as a road of light: where it is, and how brightly it burns (0 when it is out). */
  uLamp: { value: THREE.Vector4 }
}

/**
 * What stands in the sea and what floats on it, for the sea to answer to.
 *
 * Filled in by the features that put things there as they are built (the
 * boulders, the landing's stones, the head-dyke's foot) and read by the water,
 * which is built after them and breaks round each (`features/water/wash.ts`),
 * wherever the tide has its edge: a stone the ebb leaves dry is told so.
 * The boat moves, so it is not a footing but uniforms its feature keeps
 * up to date and the sea's shader reads, like the wind's.
 */
export interface Wash {
  readonly footings: readonly Footing[]
  readonly uniforms: WashUniforms

  /** Something stands in the water here, this wide at the waterline at high water, and this wide at low (the same, unless told). */
  stand (x: number, z: number, radius: number, ebbed?: number): void

  /** The boat's waterline, once: half its length and half its beam. */
  hull (half: number, beam: number): void

  /** Where the boat is now: its middle, the way its bow points, and how far from it its shadow falls, toward its bow and to starboard. */
  ride (x: number, z: number, bow: number, shadeAhead: number, shadeAside: number): void

  /** Where the boat's middle was `WAKE_AGO[place]` seconds ago. */
  trail (place: number, x: number, z: number): void

  /** Where the shadow of one corner of its sail falls, in the boat's own frame: `corner` 0 to 3, in order round it. */
  sail (corner: number, ahead: number, aside: number): void

  /** A lamp over the water, lit as brightly as `strength`: the light at the pier's head. */
  shine (x: number, y: number, z: number, strength: number): void
}

export function createWash (): Wash {
  const footings: Footing[] = []

  // Until a boat says where it is, there is none: far off, and small.
  const uniforms: WashUniforms = {
    uBoat:      { value: new THREE.Vector4(1e5, 1e5, 1, 0) },
    uBoatHull:  { value: new THREE.Vector2(1, 1) },
    uBoatShade: { value: new THREE.Vector2(0, 0) },
    uBoatWake:  [{ value: new THREE.Vector4(1e5, 1e5, 1e5, 1e5) }, { value: new THREE.Vector4(1e5, 1e5, 1e5, 1e5) }],
    uSailShade: [{ value: new THREE.Vector4() }, { value: new THREE.Vector4() }],
    uLamp:      { value: new THREE.Vector4(0, 10, 0, 0) },
  }

  return {
    footings,
    uniforms,

    stand (x, z, radius, ebbed = radius) {
      if (radius > 0 || ebbed > 0)
        footings.push({ x, z, radius, ebbed })
    },

    hull (half, beam) {
      uniforms.uBoatHull.value.set(half, beam)
    },

    ride (x, z, bow, shadeAhead, shadeAside) {
      uniforms.uBoat.value.set(x, z, Math.cos(bow), Math.sin(bow))
      uniforms.uBoatShade.value.set(shadeAhead, shadeAside)
    },

    trail (place, x, z) {
      const { value } = uniforms.uBoatWake[place >> 1]!

      if (place & 1)
        value.set(value.x, value.y, x, z)
      else
        value.set(x, z, value.z, value.w)
    },

    sail (corner, ahead, aside) {
      const { value } = uniforms.uSailShade[corner >> 1]!

      if (corner & 1)
        value.set(value.x, value.y, ahead, aside)
      else
        value.set(ahead, aside, value.z, value.w)
    },

    shine (x, y, z, strength) {
      uniforms.uLamp.value.set(x, y, z, strength)
    },
  }
}

/**
 * How wide a stone is where the water cuts it: one of the boulders' shape
 * (`stone.ts`), its middle at `y`, `radius` across and `half` from its middle
 * to its top. Nothing when it lies wholly over or under the water.
 */
export function waterline (y: number, radius: number, half: number, level: number): number {
  const off = (level - y) / half

  return Math.abs(off) < 1 ? radius * Math.sqrt(1 - off * off) : 0
}

// perf: trivial — a list filled once at build, and seven small uniforms the
// boat sets each step.
