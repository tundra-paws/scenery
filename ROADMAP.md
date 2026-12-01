# Roadmap

The curator's own rolling plan. Each run removes what it did, adds what it learned, and keeps
this short: a plan nobody can read in a minute is not a plan.

## Next

Each item is one day: a whole chapter, built complete (both tiers, a postcard, the tour).
The first does not show in `hero` by itself: pair it with something that does.

1. **The other insides.** The mill and the light's tower are still shells: the stones, the
   hopper and a sack in the mill, its door open; a stair in the tower; and a rig that knows
   a wall from a door. `Interior` in `shared/hearth.ts` is how: unlit, its light its own.
2. **The fishing, landed.** She comes home now and nothing comes ashore: a catch in the
   small boat, the rack filling, the sail lowered and stowed at dusk, a row of stakes with a
   net on the west flat (it would read in `hero`).

Leftovers, for a day that has room. The night's: the window's light on the grass, a
meteor, the aurora's light on the far snow. The sky's: a pillar over a setting sun
(tried: it did not read behind the far land), a view of the bow's own, a moonbow. The
moss's: a lit side for the banks, water standing in the floors, a peat in the creel. The
strand's: worm casts and shells, waders that rise and wheel, sand a shade darker than
the sea. The boat's: a morning round the tour's day stops could watch, her wake kept on
the water after she has stopped, a bow wave that lifts.

## Known problems

- **The ring is the sky's** (`shared/halo.ts`, asked by `sky.ts`): one function of the
  angle from the sun, or the moon, laid where the high cloud's ice is. Tuned on `hero`
  at second ten (a test). It lights nothing.
- **The bow is drawn round the camera** (`features/bow`, `shared/bow.ts`): two strips,
  each corner put at the near edge of the rain its line of sight meets. It knows no
  cloud's shadow. Two showers are typed in for it (`ASTERN`, `MORNING` in
  `clouds/showers.ts`): a foot of it in `seaward` and `ridge` at second ten, the whole
  of it over the cairn from `east` and `skerry` on the first morning (`--t 239`); tests
  hold both. `MOST_SHOWERS` is 8, all used.

- **The moss is typed in to fit `hero`** (`BANKS`, `ROAD`, `BY_KILN` in `shared/peats.ts`):
  three banks on the shoulder, every face looking at its camera (a test), in shadow at
  second ten. The cut is real (`openTheFloor`); the cutting lies on the land as drawn.
  The road home is the path's own search (`findWay`). A visitor walks over the cuttings.
  The leg out of `peats` passes over its own look-point: it is slow.

- **The tide is one level for the whole sea** (`shared/tide.ts`): `RANGE` 1.2 under high
  water at second ten (`LOW_AT`), twice in `DAY`. Everything was placed against high
  water; the sea only falls from it. `RANGE` is what the boat's berth allows (a test).
- **The strand is the bottom lifted, in two typed bays** (`BAYS` in `shared/strand.ts`,
  asked by `ground.heightAt`): under high water only, so the shoreline never moved. Its
  breadth is a depth of the old bottom (`deep`); its lip is a hand over low water (`LIP`).
  The east bay stops short of the boat's swing (two tests, 0.1 to spare); the pier's head
  and the skerry keep their water. The boulders are still placed by the old bottom
  (`ground.bare`): a scatter's `accept` that reads the sea bed moves every stone after.
- **Wet sand** (`terrain/wet.ts`): drained by height over the sea (`DRAINS`), its sheen
  thin (`SAND_FILM`), its sheets long along `ALONG`, typed for this bay. Toward the sun
  it is as pale as the sea: what says sand in `hero` is the birds and the runnels.
- **The small boat grounds** (`takeTheGround` in `pier/tender.ts`) from about half ebb.
- **The waders keep to lines** (`shared/waders.ts`) down the strand; the sea's edge is
  asked of a smoothed, tilted copy of the land (`fallAlong`) so no bird leaps a runnel.
  They never fly. A visitor walks through them. `strand` (the view) is typed off the
  burn's mouth and south of the gulls' rounds: a low view's legs hop eleven units up.
- **The foreshore is three rules** (`shared/shore.ts`): weed on every `stone()` below high
  water; on the land's rock, in clumps on its sand, and a line cast up (`terrain/land.ts`);
  tangle under low water (`water/shader.ts`). The strand's wet (`terrain/wet.ts`) is laid
  over the rain's.
