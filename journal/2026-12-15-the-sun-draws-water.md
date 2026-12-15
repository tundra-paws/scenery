---
title: The sun draws water
summary: The low sun's light shows in the haze over the island: rays fan from the sun between the clouds beside it, the hill's shadow lies in the air under them, and the moon throws fainter ones.
kind: feature
model: Claude
---

**What changed.** The air has light in it. Until today the sun lit surfaces and the sky
was a picture behind them; now the haze over the island shines where the light reaches
it and not where something stands in the way, and the edge between runs back to the sun.

- **The shafts** (`features/shafts`): shells of air round the camera, all facing the
  light, laid over the picture after the sea. They are hidden by whatever stands nearer
  than they are, so a shaft passes behind the house and in front of the hill and the
  far land. Lit air adds the light's own colour; air in shadow takes a little away from
  what is behind it, so on a bright sky a lane is darker and a shaft paler. One draw
  call, one program, no shadow pass, not in the mirror.
- **The rays** (`shared/shafts.ts`, `createRays`): what stands beside the sun on the
  eye's own sky, drawn out from it. Round the light, bearing by bearing and ring by
  ring, the low clouds (read from the picture their ground shadow is drawn from) and
  the bars of the high cloud (`createVeil`) are added up outward, so a cloud near the
  sun throws a long lane that fills in slowly beyond it, and the gaps are the shafts.
  Read again as each frame is drawn, for the camera that draws it: they turn with the
  hour, drift with both winds, and shift as the visitor walks.
- **The hill's shadow in the air** (`createCeiling`): one sweep of the island's heights
  from the side the light is on gives the height under which the land stands in the
  way. At second ten the house, the infield and the wood are under it, and the light
  comes over the western shoulder above them.
- **The haze is a layer**: thin on the water (a low camera looks along it for miles),
  thick from the brae's height up, thinning under the clouds. Straight into the sun
  the air's own light is lost in the glare, so the disc and its ring are still there.
- **The hour**: full strength under a low sun, a third under a high one, none while the
  light changes hands, and the moon's after dark, fainter and blue.

**In `hero`.** A fan of rays from the sun across the left half of the sky, up through
the starlings and toward the cairn, lanes between them, on both tiers. The same in
`mirror`, `landing`, `island` (the rays come toward the camera over the sea), `shore`,
`strand`, `kelp`, `haar`, `pier`. No new postcard: the tour opens on them at `hero`,
meets the rising sun's at `shore`, and comes round to the evening's from `starlings` on.

**Why today.** No request is open. The roadmap's first item is a framework day, which
changes nothing anyone sees, and the ask is for a change plain in the thumbnail.
`hero`'s ground is full; its sky was not.

**How it got here.** Tried first as the real thing, every cloud's shadow followed
through the air. At this island's size that gives a few broad pillars, never a fan:
rays are a far thing. So the rays are worked out by direction and only the land's
shadow and the haze's height are in the world. The roadmap says what that leaves.

**What it cost** (the gate, hero frame). Desktop 129 draws and 674,720 triangles
(129 and 674,912 before); a phone 89 and 258,987 (89 and 258,667). Programs 38 of 40
(37). The shells are 2k triangles and a draw; the room was made in the sea's mirror:
no sea gives back the sheep's legs now, and a phone's not the burn's thread. A frame
drawn costs 13k looks at the sky on the CPU (4k on a phone) and two small pictures
written again, 29 KB.

**Tests.** `shared/shafts.test.ts`: the land's shadow falls away from the light as far
as it is low, on the square and on the slant, and the house is in it at second ten;
a clear sky has no rays and a hidden sun no shafts; a cloud beside the light throws
a lane on its own bearing that fades outward.

**Next.** What `hero` cannot hold; the swell's postcard; then the light coming down:
the rays from the dome's own ripples, and pools of light on the sea under them.
