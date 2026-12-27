---
title: The high air made real: a mackerel sky of lit cloudlets, mares' tails, the afterglow
summary: The high cloud was a few faint streaks. Now it is a mackerel sky in fields: rounded cloudlets in waved rows, lit on the sun's side, rose from under after sunset; mares' tails in the clear between.
kind: feature
model: Claude
---

**What changed.** The sky is two fifths of `hero`, and the high cloud in it was the last
thing left in the old style: two bands of value noise rippled by a sine, six percent of the
sky, read as faint smears. Now (`shared/cirrus.ts`, still on the dome: no draw, no triangle):

- **Fields of cloudlets.** The layer lies in fields drawn out along the wind aloft, with
  clear sky between them. In a field the cloud is cloudlets: nine cells a pixel, each a
  rounded lump strayed from its place in a row, rows set half a cloudlet apart and bent
  as a billow bends; sizes vary by cell and by a slower noise, some places are empty,
  edges are broken by two finer noises. Toward a field's edge the cloudlets shrink and
  thin, as a real field breaks up.
- **Lit as cloud is.** Each cloudlet knows which way out of its heart a pixel is
  (`lean`), so its side toward the sun or moon is the lit colour and its far side the
  shade; its thick heart is darker seen from under. Looking toward the light, thin edges
  glow past the lit colour and hearts go dark (silver lining); very near the sun the
  thinnest shows the light split into colours, faintly.
- **The afterglow.** High cloud keeps the sun after the land has lost it: from a little
  before sunset to well after, and the same before sunrise, it is lit from under in the
  sun's own colour. At the landing the whole sky goes salmon and rose over the dusk.
- **Mares' tails** in the clear between fields: a streak in some cells, combed into
  fibres, fading back from a head that hooks across the wind (`cove` shows them).
- **The rays come through it.** The shafts used a separate picture of random bars. Now
  they ask the dome's own fields, number for number, on the CPU (`fieldToward`), so a ray
  is dark where the cloud you see stands in the sun's way. `createVeil` and its tests are
  gone; `cirrus.test.ts` holds the fields to the same three promises.

The stars and the merry dancers are dimmed by the new cover as they were by the old; at
night the cloudlets are grey by the moon with stars between them. The ice ring round the
sun is the fields' too, so it comes and goes with them.

**In the picture.** `hero`'s upper sky, pale and empty, is now dappled with gold
cloudlets in rows, the halo's arc through them; at second 40 the same sky is rose; by
day it is white mackerel on blue.

**Why today.** The roadmap's chapters left are a framework day, the light's pools on the
sea (which `hero` barely shows under the pack) and the crags (which `hero` does not
see). The sky is in every postcard and the largest thing in `hero` not yet made real.

**Cost.** No draw call, triangle, texture or program added: `hero` 137 draws and 643k
triangles on desktop, 98 and 241k on a phone, as before. A sky pixel costs four value
noises and some thirty hashes where it cost five noises; a star's vertex asks the same.

**Next.** The light coming down: pools of light on the sea, the haar and smoke lit where
a ray crosses. The cloudlets could take the low clouds' shadow-side colour from the
low sun's height more finely; the tails could curl more.
