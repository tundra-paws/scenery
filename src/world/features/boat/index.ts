// src/world/features/boat/index.ts
import * as THREE from 'three'
import { smoothstep } from 'threejs-scenes/primitives'

import { disposeInstances } from '../../shared/instances.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import { createFeathers } from '../../shared/plumage.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { inItself } from '../../shared/surface.ts'
import { WAKE_AGO } from '../../shared/wash.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createFlight } from '../pier/gulls.ts'
import type { Flight } from '../pier/gulls.ts'
import { clinker, planking } from './clinker.ts'
import { createFollowers } from './followers.ts'
import { MAST, RODE_VERTICES, WATERLINE, createHullGeometry } from './hull.ts'
import { findMooring } from './mooring.ts'
import type { Mooring } from './mooring.ts'
import { createPennant } from './pennant.ts'
import type { Pennant } from './pennant.ts'
import { createRidingLight } from './riding-light.ts'
import type { RidingLight } from './riding-light.ts'
import { createSail } from './sail.ts'
import type { Sail } from './sail.ts'
import { createVoyage } from './voyage.ts'
import type { Sailing, Voyage } from './voyage.ts'


/** Module-scope scratch, so a step allocates nothing. */
const berth: Sailing = { x: 0, z: 0, heave: 0, yaw: 0, pitch: 0, roll: 0, way: 0, set: 0, swing: 0, weighed: false }
const before         = { ...berth }
const masthead       = new THREE.Vector3()
const corners        = [ new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3() ] as const
const fallen         = [[ 0, 0 ], [ 0, 0 ], [ 0, 0 ], [ 0, 0 ]] as [number, number][]

/** Mean height of the hull's side over the water, for how far along the light its shadow lies; and the furthest it is let lie. */
const SIDE_HEIGHT = 0.5
const SHADE_REACH = 2.5

/** The furthest the shadow of her sail's peak is let lie from under it: a low sun's would run right across the bay. */
const SAIL_REACH = 13

/** How far the night has come (`day.night`, 0 to 1) when her sail starts down, and when it is stowed. She is home long before. */
const STOWS = [ 0.2, 0.7 ] as const

/**
 * The boat: a small tarred double-ender lying to its anchor just off the
 * landing, with its oars shipped, a pennant at the masthead, and its sail
 * hoisted to dry, and lowered for the night.
 *
 * How whoever lit the lamp came. Nobody is in it; it rides, and sheers about
 * its anchor as the wind lets it, bow always to the wind, so the grass, the
 * smoke and the boat all say the same thing about the air, and the sail
 * says it loudest: slack-sheeted, it shakes down its length and lies over
 * to whichever side she has sheered from (`sail.ts`). From dusk to first
 * light a riding light burns under her masthead (`riding-light.ts`).
 *
 * And once a day she goes out (`voyage.ts`): weighs in the afternoon, sails
 * a round of the bay with her sail full and comes home past the skerry as
 * the visit opens, to round up at her anchor. Under way she lies over from
 * her sail, no rope leads from her stem, and the sea is told where she has
 * been, for her wake, and where the shadow of her sail falls. Three draw
 * calls and two shadow passes by day: the boat, its sail and its pennant;
 * the riding light makes four at night.
 */
