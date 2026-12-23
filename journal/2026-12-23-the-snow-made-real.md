---
title: The snow made real: rounded, wind-cut, blue in its shade, glinting to the sun
summary: The fall is now a pack: smooth over the land, ridged by the wind, blue where only the sky lights it, sparkling to the sun and moon. It lights every wall from below, and the bay's ice glares.
kind: feature
model: Claude
---

**What changed.** Until today the snow was a white laid over whatever colour was under it,
on the same flat facets, lit like a wall. Now it is a material of its own
(`shared/snowpack.ts`), and everything that holds snow has it through the one lit material
(`LitMaterial.snows`), with no code of its own:

- **Its shape.** A fall buries most of the relief under it and brings its own: long dunes
  with the wind, sastrugi cut across them, a crust. On the land the facets are rounded off
  to the land they were cut from (its vertex normals); on a stone, a roof or a crown the
  cap is a pillow. The fall has depth: its hem and the edge of the ring's thaw stand proud.
- **Its light.** Light goes into snow and comes out near by, so a face the low sun only
  grazes is bright (a wrap round the terminator), there is a sheen toward the sun, and
  crystals flash: cells of the world a pixel across at any distance, one in forty lit,
  changing as the eye moves. Under the moon too. What only the sky lights goes toward
  the zenith's colour: the shade on snow is blue.
- **What it gives back.** The fill's ground colour was the earth's brown. Under a fall it
  is the snow's white lit by the sky and the sun (`bounced`): every wall, eave and tower is
  lit from below, as on any snow day, and goes back to brown with the thaw.
- **The bay's ice** throws the sun back the same way (`glitter`, in the sea's shader):
  a glare on the pack under the sun, plates sparkling near to.
- **Details.** The sheep's trods are trampled through the fall. Bracken sheds most of it
  and stands rust through the white (`aHolds`); grass and the far land keep a dusting.

**In `hero`:** the island was lavender-grey facets under dark stonework. It is now blue-white
and smooth, its crest lit, the walls and the tower lifted by the light off the ground, the
far land's snow in the same blue. A third of the frame moved (`diff`: 32.8%); all 36 views
did, `wood`, `hearth`, `peats` and `fall` by three fifths.

**Why today.** The owner asked for bigger days, for photorealism, for code that is reused,
and for detail on what exists rather than new props. The snow covers half of every
picture and was the flattest thing in it. It is one module that any surface gets by
holding snow, and it had to cost nothing: the budgets have no room.

**Cost** (gate, `hero`): desktop 140 of 160 draws, 750,680 triangles; mobile 98 of 100,
290,909; programs 39 of 40; textures 13. All exactly as before: it is all in programs that
already existed. A snowed fragment now runs two or three more noises and two hashed cells.

**The vision** said "not photoreal: its textures stop at grain". The owner has asked for
more, so it now says the shapes stay facets and the light aims to be real.

**Fixed on the way.** The pack's first draft took the grass's own normal away; the lit
material now only takes back a normal it made itself.

**Tests.** `snowpack.test.ts`: with no snow the ground gives back what it did; under a
whole fall more than twice that at every hour, never more than falls on it, and the
sky's colour, not the earth's.

**Next.** The same for stone (courses, joints, lichen by aspect) and for ice; light
through a thin cap; a bank at the path's edge, which wants a finer picture of the path.