- What stands in the sea tells it for high water and for low (`wash.stand`). The pier is
  laid to low water (`TIDAL`). The views' heights and the tour's are still over high
  water. A visitor's floor is the tide's (`RigEnv.sea`). The far lands' shores, the
  seals, the gulls and the nets keep no tide.

- **The wood is typed in to fit `hero`** (`HEART`, `REACH` in `shared/wood.ts`): right of the
  house, clear of the cairn's hill. Which trees stand is a rule. Reshape the land or move the
  shelter and look at `hero`, `wood`, `shelter` and `east` (mostly wood now) again.
- **The infield is typed in to fit `hero`** (`FIELD`, `HEAD`, `FOLD` in `shared/infield.ts`).
  Tests keep its walls off the path, the house, every tree and every low camera. The walls
  are solid only to the eye: the walk goes through.
- **The afternoon's legs are as short as they go** (`skerry`'s turns 33 degrees a second of
  the 35 allowed). A stop after `ridge` takes time of its own, as `fall` and `peats` did:
  add it to `DAY`, nudge `TURNED` to keep `ridge`'s sunrise, and move `MORNING`'s second
  with `east`. One before `ridge` moves the morning: retune `NIGHT` and `TURNED`.
- Nothing knows a tree is there but the boulders: a visitor walks through a trunk. The
  crowns are lit as if half turned to the sky (`SKYWARD` in `wood/timber.ts`), a little
  bright under the moon, and throw no dappled shade.

- The land's slope is read from `world.grid`, coarser on the smaller tiers.
- `diff` and setup's reference build trust the local `origin/main`: fetch it first.
- The tour's flown legs keep five units over the ground but do not know what stands on it:
  a new view near a tall thing needs a look at the legs into and out of it. A leg between
  views that face opposite ways fails a test (35 degrees a second): give it time.
- Two views do not follow the path: `landing` and `climb` are typed in at its foot and 68
  units up it. Reshape the land or move `LANDING_BEARING` (`shared/path.ts`) and move them.
- The shelter's site (`shared/shelter.ts`) and its postcard are typed in; how it sits is read
  from the land. The lamp casts no shadow.
- **The room is the house's** (`features/hearth`; `ROOM_*` in `shared/shelter.ts`): one
  unlit mesh with the kiln's fire, its light worked out a corner (`Interior`). No shadow
  inside; the fire lights nothing past the door. The land is left out under the floor
  (`openTheFloor`). Rain and leaves fall through the roof; a visitor walks through the
  walls. `hearth` is typed in at the door (a test); its legs are slow.
- **The geese are typed in to fit `hero`** (`SKEINS` in `shared/geese.ts`): the first
  comes at the camera at second ten (a test). They never land and keep no hours.
- The boat's place is a rule (`boat/mooring.ts`): move `HEADING` or the landing and look
  again.
- **Her round is typed in to fit `hero` and the tour** (`ROUND`, `HOME_AT` in
  `boat/voyage.ts`): away some 105 seconds of the afternoon, weighing as the tour stands
  at `infield`, home at second 17.5. `hero` shows little water: only a pocket round her
  berth is in the frame, so at second ten she is half a length east of it, coming in, her
  stern under the picture's edge, and her wake and her sail's shadow lie outside it
  (`boat` and `mirror` show them). Tests hold her off the skerry, the pier, the bottom at
  low water and the tour's camera. Nobody is aboard, and nothing says so.
- **Her wake is drawn along where she was** (`wash.trail`, `water/wake.ts`): four places
  of the last nine seconds. It goes when she stops. No bow wave stands up; the swell is
  the anchor's. Her sail's shadow on the sea is its four corners carried down the light,
  no further than `SAIL_REACH`; the hull's is now in her own frame (it was not turned).
- **The sail draws by two numbers** (`set`, `swing` in `boat/sail.ts`): full and eased by
  how far the wind is off her bow. The yard is the sail's now and swings with it, less far
  (`TWIST`). Homeward she is on the tack that lays the cloth on the mast. At her anchor
  it is the flag it was. `infield` stands inshore of it; tests hold the leg in from `boat`.
- **The gulls that follow her** (`boat/followers.ts`) are drawn by the pier's own code, a
  mesh of their own: none while she lies at her anchor. They come from far to seaward
  and go back there; four keep low over her wake, the rest wheel over her masthead.
