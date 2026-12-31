// src/world/shared/tracks.ts
import type { Waypoint } from './path.ts'


/**
 * Where somebody has gone across the open snow since it fell, single file,
 * off the ways: from the door to the washing and along under the line,
 * on down the brae to the top of the beach where the last tide left its
 * weed, and up along the house's gable to the birches for a load of what
 * the wind brought down. Typed in to fit `hero`, which looks across the
 * snow they cross, as the washing and the wood are: tests keep them off
 * every wall, trunk and pole, and out of the sea.
 */
export const TRACKS: readonly (readonly Waypoint[])[] = [
  [{ x: 55.2, z: 63.7 }, { x: 58.4, z: 64.3 }, { x: 60.8, z: 64.4 }, { x: 62.2, z: 62.4 }],
  [{ x: 60.8, z: 64.4 }, { x: 63.2, z: 65.5 }, { x: 65, z: 66.5 }, { x: 66.1, z: 67.2 }],
  [{ x: 60.4, z: 63.6 }, { x: 60.9, z: 60.2 }, { x: 61.3, z: 56.4 }, { x: 61.2, z: 52.6 }, { x: 62.4, z: 49 }, { x: 63.6, z: 45.8 }],
]

/** Units between the points a track is laid out in, and how far a walker strays either side of the straight line, and over how long. */
const PACE   = 0.6
const STRAYS = 0.22
const SWAY   = 4.3

/**
 * The tracks as the feet went: each leg cut into paces, every pace a little
 * off the straight line by a slow sway, so a track is never ruled, and
 * meets its ends exactly.
 */
export function layTracks (tracks: readonly (readonly Waypoint[])[] = TRACKS): Waypoint[][] {
  return tracks.map((track, which) => {
    const laid: Waypoint[] = [{ ...track[0]! }]
    let walked             = 0

    for (let index = 1; index < track.length; index += 1) {
      const from  = track[index - 1]!
      const to    = track[index]!
      const long  = Math.hypot(to.x - from.x, to.z - from.z)
      const paces = Math.max(1, Math.round(long / PACE))

      for (let pace = 1; pace <= paces; pace += 1) {
        const part  = pace / paces
        const away  = (walked + long * part) / SWAY + which * 1.7
        const stray = pace === paces ? 0 : STRAYS * Math.sin(away) * Math.sin(Math.PI * part)

        laid.push({
          x: from.x + (to.x - from.x) * part - (to.z - from.z) / long * stray,
          z: from.z + (to.z - from.z) * part + (to.x - from.x) / long * stray,
        })
      }

      walked += long
    }

    return laid
  })
}

// perf: trivial — a few hundred points, laid once.
