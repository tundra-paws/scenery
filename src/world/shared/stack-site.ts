// src/world/shared/stack-site.ts

/**
 * Where the stack stands: off the island's south-west point, in four or
 * five fathoms, what is left of a ness the sea has taken. Typed in to fit
 * `hero`: on the left of that frame, a hand's breadth left of the low sun,
 * standing up against the sound and the headland behind it (a test holds
 * it there, clear of the sun and of the tour's way).
 *
 * `radii` are its half-breadths at the water, along `yaw` and across it;
 * `tall` its height over high water; `lean` how far its top stands off its
 * foot, as the sea has cut it more on one side than the other.
 */
export const PILLAR = { x: -57, z: 89, radii: [ 5.9, 4.3 ], yaw: 0.45, tall: 30, lean: [ 1.6, -0.9 ]} as const

/**
 * The door: a fin of the same rock run out from the beach north of it,
 * the last of the ness, the sea gone through it. Its length runs along
 * `run`, from the sea to the land (so the `stack` postcard looks through
 * the hole, west into the light); `long`, `high` and `thick` are its
 * length, its height over high water and its thickness at the water; the
 * hole is `wide` across, `rise` high at its crown over high water, and
 * stands `off` its middle, a little to seaward.
 */
export const DOOR = { x: -51.5, z: 77, run: [ 0.95, -0.31 ], long: 15, high: 12, thick: 4.6, hole: { wide: 5.4, rise: 7, off: -0.4 }} as const

/** How far under the sea bed every part is footed, so none is seen to float from under the water. */
export const FOOTED = 1.2

// perf: nothing — three constants, kept apart so the layout and its cutter can both read them.
