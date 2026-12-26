---
title: The hill's growth made real: heather in sprigs, bracken in fronds, snow between
summary: Heather was a purple lump, bracken a rust fan, a tussock three cones, on blank snow. Now sprigs with white caps, toothed fronds on their stalks, blades; and the beds break the snow.
kind: feature
model: Claude
---

**What changed.** Everything that grows low on the island was the last of the old way:
a heather bush was a five-sided dome, a clump of bracken five folded triangles, a
tussock three cones, and under the big snow the hill they stood on was blank white with
dots on it. All three are grown again, and the snow lies on a moor as it does.

- **Cards of low growth** (`shared/plume.ts`, new: `shared/foliage.ts`'s idea for what
  stands on the ground). A card is a fan of shoots from one root, each with what leaves
  it to either side, worked out per pixel and cut out (`maskNode`). What a card grows
  is a number it carries (`HABIT`), and every constant is one number a habit, so all
  three plants are still one program and a fourth is one more column.
  - *Heather*: six wiry sprigs a card, crowded with short side shoots, dark leaf low
    and the bloom over it, a few bells spent; the outer sprigs shorter, so a bush is a
    cushion. A cap of snow on each sprig.
  - *Bracken*: one frond a card: a bare stalk to the knee, then the rib and eleven pairs
    of toothed pinnae, longest at the knee, falling over to the ground; snow along the
    rib. Each pinna its own rust.
  - *Grass*: ten blades a card, bent apart, half of them bleached to straw.
- **Clumps** (`shared/clump.ts`, new, with tests). A clump is cards round a root,
  leaning out, so some face the eye from any side and none is on edge from above. A
  fan is narrow at the ground, so its card is one triangle with its point under the
  turf, and a frond is two: a bush is 5 triangles where it was 15, a tussock 4 for 9.
- **Light.** A clump takes mostly the hill's light; blade, sprig and pinna let the sun
  through (`letThrough` by habit). Far off, where a pixel spans a sprig, a card swells
  to its outline and comes to one colour instead of sparkling.
- **The snow on a moor** (`terrain/land.ts`). Where heather or bracken is thick the fall
  no longer lies whole: what stands proud of the bed's own grain breaks it
  (`UNLADEN`), so a bed shows mauve or rust through the white between its bushes.
- More heather stands, a little larger (5,200 bushes tried for on desktop where 3,000
  were, 1,700 for 1,000 on a phone): the triangles the cards freed paid for it.

**In the picture.** In `hero` the hill is no longer white with purple dots: from the
cairn down to the head-dyke it is a moor under snow, mottled, mauve bushes capped
white, rust beds on the left brae and under the wood. `summit`, `ridge`, `ring`, `peats`,
`moor`, `cove` and `fall` changed by 14 to 28% of the frame; 32 of 36 postcards moved.
At noon with the low snow gone the beds are fronds on rust and the hill is in bloom.

**Why today.** No request is open. The roadmap's first item is a framework day, which
would show nothing; this was its second, and what yesterday's entry said was next. The
owner asks for photorealism, detail on what is there, and code that is reused: one
pattern and one geometry builder now grow three plants.

**What it cost** (gate, `hero`). Desktop 140 draws of 160 as before, triangles 647k →
622k of 800k (81% → 78%); mobile 98 of 100, 245k → 234k of 300k (82% → 78%). Programs
40 of 40 as before (the new material took the old tufts' place); buffers 753 → 755 of
800. No shadow pass, and not in the sea's mirror, as before.
The cost moved to fragments: eight hashed cells a pixel of a card, no gradient noise.

**Next.** The far land's mountains (roadmap 2). Left over here: the fronds seen dead
level from a walker's height are thin; rushes by the burn would be a fourth habit;
the blades gathered round the camera (`features/grass`) are still the old ones.
