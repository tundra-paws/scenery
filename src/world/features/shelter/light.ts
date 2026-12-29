// src/world/features/shelter/light.ts
import * as THREE from 'three'

import { PALETTE } from '../../shared/palette.ts'
import { LAMP } from './plan.ts'


/** How bright the lamp's glass is with the flame's colour: the flame itself is seen through its middle, twice this (`shared/lamp-glass.ts`). */
export const FLAME = 1.25

/** How big the lamp is, as the radius of its glass. */
export const GLASS = 0.2

/** The lamp's light on what is near it: how strong, how far it reaches, and how much it wavers. */
const GLOW    = 5
const REACH   = 11
const FLICKER = 0.09

/**
 * What the dark adds to it. The flame is the same flame, but an eye that has
 * opened to the night sees it further and brighter, and the picture is drawn
 * for that eye: at night the lamp is this many times as strong, and reaches
 * this much further.
 */
const DARK_GAIN  = 2.6
const DARK_REACH = 15

const WARM = new THREE.Color(PALETTE.lamp)

/** Where a house stands, and how it is turned. */
interface Stood {
  x:     number
  z:     number
  floor: number
  yaw:   number
}

/**
 * The lamp hung in the doorway, in the shelter's own frame: a small glass
 * with a flame in it, for whoever draws the small lights
 * (`features/lanterns`). The colour is the palette's `lamp`, the amber of
 * a flame, and nothing else in the world has it but the other fires
 * somebody lit.
 *
 * The doorway and the window are no longer painted on: they are open, and
 * what shows in them is the room and its fire (`features/hearth`).
 */
export function createLightGeometry (): THREE.BufferGeometry {
  const light = new THREE.OctahedronGeometry(GLASS)

  light.deleteAttribute('uv')
  light.scale(1, 1.5, 1).translate(...LAMP)

  return light
}

/** The house's own frame carried into the world's, for a house stood so: its lamp (`LAMP`) hangs where this puts it. */
export function lampAt ({ x, z, floor, yaw }: Stood): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationY(yaw)
    .setPosition(x, floor, z)
}

/** The lamp's light itself, at the lamp: warm, short of reach, and casting no shadow. */
export function createLamp (): THREE.PointLight {
  const lamp = new THREE.PointLight(WARM, GLOW, REACH, 2)

  // Out from the doorway by the depth of the wall, so it lights the stones
  // of the door's own gable and the ground before it, not only the jambs.
  lamp.position.set(LAMP[0], LAMP[1] - 0.3, LAMP[2] + 1.1)
  lamp.name = 'shelter-lamp'

  return lamp
}

/** How bright the lamp burns at `time` seconds, by day (`night` 0) or in the dark (1): a flame, so never quite steady. */
export function lampGlow (time: number, night: number): number {
  return GLOW * (1 + (DARK_GAIN - 1) * night) * (1 + FLICKER * Math.sin(time * 7.3) * Math.sin(time * 3.1 + 1.7))
}

/** How far its light reaches, by day or in the dark. */
export function lampReach (night: number): number {
  return REACH + DARK_REACH * night
}

// perf: cheap — 8 triangles in the small lights' one draw call, and one point light with
// no shadow, which every lit material pays a few instructions a fragment for.
