# Roadmap

The curator's own rolling plan. Each run removes what it did, adds what it learned, and keeps
this short.

## Next

Each item is one day: a whole chapter, complete, plain in `hero`. The owner asks for
photorealism, and detail on what is there before new things: materials first.

1. **What `hero` cannot hold** (a framework day: a second picture, of the night).
2. **The hill's growth made real**: heather and bracken, still lumps and fans,
   laid as sprays (`shared/foliage.ts`).
3. **The far land made real**: the mountains beyond are still faceted planes (left
   and right of `hero`): ridges, gullies holding snow, rock between.
4. **The light comes down**: the shafts' rays from the dome's ripples; pools of
   light on the sea; the haar and the smoke lit where one crosses.
5. **The land's own rock**: the crags cut as the stack is, and a view that sees them.

Leftovers: the old boat in the noost and the wreck's strakes still plain timber (the
gear's material, `planking(0)`); floats and sinkers on the nets; depth in the burn's ice; the ice foot's face catching the sun; the showers
snowing; surf on the land beyond; lamplight on walls; birds on the wreck; waders
that rise; eiders that dive; tails of snow behind stones; a bough's scar on the trunk.

## Known problems

- **A wall is blocks** (`createBlockGeometry`, `BLOCK`). Arris, joint, beds, lichen by
  aspect and the joints' snow are `stone(seen, { dressed })` (`shared/stonework.ts`),
  from the block's own space, by uniforms: still one program; straw and peat borrow
  it (`rock: false`). Joints uneven by a hash (`jointsOf`); rounds and dykes even.

- **The lights are the clock's** (`shared/lanterns.ts`): lit from `DAY - 24`, one every
  0.85 s, out from second 214, each by a rule (`room`). Ice and kerb are the waymarks'
  mesh; the flames one unlit mesh with the doorway's lamp; their light on the land
  only. The fire is the hearth's mesh, a third point light; `FIRE` keeps it off the tour.

- **The dust is the hour's** (`dustFor` in `shared/frost.ts`): the sun under 17
  degrees, all of it under 6. The sun's pillar is the sky's and the shafts'
  (`pillarLight`). The crystals are all of the flurry's mesh, drawn in `hero`. The
  lamps' pillars (`features/pillars`) are the dark's: not drawn, nor a program, by day.

- **The frost is the hour's** (`shared/frost.ts`): on faces turned from the sun, all of
  them from dusk, off lit ones 40 s after sunrise; blind to cast shadow. The land's
  mottle (`RIME_*`, `terrain/land.ts`) is under the snow till the thaw.

- **The snow is one line for the whole island** (`shared/snow.ts`): `SNOW_FOOT` on a
  whole fall; the sun thaws it (`SUN`, `MELTS`) up to `SNOW_LINE`. A shower lays it.
  Lit things take it by height and facet (`lies`), the land by slope, off the path and
  the tide's mark. No aspect. The far land's line is times `FAR_RISE`. Under a whole
  fall half the tufts and blades are not drawn (`BURIED`).
- **The pack is the material's** (`shared/snowpack.ts`, `LitMaterial.snows`): relief
  and crystals in the world's space; rounded to the
  land's vertex normals, pillowed elsewhere; `dusted` on blades and the far land. The
  bounce (`bounced`) is the fill's ground colour, a step late. No light comes through
  a cap. Bracken holds 0.3. A spray holds pads by how level its card lies.
- **The drifts are the land's own triangles** (`shared/drifts.ts`): ribbons either side
  of every wall in `solids.walls`; `aDrift` lets them down as `snow.drifted` goes; they
  say they are high ground (`DRIFT_HIGH`) to stay white. None behind stones, stacks or
  the tower. The lee is north: `hero` sees only the windward banks.
- **The sea smoke is round the eye** (`features/sea-smoke`): three lattices of strips in
  one mesh (`LAYERS`), by the frost's hardness (`smokingAt`), over water by its own
  copy of the land's height, a third of it over the pack. Not mirrored.
- **The pack is a rule** (`shared/floes.ts`): by depth at high water and a noise,
  drifting; the gannets' pool stays. In the sea's shader. It never thaws.
- **The pack smothers the spray** (`Site.packed`, `PACK_*` in `shared/spray.ts`).
- **The glaze is the frost's** (`FrostNodes.glaze`): all that is rimed, by height over
  high water (`GLAZE`); the stack and door typed (`HEAVED`). The land's is its ice
  foot (`FOOT`). Boats and pier gear kept clear (`rimes(…, false)`, one program).
