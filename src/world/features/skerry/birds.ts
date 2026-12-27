// src/world/features/skerry/birds.ts
import * as THREE from 'three'

import { elevationAt } from '../../shared/daylight.ts'
import { bird, limb, lump, mark, wing as unfold } from '../../shared/lump.ts'
import type { Marks } from '../../shared/lump.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { Afloat, Seabirds, Stance } from '../../shared/seabirds.ts'
import { swellAt } from '../../shared/swell.ts'
import type { Swell } from '../../shared/swell.ts'
import type { Guests } from '../pier/gulls.ts'

/** The lumps a scarf is drawn in (its body, its neck, its head, its tail and two wings), and an eider (its hull, its back and its head). */
const SCARF = 6
const EIDER = 3

/** How big each is against the measures below: larger than life, as the gulls and the heron are, to be seen at all. */
const TALL = 1.3
const BIG  = 1.3

/**
 * A scarf's wing, at size 1: where it leaves the body and which way it
 * goes, held out to dry and folded; half its length either way; and half
 * its breadth and its thickness. Held out it hangs a little, as a wet wing
 * does; its flat faces the wind.
 */
const WING = {
  out:    { root: [ 0, 0.66, 0.1 ], goes: [ -0.12, -0.2, 1 ], half: 0.36 },
  folded: { root: [ -0.03, 0.52, 0.11 ], goes: [ -0.45, -0.85, 0.06 ], half: 0.25 },
  chord:  0.17,
  thick:  0.035,
} as const

/** How much of the swell an eider rides: all of it, as the sea's sheet is lifted by it near whoever looks (`water/sheet.ts`). */
const RIDES = 1

/** The scarf is the flock's near black all over; the drake eider that and the sea's white, the duck the moorit's brown. */
const BLACK = new THREE.Color(PALETTE.face)
const SOOTY = new THREE.Color(PALETTE.face).lerp(new THREE.Color(PALETTE.rock), 0.22)
const WHITE = new THREE.Color(PALETTE.foam)
const BROWN = new THREE.Color(PALETTE.moorit)
const DUN   = new THREE.Color(PALETTE.moorit).multiplyScalar(0.72)

/** The turns that lay a lump's point toward the bird's tail, and the axes a bird turns and tips about. */
const AFT   = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
const UP    = new THREE.Vector3(0, 1, 0)
const AHEAD = new THREE.Vector3(1, 0, 0)

/**
 * A scarf's feathers (`shared/plumage.ts`), a lump each: its body, neck,
 * head, tail and two wings. Black, every feather of its back and wings a
 * scale with a dark rim; a bill of horn; its flight feathers darker yet.
 */
const SCARF_PLUMAGE: readonly (readonly [THREE.Color, Marks])[] = [
  [ BLACK, { bars: 1 }],
  [ BLACK, { bars: 0.5 }],
  [ BLACK, { tip: -0.45, eye: true }],
  [ BLACK, { bars: 0.6 }],
  [ SOOTY, { edge: -0.7, bars: 1 }],
  [ SOOTY, { edge: -0.7, bars: 1 }],
]

/**
 * An eider's, a lump each: its hull, its back and its head. The drake
 * black below and white above, a wedge of a pale bill; the duck brown
 * all over and barred, her bill dark.
 */
const DRAKE: readonly (readonly [THREE.Color, Marks])[] = [[ BLACK, {}], [ WHITE, { tip: 0.2 }], [ WHITE, { tip: -0.4, eye: true }]]
const DUCK: readonly (readonly [THREE.Color, Marks])[]  = [[ DUN, { bars: 1 }], [ BROWN, { bars: 1 }], [ BROWN, { tip: 0.35, eye: true }]]

/** How far a held-out wing's wrist stands back of the line from shoulder to tip, as a share of half its length: a wet wing cups the wind. */
const CUPPED = 0.1

/** Module-scope scratch, so a step allocates nothing. */
const stance: Stance = { spread: 0, look: 0, fan: 0 }
const afloat: Afloat = { x: 0, z: 0, yaw: 0, tucked: 0 }
const sea: Swell     = { height: 0, slopeX: 0, slopeZ: 0 }
const spin           = new THREE.Quaternion()
const place          = new THREE.Vector3()
const size           = new THREE.Vector3()
const goes           = new THREE.Vector3()
const chord          = new THREE.Vector3()
const thin           = new THREE.Vector3()
const point          = new THREE.Vector3(0, 0, 1)
const basis          = new THREE.Matrix4()

/** Give one scarf its colours and its feathers, once: six lumps from the mesh's `from`th, standing or on the wing. */
export function dressScarf (mesh: THREE.InstancedMesh, from: number): void {
  SCARF_PLUMAGE.forEach(([ colour, marks ], part) => {
    mesh.setColorAt(from + part, colour)
    mark(mesh, from + part, marks)
  })
}

/**
 * One wing of the scarf in hand, `hand` -1 for its left: from where it
 * leaves the body, out to dry or folded down its side. Out, it is a wing
 * (`shared/lump.ts`): its leading edge uppermost, its wrist high and its
 * hand hanging from it.
 */
