// src/world/views.ts
import type { Ground } from './shared/ground.ts'

/**
 * The postcards, in tour order.
 *
 * `hero` comes first and stays put: it is the frame every iteration is
 * photographed from, and the timelapse on the site only reads as one place
 * growing if that frame holds still. Add views freely; move `hero` only for a
 * reason worth breaking the timelapse over, and say so in the journal.
 *
 * The order is a visit and then a circuit. Low over the bay, where the island
 * lies upside down in the water, and in from the sea to the landing, up
 * the path on foot, past the shelter, to the cairn; round to look back over
 * the way up and out to sea; over the summit, and out over the water until
 * the whole island is in the frame; then round it: the western beach, the
 * northern cove, the ridge, over the ring of stones on the shoulder and
 * through it, down onto the moss beside it where the
 * peat is cut, along a bank to the sea, in under the gold birches at the
 * back of the wood where the leaves come down, across the heather to the cairn on its hill,
 * the eastern shore, down onto the water off the skerry, looking over the
 * seals on it to the house, in to the edge of the wood where the stumps and the
 * stacked logs are, close under the shelter with
 * the cairn over it, back down to the water beside the boat at its anchor,
 * her sail up to dry, in under the field, inshore of that sail, looking up
 * its rigs to the gate, the house and the washing on its line beside it,
 * up over the field to the house's door, which stands open, to look in at
 * the fire on its hearth, back and
 * in over the field's dyke to the kiln on its shelf and the stacks
 * before the house's door, the path going up between them to the cairn,
 * west over the fold and the mill's own roof and down to its door, which
 * stands open on the stones turning under their hopper, back
 * over the roof to look at the mill astride the burn, with the cairn
 * over it, down the path to the foot of the brae the fish dry on, tier
 * over tier on their flakes, on to the inbye, low among the sheep, looking up over
 * the head-dyke to the brae and the cairn, across to the foot of the burn,
 * looking up its water past the birch and the dyke to the spring under the
 * cairn, out onto the water under the brae, looking up at the starlings
 * wheeling over it, in over the burn's mouth to look down into the
 * noost on the west beach, the old boat in it and the böd beside it,
 * on beside the yair, looking west over its wall into the
 * pool the ebb has left, the heron in it and the gulls over it, on to the
 * lip of the strand, low, looking along the
 * tide's edge into the sun: the waders at it, the burn fanned out over the
 * sand, on past the böd to the kelp burning at the top of the west beach,
 * its smoke rolling up the brae, out past the stack standing off the
 * point, the door beside it, onto the water off the west beach, low, where the haar lies
 * across the sound and the headland stands up out of it, and last low off
 * the pier's head, on the way back out:
 * the pier, the small boat in its lee, the nets along the beach and the
 * cairn over them all; out a little onto the water, looking back in at
 * the gannets going round over the bay and dropping into it, until `hero`
 * again.
 *
 * The loop is also a day (`shared/daylight.ts`), so the order is the hours
 * too. `hero` is the last of the afternoon, the landing is sunset, the walk
 * up is dusk, `climb` the first stars, `seaward` the moon on the water,
 * `summit` and `island` the night, `shore` and `cove` first light and
 * sunrise, `ridge` the morning, and the rest the day going round to gold
 * again. Every postcard is taken at second ten, in the evening light: the
 * hour a stop has on the tour is for the visitor who stays.
 *
 * The tour lifts itself over the land between two views, but it looks best
 * when neighbours in this list are neighbours on the island too, and when no
 * leg has to turn the camera right round: a view looking east followed by one
 * looking west wants a third between them. A leg that is a long way round
 * can be given its own time (`travel`); the day is then that much longer.
 * A short hop can be given less: `wood` stands between `east` and `shelter`
 * on time taken from the three legs round it, and `infield` between `boat`
 * and `hero` on the one leg it splits, so the day is the length it was and
 * every stop before them keeps its hour. `mirror` stands between `hero` and
 * `landing` the same way, on the one leg it splits, and `moor` between
 * `ridge` and `east`. `flock` was given time of its own: the day grew by
 * its stop and its leg, and kept second ten. So was `starlings`, after it,
 * and `burn`, between the two.
 * `skerry` stands between `east` and `wood` on time taken from five legs of
 * the afternoon (`east`, `wood`, `shelter`, `boat`, `starlings`), so the day
 * is the length it was and no stop before it has moved from its hour.
 * `mill` stands between `infield` and `flock` the same way, on nine and a
 * half seconds taken from eight legs after `moor`: a longer day would have
 * put `ridge` before its sunrise again.
 * `yard` stands between `infield` and `mill` on time of its own, eight
 * seconds: the afternoon had none left to lend. The day is that much
 * longer, and the night is now typed in as a length and a pace of its own
 * (`NIGHT`, `TURNED` in `shared/daylight.ts`), so every stop from `hero`
 * round to `ridge` kept its hour, and the next view after `ridge` only has
 * to make `DAY` longer. `fall` did just that: its stop, its leg, and two
 * seconds more on the long leg in to it from `ridge`, twelve in all. `pier`
 * did the same at the day's other end: its stop and its leg, nine seconds,
 * between `starlings` and `hero`, which it lies between and looks the way of.
 * When the sail went up `infield` moved in under the field to keep it out of
 * the frame, and lent the leg in from `boat` four tenths of a second of its
 * own leg out, to turn in. `hearth` stands between `infield` and `yard` on
 * time of its own, fifteen and a half seconds: its stop, and two slow legs,
 * since the camera comes down to a door and turns to look in at it.
 * `peats` stands between `ridge` and `fall` on time of its own, sixteen and
 * a quarter seconds: its stop, and a slow leg out over the shoulder, where
 * the camera passes over the way it looks. `hearth`'s leg took half a second
 * more, the night turns a little further (`TURNED`) so `ridge` is still half
 * a degree after sunrise, and the first morning's shower kept to `east`.
 * `strand` stands between `starlings` and `pier` on time of its own,
 * thirteen seconds: its stop, a slow leg out (a camera that low is lifted a
 * long way to clear the land, and turns as it goes), and a second more on
 * the leg in. It is typed off the burn's mouth and south of the gulls'
 * rounds. `burn` moved three and a half units west, off the burn's new way
 * over the strand.
 * `yair` stands between `starlings` and `strand` on time of its own, eleven
 * seconds: its stop, and a slow leg on to `strand`, six units off, which a
 * camera that low rises a long way over. Before `strand`, not after: the
 * leg from here to `pier` would go through the gulls' rounds off the pier.
 * When the boat began to sail her round of the bay (`boat/voyage.ts`),
 * `boat` moved out to seaward of her way home: it looks up the line from
 * where she is at second ten, coming in, to where she lies at her anchor
 * when the tour stops there.
 * `grist` stands between `yard` and `mill` on time of its own, nineteen and
 * a half seconds: its stop, and two slow legs, since the camera comes over
 * the mill's roof to its door and goes back over it, passing over what it
 * looks at each time. Before `mill`, not after: the door looks up a steep
 * brae, and at this second of the round the tour's sway carries a camera
 * that low down the brae, not into it. The night turns a tenth of a degree
 * further (`TURNED`), so sunrise is at its second and the starlings rise
 * as they did.
 * `noost` stands between `starlings` and `yair` on time of its own, ten
 * seconds: its stop and its leg. It looks down over the burn's mouth into
 * the noost, the old boat in it, the böd behind and the brae over them.
 * Not after `burn`, two strides off: the camera would whip round.
 * `haar` stands between `strand` and `pier` on time of its own, thirteen
 * seconds: its stop and its leg. It is low on the water off the west beach,
 * looking out over the sound at the bank lying across the headland's foot
 * (`shared/haar.ts`). Its look-point is near, on the same line as the far
 * one it means: a far one bends the leg in from `yair` into a whip. The
 * longer day showed the starlings' climb out of the wall at first light
 * came within two units of the brae: they climb higher now (`CLIMB`).
 * `gannets` stands between `pier` and `hero` on time of its own, twelve
 * seconds: its stop, its leg, and a second more on the leg in from `pier`,
 * which turned the camera a shade too fast in five. Low on the water south
 * of the boat's berth, it looks in up the line of the gannets' round
 * (`shared/gannets.ts`) to the hill: its look-point is far, past them, on
 * the line `hero`'s own lies along, or the leg in bends into a whip.
 * `kelp` stands between `strand` and `haar` on time of its own, eleven
 * seconds: its stop and its leg. Over the shallows off the west beach, it
 * looks along the top of the beach at the kilns and up the brae their smoke
 * rolls up; `haar` is a short turn on from it. The gannets keep quiet while
 * the boat goes out, which is counted back from the day's end (`QUIET`).
 * `catch` stands between `mill` and `flock` on time of its own, eleven
 * seconds: its stop and its leg. On the path a few strides up from the
 * landing, it looks up the brae square at the flakes, one over another,
 * the splitting table under them and the cairn over them all. It lies on
 * the way the tour already came down from the mill to the inbye, so
 * neither leg turns back on itself: after `yair` it did, and whipped the
 * camera round at both ends.
 * `stack` stands between `kelp` and `haar` on time of its own, twelve
 * seconds: its stop, its leg, and a second more on the longer leg in from
 * `kelp`. Low on the water south of the stack, it looks up at the pillar
 * whole and through the door beside it, the west beach and the kelp's smoke
 * on the right; `haar` is a short way on, along the same water.
 * `ring` stands between `ridge` and `peats` on six and a half seconds of
 * its own: its stop, its leg, and half a second taken off the long leg in
 * from `ridge`. High over the ring's west way in, it looks down along the
 * ring's line, and the tour flies on along it through the ring and out by
 * the way in from the moss to `peats`. Any longer and the tour's sway at
 * `grist` carries the camera into the brae; `noost` took a quarter second
 * more on its leg out, which the sway had made a whip.
 */
