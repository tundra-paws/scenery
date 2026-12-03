# Roadmap

The curator's own rolling plan. Each run removes what it did, adds what it learned, and keeps
this short: a plan nobody can read in a minute is not a plan.

## Next

Each item is one day: a whole chapter, built complete (both tiers, a postcard, the tour)
and plain in `hero`, which has little room left: its water is a strip along the bottom,
the boat across half of it at second ten.

1. **The noost.** An older boat hauled up over the tide in a hollow its own shape, by the
   pier's root (left foreground in `hero`), a bothy for the gear beside it; with it the
   catch in the small boat, and the rack filling by the hour.
2. **The sea's birds, flying.** Scarfs in a string low over the water to the skerry and
   back (clear of the boat's round), eiders that dive, terns over the stacks.

Leftovers, for a day that has room. The night's: the window's light on the grass, a
meteor, the aurora's light on the far snow. The sky's: a pillar over a setting sun
(tried: it did not read behind the far land), a view of the bow's own, a moonbow. The
moss's: a lit side for the banks, water standing in the floors, a peat in the creel. The
strand's: worm casts and shells, waders that rise and wheel, sand that reads as sand
in `hero` (dulling `SAND_FILM` and `STAINED` did nothing: it is the haze toward the
sun). The boat's: a wake that outlasts her way. The insides': a stair that is climbed, a
lamp lit at dusk and not all day, a shoe that shakes, rain kept off the floors.

## Known problems

- **The ring is the sky's** (`shared/halo.ts`): one function of the angle from the sun,
  or the moon. Tuned on `hero` at second ten (a test). It lights nothing.
- **The bow is drawn round the camera** (`features/bow`, `shared/bow.ts`), in the rain
  of two typed showers (`ASTERN`, `MORNING` in `clouds/showers.ts`): a foot of it in
  `seaward` and `ridge` at second ten, all of it over the cairn from `east` and
  `skerry` at `--t 239` (tests). `MOST_SHOWERS` is 8.

- **The moss is typed in to fit `hero`** (`BANKS`, `ROAD`, `BY_KILN` in `shared/peats.ts`):
  three banks on the shoulder, every face looking at its camera (a test), in shadow at
  second ten. The cut is real (`openTheFloor`). The road home is the path's own search
  (`findWay`). The leg out of `peats` passes over its own look-point: it is slow.

- **The tide is one level for the whole sea** (`shared/tide.ts`): `RANGE` 1.2 under high
  water at second ten (`LOW_AT`), twice in `DAY`. Everything was placed against high
  water; the sea only falls from it. `RANGE` is what the boat's berth allows (a test).
- **The strand is the bottom lifted, in two typed bays** (`BAYS` in `shared/strand.ts`,
  asked by `ground.heightAt`): under high water only, so the shoreline never moved. The
  east bay stops short of the boat's swing (two tests, 0.1 to spare). The boulders are
  still placed by the old bottom (`ground.bare`).
- **Wet sand** (`terrain/wet.ts`): drained by height over the sea (`DRAINS`), typed for
  this bay. Toward the sun it is as pale as the sea: what says sand in `hero` is the
  birds and the runnels.
- **The yair is typed in** (`SITE`, `FENCE` in `shared/yair.ts`) across the burn's mouth;
  its arms end where the beach meets its crest, which is found. Small in `hero` (lower
  left): that shore lies edge-on to it. Its stones and stakes are in the pier's meshes,
  its birds in the pier's gulls' (`Guests`); a phone's net is still. The pool is a rule
  in the land's shader (`heldByTheYair`). The heron keeps one line (`wade`); the gulls'
  rounds are typed over the pool (`yair-gulls.ts`), off every camera (a test).
- **The waders keep to lines** (`shared/waders.ts`) down the strand, the sea's edge asked
  of a smoothed, tilted copy of the land (`fallAlong`). They never fly. No line crosses
  the yair (`OFF_WALL`); their stream (`waders:c`) was picked by the tests. `strand` and
  `yair` are typed south and west of the gulls' rounds off the pier.
- **The foreshore is three rules** (`shared/shore.ts`): weed on every `stone()` below high
  water; on the land's rock, in clumps on its sand, and a line cast up (`terrain/land.ts`);
  tangle under low water (`water/shader.ts`).
- What stands in the sea tells it for high water and for low (`wash.stand`). The views'
  heights and the tour's are over high water; a visitor's floor is the tide's
  (`RigEnv.sea`). The far shores, the seals, the gulls and the nets keep no tide.

- **The wood is typed in to fit `hero`** (`HEART`, `REACH` in `shared/wood.ts`): right of the
  house, clear of the cairn's hill. Which trees stand is a rule.
- **The infield is typed in to fit `hero`** (`FIELD`, `HEAD`, `FOLD` in `shared/infield.ts`).
  Tests keep its walls off the path, the house, every tree and every low camera.
- **What is solid is a list** (`world/solids.ts`, `shared/solid.ts`): the house, the mill,
  the tower, the dykes, the kiln, the stacks, the cairn and the trunks hold a walker (not
  one who flies over them); the two floors and the pier's deck are stood on. Not solid:
  boulders, the pier's sides, the yair, the skerry, stumps. The stair is not climbed.
- **The afternoon's legs are as short as they go** (`skerry`'s turns 33 degrees a second of
  the 35 allowed). A stop after `ridge` takes time of its own: add it to `DAY` and run
  the tests (`grist`'s 19.5 s wanted `TURNED` a tenth of a degree on, to keep sunrise's
  second and the starlings off the brae). One before `ridge` moves the morning.