function wing (mesh: THREE.InstancedMesh, index: number, hand: number, { spread, fan }: Stance): void {
  const { out, folded } = WING
  const mix             = (from: number, to: number): number => from + (to - from) * spread

  goes.set(mix(folded.goes[0], out.goes[0]), mix(folded.goes[1], out.goes[1] + fan), mix(folded.goes[2], out.goes[2]) * hand).normalize()

  // Its breadth lies up the body when it is out, so its flat faces ahead; folded, along the body's side.
  chord.copy(AHEAD).lerp(UP, spread)
  chord.addScaledVector(goes, -chord.dot(goes)).normalize()
  thin.crossVectors(goes, chord)

  const half = mix(folded.half, out.half)

  unfold(mesh, index, [ mix(folded.root[0], out.root[0]) + goes.x * half, mix(folded.root[1], out.root[1]) + goes.y * half, mix(folded.root[2], out.root[2]) * hand + goes.z * half ], spin.setFromRotationMatrix(basis.makeBasis(chord, thin, goes)), [ WING.chord * mix(0.7, 1), WING.thick, half ], hand, spread, CUPPED)
}

/**
 * The birds the sea sends (`shared/seabirds.ts`): scarfs on the skerry
 * and on the wreck's bones, upright and black, their wings held out to dry
 * in the wind and folded again; and eiders in a raft on the bay, drakes black and white, ducks
 * brown, riding the swell and the tide, asleep with their heads laid back
 * by night.
 *
 * Guests of the pier's gulls, like the yair's: the same lump, drawn in
 * their mesh. A pure function of the time, the sun's height and the height
 * of the sea, which `level` answers with.
 */
export function createSeabirdGuests (birds: Seabirds, wind: readonly [number, number], level: () => number): Guests {
  const { eiders } = birds
  const scarfs     = [ ...birds.scarfs, ...birds.aboard ]

  return {
    lumps: scarfs.length * SCARF + eiders.length * EIDER,

    colour (mesh, first) {
      scarfs.forEach((_, index) => {
        dressScarf(mesh, first + index * SCARF)
      })

      eiders.forEach(({ drake }, index) => {
        const from = first + scarfs.length * SCARF + index * EIDER;
        (drake ? DRAKE : DUCK).forEach(([ colour, marks ], part) => {
          mesh.setColorAt(from + part, colour)
          mark(mesh, from + part, marks)
        })
      })
    },

    place (mesh, first, time) {
      const elevation = elevationAt(time)

      scarfs.forEach((scarf, index) => {
        const from = first + index * SCARF

        birds.stance(scarf, time, elevation, stance)
        bird.compose(place.set(scarf.x, scarf.y - 0.03, scarf.z), spin.setFromAxisAngle(UP, scarf.yaw), size.setScalar(TALL * scarf.size))

        // Stood up on its tail: the body, the neck over it, and the head, its bill tipped up, looking about.
        limb(mesh, from, [ 0.06, 0.78 ], [ -0.13, 0.1 ], 0.13)
        limb(mesh, from + 1, [ 0.03, 0.68 ], [ 0.1, 1.02 ], 0.055)

        goes.set(Math.cos(stance.look) * 0.95, 0.3, Math.sin(stance.look) * 0.95).normalize()
        lump(mesh, from + 2, [ 0.1 + goes.x * 0.07, 1.03 + goes.y * 0.07, goes.z * 0.07 ], spin.setFromUnitVectors(point, goes), [ 0.06, 0.065, 0.15 ])
        limb(mesh, from + 3, [ -0.08, 0.24 ], [ -0.36, 0.02 ], 0.06)
        wing(mesh, from + 4, -1, stance)
        wing(mesh, from + 5, 1, stance)
      })

      const water = level()

      eiders.forEach((eider, index) => {
        const from          = first + scarfs.length * SCARF + index * EIDER
        const { tucked: t } = birds.afloat(eider, time, elevation, afloat)

        swellAt(wind, afloat.x, afloat.z, time, sea)
        bird.compose(place.set(afloat.x, water + sea.height * RIDES + 0.012 * Math.sin(time * 1.9 + eider.phase), afloat.z), spin.setFromAxisAngle(UP, afloat.yaw), size.setScalar(BIG * eider.size))

        // Low in the water: the hull, the back over it, and a wedge of a head, laid back over the shoulder to sleep.
        lump(mesh, from, [ 0, 0.03, 0 ], AFT, [ 0.19, 0.12, 0.36 ])
        lump(mesh, from + 1, [ -0.02, 0.11, 0 ], AFT, [ 0.175, 0.11, 0.3 ])
        lump(mesh, from + 2, [ 0.25 - 0.18 * t, 0.2 - 0.02 * t, 0.07 * t ], spin.setFromAxisAngle(UP, Math.PI / 2 - t * 2.5), [ 0.09, 0.1, 0.17 ])
      })
    },
  }
}

// perf: trivial — 24 triangles a lump in the pier's gulls' draw call: 1.5k
// on a desktop, 870 on a phone. A step is a dozen sines and six matrices a
// scarf, one question to the swell and three matrices an eider.
