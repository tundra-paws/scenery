// src/world/features/pier/beacon.ts
import * as THREE from 'three'

import { lampLevel } from '../../shared/lamps.ts'
import { blowGeometry, createBlown, createLampGlassMaterial, finishBlown } from '../../shared/lamp-glass.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { World } from '../../world.ts'
import { LANTERN } from './plan.ts'
import type { Tower } from './tower.ts'

/** How bright the glazing is with the lamp's colour when it is lit: the flame itself is seen through it (`shared/lamp-glass.ts`), twice this on the line to it. */
const FLAME = 1.15

/** How far outside the glass the lit panes are hung, so the two never fight; inside the bars. */
const PROUD = 0.012

/**
 * The lamp's light on the pier, the boats and the water: how strong, how
 * far it reaches, how much it wavers, and what the dark adds to it (as the
 * shelter's lamp: the eye has opened).
 */
const GLOW       = 7
const REACH      = 16
const FLICKER    = 0.04
const DARK_GAIN  = 2.2
const DARK_REACH = 14

const WARM = new THREE.Color(PALETTE.lamp)

/** The light at the pier's head as it is drawn: the glazing when the lamp is lit, and the lamp's light. */
export interface Beacon {
  panes: THREE.Mesh
  lamp:  THREE.PointLight

  /** Light it, or put it out, for `time` seconds. */
  burn (time: number, night: number): void
  dispose (): void
}

/** The glazing, lit: eight panes of the lamp's amber just outside the glass, the flame behind their middle; blown as every small light is, so they are one program. */
function createPanes (): THREE.BufferGeometry {
  const panes = new THREE.CylinderGeometry(LANTERN.radius + PROUD, LANTERN.radius + PROUD, LANTERN.glazed - 0.06, 8, 1, true)
  const blown = createBlown()

  blowGeometry(blown, panes, { colour: WARM.clone().multiplyScalar(FLAME), wick: [ 0, 0, 0 ], radius: LANTERN.radius, order: -1, cloud: 0 })
  panes.dispose()

  return finishBlown(blown)
}

/**
 * The light at the pier's head: lit at sunset and burning till sunrise, so
 * a boat coming in after dark finds the landing. Somebody lights it, and is
 * never seen doing it. The glazing goes the lamp's amber, the one warm note
 * that is somebody's, and the lamp's light falls on the tower's own head,
 * the deck, the small boat in the lee and the water round them; the sea
 * gives it back.
 */
export function createBeacon (world: World, tower: Tower): Beacon {
  const material = createLampGlassMaterial(world, 'pier-light')
  const panes    = new THREE.Mesh(createPanes(), material)
  const lamp     = new THREE.PointLight(WARM, 0, REACH, 2)

  panes.name = 'pier-light'
  panes.position.set(tower.x, tower.glass + LANTERN.glazed / 2, tower.z)
  panes.visible = false

  // In the lantern: it throws no shadow, so the bars and the roof keep none of it from the deck.
  lamp.name = 'pier-lamp'
  lamp.position.copy(tower.lamp)

  return {
    panes,
    lamp,

    burn (time, night) {
      const level = lampLevel(time)
      const waver = 1 + FLICKER * Math.sin(time * 5.1) * Math.sin(time * 2.3 + 0.6)

      panes.visible = level > 0
      material.color.setScalar(level * waver)
      lamp.intensity = GLOW * level * waver * (1 + (DARK_GAIN - 1) * night)
      lamp.distance  = REACH + DARK_REACH * night

      world.wash.shine(tower.lamp.x, tower.lamp.y, tower.lamp.z, level * waver)
    },

    dispose () {
      panes.geometry.dispose()
      material.dispose()
      panes.removeFromParent()
      lamp.dispose()
      lamp.removeFromParent()
    },
  }
}

// perf: cheap — by day nothing is drawn and the lamp's light is out (a point
// light at nothing, which every lit material still pays a few instructions a
// fragment for). Lit, one unlit draw call of 16 triangles, and one more in
// the sea's mirror. A step works out the sun's height once.
