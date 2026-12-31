// src/world/features/terrain/index.ts
import * as THREE from 'three'
import { dot, fwidth, length, max, mix, normalWorldGeometry, positionWorld, smoothstep, uniform, vec2, vec3 } from 'three/tsl'

import { DRIFT_EDGE, layDrifts } from '../../shared/drifts.ts'
import { plateWhite, strandedOn } from '../../shared/floes.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import type { LitMaterial } from '../../shared/lit.ts'
import { DEEP_WATER } from '../../shared/ground.ts'
import { HEARTH } from '../../shared/lanterns.ts'
import { floatAttribute, heldFloat, vec4Attribute } from '../../shared/nodes.ts'
import { PALETTE } from '../../shared/palette.ts'
import { BANK, INSIDE } from '../../shared/peats.ts'
import type { Noost } from '../../shared/noost.ts'
import type { Peats } from '../../shared/peats.ts'
import { ROOM_HALF_DEEP, ROOM_HALF_LONG } from '../../shared/shelter.ts'
import type { Shelter } from '../../shared/shelter.ts'
import { RANGE } from '../../shared/tide.ts'
import { layTracks } from '../../shared/tracks.ts'
import { traceTrods } from '../../shared/trods.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { describeLand, textureLand } from './land.ts'
import { treadTheWays } from './trodden.ts'
import { createPathWear, wearPath } from './wear.ts'
import type { PathWear } from './wear.ts'
import { heldByTheYair, poolTheRain, wetTheShore } from './wet.ts'
import type { WetShore } from './wet.ts'


/**
 * How far under high water the land is built. The sea closes over the
 * bottom at half its darkness (`water/shader.ts`), a little over half of
 * `DEEP_WATER` down, and the tide takes the sea `RANGE` lower than that:
 * so that far under low water, and a hand more.
 */
const BUILT = RANGE + DEEP_WATER * 0.53 + 0.45

/** How far the earth feet have trodden through the snow goes from bare earth toward the peat's dark: wet, and carried up from the moss on boots. */
const MUDDY = 0.55

/** How much of the frost feet have broken on the path. */
const TRODDEN = 0.86

/** How white a frozen puddle is, and how much of the land's grit shows in that: the air caught in it, the cracks across it. */
const ICE_WHITE = 0.4
const ICE_GRAIN = 0.3

/**
 * Round the fire in the ring: how far from its middle, in kerbs, the snow
 * and the frost are gone and how far till they lie as they did; and inside
 * the kerb, how black the ground is burnt, toward the peat's own dark.
 */
const THAWED = [ 1.25, 3.1 ] as const
const BURNT  = 0.75

/**
 * The ice foot: the ledge of sea ice the tides freeze to the top of the
 * shore, where the spray and the flood leave it and the ebb cannot take it
 * away. The heights over high water between which it is laid, its foot
 * and its top each wandering by the land's grit; how much of the sea's
 * shallow blue its face takes, where it stands steep and the light goes
 * into it, against its top; and how white that top is.
 */
const FOOT      = [ -0.32, -0.12, 0.42, 0.72 ] as const
const FOOT_BLUE = [ 0.18, 0.62 ] as const
const FOOT_TOP  = 0.94

/** How far a stranded plate's rim turned to the sun is lit past its level top, and its far face darkened: a low sun's work. */
const RIM_LIT = 0.55

/** How far past the room's own walls the land is left out: into the thickness of the house's wall, where nothing sees its edge. */
const CUT = 0.15

/**
 * What a vertex of a drift says its height over the water is (`aLand.x`):
 * over the bare top, so it is white for as long as there is any of it,
 * whatever the line has climbed to on the land it lies on.
 */
const DRIFT_HIGH = 48

/**
 * The grid's triangles, without the cells that lie wholly under deep water.
 *
 * The sea hides everything below `BUILT` at every state of the tide, and
 * more than two fifths of the square is that deep: its corners and the foot
 * of the shelf. A cell is two triangles,
 * six indices in a row, and stays if any corner of it is above `floor`. Whole
 * cells, because the water reads its depth from the cell's four corners.
 */
function cellsAbove (plane: THREE.BufferGeometry, floor: number, heights: ArrayLike<number>): number[] {
  const index          = plane.getIndex()
  const kept: number[] = []

  for (let cell = 0; index && cell < index.count; cell += 6) {
    const corners = Array.from({ length: 6 }, (_, corner) => index.getX(cell + corner))

    if (corners.some(corner => heights[corner]! > floor))
      kept.push(...corners)
  }

  return kept
}

/**
 * Leave the land out under the house's floor, where the peat is cut, and
 * in the noost, whose floor and lining (`features/noost`) are the land there.
 * The house is dug into the hill at its back and built up at its front, so
 * the hill's own surface runs through the room at a slope: no fragment of it
 * is drawn inside the room's walls, and the room's floor (`features/hearth`)
 * is what is seen there. A bank's cutting is the same: from its face out to
 * where its floor meets the moss again, the cutting (`features/peats`) is the
 * land, a hair inside its edges so they stand proud over the land's.
 */
