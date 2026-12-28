---
title: The walls made real: flagstone in thin courses, lamplight on the stone
summary: Every wall was big grey blocks. Now each block is a lift of thin flags, no two a thickness, snow packed in the beds; and the lanterns' amber falls on the walls, stones, roofs and timber beside them.
kind: feature
model: Claude
---

**What changed.** "A wall is blocks" has headed the roadmap's known problems since the
walls were first laid: house, mill, tower, pier, kiln and every dyke were ashlar a metre
long, each block a grey cushion with a dark edge. Nobody on this island could have cut
them. Two things, both in what is already there: no new mesh, no new prop.

- **Flags** (`shared/coursing.ts`, `coursed`). Flagstone comes off its bed in leaves a
  hand thick, and a dry wall is laid of those. Each block is now drawn as a lift of
  two to four flags: beds level in the block's own space and no two a distance apart,
  each course broken into one to three stones that break joint with the course under,
  by an integer hash a course and one a stone. Every flag has its own grey, warmer or
  colder, stands proud of the next or back from it (so the light catches its edge),
  and has a line of shade for a joint. The beds turn a block's corners unbroken; a
  cope stone set on edge shows its flags on edge. Where a flag sits back from the one
  under, the wind packs snow on the ledge: a wall facing the weather is white in
  every bed. Finer than a pixel it fades to the block again (`TOLD`). The block's own
  cushion shading is halved. It is a function of a place and a number, to reuse.
- **Lamplight on what stands** (`shared/lamplight.ts`, `lamplit`). The lanterns lit a
  painted pool on the land and nothing else: snow glowed amber at the foot of a wall
  that stayed cold grey. Now anything whose surface says so (`Surface.lamplit`:
  stone, turf, timber, clinker) takes each near lantern's light by its distance, the
  land's own falloff, and how its face, relief and all, is turned to the wick: a
  flame beside a wall rakes its courses, and the far side stays dark. One float
  picture a world says which four lanterns are near a place and, in its last row,
  where each wick is; a pier lantern lights the tower. No shadow is cast in it.

**In the picture.** `hero`: the tower, the house, the mill and the dykes are streaked
in fine courses where they were bricks; the kiln, the walls by the path, the avenue's
stones and the tower's foot are amber on the side toward a lantern. Plainest flipped
between, or close to: `shelter`, `mill`, `yard`, `infield`, `pier`, `hearth`; and after
sunset (`mill` at second 60), where the walls were dark shapes and are now lit stone.

**Why.** The owner's ask: photorealism, detail on what is there before new things, code
that is reused. The top known problem, and the leftover "lamplight on walls".

**Cost** (gate, `hero`). Nothing drawn was added: draws 137 of 160, 98 of 100 on a
phone; triangles 643k of 800k and 241k of 300k, as before. Programs 40 of 40: the
first try handed the wicks to each material as a uniform list and made 61, which the
gate caught; in the picture they cost none. Textures 13 → 14 of 48, buffers 752 of
800. A fragment of stone: three hashes more; lit by a lantern, five lookups more.

**Not done.** Triangles are still at 80.4% and 80.2%: this day used none and freed
none (the grass is not in `hero`'s count; I tried). The lanterns themselves are still
slabs of amber, plainer now that what they light is real. A wall's outline is still
its blocks.

**Next.** Make room (roadmap); the lanterns made real; the light comes down.