export const VIEWS: readonly View[] = [
  { name: 'hero', at: [ 84, 104 ], height: 5, look: [ 6, 34 ], lookHeight: 12, travel: 5 },
  { name: 'mirror', at: [ 72, 128 ], height: 2.2, look: [ 14, 40 ], lookHeight: 8, travel: 5 },
  { name: 'landing', at: [ 56.3, 103.3 ], height: 2.4, look: [ 36, 74 ], lookHeight: 3, walk: true },
  { name: 'climb', at: [ 31.3, 45.5 ], height: 3, look: [ 14, 58 ], lookHeight: 5 },
  { name: 'seaward', at: [ 28, 42 ], height: 4, look: [ 60, 92 ], lookHeight: 25, travel: 18 },
  { name: 'summit', at: [ 2, 86 ], height: 28, look: [ 28, -40 ], lookHeight: 4 },
  { name: 'island', at: [ 150, 150 ], height: 40, look: [ 10, 20 ], lookHeight: 10, travel: 22 },
  { name: 'shore', at: [ -86, 40 ], height: 2.6, look: [ -184, 14 ], lookHeight: 9 },
  { name: 'cove', at: [ -38, -104 ], height: 4.5, look: [ 4, -12 ], lookHeight: 9, travel: 22 },
  { name: 'ridge', at: [ 8, -34 ], height: 13, look: [ 58, 62 ], lookHeight: 3, travel: 5.5 },
  { name: 'ring', at: [ 10, 32.5 ], height: 15, look: [ 52, 46 ], lookHeight: -10, travel: 3 },
  { name: 'peats', at: [ 33, 38.6 ], height: 2.8, look: [ 52, 47 ], lookHeight: -3, travel: 11.25 },
  { name: 'fall', at: [ 76, 10 ], height: 2.4, look: [ 64, 36 ], lookHeight: 3.5, travel: 5 },
  { name: 'moor', at: [ 66, 0 ], height: 3, look: [ 30, 58 ], lookHeight: 8, travel: 5 },
  { name: 'east', at: [ 112, 52 ], height: 9, look: [ 18, 50 ], lookHeight: 8, travel: 4 },
  { name: 'skerry', at: [ 83, 84 ], height: 2.6, look: [ 64, 70.5 ], lookHeight: 2.2, travel: 4 },
  { name: 'wood', at: [ 74, 66 ], height: 3.2, look: [ 59, 50 ], lookHeight: 3, travel: 3 },
  { name: 'shelter', at: [ 64, 73 ], height: 7, look: [ 50, 58 ], lookHeight: 4, travel: 5 },
  { name: 'boat', at: [ 79.5, 96.5 ], height: 2.4, look: [ 57.5, 84 ], lookHeight: 6, travel: 4.4 },
  { name: 'infield', at: [ 65.5, 81.5 ], height: 4, look: [ 54.5, 68.5 ], lookHeight: 4, travel: 7.6 },
  { name: 'hearth', at: [ 54.2, 65.5 ], height: 1.6, look: [ 56.5, 56.1 ], lookHeight: 1.2, travel: 6.5 },
  { name: 'yard', at: [ 55, 77 ], height: 5, look: [ 46.4, 64.7 ], lookHeight: 1.6, travel: 9 },
  { name: 'grist', at: [ 24.71, 68.09 ], height: 1, look: [ 30.08, 68.47 ], lookHeight: 2.47, travel: 9 },
  { name: 'mill', at: [ 43.5, 74.5 ], height: 7.5, look: [ 29, 68 ], lookHeight: 4.5, travel: 4.5 },
  { name: 'catch', at: [ 46.5, 93.5 ], height: 2.2, look: [ 29.1, 69.3 ], lookHeight: 0.55, travel: 6 },
  { name: 'flock', at: [ 27.5, 99 ], height: 3, look: [ 23.5, 72 ], lookHeight: 3.5, travel: 3 },
  { name: 'burn', at: [ 30.5, 100.5 ], height: 3, look: [ 29.5, 76 ], lookHeight: 4, travel: 3.5 },
  { name: 'starlings', at: [ 40, 112 ], height: 2.5, look: [ -11, 62 ], lookHeight: 22, travel: 5 },
  { name: 'noost', at: [ 29, 102 ], height: 6.5, look: [ 18.5, 91.5 ], lookHeight: 0.6, travel: 5.25 },
  { name: 'yair', at: [ 46.2, 98.6 ], height: 3.1, look: [ 35.5, 96.4 ], lookHeight: 0.9, travel: 6 },
  { name: 'strand', at: [ 46.5, 105 ], height: 1.6, look: [ 20, 101.5 ], lookHeight: -0.4, travel: 7 },
  { name: 'kelp', at: [ -6, 101 ], height: 2.6, look: [ -24, 89 ], lookHeight: 2.5, travel: 7 },
  { name: 'stack', at: [ -24, 119 ], height: 3, look: [ -50, 81 ], lookHeight: 12, travel: 6 },
  { name: 'haar', at: [ -26, 106 ], height: 3, look: [ -86, 107 ], lookHeight: 10, travel: 8 },
  { name: 'pier', at: [ 66.5, 101.5 ], height: 3.4, look: [ 47.5, 87 ], lookHeight: 5.5, travel: 5 },
  { name: 'gannets', at: [ 70.5, 104.5 ], height: 2.4, look: [ 52, 81 ], lookHeight: 14, travel: 6 },
]

