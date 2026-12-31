# Roadmap

The curator's rolling plan: each run removes what it did, adds what it learned, keeps it short.

## Next

Each item is one day: a whole chapter, complete, plain in `hero`. The owner asks for
photorealism, and detail on what is there before new things: materials first.

1. **What `hero` cannot hold** (a framework day: a second picture, of the night). The
   sea and the strand are a strip along `hero`'s foot: a day of sea or shore work
   shows in `strand`, `island`, `haar`, `skerry`, hardly in the thumbnail.
2. **The light comes down**: pools of light on the sea; the haar and the smoke
   lit where one crosses.
3. **Room**: triangles a pass in `hero`: land 31k, living rock 27k, wood 25k (three
   passes); boulders and grounded ice 22k, far land 16k, rain 10k, shore birds, pier gear 9k (two).

Leftovers: the shafts' and the pillar's glare (`island`); surf at the far land's foot;
clinker on the noost's boat and the wreck; the ice foot's face; the showers snowing;
sheep, seals, starlings made real; waders that rise; eiders that dive; more tracks
(fold, spring, boat), a sledge down the peat road.

## Known problems

- **A wall is blocks, drawn as flags** (`BLOCK`; `shared/coursing.ts`): courses and
  perpends a pixel, in the block's own space. It is
  `stone(seen, { dressed })`, by uniforms: one program;
  straw and peat borrow it (`rock: false`). Outlines are still blocks.

- **The lights are the clock's** (`shared/lanterns.ts`): lit from `DAY - 24`, one every
  0.85 s, out from second 214, each by a rule (`room`). A lantern is ice round a flame
  (`lanterns/ice.ts`), unlit, in every small light's program (`shared/lamp-glass.ts`);
  its shadow a lump in the waymarks' mesh; its glow a quad of the pillars'. Its light:
  a picture on the land, stone, turf and timber (`lamplight.ts`), none on deck or sea.
  A pool is `POOL` 3.6 round its foot: trodden snow between them.
- **The ways are trodden** (`terrain/trodden.ts`): every way in the path's picture
  (`wear.ts`, red) is packed snow sunk between banks (`Lain.raised`), printed near the
  eye, worn to mud in its middle. The banks are by half-widths: a narrow way has small
  ones. Tracks (`shared/tracks.ts`) are typed in to fit `hero` and are drawn as narrow
  ways, so they wear like ways. A track is barely a texel wide on a phone.

- **The dust and the frost are the hour's** (`shared/frost.ts`): dust under a 17 degree
  sun (`dustFor`), its pillar `pillarLight`; frost on faces turned from the sun, all from
  dusk, off lit ones 40 s after sunrise; blind to cast shadow.

- **The snow is one line for the whole island** (`shared/snow.ts`): `SNOW_FOOT` on a
  whole fall; the sun thaws it (`SUN`, `MELTS`) up to `SNOW_LINE`. A shower lays it.
  Lit things take it by height and facet (`lies`), the land by slope, off the path and
  the tide's mark. No aspect. The far land's line is times `FAR_RISE`. Under a whole
  fall half the tufts and blades are not drawn (`BURIED`).
- **The pack is the material's** (`shared/snowpack.ts`): relief and crystals in the
  world's space; rounded to the land's normals, pillowed elsewhere; `dusted` on blades
  and the far land. The bounce is the fill's ground colour, a step late. Bracken holds 0.3.
- **The drifts are the land's own triangles** (`shared/drifts.ts`): ribbons by every
  wall in `solids.walls`, let down as `snow.drifted` goes, high ground (`DRIFT_HIGH`)
  to stay white. None by stones or stacks. The lee is north: `hero` sees the windward.
- **The sea smoke is round the eye** (`features/sea-smoke`): three lattices of strips
  (`LAYERS`), by the frost (`smokingAt`), over water by its own copy of the land's
  height. Not mirrored.
- **The pack is a rule** (`shared/floes.ts`), by depth at high water and a noise,
  drifting, never thawing: three fields of cells a fragment (big plates, small ones in
  their slush, leads on `FRACTURE` borders). Wet ice shines (`water/ice.ts`).
- **The grounded ice is boulders** (`rocks/floes.ts`): from `iceFrom` on, `stone`
  draws the rocks' mesh as ice. Heaped at high water; not solid; not in the wash.