function openTheFloor (material: LitMaterial, { x, z, fall, door }: Shelter, { banks }: Peats, { noost }: Noost): void {
  const off    = positionWorld.xz.sub(vec2(x, z))
  const across = off.dot(vec2(fall[0], fall[1])).abs()
  const along  = off.dot(vec2(door[0], door[1])).abs()

  // The noost's hollow, from its mouth to its head and out to its lining's face.
  const dug    = positionWorld.xz.sub(vec2(noost.x, noost.z))
  const up     = dug.dot(vec2(noost.up[0], noost.up[1]))
  const hollow = up.lessThan(0).or(up.greaterThan(noost.length + CUT))
    .or(dug.dot(vec2(noost.aside[0], noost.aside[1])).abs()
      .greaterThan(noost.half + CUT))

  material.maskNode = banks.reduce((kept, bank) => {
    const from = positionWorld.xz.sub(vec2(bank.x, bank.z))
    const out  = from.dot(vec2(bank.face[0], bank.face[1]))

    return kept.and(out.lessThan(INSIDE).or(out.greaterThan(BANK.floor - INSIDE))
      .or(from.dot(vec2(bank.along[0], bank.along[1])).abs()
        .greaterThan(bank.half - INSIDE)))
  }, across.greaterThan(ROOM_HALF_DEEP + CUT).or(along.greaterThan(ROOM_HALF_LONG + CUT))
    .and(hollow))
}

/**
 * The land's geometry: the grid's corners at the land's heights, each
 * saying what it is (`aLand`) and how many leaves lie on it (`aLitter`),
 * and after them the drifts (`shared/drifts.ts`): ribbons of triangles of
 * their own lying on the grid's, which say they are high ground and how far
 * they go down as they thaw (`aDrift`, nothing for the land itself).
 */
function shapeLand (world: World): THREE.BufferGeometry {
  const { ground, grid } = world
  const plane            = new THREE.PlaneGeometry(ground.size, ground.size, grid.segments, grid.segments)

  plane.rotateX(-Math.PI / 2)

  const corners = plane.getAttribute('position')
  const drifts  = layDrifts({
    tier:       world.quality.tier,
    lee:        world.wind.direction,
    walls:      world.solids.walls,
    floors:     world.solids.floors,
    waterLevel: ground.waterLevel,
    heightAt:   grid.heightAt,
    pathAt:     world.path.distanceTo,
    burnAt:     world.burn.distanceTo,
  })
  const count    = corners.count + drifts.depths.length
  const position = new Float32Array(count * 3)
  const said     = new Float32Array(count * 4)
  const fallen   = new Float32Array(count)
  const sunk     = new Float32Array(count)

  // The plane's vertices are the grid's corners, in the grid's order, so
  // each takes its height by index and its slope from its neighbours.
  for (let index = 0; index < corners.count; index += 1) {
    const column = index % grid.side
    const height = grid.heights[index]!
    const x      = corners.getX(index)
    const z      = corners.getZ(index)

    position.set([ x, height, z ], index * 3)
    describeLand(world, x, z, grid.slopeAt(column, (index - column) / grid.side), height, said, index * 4)
    fallen[index] = height > ground.waterLevel ? world.wood.litterAt(x, z, world.wind.direction) : 0
  }

  position.set(drifts.positions, corners.count * 3)

  // Level, bare of heather and bracken, and no crag: only its height is
  // said. And how far each place on it goes down as it thaws.
  drifts.depths.forEach((depth, index) => {
    said[(corners.count + index) * 4] = DRIFT_HIGH
    sunk[corners.count + index]       = depth + DRIFT_EDGE
  })

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('aLand', new THREE.BufferAttribute(said, 4))
  geometry.setAttribute('aLitter', new THREE.BufferAttribute(fallen, 1))
  geometry.setAttribute('aDrift', new THREE.BufferAttribute(sunk, 1))
  geometry.setIndex([ ...cellsAbove(plane, ground.waterLevel - BUILT, grid.heights), ...drifts.indices.map(index => index + corners.count) ])
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  plane.dispose()

  return geometry
}

