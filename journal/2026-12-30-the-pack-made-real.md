---
title: "The pack made real: plates of all sizes, snowed or wet, leads, ice aground"
summary: The bay's ice was a floor of like white coins between wormy rivers. Now plates big and small, rims heaped, snowed or wet and shining, leads cracked straight, cakes aground on the strand.
kind: feature
model: Claude
---

**What changed.** The pack covers the bay in most views and was the least real thing in
them: plates all one size laid like tiles, one grey, leads that wound like rivers. The
whole sea's ice is redone, and the ebb now leaves ice on the strand.

- **Plates of every size** (`shared/floes.ts`). Big plates from small to large,
  most near the largest (`SMALLEST`). Small ones of a finer field are packed into the
  slush the big ones leave (`SMALL`, `CROWDED`), nearly all rim. Rims are heaped in
  lumps, not drawn as rings (`BEADS`).
- **Snowed and wet.** Most big plates and a few small ones carry snow, cut in patches
  (`SNOWED`). The rest are wet grey ice that gives back the sky, more at a glance,
  and the sun as a broad sheen (`water/ice.ts`). The slush is darker, and shines duller.
- **Leads cracked straight.** Ice breaks on lines: the leads are the borders of
  40-unit cells, measured square to each border so every reach is straight. Each
  border is open or shut along its whole length, at its own width, and some are
  skinned with new ice (`NILAS`). They replace the noise's winding zero line.
- **Ice aground** (`features/rocks/floes.ts`). Cakes the ebb has set down on both
  strands, heaped at the flood's line, some tipped up on the ice behind, the rest
  strewn over the flat. They are instances of the boulders' own mesh: from `iceFrom` on,
  `stone` draws them as ice, its tint and blotch and cracks with no beds, crust, moss
  or weed. That is one uniform, so it is still one program and no new draw call.
- The plates' lighting moved from the sea's shader into `water/ice.ts`. The shader is
  598 lines down to 581.

**In the picture.** `hero`: the ice along the frame's foot, round the boat and before
the pier, is plates and slush, with a lead of open water under the tower. That is all
the sea `hero` holds at second ten, with the tide out. Plain elsewhere: `island` (straight
leads where the rivers were), `strand` and `haar` (plates of every size, snowed and
bare), `skerry`, `seaward`, `east`; the cakes aground by the stack and the yair in
`strand` and `kelp`.

**Why.** The owner asks for photorealism, detail on what is there before new things.
The pack was the most obviously drawn thing left, in more views than anything else.

**Cost** (`hero`, from the gate). Draws 139 of 160 and 99 of 100 on a phone, as before.
Programs 40 of 40, buffers 761 of 800. Triangles 727,576 of 800,000 (was 714,856) and
263,994 of 300,000 (was 263,274): the cakes are boulders, 80 triangles each and 20 on a
phone, cast twice on a desktop. The sea: 27 cells a fragment where it had 9, two powers more.

**Not done.** `hero` shows little of this: the island fills it, and the sea is a strip
at its foot. The cakes are rounded lumps, not broken slabs, and the sea is not told of
them (no foam round them at high water). Far off, the leads alias a little.

**Next.** The night's own picture (a framework day); the light down on the sea; room.