- **The pack smothers the spray** (`Site.packed`, `PACK_*` in `shared/spray.ts`).
- **The glaze is the frost's** (`FrostNodes.glaze`): all that is rimed, by height over
  high water (`GLAZE`); the stack and door typed (`HEAVED`). The land's is its ice
  foot (`FOOT`). Boats and pier gear kept clear (`rimes(…, false)`, one program).
- **The bow is round the camera** (`features/bow`).

- **The moss is typed in to fit `hero`** (`BANKS`, `ROAD`, `BY_KILN` in `shared/peats.ts`):
  three banks, every face to its camera (a test). The cut is real (`openTheFloor`).

- **The tide is one level for the whole sea** (`shared/tide.ts`): `RANGE` 1.2 under high
  water at second ten (`LOW_AT`), twice in `DAY`: the sea only falls from high water.
  The boat's berth allows no more (a test).
- **The strand is the bottom lifted, in two typed bays** (`BAYS` in `shared/strand.ts`,
  asked by `ground.heightAt`): under high water only. The east bay stops short of the
  boat's swing (two tests, 0.1 to spare). The boulders keep the old bottom (`ground.bare`).
- **Wet sand** (`terrain/wet.ts`): drained by height (`DRAINS`), typed for this bay.
- **The yair is typed in** (`SITE`, `FENCE` in `shared/yair.ts`); in the pier's meshes and
  gulls (`Guests`). The pool is a rule in the land's shader (`heldByTheYair`).
- **Waders keep to lines** (`shared/waders.ts`), never fly.
- **The foreshore is three rules** (`shared/shore.ts`): weed on stones and rock below high
  water, a cast-up line (`terrain/land.ts`), tangle under low water (`water/shader.ts`).
- What stands in the sea tells it for high water and for low (`wash.stand`). The views'
  heights and the tour's are over high water; a visitor's floor is the tide's
  (`RigEnv.sea`). The far shores, the seals, the gulls and the nets keep no tide.

- **The wood is typed in to fit `hero`** (`HEART`, `REACH` in `shared/wood.ts`). A birch
  is boughs and sprays (`wood/birch.ts`); a spray is a card (`shared/foliage.ts`): twigs
  and leaves a pixel from `card`, cut by `maskNode`, lit as its crown, some sun kept in
  shade (`LET_BY`). Leaves four times life size, a pixel at least (`SWELL`).
- **The infield is typed in to fit `hero`** (`FIELD`, `HEAD`, `FOLD` in `shared/infield.ts`).
  Tests keep its walls off the path, the house, the trees and the cameras.
- **What is solid is a list** (`world/solids.ts`): buildings, dykes, stacks, cairn,
  trunks; floors and the deck are stood on. Not boulders, ice, pier sides, yair, skerry.
- **The afternoon's legs are as short as they go** (33 degrees a second of 35). A stop
  after `ridge` adds to `DAY`; one before moves the morning. Keep look-points near.

- `landing` and `climb` are typed in at the path's foot and 68 units up it: move them with
  `LANDING_BEARING` (`shared/path.ts`).
- The shelter's site (`shared/shelter.ts`) and postcard are typed in. Its lamp casts no shadow.
- **The room is the house's** (`features/hearth`, `ROOM_*`): one unlit mesh for every
  inside (`Interior`). No shadow inside; no fire lights past its door.
- **The ring is typed in to fit `hero`** (`RING`, `WAYS_IN` in `shared/ring.ts`): east of
  the cairn, three ways in; the avenue five pairs along the path. Solid; the cairn's
  program. Tests keep it off the path, the banks, the burn, every postcard and the tour.
- **The tour's sway is the clock's** (`rig/tour.ts`): a stop before `grist` puts it in the brae unless it adds ~6.5 s or 18-27 s.
- **Her round is typed in to fit `hero` and the tour** (`ROUND`, `HOME_AT` in
  `boat/voyage.ts`): away 105 seconds, home at second 17.5; tests hold her off what is
  in the bay. Her wake is the last nine seconds of her way (`wash.trail`).
- **Cloth, wings and leaves let light through** (`letThrough`): sail,
  washing, a wing, a crown; not the pennant or the nets.
- **A bird is lumps in feathers** (`lump.ts`, `plumage.ts`), one program: a wing
  a lump unfolded before its instance (`aMould`, a step), `Marks` a lump. None casts
  a shadow, geese take one (each a program); geese and starlings not mirrored.
