// src/world/world.ts
import type { QualitySettings } from 'threejs-scenes'
import type { AppModule } from 'threejs-scenes/core'

import { createLands, createSkyline } from './shared/beyond.ts'
import type { Land } from './shared/beyond.ts'
import { createBracken } from './shared/bracken.ts'
import type { Bracken } from './shared/bracken.ts'
import { createBurn } from './shared/burn.ts'
import type { Burn } from './shared/burn.ts'
import { createCatch } from './shared/catch.ts'
import type { Catch } from './shared/catch.ts'
import { createCloudShadow } from './shared/cloud-shadow.ts'
import { createClutter } from './shared/clutter.ts'
import type { Clutter } from './shared/clutter.ts'
import type { CloudShadow } from './shared/cloud-shadow.ts'
import { createCrags } from './shared/crags.ts'
import type { Crags } from './shared/crags.ts'
import { createDaylight } from './shared/daylight.ts'
import type { Daylight } from './shared/daylight.ts'
import { createGround } from './shared/ground.ts'
import type { Ground } from './shared/ground.ts'
import { GRID_SEGMENTS, createHeightGrid } from './shared/height-grid.ts'
import type { HeightGrid } from './shared/height-grid.ts'
import { createInfield } from './shared/infield.ts'
import type { Infield } from './shared/infield.ts'
import { createKelp } from './shared/kelp.ts'
import type { Kelp } from './shared/kelp.ts'
import { createLanterns } from './shared/lanterns.ts'
import type { Lanterns } from './shared/lanterns.ts'
import { createMill } from './shared/mill.ts'
import type { Mill } from './shared/mill.ts'
import { createMoor } from './shared/moor.ts'
import type { Moor } from './shared/moor.ts'
import { createNoost } from './shared/noost.ts'
import type { Noost } from './shared/noost.ts'
import { createWreck } from './shared/wreck.ts'
import type { Wreck } from './shared/wreck.ts'
import { createPath, distanceToSpan, findSummit } from './shared/path.ts'
import type { Path, Waypoint } from './shared/path.ts'
import { createPeats } from './shared/peats.ts'
import type { Peats } from './shared/peats.ts'
import { createPier } from './shared/pier.ts'
import type { Pier } from './shared/pier.ts'
import { createGannets } from './shared/gannets.ts'
import type { Gannets } from './shared/gannets.ts'
import { createScarfString } from './shared/scarf-string.ts'
import type { ScarfString } from './shared/scarf-string.ts'
import { createSeabirds } from './shared/seabirds.ts'
import type { Seabirds } from './shared/seabirds.ts'
import { createShelter } from './shared/shelter.ts'
import type { Shelter } from './shared/shelter.ts'
import { createSkerry } from './shared/skerry.ts'
import type { Skerry } from './shared/skerry.ts'
import { createFrost } from './shared/frost.ts'
import type { Frost } from './shared/frost.ts'
import { createSnow } from './shared/snow.ts'
import type { Snow } from './shared/snow.ts'
import { createRing } from './shared/ring.ts'
import type { StoneRing } from './shared/ring.ts'
import { createStack } from './shared/stack.ts'
import type { Stack } from './shared/stack.ts'
import { clearOf } from './shared/solid.ts'
import type { Solids } from './shared/solid.ts'
import { createTide } from './shared/tide.ts'
import type { Tide } from './shared/tide.ts'
import { createWash } from './shared/wash.ts'
import type { Wash } from './shared/wash.ts'
import { createWashing } from './shared/washing.ts'
import type { Washing } from './shared/washing.ts'
import { createWeather } from './shared/weather.ts'
import type { Weather } from './shared/weather.ts'
import { createWind } from './shared/wind.ts'
import type { Wind } from './shared/wind.ts'
import { createWood } from './shared/wood.ts'
import type { Wood } from './shared/wood.ts'
import { createYair } from './shared/yair.ts'
import type { Yair } from './shared/yair.ts'
import { createYard } from './shared/yard.ts'
import type { Yard } from './shared/yard.ts'
import { raiseSolids } from './solids.ts'
import { VIEWS } from './views.ts'