- **Cloth lets light through** (`letThrough` in `shared/lit.ts`): the sail and the washing,
  not the pennant or the nets. Tuned on `boat` at second ten.
- **The washing line is typed in to fit `hero`** (`GREEN` in `shared/washing.ts`), on the
  contour between the house and the field. The flock is told (`clutter`); a visitor is not.
- **The pier is typed in to fit `hero`** (`JETTY`, `NETS`, `RACK`, `TENDER` in
  `shared/pier.ts`), short of the boat's swing; the boat moved for it (`ASIDE`). Tests
  hold it off the tour and every camera. A visitor walks through it.
- The nets are opaque folds, moved on the CPU. The gulls keep off every camera (a test).
- A phone's gate, stooks, sheep's heads and small boat throw no shadow; its sea gives back
  no boulder, pennant, smoke or waymark.
- **The light's tower is the pier's** (`pier/tower.ts`, `pier/plan.ts`): its stones are in
  the pier's mesh, its lantern in the gear. The lamp is a second point light
  (`pier/beacon.ts`), out by day; every lit material pays for it. Its road on the water
  is a column with dashes, not a reflection. The lamps' hours are `shared/lamps.ts`.
- **The aurora is drawn round the camera like the stars** (`features/aurora`): a curtain
  in the north, on the darkest of the night (`DARK`). It lights nothing.
- The clouds' shadow and the sun's shadow map do not know each other. The clouds' is laid
  as if the light never stood under 24 degrees (`REACH`).
- `HEAD_START` in `shared/wind.ts` was picked by looking at second ten of this layout of
  clouds: the low sun stands clear in `hero`. Change the clouds, the wind or the sun's place
  at second ten and pick it again, and the first shower's `OPENING` with it.

- **The day is typed in to fit the tour.** `DAY` in `shared/daylight.ts` is the loop's length
  (388 s; the tide is half of it). `NIGHT` and `TURNED` (the slow part's seconds, and how far the sky turns in
  them) hold the stops from `landing` to `ridge` at their hours, and `TEN` holds second ten's
  sun; `EDGE`, `SLOW`, `NOON` and `OPENING` follow. `ridge` is half a degree after sunrise.
- Every thumbnail is taken at second ten: the gallery never shows the night. A second
  picture of an iteration is a framework day.
- At the handover (sun seven degrees down) nothing casts a shadow for a few seconds.
- The haze on the island is the horizon's one colour; only the sea and the land beyond fade
  into the glow on the sun's side (`features/beyond`; for all: `shown` in `shared/lit.ts`).

- **The land beyond is typed in to fit `hero`** (`REACHES` in `shared/beyond.ts`). The
  headland's shoulder stops just short of the sun at second ten: a test holds it. Move the
  sun's place then (`OPENING`, `NORTH`) or `hero`, and retune it by printing the skyline
  from `hero` bearing by bearing, as the test does.

- **The mirror draws the world twice** (`water/mirror.ts`), at half the picture's size (a
  third on a phone). What is many and small is kept out (`keepOutOfMirror`), more on a
  phone. It draws even when little water is on screen.
- `main.ts` reaches into three's backend to keep instance matrices out of uniform arrays:
  look at it again when three is bumped.
- The sea is a flat plane: the swell tilts its light and the reflection, not the surface.
  The land beyond has no surf.
- What stands in the sea is told at build (`world.wash.stand`): `water` stays last in
  `index.ts` to hear it. The boat is three uniforms a step; the small boat is not told.

- **The hefts are typed in to fit `hero`** (`HEFTS` in `shared/flock.ts`). Which ground a
  sheep stands on is a rule; a test walks every round against it. Boulders are known only
  once `rocks` has built (`world.clutter`): the test's flock does not know them.
- The flock lies down where it stood at sunset. The sheep do not walk their trods.

- **The skerry is typed in to fit `hero`** (`REEF` in `shared/skerry.ts`): bottom right, in
  the one patch of water `shelter`, `wood`, `infield`, `boat` and their legs leave free
  (a test). Its rocks are not land: a visitor walks through them.

- **The heather is a rule, not a map** (`shared/moor.ts`): above a fifth of the relief, off
  slopes over 0.3, in noise patches. The land's colour and the bushes read it.
- **The high cloud lies on the dome** (`shared/cirrus.ts`): it never parallaxes, casts no
  shadow, and the low clouds' shadow map does not know it. `COVER` and `OPACITY` were tuned
  on `hero` at second ten; the night thins it (`NIGHT_THINS` in `sky.ts`).