- Nothing knows a tree is there but the boulders. The crowns are lit as if half turned
  to the sky (`SKYWARD` in `wood/timber.ts`), and throw no dappled shade.

- `diff` and setup's reference build trust the local `origin/main`: fetch it first.
- The tour's flown legs keep five units over the ground but do not know what stands on it:
  look at the legs into and out of a new view. A leg that turns too fast fails a test
  (35 degrees a second): give it time.
- Two views do not follow the path: `landing` and `climb` are typed in at its foot and 68
  units up it. Reshape the land or move `LANDING_BEARING` (`shared/path.ts`) and move them.
- The shelter's site (`shared/shelter.ts`) and its postcard are typed in; how it sits is read
  from the land. The lamp casts no shadow.
- **The room is the house's** (`features/hearth`; `ROOM_*` in `shared/shelter.ts`): one
  unlit mesh for every inside, its light worked out a corner (`Interior`). No shadow
  inside; no fire lights anything past its door. The land is left out under the house's
  floor (`openTheFloor`). Rain and leaves fall through roofs. `hearth`'s legs are slow.
- **The geese are typed in to fit `hero`** (`SKEINS` in `shared/geese.ts`): the first
  comes at the camera at second ten (a test). They never land and keep no hours.
- **Her round is typed in to fit `hero` and the tour** (`ROUND`, `HOME_AT` in
  `boat/voyage.ts`): away 105 seconds of the afternoon, home at second 17.5, in the one
  pocket of water `hero` shows. Tests hold her off the skerry, the pier, the bottom and
  the tour's camera. Her wake is the last nine seconds of her way (`wash.trail`); her
  gulls (`boat/followers.ts`) are a mesh of their own, none at anchor.
- **Cloth lets light through** (`letThrough` in `shared/lit.ts`): the sail and the washing,
  not the pennant or the nets. Tuned on `boat` at second ten.
- **The washing line is typed in to fit `hero`** (`GREEN` in `shared/washing.ts`), on the
  contour between the house and the field. The flock is told (`clutter`); a visitor is not.
- **The pier is typed in to fit `hero`** (`JETTY`, `NETS`, `RACK`, `TENDER` in
  `shared/pier.ts`), short of the boat's swing; the boat moved for it (`ASIDE`). Tests
  hold it off the tour and every camera.
- The beach nets are opaque folds, moved on the CPU.
- A phone's gate, stooks, sheep's heads and small boat throw no shadow; its sea gives back
  no boulder, pennant, smoke or waymark.
- **The light's tower is the pier's** (`pier/tower.ts`): its stones are in the pier's
  mesh, its lantern in the gear; eleven courses now. Its stair, and a lantern on a hook
  that burns all day, are in the hearth's mesh (`hearth/tower.ts`). The lamp is a second
  point light (`pier/beacon.ts`), out by day; every lit material pays for it. Its road
  on the water is a column with dashes. The lamps' hours are `shared/lamps.ts`.
- **The aurora is drawn round the camera like the stars** (`features/aurora`): a curtain
  in the north, on the darkest of the night (`DARK`). It lights nothing.
- The clouds' shadow and the sun's shadow map do not know each other. The clouds' is laid
  as if the light never stood under 24 degrees (`REACH`).
- `HEAD_START` in `shared/wind.ts` was picked by looking at second ten: the low sun stands
  clear of the clouds in `hero`. Change the clouds, the wind or the sun's place then and
  pick it again, and the first shower's `OPENING` with it.

- **The day is typed in to fit the tour.** `DAY` in `shared/daylight.ts` is the loop's length
  (418 s; the tide is half of it). `NIGHT` and `TURNED` (the slow part's seconds and its
  turn) hold the stops from `landing` to `ridge` at their hours, and `TEN` holds second ten's
  sun; `EDGE`, `SLOW`, `NOON` and `OPENING` follow. `ridge` is half a degree after sunrise.