/**
 * One simulation step, in seconds.
 *
 * The clock is fixed, so the world advances in steps of exactly this size and
 * the time anything animates from is `frame.frame * STEP`. Never the wall clock:
 * a capture of frame 600 has to be the same picture today and next year.
 */
export const STEP = 1 / 60

/** How far along the line a postcard looks no lantern is set down, and how far either side of it: none stands in the middle of a picture's foot. */
const SIGHT = { long: 7, clear: 1.2 } as const

/** The seed the published world is built from. `?seed=` overrides it for experiments. */
export const WORLD_SEED = 20_261_123

/** App state. Input writes it from outside the tick; modules only read it. */
export interface WorldState {

  /** Whether the visitor has taken the camera to walk or fly. */
  explore: boolean
}

/** A world feature: built once, updated every sim step, disposed at teardown. */
export type Feature = AppModule<WorldState>

/**
 * What every feature is handed at construction.
 *
 * `ctx` (scene, camera, renderer, rng) arrives later, in `build`. This is the
 * part that has to exist before any of that: the shape of the land, which the
 * terrain meshes, the scatterers place on, the water meets and the camera walks
 * over, and which must therefore be one function they all share. The same goes
 * for the air over it: one wind, one shadow from the clouds it carries, and
 * one hour of the day that the sky, the light and the sea all keep, under a
 * horizon with land on it.
 * And for what was made on it: the summit the cairn stands on, the one path
 * up to it, the shelter beside that path, and the walls round the ground
 * worked from it. And for what grows on it: the wood beside the shelter,
 * the heather on the hill, and the bracken under it.
 * And for what stands in the sea, which the sea breaks round, and what lies
 * loose on the land, which the flock grazes round. And for the reef off
 * the east shore, its mark and its seals. And for the water that runs off
 * it: the burn, which everything on the brae keeps out of, and the mill
 * that stands over it. And for where the harvest comes home to: the kiln
 * and the stacks. And for what the sea is worked from: the pier at the
 * landing, the nets on their poles and the fish on the rack. And for what
 * is hung out in the wind ashore: the washing line under the house. And for
 * the sea's own clock: the tide, which everything at the water's edge keeps.
 * And for what the house burns: the peat banks on the moss and the stack.
 * And for the fishing the tide does: the yair across the burn's mouth.
 * And for what the sea sends: the scarfs on the skerry and the eiders.
 * And for where the boats are kept: the böd and the noost on the west beach.
 * And for what is burnt beyond them: the kelp, in its kilns at the beach's top.
 * And for what the boats bring home: the catch, on its flakes over the landing.
 * And for what was set up before any of it: the ring of stones on the shoulder.
 * And for what is lit on the longest night: the lanterns up the path, the fire in the ring.
 * And for what all of that is to somebody walking: solid, but for its doors.
 */
export interface World {
  seed:    number
  quality: QualitySettings
  ground:  Ground

  /** `ground` sampled on the terrain's lattice, for what is drawn or looked up there. */
  grid:   HeightGrid
  wind:   Wind
  clouds: CloudShadow
  day:    Daylight

  /** The height of the sea, which falls from the ground's water level and comes back twice in the day. */
  tide: Tide

  /** The showers, where each is now, and how wet the island is from those that have crossed it. */
  weather: Weather

  /** The snow, which the showers leave: on the high ground, and in the hard cold down to the tide's mark, and the drifts by the walls. */
  snow: Snow

  /** The frost, which a clear cold evening leaves on what the sun has gone from: how hard it is now. */
  frost: Frost

  /** The land on the horizon, which the sun goes down behind. */
  beyond: readonly Land[]

  /** The highest point of the land. */
  summit:  Waypoint
  path:    Path
  shelter: Shelter

  /** The island's one stream, from its spring under the cairn to the sea by the landing. */
  burn: Burn