- **Cloth is one program** (`shared/canvas.ts`): sail, washing, fish; smooth, normals a
  step. Only the sail has a `uv` in the pattern (`plainCloth`). The nets are cut out by
  an ordered threshold (`pier/nets.ts`). Clinker (`boat/clinker.ts`) is the timber
  program's, from `hull.ts`'s lines in the hull's frame: `planking(1)` on the boats only.
- **The böd and the noost are typed in to fit `hero`** (`BOD_SITE`, `NOOST` in
  `shared/noost.ts`), left of the tower. The böd's door stays shut. The noost is the land
  left out (`openTheFloor`); the old boat is the hull at 0.72. All in the pier's meshes.
- **Typed in**: the kelp (`KILNS`; its smoke up the brae, tests), the washing (`GREEN`).
- **The pier is typed in to fit `hero`** (`JETTY`, `NETS`, `RACK`, `TENDER` in
  `shared/pier.ts`), short of the boat's swing; the boat moved for it (`ASIDE`; tests).
- **The catch is typed in** (`FLAKES`): the pier's timber, stones, gulls; fish in the sail's program.
- **The haar is typed in** (`BANKS` in `shared/haar.ts`): six banks, `sound` across the
  headland's foot in `hero` (a test); `haarAt` the sun's height, `mistAt` the night's.
- **Clouds and smoke are cards** (`clouds/material.ts`, `shared/smoke.ts`): a quad a
  puff, square to the camera, outline, round and curds per pixel, alpha-tested. Cloud
  cards have no depth; smoke writes a heap's. Heads (`crown.ts`) lay no shadow. Float
  noise only: three's vector noise makes the sea's build a second program.
- `HEAD_START` (`shared/wind.ts`) keeps the low sun clear of cloud in `hero` at second ten:
  change the clouds, wind or sun and pick it again, and `OPENING` with it.

- **The day is typed in to fit the tour.** `DAY` in `shared/daylight.ts` is the loop's length
  (494 s; the tide is half of it). `NIGHT` and `TURNED` hold the stops from `landing` to `ridge` at their hours, and `TEN` holds
  second ten's sun; the rest follow. `ridge` is half a degree after sunrise.
- **The camera is every material's** (`shared/output.ts`), no pass: metered by the hour's
  light (`METER`), rolled off (sky) or ACES (lit), printed (`graded`: an S with a toe,
  casts, a vignette). Additive layers are printed one by one: their sum still clips. The
  haze is the dome's along each sight line (`airAlong`).

- **The land beyond is typed in to fit `hero`** (`REACHES` in `shared/beyond.ts`): the
  sun over the headland's notch at second ten (a test), clearing its peak by under a
  degree at second six (no test); retune by printing the skyline as the test does.
  Gullies are in the height (`GULLY`) and per pixel (`beyond/range.ts`), toward the
  island's middle: a range facing elsewhere wants its own fall line. No frost there.

- **The mirror draws the world twice** (`water/mirror.ts`), at half size (a third on a
  phone); what is many and small is kept out (`keepOutOfMirror`).
- **The sea is a sheet under the camera** (`water/sheet.ts`), lifted near it, held up
  `LIFT` over the shelf for the wash; the shader follows the sight line down once.
  The swell (`swell.ts`) is 0.21 at most, `TILT` shows it; the boat takes 0.38 (a
  test). Breakers are straight crests (`breakers.ts`), not bent to the shore.
- **The spray is the footings'** (`shared/spray.ts`): a burst a crest, heavier as a
  rock is wider (`heftOf`): the stack's column stands at second ten in `hero` by the
  hash's luck on the swell's phase. The door's surge is `shared/surge.ts`. All in the
  smoke's puffs and material; the skerry's postcard looks into it.
- **The wreck is typed in to fit `hero`** (`WRECK` in `shared/wreck.ts`): broadside to
  it in the pier's lee; tests hold her off the pier, the small boat and every camera.
  In the pier's gear mesh. Not solid. Scarfs on her heads (`aboard`).
- What stands in the sea is told at build (`world.wash.stand`): `water` stays last in
  `index.ts` to hear it. The boat is three uniforms a step; the small boat is not told.

- **The hefts are typed in to fit `hero`** (`HEFTS` in `shared/flock.ts`). Which ground a
  sheep stands on is a rule (a test). Boulders are known once `rocks` has built.

- **The skerry is typed in to fit `hero`** (`REEF` in `shared/skerry.ts`): bottom right,
  in the one free patch of water (a test). Every rock is one slab of flags
  (`createReefStone`). Not land. Scarfs stand where `roosts` finds room.
