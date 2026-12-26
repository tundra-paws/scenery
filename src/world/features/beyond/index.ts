// src/world/features/beyond/index.ts
import * as THREE from 'three'
import { cameraPosition, exp, exp2, float, length, max, mix, normalWorldGeometry, positionWorld, smoothstep } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { createBeyondGeometry } from '../../shared/beyond.ts'
import type { DaylightNodes } from '../../shared/daylight.ts'
import { HIGH_WATER } from '../../shared/ground.ts'
import { LitMaterial } from '../../shared/lit.ts'
import { developed, printed } from '../../shared/output.ts'
import type { SnowNodes } from '../../shared/snow.ts'
import { inWorld } from '../../shared/surface.ts'
import type { Feature, World } from '../../world.ts'
import { range } from './range.ts'


/**
 * The air between here and there: how far light goes through it before half
 * of what reaches the eye is the air's own colour, in world units, and how
 * high over the water the sea mist lies.
 */
const HALF_HAZE = 1500
const MIST      = 16

/** The most of the far land the haze ever leaves: it is always seen through air. */
const CLEAREST = 0.3

/** How much of the zenith's blue is in the air in front of the land, away from the water. */
const COOL = 0.3

/**
 * The island's snow on the far land (`shared/snow.ts`). The same fall lies
 * to the shore there, and its line climbs as the island's does, this many
 * times as far: to the tops it never leaves (`SNOWLINE`, baked) by the time
 * the island's is back on its high ground. How far over its line it is
 * still thin, how far the line wanders and at what pitch of the island's
 * own wander; how level a face must be to hold it, a cliff staying dark;
 * and the height the salt keeps it off.
 */
const FAR_RISE   = 4.6
const FAR_HEM    = 16
const FAR_WANDER = [ 0.22, 5 ] as const
const FAR_LIES   = [ 0.16, 0.5 ] as const
const FAR_SALT   = [ 0.6, 3 ] as const

/**
 * The year's own snow, on the tops it never leaves: the heights over high
 * water its line comes in between, and how far that line wanders, at what
 * pitch. It reaches down the gullies below it, as it does.
 */
const TOPS        = [ 70, 104 ] as const
const TOPS_WANDER = [ 0.018, 22 ] as const

/** What a crag keeps of a fall outside its hollows, as much more as it is level: a dusting on its ribs. */
const DUST = 0.06

/**
 * The haze, by hand, in place of the fog: the far land's way to the screen.
 * The fog fades into one colour, the horizon's, which is right for the
 * island and wrong out here: a far coast stands in front of the sunset, and
 * the air between it and the eye is lit by the glow that is in the sky over
 * it. So it fades into the sky's own colour in the direction looked in, the
 * way the far sea does, and the two meet as one where the land comes down to
 * the water.
 */
function hazeOver (light: Node<'vec3'>, { horizon, zenith, skyGlow }: DaylightNodes): Node<'vec3'> {
  const ray   = positionWorld.sub(cameraPosition)
  const far   = length(ray)
  const sky   = horizon.add(skyGlow(ray.div(far)))
  const mist  = exp(max(positionWorld.y, 0).div(-MIST))
  const hazed = exp2(far.div(-HALF_HAZE)).mul(1 - CLEAREST)
    .oneMinus()

  // Air seen against the land is lit from all of the sky, not only from the
  // glow on the horizon behind it, so it is a little of the zenith's blue.
  // The mist on the water is the horizon's alone, where the sea meets it.
  const air = printed(mix(mix(sky, zenith, COOL), sky, mist))

  return mix(developed(light), air, mix(hazed, 1, mist))
}

/**
 * How much snow lies on a fragment of the far land: the island's fall, its
 * line climbing faster, and the tops' own above that; on what is level
 * enough to hold it, or in a hollow of the rock that does (`holds`).
 */
function fallen (snow: SnowNodes, holds: Node<'float'>): Node<'float'> {
  const high  = positionWorld.y.sub(HIGH_WATER)
  const line  = snow.line.max(0).mul(FAR_RISE)
  const fall  = smoothstep(line, line.add(FAR_HEM), high.add(snow.wander(positionWorld.xz.mul(FAR_WANDER[0])).mul(FAR_WANDER[1])))
  const tops  = smoothstep(TOPS[0], TOPS[1], high.add(snow.wander(positionWorld.xz.mul(TOPS_WANDER[0])).mul(TOPS_WANDER[1])))
  const level = smoothstep(FAR_LIES[0], FAR_LIES[1], normalWorldGeometry.y)

  return max(fall, tops).mul(holds.add(level.mul(DUST)).min(1))
    .mul(smoothstep(FAR_SALT[0], FAR_SALT[1], high))
}

/**
 * Land on the horizon: a mountain coast across the north-west that the sun
 * goes down behind, a lower island to the north, and a few stacks nearer in.
 *
 * Nobody goes there. It is what the island is seen against, and what tells a
 * visitor how big the sea is: blue-grey ranges in the haze, the low sun over
 * them, lit pink from the east at first light and black against the glow at
 * dusk. Flat-shaded like the island and lit by the same light, so it keeps the
 * hour with everything else; and hazed into the sky behind it, so it never
 * stands out from it.
 */
export function createBeyond (world: World): Feature {
  let mesh: THREE.Mesh | null = null

  return {
    name: 'beyond',

    build ({ scene }) {
      // Far outside the clouds the island has: nothing shades it but the hour.
      // Smooth-shaded: the facets were the style, and at this distance the
      // shape is in the light a pixel at a time (`range`).
      const material = new LitMaterial(float(1), light => hazeOver(light, world.day.nodes), {
        name:         'beyond',
        vertexColors: true,
        roughness:    1,
        metalness:    0,
      })
      const rock = range(inWorld(world.quality.tier))

      material.finish(rock.surface)

      // No frost: a hoar is too fine to be seen this far off, and it
      // whitened every face the sun had left, which is all of them that
      // face the island at sundown. The snow is what lies out there.

      // And the same snow: to its shore on a fresh fall, thawing up to its
      // tops; too far off for its pack to be seen, blue in the same shade.
      material.sky = world.day.nodes
      material.snows(world.snow.nodes, fallen(world.snow.nodes, rock.holds), { dusted: true })

      mesh      = new THREE.Mesh(createBeyondGeometry(world.beyond, world.quality.tier), material)
      mesh.name = 'beyond'

      scene.add(mesh)
    },

    dispose () {
      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      mesh?.removeFromParent()
      mesh = null
    },
  }
}

// perf: cheap — one draw call, no shadow pass (it neither casts nor takes
// one: it is far outside the light's frustum). 9k triangles on desktop, 3k on
// mobile, 16k on highEnd. The haze is a length, two exponentials and the sky's glow a
// fragment, the snow one noise more, and the land is a thin band of the screen.
// Nothing per frame.
