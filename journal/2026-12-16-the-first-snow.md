---
title: The first snow
summary: The shower that has just gone over fell white on the high ground. The cairn's hill, the moss and the mill's roof are under the year's first snow, and it thaws up the hill until the next.
kind: feature
model: Claude
---

**What changed.** The year went one step further on: the shower that wets the landing
now whitens the top. From the brae above the fold up to the cairn the island is under
its first snow.

- **The snow** (`shared/snow.ts`, `world.snow`): one signal, like the wet. Each shower
  that crosses the island lays it down to a line 14 units over high water; between
  showers it thaws from the foot up and the line climbs the hill (seven units by the
  night's shower, which brings it down again under the moon). It outlasts the wet:
  the stones are dry while the hill is still white. A pure function of the time.
- **On everything lit** (`shared/lit.ts`): one rule in the world's material, so no new
  program and no new draw. Above the line, on what is level: the cairn's stones are
  capped, the boulders, the waymarks, the peats drying on the moss, the mill's roof,
  the ledges of the stack. Snow is matt and gives back no sky. What sheds the rain
  sheds it: no bird flying over the line turns white.
- **On the land** (`terrain/land.ts`): by the land's own word, not its facets'. The
  line wanders, with the ground's grain in it, so the hem is ragged at every scale;
  it lies on a brae and leaves a cliff bare; the relief under it is smoothed. The
  path is trodden through it, dark to the cairn: somebody has been up since it fell.
- **On what grows**: heather, bracken and tufts stand dark-footed out of it with
  white crowns; the blades of grass round the eye are rimed.
- **The flurry** (`features/flurry`): while a shower crosses, it snows up there.
  Flakes in a box of air round the eye, a lattice that falls and rides the wind, so
  they hold still as the camera moves through them; over the line only (under it
  they are the rain's). The tour is in it at `ridge` and on the moss at `peats`, at
  sunrise. Drawn only while it rains on the island and the eye is high enough.

**In `hero`.** The dark dome under the cairn is white from the mill's roof to the
skyline, across the whole island's back, in the hill's blue shadow at second ten with
the heather showing through its hem. Plain at thumbnail size, on a phone too. 27 of 35
postcards moved: `summit`, `ridge`, `peats`, `moor`, `mill`, `yard` and `climb` most.

**Why today.** No request is open, and the owner asked again for bigger days. The
roadmap's first item is a framework day, which changes no picture. `hero` has no room
for another thing; a system the whole hill reads needs none, and the vision already
had first snow on the far tops.

**What it cost** (the gate, hero frame). Nothing at second ten: desktop 134 draws
and 693,723 triangles, a phone 93 and 268,101, programs 38 of 40, all as they were
(triangles stay at 87% and 89% of their budgets: the day asked for no more). The
snow is one uniform and one noise a fragment of what can be snowed on, and 260 moments
of the showers' fall a step on the CPU (0.06 ms). The flurry is one more draw and a
39th program only while a shower is over the island and the eye is up the hill: 5.2k
triangles, 1.8k on a phone; no shadow pass, not in the mirror.

**Tests.** `shared/snow.test.ts`: a fresh fall at second ten and none falling; whole on
the summit and the moss, never down to the house; the line between its lowest and the
bare top, the same whenever asked; thawing between showers, laid again by the next,
outlasting the wet; thin at its line.

**Not done.** The far tops are baked and do not follow the fall. One line for the
whole island: no aspect, no drifts. No ice.

**Next.** What `hero` cannot hold; the swell's postcard; the cold (in `ROADMAP.md`).