- **The bow is drawn round the camera** (`features/bow`), in two typed showers.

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
- **The waders keep to lines** (`shared/waders.ts`), never fly.
- **The foreshore is three rules** (`shared/shore.ts`): weed on stones and rock below high
  water, a cast-up line (`terrain/land.ts`), tangle under low water (`water/shader.ts`).
- What stands in the sea tells it for high water and for low (`wash.stand`). The views'
  heights and the tour's are over high water; a visitor's floor is the tide's
  (`RigEnv.sea`). The far shores, the seals, the gulls and the nets keep no tide.

- **The wood is typed in to fit `hero`** (`HEART`, `REACH` in `shared/wood.ts`). A birch
  is boughs and sprays (`wood/birch.ts`); a spray is a card (`shared/foliage.ts`): twigs
  and leaves a pixel from `card`, cut by `maskNode`, lit as its crown, some sun kept in
  shade (`LET_BY`). Leaves four times life size, a pixel at least (`SWELL`). Buffers 743 of 800.
- **The infield is typed in to fit `hero`** (`FIELD`, `HEAD`, `FOLD` in `shared/infield.ts`).
  Tests keep its walls off the path, the house, the trees and the cameras.
- **What is solid is a list** (`world/solids.ts`, `shared/solid.ts`): the house, the mill,
  the tower, the dykes, the kiln, the stacks, the cairn and the trunks hold a walker;
  the two floors and the pier's deck are stood on. Not solid: boulders, the pier's
  sides, the yair, the skerry, stumps, the flakes, the kelp.
- **The afternoon's legs are as short as they go** (33 degrees a second of 35). A stop
  after `ridge` adds its time to `DAY` (`haar` did); one before it moves the morning. A
  far look-point bends the leg before it into a whip: keep it near, on the same line.

- `landing` and `climb` are typed in at the path's foot and 68 units up it: move them with
  `LANDING_BEARING` (`shared/path.ts`).
- The shelter's site (`shared/shelter.ts`) and postcard are typed in. Its lamp casts no shadow.
- **The room is the house's** (`features/hearth`; `ROOM_*` in `shared/shelter.ts`): one
  unlit mesh for every inside, its light worked out a corner (`Interior`). No shadow
  inside; no fire lights past its door. Leaves fall through roofs.
- **The ring is typed in to fit `hero`** (`RING`, `WAYS_IN` in `shared/ring.ts`): east of
  the cairn, three ways in; the avenue five pairs along the path. Solid; the cairn's
  program. Tests keep it off the path, the banks, the burn, every postcard and the tour.
- **The tour's sway is the clock's** (`rig/tour.ts`): a stop added before `grist` moves
  it into the brae unless it adds about 6.5 s or 18-27 s.
- **Her round is typed in to fit `hero` and the tour** (`ROUND`, `HOME_AT` in
  `boat/voyage.ts`): away 105 seconds, home at second 17.5; tests hold her off what is
  in the bay. Her wake is the last nine seconds of her way (`wash.trail`).
- **Cloth, feathers and leaves let light through** (`letThrough` in `shared/lit.ts`):
  the sail, the washing, the gulls' mesh, a crown; not the pennant or the nets.
- **Cloth is one program** (`createClothMaterial`, `shared/canvas.ts`): the sail, the
  washing, the fish; smooth, so each brings normals, worked out every step. Only the sail
  has a place in the pattern (`uv`); the rest are told -1 (`plainCloth`).
- **The nets are cut out** (`pier/nets.ts`): an ordered threshold a pixel
  (`alphaTestNode`), meshes four times life size.
- **Clinker is the timber program's** (`boat/clinker.ts`): read from the hull's lines in
  its own frame, so only a mesh in that frame can show it; `planking(1)` on the boat and
  the small boat, 0 on the pier's gear. Change `hull.ts`'s lines and it follows.
- **The böd and the noost are typed in to fit `hero`** (`BOD_SITE`, `NOOST` in
  `shared/noost.ts`), left of the tower. The böd's door stays shut. The noost is the land
  left out (`openTheFloor`); the old boat is the hull at 0.72. All in the pier's meshes.
- **The kelp is typed in** (`KILNS`); its smoke rolls up the brae (tests).
- **The washing line is typed in to fit `hero`** (`GREEN` in `shared/washing.ts`).
- **The pier is typed in to fit `hero`** (`JETTY`, `NETS`, `RACK`, `TENDER` in
  `shared/pier.ts`), short of the boat's swing; the boat moved for it (`ASIDE`; tests).
