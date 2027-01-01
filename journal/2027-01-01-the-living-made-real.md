---
title: "The living made real: a murmuration that folds as one, sheep in fleece, seals as seals"
summary: The starlings were a faint smear of specks. Now three times the birds fly as one folded sheet across the evening, dark where it turns edge on. Sheep carry a winter's fleece and snow; seals bend.
kind: feature
model: Claude
---

**What changed.** The roadmap's leftover "sheep, seals, starlings made real", taken whole:
everything alive on the island that was still a placeholder.

- **The murmuration** (`shared/starlings.ts`). It was 2400 birds going round inside a
  ball some forty units long, so spread out that from `hero` it was a grey smear of
  separate specks. A murmuration is a skin of birds a few deep, not a ball: it is dark
  where the eye looks along the skin, pale where it looks through it, and its edge is
  sharp. Now each bird keeps its place in one sheet and goes round in it. The sheet is
  thrown in a long swell and a cross fold, rolled up at its ends, tipped up and rocking
  slowly, its edge pushed in and out by a few slow harmonics (`EDGE`). A surge runs down
  its length, bunching the birds into bands that are thicker there. There are 7200 birds
  on desktop (3000 on a phone), and the cloud is half as long again, lifted clear of the
  cairn. In `hero` it sweeps over the western shoulder and twists where it crosses the
  sun's pillar.
- **A triangle a wing.** Each wing was two triangles, one each way round. Now it is one
  triangle drawn from both sides, and the falling leaves are drawn the same way, with
  the same program. Three times the birds cost fewer triangles than twice did.
- **The sheep** (`flock/sheep.ts`). The fleece was a six-sided ball with a flat top. Now
  it is a woolsack a winter old: fuller at the rump, narrower to the shoulder, a broad
  back, a skirt of wool hanging over the tops of the legs, pushed into coarse and fine
  locks, and a docked tail. The head is a long face narrowing to a Roman nose, with
  ears out to the side. Wool keeps the warmth in, so the snow lies unmelted on every
  back (`snows`, by facet), plain on the moorit and black sheep.
- **The seals** (`skerry/seal.ts`, new). Each seal was three faceted lumps. Now a seal is
  one body swept along its spine: held-together hind flippers behind a tapering tail,
  fullest aft of the middle, a fold for a neck, a round skull, a long muzzle, the belly
  pressed flat on the rock, and a paddle at each side. It bends at the neck to lift its
  head and at the hips to lift its flippers (the banana a hauled-out seal makes). It is
  darker along the back and pale under, with the darkest grey at the muzzle and the
  flippers. It is warm and wet, so no snow and no frost on it. All of them, and the one
  in the water, are one mesh placed each step.

**In `hero`.** The upper left of the sky: a long dark folding sheet of birds where there
was a haze of dots. `diff` at the two-bird stage: hero 2.7%, flock 5.1%, skerry 4.4%,
mill 6.3%, catch 5.2%. The sheet is larger now.

**Why.** No requests are open. The roadmap's first chapter is a framework day, and the
owner wants each day to change the world. The starlings were the largest thing in the
`hero` sky that did not look like what it is. The flock and the seals go with them.

**Cost** (gate). Desktop: 139 draws as before, 728k → 752.7k triangles (the sheep's
fleece is three times the triangles, in three passes). Phone: 99 draws, 264k → 268.0k.
Programs 40 of 40, buffers 761 → 751 of 800. A step does three places for each bird
in the air, 21.6k on desktop: the CPU pays for the murmuration.

**Next.** Move the murmuration's flight into the vertex shader, so that more birds cost
the CPU nothing. Make the sheep lie in the snow at dusk with their own hollows. Then
"What `hero` cannot hold".
