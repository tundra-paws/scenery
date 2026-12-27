// src/world/features/skerry/gannets.ts
import * as THREE from 'three'

import { elevationAt } from '../../shared/daylight.ts'
import type { Gannets, Plunge } from '../../shared/gannets.ts'
import { bird, lump, mark, wing } from '../../shared/lump.ts'
import type { Marks } from '../../shared/lump.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { Guests } from '../pier/gulls.ts'

/** The lumps a gannet is drawn in (its body, its head, its tail, and a wing each side), and the white it throws up going in (a spout, two spurts and a ring on the water). */
const BODY_LUMPS  = 5
const WHITE_LUMPS = 4
const LUMPS       = BODY_LUMPS + WHITE_LUMPS

/** How big a gannet is against the measures below: larger than life, as the gulls are, to be seen at all. */
const BIG = 1.6

/**
 * A gannet's measures, for a bird of size 1: a cigar of a body, pointed at
 * both ends, as half its width, its height and its length; its head and
 * dagger of a bill; its tail; and a wing, long, straight and narrow: its
 * inner part white, its hand black, each this long, and half its width and
 * thickness, and how far out from the middle its root is; and how far its
 * wrist stands over the line from shoulder to tip: hardly, it is the
 * straightest wing there is.
 */
const BODY = [ 0.19, 0.17, 0.5 ] as const
const HEAD = [ 0.1, 0.1, 0.24 ] as const
const TAIL = [ 0.08, 0.03, 0.26 ] as const
const WING = { inner: 0.85, hand: 0.7, chord: 0.15, thick: 0.03, root: 0.08, bent: 0.07 } as const

/** How far a spread wing is held up from level, in radians; how far it moves gliding; and how far labouring up off the sea. */
const DIHEDRAL = 0.08
const GLIDES   = 0.05
const LABOURS  = 0.55

/** How tall the spout goes, at its highest, and how wide the ring spreads on the water. */
const SPOUT = 2
const RING  = 1.5

/** The gannet's colours: the sea's one cold white, and its head washed with the barley's gold. */
const WHITE = new THREE.Color(PALETTE.foam)
const BUFF  = new THREE.Color(PALETTE.foam).lerp(new THREE.Color(PALETTE.barley), 0.45)

/**
 * Its feathers (`shared/plumage.ts`), a lump each: white all over, a dagger
 * of a bill and an eye, and the outer two fifths of each wing the flock's
 * near black: its hands. What it throws up going in is plain white.
 */
const HAND: Marks                                         = { tip: 0.42, bars: 0.35 }
const PLUMAGE: readonly (readonly [THREE.Color, Marks])[] = [[ WHITE, {}], [ BUFF, { tip: -0.36, eye: true }], [ WHITE, {}], [ WHITE, HAND ], [ WHITE, HAND ], [ WHITE, {}], [ WHITE, {}], [ WHITE, {}], [ WHITE, {}]]

/** The turns that lay a lump's point toward the bird's tail, toward its bill, and straight up. */
const AFT     = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
const FORE    = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
const UPRIGHT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
const AHEAD   = new THREE.Vector3(1, 0, 0)

/** Module-scope scratch, so a step allocates nothing. */
const held: Plunge = { x: 0, y: 0, z: 0, yaw: 0, bank: 0, pitch: 0, spread: 0, beat: 0, gone: 0, splashX: 0, splashY: 0, splashZ: 0, splash: 0 }
const turn         = new THREE.Euler(0, 0, 0, 'YXZ')
const spin         = new THREE.Quaternion()
const tilt         = new THREE.Quaternion()
const place        = new THREE.Vector3()
const size         = new THREE.Vector3()
const out          = new THREE.Vector3()

function ease (value: number): number {
  const t = Math.min(1, Math.max(0, value))

  return t * t * (3 - 2 * t)
}