  /** The mill astride the burn above its pool, the way to its door, and the gap the head-dyke leaves the water. */
  mill: Mill

  /** The kiln on the shelf by the fold and the stacks before the house's door, and the ways to them. */
  yard: Yard

  /** The banks cut in the moss on the shoulder, the peats drying by them, the stack at the house and the road between. */
  peats: Peats

  /** The pier beside the landing, the small boat in its lee, the net poles along the beach and the fish rack. */
  pier: Pier

  /** The böd on the west beach, the noost beside it with the old boat in it, and the slip below. */
  noost: Noost

  /** The kilns at the top of the west beach the weed is burnt in, the stances and stooks it dries on, and the way along to them. */
  kelp: Kelp

  /** The flakes on the brae over the landing the fish dry on, the table they are split at, and the way from the böd over the burn's stepping stones. */
  catch: Catch

  /** The yair on the strand at the burn's mouth: its wall, the eye the burn goes out by, and the stakes of the fence on it. */
  yair: Yair

  /** The bones of a ship on the strand in the pier's lee: her keel, her frames, her stem and what planking is left. */
  wreck: Wreck

  /** The field below the shelter, its dyke and gate, and the fold across the path. */
  infield: Infield

  /** The line on the green under the house, and its two poles. */
  washing: Washing
  wood:    Wood

  /** The heather on the hill above the worked ground, for the land's colour and the clumps on it. */
  moor: Moor

  /** The bracken on the lower hill, gone over to rust, for the land's colour and the fronds on it. */
  bracken: Bracken

  /** The reef off the east shore, the mark on it and the seals hauled out there. */
  skerry: Skerry

  /** The stack off the south-west point, the door beside it and the stumps round them, and the ledges the kittiwakes stand on. */
  stack: Stack

  /** The island's own rock where it breaks out of the hill: faces of the stack's beds, stepping back up the slope. */
  crags: Crags

  /** The ring of stones on the shoulder, older than anything else anybody left. */
  ring: StoneRing

  /** The lanterns of ice up the path and the fire in the ring, and how many are alight. */
  lanterns: Lanterns

  /** The scarfs that dry their wings on the skerry, and the eiders rafted on the bay. */
  seabirds: Seabirds

  /** The gannets that fish the bay, going round high over it and dropping into it. */
  gannets: Gannets

  /** A string of scarfs that goes over low across the bay, so many times a day. */
  string: ScarfString

  /** What is solid to a visitor on foot: the walls, with their doors, and the floors indoors. */
  solids: Solids

  /** What stands in the sea and what floats on it, for the sea to break round. Filled in as the features are built. */
  wash: Wash

  /** What lies loose on the land (the boulders), for what is built after it to keep off. Filled in as the features are built. */
  clutter: Clutter
}

interface WorldOptions {
  seed:    number
  quality: QualitySettings
}

