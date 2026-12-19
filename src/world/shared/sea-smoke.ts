// src/world/shared/sea-smoke.ts
import * as THREE from 'three'
import type { QualityTier, SeededRng } from 'threejs-scenes'

import { elevationAt } from './daylight.ts'
import { hardFor } from './frost.ts'


/**
 * The sea smoke: what the sea gives up into air much colder than it is.
 *
 * The frost tells the cold (`shared/frost.ts`, how hard it is in the shade):
 * from when it is this hard the sea begins to smoke, and from this it is
 * smoking all over. So it comes up off the water as the low sun goes, lies
 * through the night and the first light, and is gone by the short noon.
 */
const SMOKES = [ 0.45, 0.8 ] as const

/**
 * Three layers of wisps, each a lattice that fills the sea, of which a box
 * round the eye is drawn (as the flakes are, `features/flurry`): `sheet`,
 * the low smoke lying on the water; `near`, the wisps standing up out of it
 * round the eye; `far`, the tall columns out on the water, which take over
 * where the near ones fade.
 *
 * `side` is the box's side in world units, `tall` and `wide` a wisp's full
 * height and its foot's width (from, to), `life` the seconds one takes to
 * rise and go, `inside` how far from the eye its layer comes in (from none
 * to all of it), and `thick` how much of what is behind it its thickest
 * part hides. `eye` is whether it is let go as it comes near the eye.
 */
export const LAYERS: readonly Layer[] = [
  { name: 'sheet', side: 160, tall: [ 2, 4.2 ], wide: [ 8, 16 ], life: [ 14, 22 ], inside: [ 4, 14 ], thick: 0.8, eye: true },
  { name: 'near', side: 150, tall: [ 5, 15 ], wide: [ 1.2, 2.8 ], life: [ 9, 15 ], inside: [ -2, -1 ], thick: 1, eye: true },
  { name: 'far', side: 800, tall: [ 14, 32 ], wide: [ 4.5, 9 ], life: [ 16, 26 ], inside: [ 50, 80 ], thick: 1, eye: false },
]

/** Where in its box a wisp fades out, as a share of half the box's side: from whole to gone, so the rim is never seen. */
export const RIM = [ 0.68, 0.98 ] as const

/** How many wisps each layer has, by tier: a phone's are fewer, and the far ones are the more of what it keeps. */
export const WISPS: Record<QualityTier, readonly number[]> = {
  mobile:  [ 120, 320, 260 ],
  desktop: [ 300, 1000, 560 ],
  highEnd: [ 380, 1300, 700 ],
}

/** One layer of wisps, as it is typed in. */
export interface Layer {
  name:   string
  side:   number
  tall:   readonly [number, number]
  wide:   readonly [number, number]
  life:   readonly [number, number]
  inside: readonly [number, number]
  thick:  number
  eye:    boolean
}

/** One wisp, where it starts in its layer's box and what it is like. */
export interface Wisp {

  /** Its place in the box, `[x, z]`, from 0 to the box's side. */
  at: [number, number]

  /** Which layer it is in, an index into `LAYERS`. */
  layer: number

  /** Its full height and its foot's width, in world units. */
  tall: number
  wide: number

  /** Seconds it takes to rise and go, and where in that it is at second nought (0 to 1). */
  life:  number
  phase: number
}

/** How much the sea is smoking at `time` seconds: 0 none to 1 all over. */
export function smokingAt (time: number): number {
  return THREE.MathUtils.smoothstep(hardFor(elevationAt(time)), SMOKES[0], SMOKES[1])
}

/** How far apart a layer's wisps stand on average, for a tier: what one may come up aside from its place by. */
export function spacingOf (layer: number, tier: QualityTier): number {
  return LAYERS[layer]!.side / Math.sqrt(WISPS[tier][layer]!)
}

/** Every wisp of every layer for a tier, from one stream. */
export function layOutWisps (rng: SeededRng, tier: QualityTier): Wisp[] {
  const wisps: Wisp[] = []

  LAYERS.forEach((layer, index) => {
    for (let each = 0; each < WISPS[tier][index]!; each += 1)
      wisps.push({
        at:    [ rng.range(0, layer.side), rng.range(0, layer.side) ],
        layer: index,
        tall:  rng.range(...layer.tall),
        wide:  rng.range(...layer.wide),
        life:  rng.range(...layer.life),
        phase: rng.next(),
      })
  })

  return wisps
}

// perf: build-time only — a few thousand draws from the stream; the hour is
// the sun's height and two smoothsteps.