export function createBoat (world: World): Feature {
  let hull: THREE.Mesh | null    = null
  let pennant: Pennant | null    = null
  let sail: Sail | null          = null
  let mooring: Mooring | null    = null
  let riding: RidingLight | null = null
  let voyage: Voyage | null      = null
  let gulls: Flight | null       = null

  /** Vertices in the boat's geometry, the rope to its anchor last among them. */
  let drawn = 0

  /** Whether the sea has been told a wake that is not yet all at her anchor. */
  let trailed = true

  /**
   * Tell the sea where the shadow of her sail falls: each corner of the
   * cloth carried down the light to the water, in her own frame, and no
   * further from under it than `SAIL_REACH`.
   */
  function shade (direction: THREE.Vector3, level: number): void {
    if (!hull || !sail)
      return

    const cos  = Math.cos(berth.yaw)
    const sin  = Math.sin(berth.yaw)
    const low  = Math.max(direction.y, 0.05)
    const lies = Math.min(1, SAIL_REACH * low / (MAST.top * Math.hypot(direction.x, direction.z) || 1)) / low

    sail.corners(corners)

    let turned = 0

    corners.forEach((corner, index) => {
      corner.applyEuler(hull!.rotation).add(hull!.position)

      const high = Math.max(0, corner.y - level)
      const x    = corner.x - direction.x * lies * high - berth.x
      const z    = corner.z - direction.z * lies * high - berth.z

      fallen[index]![0] = x * cos - z * sin
      fallen[index]![1] = x * sin + z * cos
    })

    // Which way round the four lie on the water depends on which side of
    // the cloth the light is: the sea is told them the one way round.
    fallen.forEach(([ x, y ], index) => {
      const [ nextX, nextY ] = fallen[(index + 1) % 4]!

      turned += x * nextY - nextX * y
    })

    fallen.forEach((_, index) => {
      const [ x, y ] = fallen[turned < 0 ? 3 - index : index]!

      world.wash.sail(index, x, y)
    })
  }

  /** Put the boat and its pennant where they are at `time` seconds. */
  function lie (time: number): void {
    if (!hull || !pennant || !mooring || !voyage)
      return

    voyage.at(time, berth)

    // She rides at whatever the tide has made of the sea's level.
    const level = world.tide.at(time) - mooring.level

    hull.position.set(berth.x, berth.heave + level, berth.z)
    hull.rotation.set(berth.roll, berth.yaw, berth.pitch)

    // Her anchor's rope, unless it is aboard.
    hull.geometry.setDrawRange(0, berth.weighed ? drawn - RODE_VERTICES : drawn)

    // The masthead, carried round by the same turn the boat was given.
    masthead.set(MAST.along, MAST.top - 0.3, 0).applyEuler(hull.rotation)
      .add(hull.position)
    pennant.fly(masthead.x, masthead.y, masthead.z, time)

    // The sail hangs in the boat's own frame. At her anchor the wind is
    // ahead, and the part of it that blows across her is what her sheer
    // has let in; under way it is most of it, and the sail is full of it.
    // And it comes down as the riding light is lit, to go up again to dry when it is day.
    sail?.fill(time, world.wind.gustAt(berth.x, berth.z, time), world.wind.direction[0] * Math.sin(berth.yaw) + world.wind.direction[1] * Math.cos(berth.yaw), berth.set, berth.swing, smoothstep(STOWS[0], STOWS[1], world.day.night))
    riding?.burn(time)
    gulls?.fly(time)

    // Tell the sea where it lies: the bow is the boat's own x, turned by its
    // yaw, and its shadow falls away from the light, further the lower that
    // is, said in the boat's own frame as the sea asks it.
    const { direction } = world.day.light
    const along         = SIDE_HEIGHT / Math.max(direction.y, 0.2)
    const reach         = Math.min(1, SHADE_REACH / (Math.hypot(direction.x, direction.z) * along || 1)) * along
    const cos           = Math.cos(berth.yaw)
    const sin           = Math.sin(berth.yaw)

    world.wash.ride(berth.x, berth.z, -berth.yaw, (-direction.x * cos + direction.z * sin) * reach, (-direction.x * sin - direction.z * cos) * reach)
    shade(direction, level)

    // And where she has been: her wake lies along it. At her anchor she has
    // been nowhere, and it is asked only once.
    const under = voyage.under(time)

    if (under || trailed)
      WAKE_AGO.forEach((ago, place) => {
        voyage!.at(time - ago, before)
        world.wash.trail(place, before.x, before.z)
      })

    trailed = under
  }

  return {
    name: 'boat',

    build ({ scene }) {
      const material = createLitMaterial(world, { name: 'boat', vertexColors: true })

      // She is out on the sea every day and somebody beats the ice off her
      // when she comes in: the frost is on her, not the frozen spray.
      material.rimes(world.frost.nodes, undefined, false)

      // Planks, their grain run from stem to stern, in the boat's own space: it
      // goes where she swings; clinker-built, each strake lapped on the last.
      material.finish(clinker(inItself(world.quality.tier), planking(1)))

      mooring = findMooring(world.ground, world.path, world.wind)
      voyage  = createVoyage(mooring, world.wind)

      hull               = new THREE.Mesh(createHullGeometry(), material)
      drawn              = hull.geometry.getAttribute('position').count
      hull.name          = 'boat'
      hull.castShadow    = true
      hull.receiveShadow = true

      // Turned to its heading first, then heeled and trimmed about its own axes.
      hull.rotation.order = 'YXZ'

      pennant = createPennant(world)
      sail    = createSail(world)

      // A scrap of cloth at a masthead is not a pixel of a phone's sea, and
      // its sail there throws no shadow; the sail itself the sea gives back
      // on every tier.
      if (world.quality.tier === 'mobile')
        keepOutOfMirror(pennant.mesh)
      else
        sail.mesh.castShadow = true

      riding = createRidingLight(world)

      hull.add(sail.mesh, riding.mesh)

      // The gulls that come home with her, lit and drawn as the pier's own are.
      const feathers = createFeathers(world, 'boat-gulls')

      gulls = createFlight(createFollowers(voyage, world.tide, world.wind.direction, world.seed, world.quality.tier), feathers, world.quality.tier, 'boat-gulls')

      if (world.quality.tier === 'mobile')
        keepOutOfMirror(gulls.mesh)

      world.wash.hull(WATERLINE.half, WATERLINE.beam)

      lie(0)
      scene.add(hull, pennant.mesh, gulls.mesh)
    },

    update (_state, frame) {
      lie(frame.frame * STEP)
    },

    dispose () {
      hull?.geometry.dispose()

      if (hull?.material instanceof THREE.Material)
        hull.material.dispose()

      hull?.removeFromParent()
      pennant?.dispose()
      sail?.dispose()
      riding?.dispose()

      disposeInstances(gulls?.mesh ?? null)

      gulls   = null
      riding  = null
      voyage  = null
      trailed = true
      hull    = null
      pennant = null
      sail    = null
      mooring = null
    },
  }
}

// perf: cheap — three draw calls and two shadow passes (a phone: one), under
// 700 triangles on every tier; a fourth call at night for the riding light. A step is a dozen sines for the boat
// (`mooring.ts`), five turns of a vector, fourteen vertices for the pennant
// (`pennant.ts`) and under three hundred for the sail (`sail.ts`); under way
// her place is asked four times more, for her wake (`voyage.ts`).
