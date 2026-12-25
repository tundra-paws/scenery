---
title: The wood made real: birches of boughs and hanging sprays, lit through
summary: Every birch was a trunk and six faceted lumps. Now a round scarred trunk, boughs that climb and hang, sprays of small leaves cut out per pixel, sky between, snow on the twigs, gold against the sun.
kind: feature
model: Claude
---

**What changed.** The wood was the last big thing in `hero` still made of lumps: a
quarter of the frame was green, gold and white facets on sticks. Every birch on the
island (the wood's 52, the 20 alone on the hill) is grown again (`wood/birch.ts`):

- **Boughs.** Six leave the trunk (four on a phone), climb, and hang at their tips;
  two branches fork from each. Trunk, boughs, stumps and logs are round now (a tube's
  normals), so the bark's dashes wrap a trunk and snow lies along a bough's back.
- **Sprays.** From the boughs hang cards, 62 a tree (28 on a phone, each bigger). On a
  card a spray is worked out per pixel (`shared/foliage.ts`, new, for anything that
  grows in sprays): a bowed twig, side twigs, and two lattices of ovate leaves that hang
  and swing every way, each its own tone, a few gone to rust; all the rest of the card
  is cut away (`maskNode`), so the sky, the trunks and the snow show through a crown.
  Far off a leaf swells to a pixel instead of being lost, and a crown is fine stipple.
- **Light.** A crown is lit as one round thing (each card carries its crown's normal,
  turned to the sky), a leaf lets the sun through (`letThrough` takes a share worked out
  a fragment, and how fast it falls off), and a leaf in its own crown's shade keeps a
  third of the sun: with the low sun behind it the wood is gold, not dark. A spray's
  shadow is cut coarser from the same card, so the shade under a tree is broken.
- **Snow and frost.** Pads of snow lie along the twigs of the sprays that lie level and
  fill between their leaves; the hoar whitens twigs, and leaves less, on the side of a
  crown the sun has left, and all of it by night.
- **Wind.** A spray swings from the wood it hangs by, its tip most. The falling leaves
  are the size of the ones still hanging.

**In the picture.** In `hero` the right of the frame is a birch wood: pale trunks, gold
crowns you can see through, white along the boughs. `fall`, `wood`, `moor`, `east`,
`shelter`, `ridge`, `infield`, the sea's mirror and the lone trees on every hill changed
with it; 26 of 36 postcards moved. At noon with the snow gone it is an autumn wood.

**Why today.** No request is open; the roadmap's first item is a framework day. The
owner asks for photorealism and for detail on what is there before new things: rock,
snow, ice, stone and clouds were made real, and the trees were what was left of the
old way in the frame. Not on the roadmap; taken because it was the plainest thing in
`hero`.

**What it cost** (gate, `hero`). Desktop 140 draws of 160 as before, triangles 641k →
646k of 800k; mobile 98 of 100, 245k → 244k of 300k. Programs 39 of 40, as before: bark
and sprays are one material and one mesh, and its shadow's and the sea's builds share.
Buffers 743 of 800 (one attribute more, `card`). A tree is some 340 triangles where it
was 320 (130 on a phone, from 140); the cost moved to fragments: five hashed cells a
pixel of a card, no gradient noise.

**Next.** Heather and bracken are still lumps and fans, and `shared/foliage.ts` is
there for them (roadmap 2); then the far land's mountains.
