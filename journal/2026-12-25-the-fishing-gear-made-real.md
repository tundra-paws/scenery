---
title: The fishing gear made real: a barked sail of seamed cloth, nets of mesh, clinker hulls
summary: The sail was a grey slab, the nets a dark sheet, the hulls three flat planks a side. Now a bark-brown lugsail sewn in cloths that the low sun shows through, knotted netting, and lapped strakes.
kind: feature
model: Claude
---

**What changed.** The boat's sail is the largest thing in the foreground of `hero`, and
it read as a box: a flat grey slab. The nets beside the pier were a solid dark curtain,
and the hulls were three faceted planks a side. All three are made as they were made:

- **The sail** (`boat/sail.ts`, `shared/canvas.ts`, new). Steeped in bark as the nets are,
  the old way to keep rot out of wool: the net's brown, redder for the oak, so against the
  low sun it glows like a coal. One smooth sheet of cloth (16 by 12 cells, 9 by 7 on a phone,
  where it was 10 by 7 facets) with its normals worked out each step, a deeper belly under
  way, soft creases from peak to tack and a leech that curls. On it, per pixel from its own
  `uv`: eight cloths, each weathered its own way, lapped and double-stitched at every seam;
  a patch at each corner, the reef bands, the bolt rope round the edge, the weave, and the
  boat's grime toward the foot. Where the cloth is doubled less light comes through, so held
  against the sun it shows its seams. A reef point to every cloth.
- **The nets** (`pier/nets.ts`). Diamond meshes of twine with a knot at every crossing, on
  a `uv` knitted along the rope; the air between is cut away, so the snow and the wall show
  through. Where the meshes are finer than the picture the twine is a share of each pixel,
  kept by a four-by-four ordered threshold, so it reads as an even veil, not a speckle.
  Five rows a fold, not three.
- **The hulls** (`boat/clinker.ts`, new). Eight strakes a side, each lapped proud over the
  one below, shadowed under its edge, riveted along every land: worked out from the hull's
  own lines in its own space, no new triangle. The boat and the small boat in the pier's lee.

**Room.** The sail's cloth is a new kind of material, and programs were 39 of 40. The
washing and the split fish now share it (smooth, with no place in the pattern), which freed
theirs for the nets. The strakes went into the timber program the boat already shares with
the pier's gear, behind a uniform that is 0 on the gear: no program for them.

**In the picture.** In `hero` the sail at the bottom of the frame is warm russet with its
seams, and the dark curtain beside it is a net you see the snow through. `boat`, `gannets`,
`shelter`, `pier`, `skerry`, `wood`, `mirror` and `infield` moved with it.

**Why today.** No request is open, and the roadmap's first item is a framework day. The
owner asks for photorealism and detail on what is there: after rock, snow, ice, stone,
clouds and the wood, the fishing gear was the plainest thing in `hero` still made the old way.

**What it cost** (gate, `hero`). Desktop 140 draws of 160 as before, triangles 646k →
647k of 800k; mobile 98 of 100, triangles 244k → 245k. Programs 39 → 40 of 40. Buffers
743 → 753 of 800 (a `uv` and normals on the sail, washing and fish; a `uv` on the nets).

**Next.** Programs are full: the next new kind of material must free one first. Then the
roadmap: heather and bracken as sprays, the far land's mountains.
