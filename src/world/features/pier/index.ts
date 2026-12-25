// src/world/features/pier/index.ts
import * as THREE from 'three'

import { disposeInstances } from '../../shared/instances.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import type { LitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { createBlockGeometry } from '../../shared/stone.ts'
import { stone as stonework } from '../../shared/stonework.ts'
import { inItself, inWorld } from '../../shared/surface.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createStackGulls } from '../../shared/stack-gulls.ts'
import { createCatchGulls } from '../../shared/catch-gulls.ts'
import { createGulls } from '../../shared/gulls.ts'
import { createYairGulls } from '../../shared/yair-gulls.ts'
import { createBeacon } from './beacon.ts'
import type { Beacon } from './beacon.ts'
import { BARKED, createGear } from './gear.ts'
import { createFlight, findPerches, together } from './gulls.ts'
import type { Flight } from './gulls.ts'
import { createNets } from './nets.ts'
import type { Nets } from './nets.ts'
import { WALL } from './plan.ts'
import { layStones } from './stones.ts'
import { createTender } from './tender.ts'
import { createSeabirdGuests } from '../skerry/birds.ts'
import { createGannetGuests } from '../skerry/gannets.ts'
import { createStringGuests } from '../skerry/string.ts'
import { createBirds } from '../yair/birds.ts'
import { clinker, planking } from '../boat/clinker.ts'
import { yairGear } from '../yair/gear.ts'
import { kelpGear } from '../kelp/gear.ts'
import { createGullGuests } from '../catch/birds.ts'
import { catchGear, heapOf } from '../catch/gear.ts'
import { noostGear } from '../noost/gear.ts'
import { wreckGear } from '../wreck/gear.ts'
import { placeTower } from './tower.ts'
import type { Tender } from './tender.ts'

/** The day's fish, still in the small boat: where the heap lies in her own frame (between her after thwarts, on her bottom boards), how big it is, and how much narrower across her than along. */
const CARGO = { along: -0.75, up: 0.04, radius: 1.1, tall: 0.42, beam: 0.72 } as const

/** The share of a low sun behind a bird that comes through its wings: a white one glows. */
const FEATHERS = 0.85

/**
 * The fishing: what the sea is worked from.
 *
 * Beside the landing a pier of the house's stone runs out past the shelf
 * into deep water, laid dry in level courses, the sea white along both its
 * faces. A small boat lies in its lee, made fast fore and aft, for getting
 * out to the one at anchor; creels are stacked on its head, a barrel and a
 * box of the catch stand by its root. Along the top of the beach, under the
 * field's dyke, the nets hang drying on a row of poles and stir in the wind
 * off the sea, and on the green west of the landing split fish dry on a
 * rack. Still nobody: only the gulls that follow the fishing, a few riding
 * the wind in rounds over the water off the pier and a couple standing on a
 * post and a pole, all of them down on a perch by dark. Everything is built
 * in the world's own frame; only the nets, the small boat and the gulls move.
 * The catch's flakes on the brae and the stepping stones over the burn
 * (`features/catch`), the yair's wall and its stakes (`features/yair`), and the böd, the
 * noost and the old boat in it across the bay (`features/noost`), are this
 * stone and this timber, and are laid into these two meshes, and the birds that wait on it
 * are drawn with these gulls, and so are the scarfs on the skerry and the
 * eiders on the bay (`features/skerry/birds.ts`): one draw where one will do.
 */