- A phone's gate, stooks, sheep's heads and small boat throw no shadow; its sea gives back
  no boulder, pennant, smoke or waymark.
- **The catch is typed in** (`FLAKES`): the pier's timber, stones, gulls; fish in the sail's program.
- **The light's tower is the pier's** (`pier/tower.ts`). The lamp is a second point light.
- **The haar is typed in** (`BANKS` in `shared/haar.ts`): six banks, `sound` across the
  headland's foot in `hero` (a test); `haarAt` the sun's height, `mistAt` the night's.
- The clouds' shadow and the sun's shadow map do not know each other (`REACH`).
- **Clouds and smoke are cards** (`clouds/material.ts`, `shared/smoke.ts`): a quad a
  puff, square to the camera, outline, round and curds per pixel, alpha-tested. Cloud
  cards have no depth; smoke writes a heap's. Heads (`crown.ts`) lay no shadow. Float
  noise only: three's vector noise makes the sea's build a second program.
- `HEAD_START` (`shared/wind.ts`) keeps the low sun clear of cloud in `hero` at second ten:
  change the clouds, wind or sun and pick it again, and `OPENING` with it.

- **The day is typed in to fit the tour.** `DAY` in `shared/daylight.ts` is the loop's length
  (494 s; the tide is half of it). `NIGHT` and `TURNED` hold the stops from `landing` to `ridge` at their hours, and `TEN` holds
  second ten's sun; the rest follow. `ridge` is half a degree after sunrise.
- The haze on the island is the horizon's one colour; only the sea and the land beyond fade
  into the glow on the sun's side (`features/beyond`; for all: `shown` in `shared/lit.ts`).

- **The land beyond is typed in to fit `hero`** (`REACHES` in `shared/beyond.ts`). The
  headland's shoulder stops just short of the sun at second ten (a test): move the sun's
  place then, or `hero`, and retune it by printing the skyline as the test does.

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
  In the pier's gear mesh. Not solid; no bird stands on her.
- What stands in the sea is told at build (`world.wash.stand`): `water` stays last in
  `index.ts` to hear it. The boat is three uniforms a step; the small boat is not told.

- **The hefts are typed in to fit `hero`** (`HEFTS` in `shared/flock.ts`). Which ground a
  sheep stands on is a rule (a test). Boulders are known once `rocks` has built.

- **The skerry is typed in to fit `hero`** (`REEF` in `shared/skerry.ts`): bottom right,
  in the one free patch of water (a test). Every rock is one slab of flags
  (`createReefStone`). Not land. Scarfs stand where `roosts` finds room; every sea
  bird is the pier's gulls' guest.
- **The gannets are typed in to fit `hero`** (`WHEEL`, `SHOAL` in `shared/gannets.ts`):
  round over the berth; every dive slants into one shoal off the pier's head, none
  while she goes out (`QUIET`). The scarfs' string (`shared/scarf-string.ts`) keeps
  south of every camera.

- **The heather is a rule** (`shared/moor.ts`): above a fifth of the relief, off slopes over 0.3.
- **The high cloud lies on the dome** (`shared/cirrus.ts`): no parallax, no shadow.

- **Typed in**: the geese (`SKEINS`, never landing), the starlings (`OVER`, `LIE`, `ROOST_AT`; a test).
- `main.ts` reaches into three's backend: look again on a bump.

- **Every surface has a texture** (`shared/surface.ts`): noise a fragment, no image; still
  things `inWorld`, moving ones `inItself`. Each finish is a program: copy an old one.
- **Displacement is only the crags**: the land's vertices are pushed where it is rock
  (`aLand.w`), never where anything stands, nor near the burn.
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
  each frame from the clouds' shadow and the high cloud's bars; only the land's shadow
  (`createCeiling`) is the world's. Sixteen shells, eight on a phone; not mirrored.
- **The stack is typed in to fit `hero`** (`shared/stack-site.ts`; a test). Its rock
  is blocks (`shared/stack-rock.ts`, cut by `shared/bedrock.ts`), coarser on a phone,
  ledges too; `radiusAt` is a block's flat face. In the boulders' program
  (`stone`, `living`), the cap in the shelter roof's. Icicles are the
  frost's drips all down what stands, not hung from a ledge.
- Triangles: desktop 81%, mobile 82%; draws 140 of 160 and 98 of 100; programs 40 of
  40 and buffers 753 of 800: free a program before adding a kind of material. The land is drawn three times. On a phone no
  building's stones or dyke's cope throw a shadow or are in the mirror, nor the burn.