/** One gannet where it is: body, head, tail and both wings, spread on the wind or swept back as it goes in. */
function poseGannet (mesh: THREE.InstancedMesh, from: number, scale: number, time: number, phase: number): void {
  const { spread, beat } = held

  bird.compose(place.set(held.x, held.y, held.z), spin.setFromEuler(turn.set(held.bank, held.yaw, held.pitch)), size.setScalar(scale))

  lump(mesh, from, [ 0, 0, 0 ], AFT, BODY)
  lump(mesh, from + 1, [ BODY[2] * 0.85, 0.05, 0 ], FORE, HEAD)
  lump(mesh, from + 2, [ -BODY[2] * 1.15, 0.02, 0 ], AFT, TAIL)

  // A wing goes out from the shoulder to its own side and a little up,
  // beating; swept back, it folds to a lump that lies along the body.
  const up    = (DIHEDRAL + (GLIDES + (LABOURS - GLIDES) * beat) * Math.sin(time * 6.5 + phase)) * spread
  const short = 0.35 + 0.65 * spread

  for (const hand of [ -1, 1 ]) {
    tilt.setFromAxisAngle(AHEAD, hand > 0 ? -up : Math.PI + up).slerp(AFT, 1 - spread)
    out.set(0, 0, 1).applyQuaternion(tilt)

    const root = [ -0.05 * (1 - spread), 0.07, hand * WING.root * spread ] as const
    const half = (WING.inner + WING.hand) * short / 2

    wing(mesh, from + 3 + (hand + 1) / 2, [ root[0] + out.x * half, root[1] + out.y * half, root[2] + out.z * half ], tilt, [ WING.chord, WING.thick, half ], hand, spread, WING.bent)
  }
}

/** The white the sea throws up where a bird went in, `part` of the way through it: a spout that leaps and falls back, two spurts beside it, and a ring spreading on the water. */
function poseWhite (mesh: THREE.InstancedMesh, from: number, part: number): void {
  const shown = part > 0 ? 1 : 0
  const leap  = ease(part / 0.18) * (1 - ease((part - 0.25) / 0.75))
  const tall  = SPOUT * leap * shown + 1e-4

  bird.compose(place.set(held.splashX, held.splashY, held.splashZ), spin.identity(), size.setScalar(shown))

  lump(mesh, from, [ 0, tall * 0.85, 0 ], UPRIGHT, [ 0.14 + 0.16 * part, 0.14 + 0.16 * part, tall ])

  for (const hand of [ -1, 1 ]) {
    const spurt = tall * 0.55 * ease((part - 0.05) / 0.2)

    tilt.setFromAxisAngle(AHEAD, -Math.PI / 2 + hand * 0.55)
    lump(mesh, from + 1 + (hand + 1) / 2, [ 0, spurt * 0.8, hand * spurt * 0.45 ], tilt, [ 0.09, 0.09, spurt + 1e-4 ])
  }

  const ring = 0.25 + RING * ease(part * 1.4)

  lump(mesh, from + 3, [ 0, 0.02, 0 ], FORE, [ ring, 0.025 * (1 - part), ring * 0.9 ])
}

/**
 * The gannets (`shared/gannets.ts`): big white birds with black hands and a
 * gold wash on the head, going round high over the bay and dropping into
 * it, and the white each throws up going in.
 *
 * Guests of the pier's gulls, like the skerry's: the same lump, drawn in
 * their mesh. A pure function of the time and the sun's height.
 */
export function createGannetGuests (gannets: Gannets): Guests {
  const { birds } = gannets

  return {
    lumps: birds.length * LUMPS,

    colour (mesh, first) {
      birds.forEach((_, index) => {
        PLUMAGE.forEach(([ colour, marks ], part) => {
          mesh.setColorAt(first + index * LUMPS + part, colour)
          mark(mesh, first + index * LUMPS + part, marks)
        })
      })
    },

    place (mesh, first, time) {
      const elevation = elevationAt(time)

      birds.forEach((gannet, index) => {
        const from = first + index * LUMPS

        gannets.at(gannet, time, elevation, held)
        poseGannet(mesh, from, BIG * gannet.size * (1 - held.gone), time, gannet.phase)
        poseWhite(mesh, from + BODY_LUMPS, held.splash)
      })
    },
  }
}

// perf: trivial — 24 triangles a lump, nine lumps a bird, in the pier's
// gulls' draw call: 1.5k on a desktop, 860 on a phone. A step is a dozen
// sines and nine matrices a bird.
