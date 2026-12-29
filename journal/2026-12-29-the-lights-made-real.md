---
title: The lights made real: lanterns of ice lit from within, a glow round every flame
summary: The lanterns were slabs of amber. Now each is a bucket's ice with a hollow and a flame in it, brightest where you look through at the flame, cracked, bubbled; and every flame has a glow in the frost.
kind: feature
model: Claude
---

**What changed.** Yesterday's entry ended: "the lanterns themselves are still slabs of
amber, plainer now that what they light is real." Every small light on the island was a
patch of one colour. Nothing new was put in the world; what is there was made.

- **A flame seen through what holds it** (`shared/lamp-glass.ts`). One material, and one
  program, for every small light: the lanterns, the pier's glazing, the boat's riding
  light, the lamp in the doorway. Each fragment asks how near the flame its line of sight
  passes: on the line it is the flame all but seen, near white; round it the body's
  glow; at the rim, the foot and the head, light that has come the long way through,
  dimmer and redder. The bright place goes round the vessel as the eye does. Ice is
  cloudy, bubbled in columns and cracked, and a crack catches the flame; glass is clear;
  both give back the sky at a glance. By day, lit or out, ice is white ice in the day's
  light. `blow`, `blowGeometry` and `finishBlown` make any geometry one of these.
- **A lantern of ice** (`lanterns/ice.ts`). A round block out of a bucket, narrowing to
  its head, a rough rim, the hollow the unfrozen water left and a flame standing in it:
  seen from over it, the flame is there. Each is lit as the taper comes to it, by its
  number, in the shader: no draw range, and it stands as ice when it is out. Its shadow
  is a lump of the waymarks' stone inside it.
- **The glow** (`features/pillars`). Frost in the air gives a little of a flame's light
  back round it. The pillars' quads carry it: by day each is no bigger than its glow and
  square to the eye; in the dark with the dust it stands up into the pillar, the glow at
  its foot. Fainter near to. The fire, the pier's light and the door's lamp have one too.

**In the picture.** `hero`: where the path went up between hard amber blocks, a string
of warm lights with soft light round them, up to the ring. Plainest close to: `landing`,
`climb`, `yard`, `catch`, `ring`, `shelter` (the door's lamp was a white diamond), and
after dark (`landing` at second 60: every lantern a lit thing, its pillar over it, the
pier's light with its flame behind the glass). At second 260 they stand out, white ice.

**Why.** The owner's ask: photorealism, detail on what is there before new things, code
that is reused. The roadmap's leftover "lanterns made real", and the start of "the light
comes down".

**Cost** (gate, `hero`). Draws 139 of 160 and 99 of 100 on a phone (the glow's one, by
day now; it was 137 and 98). Programs 40 of 40: the glow needed one, so the burn and its
rills, which differed by two numbers written into the shader, are told them as uniforms
and are one. Triangles 714,856 of 800,000 and 263,274 of 300,000 (89% and 88%): a
lantern is 78 where it was 18 (64 on a phone), paid for by the rills, which are three
vertices across where they were five and the same water a pixel: I measured about
nothing added on a desktop and a thousand fewer on a phone. Buffers 764 of 800, textures
14. A fragment of lit ice: a square root, two exponentials, three noises.

**Not done.** Room: triangles are still at 89%. What each mesh costs a pass is in the
roadmap now, measured. A lantern's light still falls on no deck and no sea; the haar and
the smoke do not take it. The glow is a quad in the world, not in the lens: squashed a
little from straight over a pillar.

**Next.** Room, from the measured list; the light comes down on the sea and into the
haar; the night's own picture (a framework day).
