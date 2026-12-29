// src/world/shared/output.ts
import { acesFilmicToneMapping, cameraPosition, densityFogFactor, dot, exp, float, max, min, mix, positionWorld, screenUV, smoothstep, sRGBTransferOETF, uniform, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import type { DaylightNodes } from './daylight.ts'

/** How fast the haze takes the land and the sea, per world unit (squared, as three's exponential fog is). */
export const HAZE = 0.0028

/** Where the sky's own light starts to roll off instead of clipping, in linear light. */
const KNEE = 0.62

/** How far over white a glare has to be before film bleaches it toward white. */
const BLEACH = 2.5

/** How far the print's curve leans toward an S: blacks pressed, lights held, the middle steeper. */
const CONTRAST = 0.45

/** Under this (on the screen) the curve lets go, so the dark keeps what is in it: the night is seen into. */
const TOE = 0.35

/** What the print does to colour: 1 leaves it, more is richer. */
const RICH = 1.15

/** How much the corners of the frame fall off, as a lens's do. */
const VIGNETTE = 0.3

/** The cast the print gives what is dark, and what is light. */
const SHADE_CAST = vec3(-0.01, -0.002, 0.016)
const LIGHT_CAST = vec3(0.022, 0.008, -0.022)

/**
 * The camera's meter. Its exposure in full day, and the light it is set for
 * then (the sun's and the sky's together, as `world.day` gives them); how
 * far it opens as the light goes, as a power of how much went (an eye
 * adapts to half the change, not all of it); and as far as it ever opens,
 * so the night stays the night: blue, never grey.
 */
const METER = { exposure: 0.7, light: 4.9, follows: 0.6, open: 1.2 }

/** 1 while the sea's mirror is being drawn, 0 for the picture itself. */
const mirrored = uniform(0)

/** The camera's exposure: what the light is multiplied by before it is developed. */
const exposure = uniform(METER.exposure)

/** A colour in linear light as the numbers an sRGB screen wants. three's own function, typed. */
function encoded (colour: Node<'vec3'>): Node<'vec3'> {
  return sRGBTransferOETF(colour) as Node<'vec3'>
}

/**
 * A colour in linear light with its brightest part rolled off toward 1,
 * never past it, as film takes a light it was not exposed for. The roll is
 * worked out on the strongest channel and the colour scaled by it, so a
 * glare keeps its hue (the sun's pillar stays the sun's gold, not a white
 * bar), and only what is far over goes toward white (`BLEACH`).
 */
function shouldered (colour: Node<'vec3'>): Node<'vec3'> {
  const peak   = max(max(colour.r, colour.g), max(colour.b, 0.0001))
  const over   = max(peak.sub(KNEE), 0)
  const rolled = min(peak, KNEE).add(exp(over.div(1 - KNEE).negate()).oneMinus()
    .mul(1 - KNEE))

  return mix(colour.mul(rolled.div(peak)), vec3(rolled), smoothstep(1, 1 + BLEACH, peak).mul(0.6))
}

/**
 * The print: a colour ready for the screen given a film's look. An S curve
 * for contrast that lets go in the dark (`TOE`), a little more colour, a cool cast in the dark and a warm one
 * in the light, and the frame's corners let down as a lens lets them.
 */
function graded (shown: Node<'vec3'>): Node<'vec3'> {
  const clamped = shown.clamp(0, 1)
  const toe     = smoothstep(0, TOE, dot(clamped, vec3(0.2126, 0.7152, 0.0722)))
  const curved  = mix(clamped, clamped.mul(clamped).mul(clamped.mul(-2).add(3)), toe.mul(CONTRAST))
  const grey    = dot(curved, vec3(0.2126, 0.7152, 0.0722))
  const rich    = mix(vec3(grey), curved, RICH)
  const cast    = rich.add(SHADE_CAST.mul(grey.oneMinus().mul(grey.oneMinus()))).add(LIGHT_CAST.mul(grey.mul(grey)))
  const off     = screenUV.sub(0.5).mul(vec3(1.25, 1, 0).xy)
    .length()
  const lens    = smoothstep(0.25, 0.85, off).mul(-VIGNETTE)
    .add(1)

  return cast.mul(lens).clamp(0, 1)
}

/**
 * How a colour in linear light gets to the screen.
 *
 * The renderer is told to do nothing to what a material gives it: no tone
 * mapping, no encoding, no pass over the finished frame. Each material ends
 * with one of these instead, because this world needs two ways out and the
 * renderer has one. What the light fell on is `developed`: exposed,
 * tone-mapped, encoded, printed. What is the sky's own (the dome, the clouds,
 * the stars, and the haze everything fades into) is `printed`: exposed,
 * rolled off where it is brightest, encoded and printed, so the land fades
 * into exactly the colour the dome has at the horizon.
 *
 * The sea's mirror wants neither: it is a picture in linear light that the
 * sea develops once, with its own colour. While it is drawn both of these
 * hand the colour back as it came (`drawMirror`), from the same program.
 */
export function printed (colour: Node<'vec3'>): Node<'vec3'> {
  return mix(graded(encoded(shouldered(colour.mul(exposure)))), colour, mirrored)
}

/** A lit colour as the screen shows it: exposed, tone-mapped (ACES), encoded, printed. */
export function developed (light: Node<'vec3'>): Node<'vec3'> {
  return mix(graded(encoded(acesFilmicToneMapping(light, exposure) as Node<'vec3'>)), light, mirrored)
}

/**
 * The haze laid over a colour that is ready for the screen: three's
 * exponential fog, by how far off the fragment is, into `air` as it is
 * printed. Laid on after tone mapping, as three's WebGL renderer laid its fog.
 */
export function hazed (shown: Node<'vec3'>, air: Node<'vec3'>, density: number = HAZE): Node<'vec3'> {
  return mix(shown, printed(air), densityFogFactor(float(density)) as Node<'float'>)
}

/**
 * The air between the eye and what it looks at, as the dome shows it
 * behind: the horizon's colour and the glow the low sun leaves on its own
 * side. So the land fades warm toward the sun and cool away from it, into
 * exactly the sky it stands against, as the sea and the land beyond do.
 */
export function airAlong ({ horizon, skyGlow }: Pick<DaylightNodes, 'horizon' | 'skyGlow'>): Node<'vec3'> {
  return horizon.add(skyGlow(positionWorld.sub(cameraPosition).normalize()))
}

/** The exposure the meter gives for this much light, the sun's (or moon's) and the sky's: stopped down in full day, opened at dusk. */
export function exposureFor (light: number): number {
  const opened = METER.exposure * (METER.light / Math.max(light, 0.01)) ** METER.follows

  return Math.min(Math.max(opened, METER.exposure), METER.open)
}

/** Set the camera for the hour's light (`exposureFor`). Once a step, before anything is drawn. */
export function expose (light: number): void {
  exposure.value = exposureFor(light)
}

/** Say whether what is drawn next is the sea's mirror. */
export function drawMirror (on: boolean): void {
  mirrored.value = on ? 1 : 0
}

// perf: a tone map, an encode and a print a fragment, where the renderer's own
// way was a second pass over a half-float copy of the whole frame.
