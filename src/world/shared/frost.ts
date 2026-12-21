// src/world/shared/frost.ts
import * as THREE from 'three'
import { dot, mix, mx_noise_float, normalWorldGeometry, positionWorld, smoothstep, uniform } from 'three/tsl'
import type { Node } from 'three/webgpu'

import type { DaylightNodes } from './daylight.ts'
import { elevationAt } from './daylight.ts'
import { HIGH_WATER } from './ground.ts'
import { heldFloat } from './nodes.ts'
import type { Held } from './nodes.ts'
import { PALETTE } from './palette.ts'

/**
 * How hard the frost is in the shade, by the sun's height in degrees: all
 * of it once the sun is this low, and what the shade still holds of it at
 * the top of a short bright noon. It is the year's back end in the north:
 * a face the sun never comes round to keeps its white all day.
 */
const HARD_UNDER = -4
const SOFT_OVER  = 40
const NOON_HOLDS = 0.3

/** The sun's height, in degrees, from which the frost lies on lit faces too, and under which it lies on all of them: from dusk to first light it is everywhere. */
const OPEN = [ 2, -4 ] as const

/**
 * How many seconds a face the sun has come round to keeps all its frost,
 * how many more till it has none, and how finely that is worked out: at
 * first light the whole island is white, and the faces the sun lights go
 * back to green through the first part of the morning, not all at once.
 */
const KEEPS = 12
const MELT  = 30
const TICK  = 2

/**
 * How far a face must be turned from the sun to keep its frost: as a cosine
 * of the angle the sun makes with it, from a face it grazes to one it has
 * its back to. What the sun lights it takes it off.
 */
const AWAY = [ 0.14, -0.2 ] as const

/** How level a face must be to hold it: a wall keeps a little, a top all of it. */
const HOLDS = [ -0.25, 0.6 ] as const

/** The height over high water under which the salt keeps it off: the shore stays dark. */
const SALT = [ 0.5, 1.6 ] as const

/**
 * The diamond dust: the sun's height, in degrees, under which the air
 * itself has frozen out all of it, and over which none is left. Ice
 * glittering in clear still air is the cold's, from the low sun of the
 * afternoon through the night to the low sun of the morning; a high noon
 * takes it.
 */
const DUST = [ 6, 17 ] as const

/** How much of a surface's own colour the frost takes where it is hardest: a hoar, not a cover. Grain shows through it. */
const HOAR = 0.5

/** The pitch of the patches it lies in on what has no grain of its own to break it up, and how much they take from it. */
const PATCH       = 1.7
const PATCH_SHARE = 0.35

/**
 * The frost: what a clear cold evening leaves on everything the sun has
 * gone from.
 *
 * Like the snow it is one signal that everything lit reads, and nothing in
 * it but the hour. It grows as the sun goes down, first on the faces turned
 * from it, the land in the hill's lee and every stone's back, and from dusk
 * on every face; the sun takes it off what it lights as it climbs in the
 * morning, and the shade keeps some of it through the short day.
 */
export interface Frost {

  /** How hard it is in the shade, 0 none to 1 all of it: written each step. */
  readonly hard: Held<number>

  /** How much it lies on lit faces too, 0 only in the shade to 1 everywhere: written each step. */
  readonly open: Held<number>

  /** How much ice is in the air, 0 none to 1 all of it: the diamond dust. Written each step. */
  readonly dust: Held<number>

  /** What a shader reads. */
  readonly nodes: FrostNodes

  /** How hard it is in the shade at `time` seconds. */
  hardAt (time: number): number

  /** How much it lies on what the sun lights at `time`. */
  openAt (time: number): number

  /** How much ice is in the air at `time`. */
  dustAt (time: number): number

  /** Put the frost where it is at `time`. */
  step (time: number): void
}

export interface FrostNodes {

  /** Its colour: the snow's white. */
  white: Node<'vec3'>

  /** How hard it is on a face of this normal, 0 to 1, before its own grain or its place: by the hour, its turn from the sun, and how level it is. */
  on (normal: Node<'vec3'>): Node<'float'>

  /** How much lies on the fragment being drawn: by its facet, its height over the salt, and a patchiness of its own. */
  lies: Node<'float'>

  /** How much ice is in the air: `dust`. */
  dust: Node<'float'>
}

/** How hard the frost is in the shade, for the sun this high in degrees. */
export function hardFor (elevation: number): number {
  return THREE.MathUtils.lerp(NOON_HOLDS, 1, THREE.MathUtils.smoothstep(SOFT_OVER - elevation, 0, SOFT_OVER - HARD_UNDER))
}

/** How much it lies on lit faces, for the sun this high in degrees. */
export function openFor (elevation: number): number {
  return THREE.MathUtils.smoothstep(OPEN[0] - elevation, 0, OPEN[0] - OPEN[1])
}

/** How much ice is in the air, for the sun this high in degrees. */
export function dustFor (elevation: number): number {
  return THREE.MathUtils.smoothstep(DUST[1] - elevation, 0, DUST[1] - DUST[0])
}

/** How much it lies on lit faces at `time`: what the night left, less what the sun has taken since it came up. */
export function openAt (time: number): number {
  let open = 0

  for (let ago = 0; ago <= KEEPS + MELT; ago += TICK)
    open = Math.max(open, openFor(elevationAt(time - ago)) * (1 - Math.max(ago - KEEPS, 0) / MELT))

  return open
}

export function createFrost (day: DaylightNodes): Frost {
  const hard = { value: 1 }
  const open = { value: 1 }
  const dust = { value: 1 }

  const hardNode = heldFloat(hard)
  const openNode = heldFloat(open)

  const on = (normal: Node<'vec3'>): Node<'float'> => {
    const away = smoothstep(AWAY[0], AWAY[1], dot(normal, day.sunDirection))

    return hardNode.mul(mix(away, 1, openNode)).mul(smoothstep(HOLDS[0], HOLDS[1], normal.y))
  }

  const patches = mx_noise_float(positionWorld.mul(PATCH)).mul(PATCH_SHARE)
    .add(1 - PATCH_SHARE / 2)
  const salted  = smoothstep(SALT[0], SALT[1], positionWorld.y.sub(HIGH_WATER))

  return {
    hard,
    open,
    dust,

    nodes: {
      white: uniform(new THREE.Color(PALETTE.foam)) as unknown as Node<'vec3'>,
      on,
      lies:  on(normalWorldGeometry).mul(HOAR)
        .mul(salted)
        .mul(patches)
        .clamp(0, 1),
      dust: heldFloat(dust),
    },

    hardAt: time => hardFor(elevationAt(time)),

    openAt,

    dustAt: time => dustFor(elevationAt(time)),

    step (time) {
      const elevation = elevationAt(time)

      hard.value = hardFor(elevation)
      open.value = openAt(time)
      dust.value = dustFor(elevation)
    },
  }
}

// perf: trivial — two uniforms, a dot and a smoothstep a fragment of what
// can be rimed, and one noise on what has no grain of its own (the land
// brings its own). A step asks the sun's height twenty-two times: where it
// has been over the last forty seconds, for the morning's melt.
