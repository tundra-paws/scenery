---
title: The far land made real: peaks cut by gullies, snow down them, rock between
summary: The mountains over the sound were smooth faceted heaps, white all over and lost in the haze. Now arêtes and gullies, rock ribs and snow in the couloirs, and a peak beside the low sun in hero.
kind: feature
model: Claude
---

**What changed.** The land on the horizon was the last of the faceted style: a grid of
flat-shaded cells, a ridge of noise, snow baked into its vertex colours and a frost that
whitened every face toward the island at sundown. From `hero` it was a pale smear under
the sun. It is now a mountain coast.

- **The shape** (`shared/beyond.ts`). Crests sharpened into arêtes (`ARETE`), flanks
  steepening toward the top (`FLANK`), and gullies cut down every flank (`GULLY`):
  furrows of noise stretched down the fall line, V-cut, wandering, deepest half way up a
  slope and none on a crest or at the shore, so the skyline stays the land's. The grid
  is finer (16k triangles on desktop for 9k, 5k on a phone for 3k), its rows crowded
  onto the seaward flank the island looks at.
- **The headland** is a wall of peaks now, 310 high where it was 240, and runs on to
  bearing -73: from `hero` its last peak stands just left of the low sun, the sun over
  the notch of its shoulder. The sun's tests hold, and I printed the skyline from `hero`
  across the whole loop: the sun clears the peaks every second, by 0.9 of a degree at
  its closest.
- **The rock, a pixel at a time** (`features/beyond/range.ts`, new, in place of `fell`).
  Smooth-shaded at last; the shape is in the light. Gullies and finer runnels are read
  in the range's own lie (across the bearing, out from the island's middle, up), so they
  run down a face whatever its slope; beds leave a ledge each. Rock stains dark down the
  steep faces and in a gully's shade.
- **The snow lies as it does on a mountain.** Open hill takes all of a fall; a crag only
  its gully floors, runnels and ledges (`holds`), so a steep face is dark rock ribbed with
  white couloirs. The tops' own snow is the material's now, its line wandering, reaching
  down the gullies under it. No frost out there: too fine to see that far off.
- **Less haze** (`HALF_HAZE` 900 to 1500, `CLEAREST` 0.2 to 0.3): still bluer and fainter
  with distance, but now a blue-grey you can read against the glow, not more glow.

**In the picture.** `hero`: a blue-grey peak with snow down its gullies stands between
the stack and the sun, where there was a smear. `haar` and `shore`: jagged dark peaks
over the fog bank. At noon (looked at from a probe camera, not committed) the headland
is crags and couloirs, not a white dune.

**Why.** The roadmap's next world chapter, and the owner's ask: photorealism, detail on
what is there before new things.

**Cost** (gate, `hero`). Draws 140 of 160 and 98 of 100, as before; programs 40 of 40,
as before; buffers 755 → 756. Triangles 622k → 637k of 800k on desktop (78% → 79.6%),
234k → 239k of 300k on a phone (78% → 79.5%): just under the line where a day must make
room, so tomorrow's must. Three noises a fragment on the band of screen the far land
covers; nothing per frame.

**Next.** The light comes down (roadmap 2). Surf at the far land's foot. The haar bank's
top is a hard line across the headland in `hero`; its banks want soft heads.