- **The gannets are typed in to fit `hero`** (`WHEEL`, `SHOAL` in `shared/gannets.ts`):
  round over the berth; every dive slants into one shoal off the pier's head, none
  while she goes out (`QUIET`). The scarfs' string (`scarf-string.ts`) keeps
  south of every camera.

- **Low growth is cards** (`shared/clump.ts`, `plume.ts`): a triangle a fan, drawn a
  pixel by `HABIT`; one program, no shadow. Beds break the land's snow (`UNLADEN`).
- **The high cloud lies on the dome** (`shared/cirrus.ts`): no parallax, no shadow.
  The shafts ask its fields (`fieldToward`): change both.

- **Typed in**: the geese (`SKEINS`), the starlings (`OVER`, `LIE`, `ROOST_AT`; a test).
- `main.ts` reaches into three's backend: look again on a bump.

- **Every surface has a texture** (`shared/surface.ts`): noise a fragment, no image; still
  things `inWorld`, moving ones `inItself`. Each finish is a program: copy an old one.
- **The crags are typed** (`SITES`, `shared/crags.ts`): in the stack's mesh, mirrored;
  `standsAt` is what keeps off. The land's steep vertices are pushed too (`aLand.w`).
- **The burn's course is the land's** (`shared/burn.ts`): it falls from `SPRING` (typed in to
  fit `hero`) and turns aside from the path and the landing's slip (`SHY`, `NEAR`). Its
  water lies on the land, which is not cut for it. The pool is a slow reach, not level.
- **The mill is typed in to fit `hero`** (`ABOVE_POOL`, `MILL_RACE` in `shared/mill.ts`),
  astride the burn. Its room is the hearth's mesh; the slit (`WINDOW`) shows `hero`
  its lamp (a test).
- **The yard is typed in** (`KILN`, `STACKS` in `shared/yard.ts`; tests).
- **The back end of the year is three rules.** The turn (`TURNED` in `wood/birch.ts`), the
  bracken (`shared/bracken.ts`, sharing `aLand.z` with the heather) and the litter
  (`wood.litterAt`). The falling leaves (`wood/fall.ts`) are 720 matrices a step.
- **The grass is not planted** (`features/grass`): the same blades are gathered ahead of the
  camera (`PATCH`). Where it grows is one picture (`sward.ts`): move a wall or the path
  and it follows. Blades cast no shadow. Tufts are still planted.
- **The wet is one number for the whole island** (`shared/weather.ts`): dry in some
  four minutes (`DRY`). `PASSED` in `clouds/showers.ts` is typed in to fit `hero`
  (a test). Nothing under a roof keeps dry.
- **The run-off faces `hero`** (`TOWARD` in `shared/runoff.ts`): rills on steep high
  faces looking at its camera, in the burn's material, out of the mirror.
- **The showers are clouds** (`clouds/showers.ts`, `rain.ts`): five from a stream of
  their own, the first typed to stand left of the sun in `hero` at second ten (`OPENING`,
  a test), and three more typed. Rain is opaque streaks, and falls through roofs.
- **The squall is typed in to fit `hero`** (`SQUALL` in `clouds/squall.ts`): right of
  the cairn at second ten, dark by `aHeft`. Not the weather's (`MOST_SHOWERS` is full):
  off the island all day (a test); over it, dry, at second 886.
- **The shafts are a far thing drawn near** (`shared/shafts.ts`): rays read round the sun
  each frame from the clouds' shadow and the high cloud's fields; only the land's shadow
  (`createCeiling`) is the world's. Sixteen shells, eight on a phone; not mirrored.
- **The stack is typed in to fit `hero`** (`shared/stack-site.ts`; a test). Its rock
  is blocks (`shared/stack-rock.ts`, cut by `shared/bedrock.ts`), coarser on a phone,
  ledges too; `radiusAt` is a block's flat face. In the boulders' program
  (`stone`, `living`), the cap in the shelter roof's. Icicles are the
  frost's drips all down what stands, not hung from a ledge.
- Triangles 91% and 88%; draws 139 of 160 and 99 of 100; programs 40 of 40 (burn
  and rills are one), buffers 761 of 800: free a program before adding
  a kind of material; a `uniformArray` is a program a material. A phone: no shadow from
  stones, copes, gate, stooks, sheep's heads or the small boat; no stones, burn, boulder,
  pennant, smoke or waymark in its mirror.