export function createPierFeature (world: World): Feature {
  let stones: THREE.InstancedMesh | null = null
  let gear: THREE.Mesh | null            = null
  let wood: LitMaterial | null           = null
  let hulls: LitMaterial | null          = null
  let nets: Nets | null                  = null
  let tender: Tender | null              = null
  let gulls: Flight | null               = null
  let beacon: Beacon | null              = null

  return {
    name: 'pier',

    build ({ scene, rng }) {
      const { ground, pier, quality } = world
      const phone                     = quality.tier === 'mobile'

      // The house's stone and the boat's timber, each made as the other is,
      // so both are programs the island already has.
      const stone = createLitMaterial(world, { name: 'pier-stone' })
      const sawn  = createLitMaterial(world, { name: 'pier-gear', vertexColors: true })

      // The gear is the boat's timber in this too: kept clear of the
      // frozen spray as she is (`features/boat`), the small boat with her.
      sawn.rimes(world.frost.nodes, undefined, false)
      stone.finish(stonework(inWorld(quality.tier), { dressed: true }))
      sawn.finish(clinker(inItself(quality.tier), planking(0)))

      // The small boat is built as the big one is, of strakes lapped one on
      // the next: the gear's material, told to show them, so still its program.
      const planked = createLitMaterial(world, { name: 'pier-tender', vertexColors: true })

      planked.rimes(world.frost.nodes, undefined, false)
      planked.finish(clinker(inItself(quality.tier), planking(1)))

      wood  = sawn
      hulls = planked

      const tower = placeTower(pier)

      stones = layStones(createBlockGeometry(rng.fork('pier:shape').int(1, 1_000_000)), stone, rng.fork('pier:lay'), { ground, pier, wash: world.wash, under: phone ? 0 : WALL.under, tower, yair: world.yair, yairLay: rng.fork('yair:lay'), noost: world.noost, noostLay: rng.fork('noost:lay'), kelp: world.kelp, kelpLay: rng.fork('kelp:lay'), landed: world.catch, landedLay: rng.fork('catch:lay') })

      gear               = new THREE.Mesh(createGear(pier, ground, tower, phone, [ ...yairGear(world.yair, rng.fork('yair:gear'), phone), ...noostGear(world.noost, ground, rng.fork('noost:gear'), phone), ...kelpGear(world.kelp, ground, rng.fork('kelp:gear'), phone), ...catchGear(world.catch, ground, rng.fork('catch:gear'), phone), ...wreckGear(world.wreck, ground.waterLevel, rng.fork('wreck:gear'), phone) ]), sawn)
      gear.name          = 'pier-gear'
      gear.castShadow    = true
      gear.receiveShadow = true

      // The sea breaks round the wreck when the flood is over her.
      for (const { x, z, radius } of world.wreck.footings)
        world.wash.stand(x, z, radius, 0)

      nets   = createNets(world, ground, rng.fork('pier:nets'), BARKED)
      tender = createTender(pier, world.ground, world.wind, world.tide, planked, heapOf(new THREE.Vector3(CARGO.along, CARGO.up, 0), CARGO.radius, CARGO.tall, rng.fork('catch:cargo')).scale(1, 1, CARGO.beam))

      keepOutOfMirror(tender.ropes)

      nets.mesh.castShadow = !phone

      // A phone's sea gives back the dark of the pier, not its stones, as
      // with every wall, nor the small boat under them, which throws no
      // shadow there either; and nowhere the nets, thin and behind the boat.
      keepOutOfMirror(nets.mesh)

      if (phone) {
        keepOutOfMirror(stones)
        keepOutOfMirror(tender.mesh)
        stones.castShadow      = false
        tender.mesh.castShadow = false
      }

      // The gulls are lit as the starlings are, a plain material with a
      // colour to each lump; but a wing is thin, and a white one between the
      // eye and a low sun glows as the sail does (`letThrough`, which takes
      // the colour twice: a black wing lets nothing through).
      const feathers = createLitMaterial(world, { name: 'pier-gulls' })

      feathers.sheds()
      feathers.letThrough(FEATHERS)

      const level = (): number => world.tide.level.value

      gulls = createFlight(createGulls(pier, findPerches(pier), world.wind.direction, world.seed, quality.tier), feathers, 'pier-gulls', together(createGullGuests(createCatchGulls(world.catch, world.wind.direction, world.seed, quality.tier)), createGullGuests(createStackGulls(world.stack, world.wind.direction, world.seed, quality.tier)), createBirds(world.yair, ground, createYairGulls(world.yair, world.wind.direction, world.seed, quality.tier), level), createSeabirdGuests(world.seabirds, world.wind.direction, level), createGannetGuests(world.gannets), createStringGuests(world.string)))

      if (phone)
        keepOutOfMirror(gulls.mesh)

      beacon = createBeacon(world, tower)

      nets.blow(0)
      tender.ride(0)
      beacon.burn(0, world.day.night)
      scene.add(stones, gear, nets.mesh, tender.mesh, tender.ropes, gulls.mesh, beacon.panes, beacon.lamp)
    },

    update (_state, frame) {
      nets?.blow(frame.frame * STEP)
      tender?.ride(frame.frame * STEP)
      gulls?.fly(frame.frame * STEP)
      beacon?.burn(frame.frame * STEP, world.day.night)
    },

    dispose () {
      disposeInstances(stones)
      disposeInstances(gulls?.mesh ?? null)
      gear?.geometry.dispose()
      gear?.removeFromParent()
      nets?.dispose()
      tender?.dispose()
      wood?.dispose()
      hulls?.dispose()
      beacon?.dispose()

      beacon = null
      stones = null
      gear   = null
      wood   = null
      hulls  = null
      nets   = null
      tender = null
      gulls  = null
    },
  }
}

// perf: cheap — five draw calls, three shadow passes and four more in the
// sea's mirror (a phone: five, one and one): some 860 blocks of 12
// triangles, 4k of gear, 130 of net, 450 of boat and 370 of birds, the
// yair's wall, stakes, gulls and heron among them, the böd, the noost
// and the old boat in it (`features/noost`), and the catch's flakes,
// stepping stones and gulls (`features/catch`). A step moves the nets'
// hundred vertices, the small boat, and four lumps a gull.