/** The land: one heightfield mesh, textured a fragment (`land.ts`), shaded flat under its relief, its crags pushed out of true, the birches' leaves lying under them (`aLitter`), with the path and the ways to the shelter's door and the field gate worn into it, its foot wet where the sea runs up it, and its foreshore, bared by the ebb, wet and weedy from the last tide's mark down, the yair's pool lying on it. */
export function createTerrain (world: World): Feature {
  let mesh: THREE.Mesh | null = null
  let wear: PathWear | null   = null
  let shore: WetShore | null  = null

  return {
    name: 'terrain',

    build ({ scene }) {
      const geometry = shapeLand(world)
      const material = createLitMaterial(world, { name: 'terrain', roughness: 0.96 })
      const land     = textureLand(world)

      material.finish(land.surface)

      // A drift goes down into the land as it thaws, each place on it by its
      // own depth, so its edges draw in and its crest is the last of it.
      material.positionNode = land.position.sub(vec3(0, floatAttribute('aDrift').mul(heldFloat(world.snow.drifted).oneMinus()), 0))

      wear = createPathWear(world.path, world.quality.tier, [ world.shelter.spur, world.infield.track, world.mill.spur, ...world.yard.ways, world.pier.way, world.peats.road, world.noost.way, world.kelp.way, world.catch.way, world.catch.lane ], traceTrods(world, world.seed), world.lanterns.lights, layTracks())

      shore = wetTheShore(material, world.wind, world.tide)

      const worn       = wearPath(material, wear, land.grit, world.lanterns)
      const { onPath } = worn
      const trodden    = treadTheWays(worn, length(fwidth(positionWorld)))
      const mud        = uniform(new THREE.Color(PALETTE.path).lerp(new THREE.Color(PALETTE.peat), MUDDY))

      material.dye(colour => mix(colour, mud, trodden.mud))

      const ice = poolTheRain(material, world.weather, world.day.nodes, onPath, land.stony, shore.strand, heldByTheYair(world.yair, world.tide), world.frost.nodes.on(normalWorldGeometry))

      // The fire in the ring has the ground round it: black inside its kerb,
      // and bare of snow and frost a stride or two out, raggedly.
      const { fire } = world.lanterns
      const fromFire = positionWorld.xz.sub(vec2(fire.x, fire.z)).length()
        .div(HEARTH)
      const kept = smoothstep(THAWED[0], THAWED[1], fromFire.add(land.grit.mul(0.5)))
      const ash  = uniform(new THREE.Color(PALETTE.peat).multiplyScalar(0.5))

      material.dye(colour => mix(colour, ash, smoothstep(1.15, 0.7, fromFire.add(land.grit.mul(0.25))).mul(BURNT)))

      // The ice the ebb has set down on the strand (`shared/floes.ts`), its
      // plates lying where the sea went from.
      const stranded = strandedOn(positionWorld.xz, vec4Attribute('aLand').x, world.tide.nodes.ebb)
      const floe     = uniform(new THREE.Color(PALETTE.foam))

      const sunward = world.day.nodes.lightDirection
      const facing  = dot(stranded.tilt, sunward.xz).mul(RIM_LIT)
        .add(1)
        .max(0.45)

      material.dye(colour => mix(colour, floe.mul(plateWhite(stranded)).mul(land.grit.mul(ICE_GRAIN * 0.3).add(1))
        .mul(facing), stranded.plate))

      // The ice foot along the top of the shore: white on its top, the
      // sea's blue in its face, laid over the strand and under the snow.
      const said   = vec4Attribute('aLand')
      const footed = smoothstep(FOOT[0], FOOT[1], said.x.add(land.grit.mul(0.18)))
        .mul(smoothstep(FOOT[3], FOOT[2], said.x.sub(land.grit.mul(0.22))))
      const blue = uniform(new THREE.Color(PALETTE.foam).lerp(new THREE.Color(PALETTE.waterShallow), 0.7))
      const face = smoothstep(FOOT_BLUE[0], FOOT_BLUE[1], said.y.add(land.grit.mul(0.08)))

      material.dye(colour => mix(colour, mix(floe.mul(FOOT_TOP), blue, face).mul(land.grit.mul(ICE_GRAIN * 0.4).add(1)), footed))

      // The snow lies by the land's own word, not by its facets', rounding
      // them off to the land they were cut from; and every way is trodden
      // through it, and the sheep's trods (`trodden.ts`): somebody has been
      // up since it fell. The banks go with the fall.
      const lain = land.snow.mul(kept)

      material.snows(world.snow.nodes, lain.mul(trodden.cover), { under: land.smooth, deep: lain.mul(trodden.deep), raised: trodden.raised.mul(lain) })

      // The frost lies by the land's grain, and the feet that wore the path
      // have broken it there too.
      material.rimes(world.frost.nodes, max(land.frost.mul(onPath.mul(TRODDEN).oneMinus()).mul(kept), ice.mul(land.grit.mul(ICE_GRAIN).add(ICE_WHITE))))
      openTheFloor(material, world.shelter, world.peats, world.noost)

      mesh               = new THREE.Mesh(geometry, material)
      mesh.name          = 'terrain'
      mesh.castShadow    = true
      mesh.receiveShadow = true

      scene.add(mesh)
    },

    update (_state, frame) {
      if (shore)
        shore.time.value = frame.frame * STEP
    },

    dispose () {
      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      wear?.texture.dispose()
      mesh?.removeFromParent()
      mesh  = null
      wear  = null
      shore = null
    },
  }
}

// perf: medium — one draw call (two with its shadow pass). 10k triangles on the
// mobile tier, 28k on desktop, 55k on highEnd: the grid less the part of
// it under deep water, and the drifts' ribbons in the same call (under 1k on
// a phone, 2k on desktop). The path is one small texture and one lookup a fragment
// (`wear.ts`), the wet sand two sines (`wet.ts`). Built once; a step sets the
// wash's clock.
