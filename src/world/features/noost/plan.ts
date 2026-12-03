// src/world/features/noost/plan.ts

/**
 * The measures of what is built and left on the shore the boats are kept
 * on. The böd's are in its own frame (`across` toward the sea, `along`
 * toward the noost, heights over its floor); the noost's in its own
 * (`along` up it from the mouth, `across` from its middle line).
 */

/** How far a wall's stones stop short of a corner on the courses where the other wall turns it. */
export const QUOIN = 0.5

/** The top of the böd's door over its floor. */
export const DOOR_TOP = 2

/** The loft's door in the gable toward the noost: its sill and head over the floor, and half its width. */
export const LOFT = { sill: 2.2, head: 3.25, half: 0.42 } as const

/**
 * The roof: boards from the ridge down past the eaves, tarred against the
 * rain. Each board's width, its thickness, how far the roof oversails the
 * long walls and the gables, and the boards along the ridge over them.
 */
export const BOARDS = { wide: 0.34, thick: 0.07, eaves: 0.36, verge: 0.28, ridge: 0.26 } as const

/**
 * The old boat: her size against the one at anchor (she is a smaller,
 * older build of the same lines), how far up the noost from its middle her
 * own middle lies, and how high her keel stands off the floor on its blocks.
 */
export const BOAT = { size: 0.72, back: 0.25, blocks: 0.16 } as const

/** The ropes thrown over her, each this far along her from her middle, and the weights on them: how far out from the noost's middle they hang, how high over its floor, and half their size. */
export const ROPES  = [ -1.15, 1.05 ] as const
export const WEIGHT = { out: 1.2, hang: 0.3, half: 0.2 } as const

/** The blocks under her keel: so many, and their half-length across the noost. */
export const BLOCKS = { count: 4, half: 0.55 } as const

/** The oars and the mast laid across the noost's lining over her: how far up from its middle each lies, and its half-thickness. */
export const SPARS = [ -2.25, -1.95, 2.45 ] as const
