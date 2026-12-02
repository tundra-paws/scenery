// src/world/features/yair/plan.ts

/**
 * The measures of the yair's wall and of the fence on it. Places are along
 * the wall from its east tip (`shared/yair.ts`); heights are over the land.
 */

/** Height of a course of its stones: the house's, and the pier's. */
export const COURSE = 0.45

/**
 * The wall: how many courses it is at its deepest, how long a stretch is
 * laid as one straight run, how far from its middle line each face's
 * stones lie on the course under the top, and how much further on each
 * course under that. The top course is one row of big stones down the middle.
 */
export const WALL = { courses: 3, run: 1.9, face: 0.3, batter: 0.1 } as const

/** How far inside the wall's faces the dark behind its stones is kept, and how far under its top. */
export const CORE = { half: 0.3, under: 0.24 } as const

/** A stake: half its thickness, how far into the sand it is drawn, and how far out of true it was driven. */
export const STAKE = { half: 0.06, sunk: 0.4, lean: 0.07 } as const

/**
 * The net between two stakes: how many meshes it is drawn in along and
 * down on each tier, how thick a cord is, how much its head rope sags, how
 * far over the wall's top its foot is laced, and how far the wind bellies
 * it, in a lull and in a full gust.
 */
export const NET = {
  meshes: { mobile: [ 5, 3 ], desktop: [ 8, 5 ], highEnd: [ 9, 6 ]},
  cord:   0.055,
  sag:    0.1,
  laced:  0.04,
  belly:  [ 0.05, 0.16 ],
} as const

/** The hurdle that shuts the eye: its rails, its rods, and how thick they are. */
export const HURDLE = { rails: 3, rods: 5, thick: 0.05 } as const

/** The basket of the catch: where along the wall it stands, on its top; how wide at its foot and its rim, how tall, and how many fish show in it. */
export const BASKET = { along: 4.5, foot: 0.24, rim: 0.33, tall: 0.42, fish: 6 } as const

/** The dip net left leaning on the wall: where along it, how far inside the wall its foot is on the sand, how long its shaft, how wide its hoop and how deep its bag. */
export const DIP_NET = { along: 3.5, reach: 1.15, shaft: 2.3, hoop: 0.3, bag: 0.5 } as const
