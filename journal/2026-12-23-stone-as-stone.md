---
title: Stone as stone: every wall re-laid in split flagstone, bed on bed
summary: The walls were heaps of boulders. Now the house, the mill, the pier, its tower and every dyke are split flagstone in courses, joints in shade, lichen to the south, snow in every bed joint.
kind: feature
model: Claude
---

**What changed.** Every built wall on the island was the boulder's own shape, an
icosahedron, stacked: from across the bay a dark bristle, close to a heap of crystals.
A wall is not built of boulders. Today each is re-laid, stone for stone where it stood,
in what the north builds with: flagstone split off its bed.

- **The stone** (`createBlockGeometry`, `shared/stone.ts`): a block, six faces, no corner
  square, twelve triangles where the roughest boulder had twenty. It is sized to the
  boulders' hand (`BLOCK`), so every mason in the world lays it unchanged: the house,
  the mill, the pier and its deck, the tower, the kilns, the böd, the noost, the yair,
  the dykes and their cope, the stepping stones.
- **The material** (`shared/stonework.ts`, `stone(seen, { dressed })`). Where on its block
  a fragment is says the rest, with no triangle spent: arrises knocked round and chipped,
  the face proud of its edges, the neighbours taking the sky off the joints, so a wall is
  drawn by its joints. No two stones one grey.
- **Every stone, boulders too:** it is flagstone, in leaves, each stone's own and lying
  as the stone lies; lichen crusts its top and its faces to the south, the north side is
  dark and mossed. The squiggle that stood for cracks is nearly gone from a split face.
- **Snow and frost in the joints.** A surface can now say how snow and frost take to it
  (`Surface.holds`, `rimed`): the wind packs the fall into every bed joint, a white line
  on each course, and sticks it in patches on the windward face; hoar is thickest on the
  arrises.
- **The courses** (`shared/masonry.ts`): stones of uneven length (`jointsOf`), laid truer
  than boulders were, built to a line at every door and window: the doorways are
  doorways. A test found the gaps a first laying left; a block is now a boulder's length.

**In `hero`:** the tower and the pier were black scale; they are pale coursed masonry,
a line of snow on every course. The house, the mill, the kiln and the dykes the same,
smaller. `diff`: 7.2% of `hero` moved, less than a day of weather moves, all of it on
what is built; 32 of 36 views moved, `hearth` by two thirds, `grist` by half, each wall's
view by a seventh. By day, the snow off, the walls are warm and cold greys under
lichen: `shelter` or `infield` at second 330.

**Why today.** It was the roadmap's first chapter, and the owner asks for photorealism
and for detail on what is there before anything new. Nothing was added to the world.

**Cost** (gate, `hero`): desktop 140 of 160 draws, 700,448 triangles (was 750,680);
mobile 98 of 100, 270,745 (was 290,909); programs 39 of 40, textures 13, as before.
Room was made, not used. A stone's fragment runs two more noises.

**Changed in meaning.** The mill's worn millstone was a boulder flattened to a disc; a
block cannot be a disc, so it is now the squared blank for a new one, leaning where it was.

**Tests.** `masonry.test.ts`: the block is twelve triangles, closed, its measure; a
course's joints are in order and uneven; no gap between stones; no stone in a doorway.

**Tried and left.** Terraces of the same stone on the far coast: at second ten it lies
in the sun's glare and no postcard showed them. A day of its own, with a view for it.

**Next.** Ice as ice. Then the living rock: the stack, the skerry and the far land in
beds a man thick, snow on their ledges. The rounds and the dykes still have even stones.
