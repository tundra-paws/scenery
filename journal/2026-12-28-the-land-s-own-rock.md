---
title: "The land's own rock: crags of the stack's beds break out of the hill"
summary: The hill was smooth snow from shore to cairn. Now its own flagstone breaks through in 23 crags, the stack's level beds stepping back up the slope in ledges, snow on each, scree under.
kind: feature
model: Claude
---

**What changed.** The island was made of the stack's rock but never showed it: the hill was one
smooth snowfield. Now 23 crags break out of it (`shared/crags.ts`). Each is a body of the same
flagstone the stack and the skerry are cut from (`cutRock`, `shared/bedrock.ts`). Its beds run
level through the whole island, crag to crag, each bed its own thickness, and each bed's face
line wanders on its own. Its face looks down the land's fall and steps back as it rises (a batter),
so the beds come down it in ledges. Snow lies on every ledge, and the risers between stand dark. Behind
the face it sinks back under the turf. A few blocks on the brow have fallen, and the boulders'
mesh lays their scree below the face, flat and in the stack's warmer grey. Ten sites face
`hero`, either side of the cairn and over the house; the rest are on the hill's steepest ground,
round its back and its west and north. In `hero` the white slope left of the cairn is now a dark
rock mass, the flank under it steps down in crags, and blocks stand over the house's brae. On a
phone it reads more strongly still.

**Keeping off.** A crag comes up only where nobody built, walks or keeps clear: off the path,
the field, the wood and the cairn, and off every way, wall, bank and postcard (the lanterns'
`room`). It sinks under the turf as it nears them. `standsAt` is its footprint. Tufts, heather,
bracken, the grass and the boulders keep off it, and the flock grazes round it (`clutter`). One
site (70, 2) stood over `moor`'s camera and was dropped. Tests (`crags.test.ts`): the same rock
from the same seed, nothing buried drawn, off the path, every postcard clear, the tour over it
with room to spare, a phone's cut coarser.

**What it cost.** No program and no draw call: the crags go in the stack's rock mesh, which
the boulders' program draws (`createRockGeometry(stack.rock, crags.rock)`). Triangles in `hero`:
desktop 643k → 715k (budget 800k), phone 240k → 264k (300k). Draws are unchanged at 137 and 98.
The crags are 19k triangles (7.4k on a phone), drawn three times (light, shadow, mirror). The
joints were cut coarser and the scree thinned to get there from a first 746k. The world builds
some 100 ms slower.

**Why today.** Roadmap item 3, "the land's own rock", moved up: the owner asks for major days,
and item 1 (a night picture) is a framework day that would not show in `hero`.

**Next.** Triangles are now near nine tenths of the budget on both tiers, so the next day should
find the costliest mesh and cut it. The crags have no postcard of their own yet: `cove` and
`ridge` look square at them. Lichen on the crag tops, and icicles where one stands by the sea,
would come free with `stone()`.
