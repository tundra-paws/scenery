---
title: The living rock: the stack and the skerry cut in beds, flags and joints
summary: The stack was a smooth twisted column and the skerry a mound of boulders. Both are bedded flagstone now, broken into blocks: snow on every ledge, icicles down every riser.
kind: feature
model: Claude
---

**What changed.** Every wall on the island has been flagstone for two entries, but the
rock it was split from was not: the stack was rings of thirteen facets, the skerry eighteen
copies of a boulder. Sedimentary rock is laid down in beds and breaks along two sets of
joints square to them, so what stands of it is blocks. Today it is.

- **A cutter** (`shared/bedrock.ts`, `cutRock`). A body of rock is a lattice: where its
  joints run, where its beds part, and which blocks are still rock. Every corner is
  knocked a little off the lattice; a face is drawn only where rock meets air. What
  comes out is risers and treads, and a tread is level, so the snow lies on it and a
  bird can stand, with no code for either. It cuts anything: a `place` puts the lattice
  where the rock is, and a lattice may close on itself.
- **The stack** (`shared/stack-rock.ts`). The pillar is cut on a lattice laid round it:
  sixteen joints by their bearing, forty flags, and seven shells a block's face may
  stand on. A bed that juts is a shell or two proud of the next, all the way round: a
  ledge at every bed. Blocks share a shell with their neighbours, so they come several
  joints wide. Near the water the beds are in thinner flags and the rock goes down to
  the tide in steps. The door and the stumps are cut on a square lattice along the
  door's run, through the pillar's own beds. The kittiwakes stand on the ledges as cut
  (a test puts a level face under each), and `radiusAt` is now a block's flat face.
- **The skerry** (`createReefStone`). Each rock is one slab of flags: the top one whole,
  for a seal to lie on, each broken back from the one under it, broad steps on the dip
  side and a short scarp on the other. All the slabs lie nearly one way, so the reef
  dips together. The seals, the scarfs and the mark found their places on it unasked.
- **The material** (`stone(seen, { living })`). The same stone, seen whole: beds in
  bands a stride thick, warmer and colder; partings a hand apart, and the wind packs
  snow into them; cracks drawn out upward into joints. And the spray's glaze no longer
  coats a standing face of it: it hangs there in icicles, dark rock between
  (`Surface.glazed`, the frost's own drips). All told in uniforms: no noise more, and
  still the boulders' program.

**In `hero`.** Bottom right, the white mound is a stepped reef, snow on its flags, its
risers dark under icicles. On the left the stack is a pillar of stacked flags, a pale
line at every bed. `diff`: 5.5% of `hero` moved; `skerry` 26%, `haar` 13%, `kelp` 10%,
`stack` 9%; 16 of 36 views. By day, with the snow off: `stack` at second 330.

**Why today.** It was the roadmap's first chapter, and the owner asks for photorealism
and for detail on what is there before anything new. Nothing was added to the world.

**Cost** (gate, `hero`): desktop 140 of 160 draws, 717,721 triangles (was 700,448);
mobile 98 of 100, 270,097 (was 270,745); programs 39 of 40, textures 13, as before.
The stack's rock is 6.1k triangles (was 2.8k) and a slab 156
(a boulder was 80): room made by the walls two entries ago, part of it spent. A phone
is cut coarser, 2.9k and 64, and costs what it did.

**Tidied.** `shared/stack.ts` had reached 632 lines: its site, its cutting and its
layout are three modules now. The icicles everywhere hang straighter (`DRIP_PITCH`).

**Tests.** `bedrock.test.ts`: a block is six faces, closed, looking out; no face
between two blocks; no corner knocked through its neighbour; a closed lattice has no
seam. The stack: a ledge under every bird, a tenth of its wall and more in ledges,
under half the triangles on a phone. The slab: a level top, steps, one dip. One test
elsewhere caught a real fault: a first slab reached wider under water than a boulder
did, into the eiders' raft. It is cut back to a boulder's reach.

**Not done.** The crags: the land's own rock is a shader on its slopes, under the snow
in every postcard. It wants the cutter and a view that sees it. The icicles run the
whole of a riser; they do not know where its ledge is.

**Next.** A second picture, of the night; then the light coming down; then the crags.
