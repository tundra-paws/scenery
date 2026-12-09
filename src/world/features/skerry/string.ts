// src/world/features/skerry/string.ts
import * as THREE from 'three'

import { elevationAt } from '../../shared/daylight.ts'
import { bird, lump } from '../../shared/lump.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { ScarfString, Skim } from '../../shared/scarf-string.ts'
import type { Guests } from '../pier/gulls.ts'

/** The lumps a flying scarf is drawn in: its body, its neck, its head, its tail, and a wing each side. */
const LUMPS = 6

/** How big each is against the measures below: larger than life, as the standing ones are. */
const BIG = 1.3

/**
 * A scarf on the wing, for a bird of size 1: a long low body, its neck
 * stretched out ahead and its head on the end of it, a short tail, and
 * wings held level and beating hard: each as half its width, its height and
 * its length, and a wing's length from root to tip.
 */
const BODY = [ 0.12, 0.11, 0.38 ] as const
const NECK = [ 0.05, 0.05, 0.19 ] as const
const HEAD = [ 0.06, 0.055, 0.13 ] as const
const TAIL = [ 0.07, 0.02, 0.15 ] as const
const WING = { span: 0.78, chord: 0.15, thick: 0.03, root: 0.06 } as const

/** How fast it beats, in radians a second, how far each way, and where the beat is centred. A scarf never glides for long. */
const BEATS  = 10
const STROKE = 0.55
const HELD   = 0.08

/** The scarf is the flock's near black all over, its wings a little toward the rock's grey. */
const BLACK = new THREE.Color(PALETTE.face)
const SOOTY = new THREE.Color(PALETTE.face).lerp(new THREE.Color(PALETTE.rock), 0.22)

/** The turns that lay a lump's point toward the bird's tail and toward its bill, and the axis a wing beats about. */
const AFT   = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
const FORE  = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
const AHEAD = new THREE.Vector3(1, 0, 0)
const UP    = new THREE.Vector3(0, 1, 0)

/** Module-scope scratch, so a step allocates nothing. */
const skim: Skim = { x: 0, y: 0, z: 0, yaw: 0, shown: 0 }
const spin       = new THREE.Quaternion()
const place      = new THREE.Vector3()
const size       = new THREE.Vector3()

/**
 * The string of scarfs (`shared/scarf-string.ts`): black birds in a line
 * low over the water, necks out, beating hard.
 *
 * Guests of the pier's gulls, like the skerry's standing scarfs: the same
 * lump, drawn in their mesh. A pure function of the time and the sun's
 * height.
 */
export function createStringGuests (string: ScarfString): Guests {
  const { birds } = string

  return {
    lumps: birds.length * LUMPS,

    colour (mesh, first) {
      birds.forEach((_, index) => {
        for (let part = 0; part < LUMPS; part += 1)
          mesh.setColorAt(first + index * LUMPS + part, part < 4 ? BLACK : SOOTY)
      })
    },

    place (mesh, first, time) {
      const elevation = elevationAt(time)

      birds.forEach((skimmer, index) => {
        const from = first + index * LUMPS

        string.at(skimmer, time, elevation, skim)
        bird.compose(place.set(skim.x, skim.y, skim.z), spin.setFromAxisAngle(UP, skim.yaw), size.setScalar(BIG * skimmer.size * skim.shown))

        lump(mesh, from, [ 0, 0, 0 ], AFT, BODY)
        lump(mesh, from + 1, [ BODY[2] * 0.95, 0.03, 0 ], FORE, NECK)
        lump(mesh, from + 2, [ BODY[2] * 0.95 + NECK[2] * 1.7, 0.05, 0 ], FORE, HEAD)
        lump(mesh, from + 3, [ -BODY[2] * 1.2, 0, 0 ], AFT, TAIL)

        const up   = HELD + STROKE * Math.sin(time * BEATS + skimmer.phase)
        const half = WING.span / 2

        for (const hand of [ -1, 1 ]) {
          spin.setFromAxisAngle(AHEAD, hand > 0 ? -up : Math.PI + up)
          lump(mesh, from + 4 + (hand + 1) / 2, [ 0.03, 0.05 + half * Math.sin(up), hand * (WING.root + half * Math.cos(up)) ], spin, [ WING.chord, WING.thick, half ])
        }
      })
    },
  }
}

// perf: trivial — eight triangles a lump, six lumps a bird, in the pier's
// gulls' draw call: 530 on a desktop, 340 on a phone. A step is a search of
// the way, three sines and six matrices a bird.