export function createWorld ({ seed, quality }: WorldOptions): World {
  const ground  = createGround({ seed })
  const summit  = findSummit(ground)
  const path    = createPath(ground, summit)
  const beyond  = createLands(seed)
  const shelter = createShelter(ground, path)
  const infield = createInfield(shelter)
  const wind    = createWind()
  const burn    = createBurn(ground, path, [ infield.fold ])
  const moor    = createMoor(ground, seed)
  const yard    = createYard(ground, path, shelter)
  const wood    = createWood({ ground, summit, path, shelter }, seed)
  const skerry  = createSkerry(ground, seed, quality.tier)
  const wreck   = createWreck(ground, seed)
  const mill    = createMill(ground, path, burn, infield)
  const pier    = createPier(ground, path, wind)
  const noost   = createNoost(ground)
  const weather = createWeather(wind)
  const ring    = createRing(ground, seed, path)
  const day     = createDaylight(createSkyline(beyond))
  const peats   = createPeats(ground, shelter, yard.kiln, (x, z) => Math.min(shelter.distanceTo(x, z), yard.distanceTo(x, z), wood.distanceTo(x, z)))
  const kelp    = createKelp(ground, noost)
  const drying  = createCatch(ground, path, burn, noost, pier)
  const washing = createWashing(ground)
  const solids  = raiseSolids({ ground, summit, shelter, mill, pier, infield, yard, wood, noost, ring })

  // Every way that leaves the path, and everything set down beside it: a lantern keeps off them all,
  // and out from under every postcard: off the line each looks along, for its first strides.
  const sights = VIEWS.map(({ at, look }) => {
    const far = Math.hypot(look[0] - at[0], look[1] - at[1]) || 1

    return [{ x: at[0], z: at[1] }, { x: at[0] + (look[0] - at[0]) / far * SIGHT.long, z: at[1] + (look[1] - at[1]) / far * SIGHT.long }] as const
  })
  const ways = [ shelter.spur, infield.track, mill.spur, ...yard.ways, pier.way, peats.road, noost.way, kelp.way, drying.way, drying.lane ]
  const room = (x: number, z: number): number => Math.min(
    clearOf(solids, x, z),
    ring.distanceTo(x, z) - 0.6,
    burn.distanceTo(x, z) - 1.2,
    yard.distanceTo(x, z),
    peats.distanceTo(x, z),
    drying.distanceTo(x, z),
    washing.distanceTo(x, z),
    noost.distanceTo(x, z),
    kelp.distanceTo(x, z),
    pier.distanceTo(x, z),
    mill.distanceTo(x, z),
    shelter.distanceTo(x, z),
    ...sights.map(([ from, to ]) => distanceToSpan(x, z, from, to) - SIGHT.clear),
    ...ways.map(way => way.slice(1).reduce((nearest, point, index) => Math.min(nearest, distanceToSpan(x, z, way[index]!, point)), Infinity) - 0.4),
  )

  // The rock comes up where nobody built, walks or keeps clear: off the path, the field, the wood and the cairn.
  const crags   = createCrags(ground, seed, quality.tier, (x, z) => Math.min(
    room(x, z),
    path.distanceTo(x, z) - 2.5,
    wood.distanceTo(x, z) - 1.5,
    infield.inField(x, z) ? -1 : infield.distanceTo(x, z) - 1.5,
    Math.hypot(x - summit.x, z - summit.z) - 6,
  ))
  const clutter = createClutter()

  // The flock grazes round the rock, as round a boulder.
  for (const crag of crags.crags)
    for (let along = -crag.long / 2; along <= crag.long / 2; along += 3)
      clutter.lay(crag.x + crag.along[0] * along + crag.up[0] * crag.deep / 2, crag.z + crag.along[1] * along + crag.up[1] * crag.deep / 2, crag.deep / 2 + 0.5)

  return {
    seed,
    quality,
    ground,
    summit,
    path,
    grid:     createHeightGrid(ground, GRID_SEGMENTS[quality.tier]),
    wind,
    clouds:   createCloudShadow(wind),
    weather,
    snow:     createSnow(weather, { lee: wind.direction, tier: quality.tier }),
    frost:    createFrost(day.nodes),
    tide:     createTide(ground.waterLevel),
    beyond,
    day,
    shelter,
    burn,
    mill,
    yard,
    peats,
    pier,
    noost,
    kelp,
    catch:    drying,
    yair:     createYair(ground, burn),
    wreck,
    infield,
    washing,
    wood,
    moor,
    bracken:  createBracken(ground, seed, { moor, path, infield, burn }),
    skerry,
    stack:    createStack(ground, seed, quality.tier),
    crags,
    ring,
    seabirds: createSeabirds(skerry, wind.direction, seed, quality.tier, { bones: wreck, highWater: ground.waterLevel }),
    gannets:  createGannets(ground.waterLevel, seed, quality.tier),
    string:   createScarfString(ground.waterLevel, quality.tier),
    lanterns: createLanterns(ground, path, pier, [ ...peats.road ].reverse(), room),
    solids,
    wash:     createWash(),
    clutter,
  }
}