- **The starlings are typed in to fit `hero`** (`OVER`, `LIE`, `ROOST_AT` in
  `shared/starlings.ts`): broadside to it at second ten (a test). Its round is its own
  (`LAP`); its times are the sun's height.

- **Every surface has a texture** (`shared/surface.ts`): noise worked out a fragment, no
  image. `finish(surface)` on a lit material gives it colour and relief. Still things read
  `inWorld`, moving ones `inItself`. The land decides sand, turf, heather and rock a fragment
  from `aLand` (`terrain/land.ts`). Each kind of finish is a program (34 of 40): make a new
  material like an old one and it costs none (the peats did).
- **Displacement is only the crags**: the land's vertices are pushed where it is rock
  (`aLand.w`), never where anything stands, nor near the burn.
- Not textured: sea, clouds, smoke, barley, tufts, pennant, starlings, the lamp.
- **The burn's course is the land's** (`shared/burn.ts`): it falls from `SPRING` (typed in to
  fit `hero`) and turns aside from the path and the landing's slip (`SHY`, `NEAR`). Its
  water lies on the land, which is not cut for it. The pool is a slow reach, not level.
- **The mill is typed in to fit `hero`** (`ABOVE_POOL`, `MILL_RACE` in `shared/mill.ts`):
  astride the burn on the one gentle shelf. The wheel turns at one pace; the door is shut
  and nothing is inside. Tests hold its site, the way to its door and the tour off it.
- **The harvest is a rule** (`CARRIED`, `STANDING` in `infield/rigs.ts`): of a plot of barley
  the first two rigs are stubble, the last stands, the rest are in stooks.
- **The yard is typed in to fit `hero`** (`KILN`, `STACKS` in `shared/yard.ts`): four
  stacks before the door, no room for a fifth. Tests hold it off everything else.
- **The back end of the year is three rules.** The turn (`TURNED` in `wood/birch.ts`), the
  bracken (`shared/bracken.ts`, sharing `aLand.z` with the heather) and the litter
  (`wood.litterAt`). The falling leaves (`wood/fall.ts`) are 720 matrices set on the CPU.
- **The grass is not planted** (`features/grass`): the same blades are gathered ahead of the
  camera (`PATCH`). Where it grows is one picture (`sward.ts`): move a wall or the path
  and it follows. Blades cast no shadow. Tufts are still planted.
- **The wet is one number for the whole island** (`shared/weather.ts`): a shower over any
  of it wets all of it, and it dries in some four minutes (`DRY`). `PASSED` in
  `clouds/showers.ts` is typed in to fit `hero` (a test): it crossed the island just before
  second ten. Nothing under a roof keeps dry. A wet face gives back the dome's colours
  (`skyGivenBack` in `lit.ts`), never a cloud or the land. Puddles and the strand's
  sheets are a noise's hollows, not the land's.
- **The run-off faces `hero`** (`TOWARD` in `shared/runoff.ts`): rills on steep high
  faces looking at its camera, in the burn's material, out of the mirror.
- **The showers are clouds** (`clouds/showers.ts`, `rain.ts`): five from a stream of
  their own, the first typed to stand left of the sun in `hero` at second ten (`OPENING`,
  a test), and three more typed. Rain is opaque streaks, and falls through roofs.
- Triangles: desktop 77.7%, mobile 78.7%; a phone's draws 86 of 100. The sea gives the
  clouds back from a 20-facet copy (`showOnlyInMirror`) on all but the largest tier. The
  next room on desktop: the land, drawn three times. What is
  only lit at night (the aurora, the lamps' panes, the stars) is not drawn by day. Crowns
  are 36 facets on desktop (20 on a phone), drawn three times; walls' stones 20 on every
  tier. On a phone no building's stones throw a shadow (the dark block inside does), nor
  the dykes' cope, and none is in the mirror.

## Ideas

Parts for a chapter, never a day by themselves.

- A second colour of dawn: morning and evening are the same sky, by the sun's height alone.
- Whitecaps far out under a gust. Terns over the stacks. Fronds of tangle that sway.
- The last rig cut, a sack at the mill's door, a scythe on the dyke, a kailyard.
- Parallax in the land's relief; ripples where a seal dives.
- The sail lowered at dusk. A wake for the small boat, and for a seal.