- Every thumbnail is taken at second ten: the gallery never shows the night. A second
  picture of an iteration is a framework day.
- At the handover (sun seven degrees down) nothing casts a shadow for a few seconds.
- The haze on the island is the horizon's one colour; only the sea and the land beyond fade
  into the glow on the sun's side (`features/beyond`; for all: `shown` in `shared/lit.ts`).

- **The land beyond is typed in to fit `hero`** (`REACHES` in `shared/beyond.ts`). The
  headland's shoulder stops just short of the sun at second ten (a test): move the sun's
  place then, or `hero`, and retune it by printing the skyline as the test does.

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
  (a test). Its rocks are not land. The scarfs stand where `roosts` finds room on it,
  every wing out at second ten (a test); they and the eiders (`shared/seabirds.ts`) are
  drawn with the pier's gulls. The raft is typed (`RAFT`) inshore of the boat's way home:
  in `hero` she and a rock hide it at second ten.

- **The heather is a rule, not a map** (`shared/moor.ts`): above a fifth of the relief, off
  slopes over 0.3, in noise patches. The land's colour and the bushes read it.
- **The high cloud lies on the dome** (`shared/cirrus.ts`): it never parallaxes, casts no
  shadow, and the low clouds' shadow map does not know it. `COVER` and `OPACITY` were tuned
  on `hero` at second ten; the night thins it (`NIGHT_THINS` in `sky.ts`).

- **The starlings are typed in to fit `hero`** (`OVER`, `LIE`, `ROOST_AT` in
  `shared/starlings.ts`): broadside to it at second ten (a test). Its round is its own
  (`LAP`); its times are the sun's height.

- **Every surface has a texture** (`shared/surface.ts`): noise worked out a fragment, no
  image. Still things read `inWorld`, moving ones `inItself`. The land decides sand, turf,
  heather and rock from `aLand` (`terrain/land.ts`). Each kind of finish is a program
  (34 of 40): a material made like an old one costs none (the yair's did not).
- **Displacement is only the crags**: the land's vertices are pushed where it is rock
  (`aLand.w`), never where anything stands, nor near the burn.
- Not textured: sea, clouds, smoke, barley, tufts, pennant, starlings, the lamp.
- **The burn's course is the land's** (`shared/burn.ts`): it falls from `SPRING` (typed in to
  fit `hero`) and turns aside from the path and the landing's slip (`SHY`, `NEAR`). Its
  water lies on the land, which is not cut for it. The pool is a slow reach, not level.
- **The mill is typed in to fit `hero`** (`ABOVE_POOL`, `MILL_RACE` in `shared/mill.ts`):
  astride the burn on the one gentle shelf. The wheel and the stone over it turn at one
  pace (`aSpin`, in the insides' material). Its room is in the hearth's mesh
  (`hearth/mill.ts`); the lamp burns all day, and the slit (`WINDOW`) is typed so `hero`
  sees the lamp through it (a test). `grist` stands at its door, between `yard` and
  `mill`: the brae there is steep and the view low, and at that second the tour's sway
  carries it downhill: a stop added before it moves that (`tour.test.ts` will say).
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
  `clouds/showers.ts` is typed in to fit `hero` (a test). Nothing under a roof keeps dry.
  A wet face gives back the dome's colours (`skyGivenBack` in `lit.ts`), never a cloud
  or the land. Puddles and the strand's sheets are a noise's hollows, not the land's.
- **The run-off faces `hero`** (`TOWARD` in `shared/runoff.ts`): rills on steep high
  faces looking at its camera, in the burn's material, out of the mirror.
- **The showers are clouds** (`clouds/showers.ts`, `rain.ts`): five from a stream of
  their own, the first typed to stand left of the sun in `hero` at second ten (`OPENING`,
  a test), and three more typed. Rain is opaque streaks, and falls through roofs.
- Triangles: desktop 79.5%, mobile 79.3%; draws 125 of 160 and 86 of 100: nothing
  left to merge cheaply on a phone, so a day's cost there must be paid for (the insides
  are one mesh, the sea's birds the gulls'). Programs 34 of 40. The sea gives the
  clouds back from a 20-facet copy (`showOnlyInMirror`); the next room on desktop is the
  land, drawn three times. What is lit only at night is not drawn by day. On a phone no
  building's stones or dyke's cope throw a shadow, and none is in the mirror.

## Ideas

Parts for a chapter, never a day by themselves.

- A second colour of dawn: morning and evening are the same sky, by the sun's height.
- Whitecaps far out under a gust. Fronds of tangle that sway.
- The last rig cut, a scythe on the dyke, a kailyard. Ripples where a seal dives.