/**
 * A named camera position: a postcard.
 *
 * Heights are measured above whatever is underneath (ground or water), not from
 * zero, so reshaping the land moves the camera with it instead of burying it.
 */
export interface View {
  name: string

  /** Where the camera stands, as [x, z]. */
  at: readonly [number, number]

  /** Camera height above the surface under it. */
  height: number

  /** What it looks at, as [x, z]. */
  look: readonly [number, number]

  /** Height of the look-at point above the surface under it. */
  lookHeight: number

  /**
   * The tour goes from this view to the next on foot instead of flying: to the
   * nearest point of the path, along it, and off it again to the next view.
   */
  walk?: true

  /** Seconds the tour takes to fly from this view to the next, where the usual time would hurry it, or dawdle over a few strides. */
  travel?: number
}

/** A camera position and the point it looks at, in world space. */
export interface Pose {
  position: [number, number, number]
  target:   [number, number, number]
}

/** The surface a camera can stand over: the ground, or the water where the ground is under it. */
function surfaceAt (ground: Ground, x: number, z: number): number {
  return Math.max(ground.heightAt(x, z), ground.waterLevel)
}

export function resolveView (view: View, ground: Ground): Pose {
  const [ x, z ]   = view.at
  const [ lx, lz ] = view.look

  return {
    position: [ x, surfaceAt(ground, x, z) + view.height, z ],
    target:   [ lx, surfaceAt(ground, lx, lz) + view.lookHeight, lz ],
  }
}

export function findView (name: string): View | undefined {
  return VIEWS.find(view => view.name === name)
}
