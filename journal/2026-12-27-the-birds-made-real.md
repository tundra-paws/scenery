---
title: The birds made real: bent wings, feathers, an eye; scarfs on the wreck
summary: Every bird was a few flat kites. Now a round body and wings unfolded from it, bent at the wrist, black-tipped, feathered a pixel at a time; and scarfs dry their wings on the wreck's bones.
kind: feature
model: Claude
---

**What changed.** The rock, the clouds, the wood, the gear, the moor and the far land
have each been made real; the birds were what was left of the old style, and there are a
hundred of them in `hero`. A gull was four eight-triangle kites in two flat colours, a
gannet's black hands were separate darts, a scarf held out two black diamonds.

- **One shape that is a body or a wing** (`shared/lump.ts`, `createBirdGeometry`). The
  lump is cut in rings and smooth between them, so a body is round. The same vertices
  hold a second shape, a wing: a broad arm carried forward to the wrist, a hand raked
  back and narrowing to the tip, thick at its leading edge. The material unfolds one
  from the other in the vertex stage, before the instance is placed, as far as each
  lump is told a step (`wing(…, hand, spread, bent)`): so bodies and wings are still one
  mesh and one draw, a wing folds to a lump along a back when a gull lands or a gannet
  goes in, and it bends at the wrist, more as it comes up: a gull is an M from ahead.
- **Feathers** (`shared/plumage.ts`, `createFeathers`): one material, one program, for
  gulls, fulmars, gannets, scarfs, eiders, the heron, the geese and the waders. A body
  takes the light round; a wing flat, and only a wing lets a low sun through. Each lump
  is told its marks once (`mark`): a dark tip (a gull's wing dipped in black, a
  gannet's hands), horn for a bill, white under, white or darker flight feathers along
  a trailing edge, white fore and aft of a mantle, an eye, and the feathers themselves:
  quills leaning out along a wing, scales in rows on a back, fading before they alias.
- **Each bird dressed**: a gull's grey mantle, white breast and tail, eye and bill; a
  gannet one wing a side for two (nine lumps for eleven); a scarf scaled, its bill
  horn, its wings hanging from the wrist as a drying cormorant's do; drake and duck
  eiders; the heron's slate scales; barred geese, pale under, whose wings flex.
- **Scarfs on the wreck** (`seabirds.aboard`, `findPerches`): four (two on a phone)
  on the heads of her mast's stump, her stem and her frames, clear of high water,
  wings out at second ten like the skerry's. A roadmap leftover, and tests.

**In the picture.** `hero`: the gannets wheeling over the flakes are long white wings
with black hands, where they were white kites and black shards; the gulls are bent and
tipped; the skerry's scarfs hang their wings; black birds stand on the wreck's mast and
ribs; the skein is geese. At thumbnail size it is the least of the "made real" days:
birds are 1.7% of `hero`'s pixels (`diff`), and the change is plainest flipped between,
or in `pier`, `gannets`, `yair`, `skerry`, `boat`. 14 of 36 views moved.

**Why.** The owner's ask: photorealism, detail on what is there before new things, code
that is reused. Nine kinds of bird are now one geometry, one material and three
functions (`wing`, `mark`, `posed`); a new bird is a table of colours and marks.

**Cost** (gate, `hero`). Programs 40 of 40, as before: the feathers took the gulls'
program, and two things were given up to keep it so: the waders throw no shadow, and
the geese take one (a mesh that takes none is a program of its own). Buffers 756 → 752
of 800. Draws 140 → 137 of 160 on desktop; 98 of 100 on a phone, as before. The birds
cost 18k triangles on desktop; to make room the starlings and the geese are no longer
in the sea's mirror (specks, lost in its ripples: `mirror` shows no loss) and a phone's
birds are cut coarser (`RINGS`). Triangles 637k → 643k of 800k (79.6% → 80.4%), 239k →
241k of 300k on a phone (79.5% → 80.2%): still a hair over the line where a day must
make room, so tomorrow's must. Per step: four numbers a lump, sent with its matrix.

**Next.** The light comes down (roadmap 2). Starlings are still two triangles each,
plain from close by in `flock`. The sheep and the seals are the last faceted animals.
