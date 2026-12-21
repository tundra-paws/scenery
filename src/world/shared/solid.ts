// src/world/shared/solid.ts

/** How wide a visitor is taken to be, as a radius: what is kept clear of a wall's face. A door narrower than twice this and a hand is no door. */
export const BODY = 0.2

/** How many times over a step is put right: once for the wall walked into, once more for the one it was pushed into at a corner. */
const PASSES = 2

/** A straight length of wall: from one end of its middle line to the other, half its thickness, and the height of its top in the world. */
export interface Wall {
  ax:   number
  az:   number
  bx:   number
  bz:   number
  half: number
  top:  number
}

/** A round wall: its middle, the radius of its middle line, half its thickness, its top, and the doorway left in it, if any, as where on the round it is and how much of the round it takes each side. */
export interface Ring {
  x:      number
  z:      number
  radius: number
  half:   number
  top:    number
  gap?:   { at: number, half: number }
}

/** Something round and solid right through: a trunk, a stack, a kiln. */
export interface Post {
  x:      number
  z:      number
  radius: number
  top:    number
}

/**
 * A floor somebody laid: a rectangle lying along `along`, with its middle
 * at `x`, `z`, and its height in the world. `dug` when the land was dug
 * away for it, so that it is the floor even where the hill would stand
 * higher; otherwise it lies over the land and the land wins where it rises
 * above it.
 */
export interface Floor {
  x:          number
  z:          number
  along:      readonly [number, number]
  halfAlong:  number
  halfAcross: number
  height:     number
  dug?:       true
}

/** Everything built that a visitor on foot cannot walk through, and what they stand on indoors. */
export interface Built {
  walls:  readonly Wall[]
  rings:  readonly Ring[]
  posts:  readonly Post[]
  floors: readonly Floor[]
}

/** A place on the ground, as a step writes it. */
export interface Stood {
  x: number
  z: number
}

/**
 * What is solid, for whoever walks: a wall is a wall and a door is a door.
 *
 * DOM-free and GPU-free, like the ground: the rig asks it once a step
 * (`src/rig/step.ts`), and a test can walk it. It knows the walls' lines,
 * not their stones. Whoever flies over a wall's top is not stopped by it.
 */
export interface Solids extends Built {

  /**
   * Where a step from one place to another ends, the feet at `feet` in the
   * world: at `to` unless something solid is in the way, and then as near
   * it as that allows, slid along its face. Written into `out`.
   */
  keepOut (fromX: number, fromZ: number, toX: number, toZ: number, feet: number, out: Stood): Stood

  /** The height of the floor laid at a place, or `undefined` where there is none: `land` is the ground there. */
  floorAt (x: number, z: number, land: number): number | undefined
}

/** The shorter way round from one angle to another. */
function swing (from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

/** Put a place right against one straight wall: back to the face it came from, or the end it came round. */
function clearWall ({ ax, az, bx, bz, half }: Wall, fromX: number, fromZ: number, at: Stood): void {
  const long  = Math.hypot(bx - ax, bz - az) || 1
  const dx    = (bx - ax) / long
  const dz    = (bz - az) / long
  const reach = half + BODY
  const along = (at.x - ax) * dx + (at.z - az) * dz
  const off   = (at.z - az) * dx - (at.x - ax) * dz

  if (along <= -BODY || along >= long + BODY || Math.abs(off) >= reach)
    return

  const was   = (fromX - ax) * dx + (fromZ - az) * dz
  const side  = (fromZ - az) * dx - (fromX - ax) * dz
  const round = was <= -BODY ? -BODY : was >= long + BODY ? long + BODY : null

  // Come at it past one of its ends, it is put back past that end; else back to the face it stood before.
  if (round !== null && Math.abs(side) < reach) {
    at.x += dx * (round - along)
    at.z += dz * (round - along)

    return
  }

  const push = (side === 0 ? Math.sign(off) || 1 : Math.sign(side)) * reach - off

  at.x -= dz * push
  at.z += dx * push
}

/** Put a place right against a round wall: back to the side of it it came from, unless it is in the doorway. */
function clearRing ({ x, z, radius, half, gap }: Ring, fromX: number, fromZ: number, at: Stood): void {
  const reach = half + BODY
  const far   = Math.hypot(at.x - x, at.z - z)

  if (Math.abs(far - radius) >= reach)
    return

  if (gap && Math.abs(swing(gap.at, Math.atan2(at.z - z, at.x - x))) < gap.half - BODY / radius)
    return

  const want  = Math.hypot(fromX - x, fromZ - z) >= radius ? radius + reach : radius - reach
  const scale = far > 1e-6 ? want / far : 0

  at.x = far > 1e-6 ? x + (at.x - x) * scale : x + want
  at.z = z + (at.z - z) * scale
}

/** Put a place right against something round and solid: out of it, the way it lies from its middle. */
function clearPost ({ x, z, radius }: Post, at: Stood): void {
  const reach = radius + BODY
  const far   = Math.hypot(at.x - x, at.z - z)

  if (far >= reach)
    return

  at.x = far > 1e-6 ? x + (at.x - x) * reach / far : x + reach
  at.z = far > 1e-6 ? z + (at.z - z) * reach / far : z
}

/**
 * How far a place is from the face of the nearest thing built, whatever its
 * height: negative inside one. A doorway in a round wall is not left out:
 * this is for what is to be set down clear of it all.
 */
export function clearOf ({ walls, rings, posts }: Pick<Built, 'walls' | 'rings' | 'posts'>, x: number, z: number): number {
  let nearest = Infinity

  for (const { ax, az, bx, bz, half } of walls) {
    const long  = Math.hypot(bx - ax, bz - az) || 1
    const along = Math.min(Math.max(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long, 0), long)

    nearest = Math.min(nearest, Math.hypot(x - ax - (bx - ax) / long * along, z - az - (bz - az) / long * along) - half)
  }

  for (const ring of rings)
    nearest = Math.min(nearest, Math.abs(Math.hypot(x - ring.x, z - ring.z) - ring.radius) - ring.half)

  for (const post of posts)
    nearest = Math.min(nearest, Math.hypot(x - post.x, z - post.z) - post.radius)

  return nearest
}

export function createSolids ({ walls, rings, posts, floors }: Built): Solids {
  return {
    walls,
    rings,
    posts,
    floors,

    keepOut (fromX, fromZ, toX, toZ, feet, out) {
      out.x = toX
      out.z = toZ

      for (let pass = 0; pass < PASSES; pass += 1) {
        for (const wall of walls)
          if (feet < wall.top)
            clearWall(wall, fromX, fromZ, out)

        for (const ring of rings)
          if (feet < ring.top)
            clearRing(ring, fromX, fromZ, out)

        for (const post of posts)
          if (feet < post.top)
            clearPost(post, out)
      }

      return out
    },

    floorAt (x, z, land) {
      for (const { x: fx, z: fz, along, halfAlong, halfAcross, height, dug } of floors) {
        const far = (x - fx) * along[0] + (z - fz) * along[1]
        const off = (z - fz) * along[0] - (x - fx) * along[1]

        if (Math.abs(far) <= halfAlong && Math.abs(off) <= halfAcross)
          return dug ? height : Math.max(height, land)
      }

      return undefined
    },
  }
}

// perf: trivial — a step asks once: a few sums for each of some two hundred
// walls, rings and posts, twice over, and a rectangle for each of a few
// floors. No allocation.
