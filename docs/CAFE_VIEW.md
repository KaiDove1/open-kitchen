# Cafe view: research and setup plan (step 12)

Single source of truth for the 3D cafe view. Researched 2026-12-16. Versions are from `npm view` on that date.
Status: baseline agreed 2026-12-16 (section 9). `web/` is scaffolded (Next.js 16.5.2, three 0.187.0, R3F 9.8.2,
drei 10.7.9, pinned exactly) and `/cafe` shows the pixel-retro coffee shop with all 10 staff (section 9.6). Blender is not installed yet.
Style chosen 2026-12-17: **Pixel retro** (Kai picked it out of 10 styles; the `/styles` picker has since been removed), with a **blueprint look on busy agents** (section 9.5). Only the agent turns blueprint, never the room.
The effect is a **prototype** at `/cafe/prototype`, driven by buttons, not by events yet.
Where section 9 disagrees with an earlier section, section 9 wins.

## 0. Words used here
- **Mesh**: a 3D shape made of triangles. **Material**: how a mesh looks (colour, roughness).
- **Rig / skeleton**: invisible bones inside a character. Moving the bones bends the mesh.
- **Animation clip**: a recorded movement of the bones, such as "Walk" or "Sit_Idle".
- **glTF / .glb**: the standard file format for 3D on the web. `.glb` is the single-file binary version.
- **Draw call**: one request from the browser to the graphics card to draw one mesh with one material.
  Fewer draw calls means a smoother scene.
- **Low-poly**: models with few triangles and flat colours. Small files, calm look.
- **CC0**: a "public domain" licence. Use for anything, including a public portfolio, with no credit required.
- **Pixel ratio (dpr)**: how many screen pixels the 3D picture uses per CSS pixel. Pixel retro sets it to 0.3: the
  scene is drawn small and stretched up with sharp edges, so you see chunky pixels.
- **Edge lines**: thin lines drawn along the sharp edges of a mesh. Blueprint uses white ones.
- **Frame loop**: the 3D picture is redrawn every frame (about 60 times a second) while it animates.

## 1. Pipeline end to end
```
Asset packs (.glb/.fbx, CC0) --> Blender: place, recolour, join --> export room.glb + characters.glb
   --> gltf-transform / gltfjsx --transform: compress (about 70-90% smaller)
   --> web/public/cafe/*.glb --> React Three Fiber scene in Next.js, driven by `events` rows
```
- Blender exports glTF with its built-in exporter (File > Export > glTF 2.0). No add-on needed.
- React Three Fiber (R3F) lets you write a three.js scene as React components. drei is its helper library.
- The cafe view is a client-only component, loaded with `next/dynamic` and `ssr: false`, so the ops view never downloads three.js.

npm packages (install in `web/` at step 12, pin exact versions):

| Package | Latest (2026-12-16) | Why | Compatibility |
| --- | --- | --- | --- |
| `three` | 0.187.0 | the 3D engine | R3F needs >=0.156, drei >=0.159 |
| `@react-three/fiber` | 9.8.2 | React renderer for three.js | peer `react >=19 <19.4`; v9 pairs with React 19 |
| `@react-three/drei` | 10.7.9 | `useGLTF`, `useAnimations`, `Text`, `Html`, `ContactShadows` | peer fiber ^9, react ^19 |
| `@types/three` (dev) | 0.187.0 | TypeScript types | match `three` |
| `gltfjsx` (npx only) | 6.5.3 | turns a .glb into a typed R3F component and compresses it | CLI, not a runtime dependency |
| `@gltf-transform/cli` (npx or global) | 4.5.1 | inspect and compress .glb files | CLI |

- Next.js latest is 16.5.2 and React latest is 19.3.1. Next accepts React ^19, so all three fit together today.
- If React 19.4 ships before step 12, check that R3F has widened its `<19.4` range before upgrading React.
- R3F v10 is in alpha/beta (`10.0.0-beta.1`). Stay on v9 stable.
- R3F docs say to add `three` to `transpilePackages` in `next.config` if an add-on fails to compile.
- Not needed: physics, post-processing, a state library. A small React context, or the store the ops view already uses, holds the state.

## 2. What Kai installs, in order
Checked on this PC: Node 24.19.0 and npm 11.6.2 are installed. Blender is **not** installed (`where blender` and the usual folders found nothing).

1. **Blender 5.2 LTS** (released July 2026, supported to July 2028) from https://www.blender.org/download/lts/
   (Windows installer). LTS means long-term support: bug fixes, no surprise changes. No add-ons needed.
2. **glTF Transform CLI**: `npm install --global @gltf-transform/cli`, or run with `npx`. https://gltf-transform.dev/cli
   Useful commands: `gltf-transform inspect in.glb` (sizes, draw calls) and
   `gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp`.
3. **A browser viewer** to check exports, no install: https://gltf.report (built on glTF Transform).
4. **At step 12 only**, in `web/`: `npm install three @react-three/fiber @react-three/drei` and `npm install -D @types/three`.
   Then `npx gltfjsx public/cafe/room.glb --transform --types` for each model.

## 3. Room and characters with the least hand modelling
| Option | Hours | Looks | Risk |
| --- | --- | --- | --- |
| (a) CC0 asset packs, assembled in Blender | 6-8 | good if recoloured to one palette | styles from different packs can clash |
| (b) Model everything in Blender | 30+ | as good as Kai's Blender skill | blows the 15-20 hour budget; rigging people is hard |
| (c) Room from boxes in code | 3-4 for the room | clean but bare | still needs characters from (a) |

**Recommendation: (a) for furniture and characters, with the room shell (floor, walls, window, door frame) as plain boxes.**
Kai's Blender work is only: import, place, recolour, export. That is learnable in an evening.
Fallback if Blender is a struggle: place the same pack models from a `layout.ts` file in code (option c).

One trick keeps mixed packs looking like one room: replace every material with a small flat palette
(light wood, warm white, two muted greens, charcoal, one accent). The packs share no textures after that, files shrink,
and the Japandi style is enforced in one place.

Packs checked (all CC0, so safe for a public portfolio; still keep this table as the record):

| Pack | Author and link | Has | Formats | Notes |
| --- | --- | --- | --- | --- |
| Furniture Bits | Kay Lousberg, https://kaylousberg.itch.io/furniture-bits | 50+ free: tables, chairs, sofas, lamps, office desks, office chairs, monitors | glTF, FBX, OBJ | paid tiers add more; free tier is enough |
| Restaurant Bits | Kay Lousberg, https://kaylousberg.itch.io/restaurant-bits | 140+ free: tables, kitchen equipment, utensils, food | glTF, FBX, OBJ | counter and coffee machine not named on the page; check after download |
| Furniture Kit | Kenney, https://kenney.nl/assets/furniture-kit | 140 interior pieces, tables, chairs | check after download | 2018; backup for door, shelves, counter |
| Universal Base Characters | Quaternius, https://quaternius.com/packs/universalbasecharacters.html | 6 plain human bodies (regular, teen, superhero; male and female), 20 hairstyles, humanoid rig | glTF, FBX | "a portion" is free; check which bodies after download |
| Universal Animation Library | Quaternius, https://quaternius.itch.io/universal-animation-library | 45 free clips (locomotion, sitting, emotes); 120+ in Pro ($9.99) | glTF, FBX | same rig as the base characters |
| Ultimate Modular Men / Women | Quaternius, https://quaternius.com/packs/ultimatemodularwomen.html | 10 + 10 dressed characters, 24 clips each | glTF, FBX, Blend | backup if base bodies look too bare |

Rejected: Kenney Mini Characters (CC0, animated, updated Nov 2026) and KayKit Adventurers (CC0, rigged) are
chunky and cute, and the Adventurers are fantasy heroes. Both fight the "not a toy" rule.
Poly Pizza (https://poly.pizza) mixes CC0 and CC-BY per model; a secondary source says most are CC-BY.
Use it only for a single missing prop, and record the author for credit.
Mixamo (Adobe) is not CC0; avoid it, because a public repo would ship its files.

Asset list:

| Item | Source | Licence |
| --- | --- | --- |
| Room shell: floor, 3 walls, window, door frame | boxes in Blender (or code) | own work |
| Door | Kenney Furniture Kit, else a box with a handle | CC0 |
| Manager's counter (approvals) | Restaurant Bits counter, else Kenney kitchen counter | CC0 |
| 10 desks + 10 chairs + monitors | Furniture Bits office desk, chair, monitor | CC0 |
| Coffee machine, cups, plants, shelf | Restaurant Bits, Kenney Furniture Kit | CC0 |
| Wall map | a plane with a region outline drawn from Natural Earth (https://www.naturalearthdata.com, public domain) | public domain |
| Scoreboard | a plane plus drei `Text`, live numbers | own work |
| 10 characters: manager, 3 scouts, menu agent, analyst, pricer, forecaster, drafter, checker | Universal Base Characters with different hair and shirt colour per role | CC0 |
| Animations | Universal Animation Library (one shared file, retargeted to all characters) | CC0 |

## 4. Character animation for the four states
Decided in D-041: no glTF characters and no animation clips tonight. A character is the code-built `Figure` (four simple
shapes), the same one `/cafe` uses. There is no mixer, no `Walk` clip and no `SkeletonUtils`. If glTF characters come later,
this section is the place to bring clips back.

| State | What is drawn | Where |
| --- | --- | --- |
| idle | pixel figure, standing at its seat | at its desk |
| working | blueprint figure (see-through blue shapes, white edges) | at its desk, speech bubble with the current step |
| away | the figure slides along its route to the door (`layout.ts` route, `walk.ts`), then is hidden | outside; the bubble stays at the door as a ticker |
| back with results | blueprint figure slides back in, turns pixel when it reaches the seat | pins are already on the wall map |

How it works in R3F (`web/app/cafe/CafeReplay.tsx`):
- Each of the 10 characters is one group with two bodies (pixel and blueprint). Each animation frame the group is moved
  and one body is shown (`visible`), so React is not re-rendered.
- Walking is a fixed path, not physics: the seat plus the layout route. `walkProgress(walk, t)` gives 0..1, then
  `pointAlongPath` gives the spot and heading. At progress 1 on a walk out the character is outside and is hidden.
- The busy bodies are drawn as blueprint only (no hidden pixel copy), share one pair of materials, and cast no shadow.
- Walk speed follows replay speed through the rule in section 5 (2.5 s of real time, capped), not a mixer time scale.

## 5. Events to states
One small, pure TypeScript module: `cafeState = reduce(events)`. It takes `events` rows in `id` order and returns each
character's state, bubble text, ticker lines, pins, lines and counter status. It has unit tests. The 3D only draws the result.

| `events.type` | Character state | On-screen effect |
| --- | --- | --- |
| `mission_started` | manager: working | mission title banner; manager stands at the counter |
| `task_started` | working; **away** if the task goes outside (scout, menu agent) | bubble with `summary`; away agents walk out |
| `thought` | unchanged | bubble shows `summary` (short) |
| `tool_call` | unchanged | bubble "Searching ...", or a ticker line if away |
| `tool_result` | unchanged | ticker or bubble updates |
| `finding` | unchanged | bubble shows `summary`; the pin appears on the wall map (pins come from the bundle's `pins`, placed by `placePin`) |
| `handoff` | sender: idle; receiver: working (anyone away stays away) | a straight line from each sender to each receiver at chest height for 2 s of real time |
| `approval_requested` | manager: working at the counter | counter lights up; badge with the approval summary |
| `approval_decided` | manager: idle | counter turns green (approved) or red (rejected) |
| `task_finished` | away: walk back, then **back with results** (until its next change); others: idle | scoreboard ticks (later) |
| `mission_finished` | everyone away walks back in; everyone else idle | banner shows done; scoreboard updates (later) |
| `error` | idle, or stays away if it is away (red mark either way) | red bubble, for example "I found nothing I trust" |

Data the view needs (settled in D-041; `web/lib/contracts/cafe.ts` and `replay.ts` hold the exact shapes):
- Three scouts share `agent = 'scout'`. The view keys them by `taskId`: scouts are numbered 1, 2, 3 by the order each
  distinct taskId first appears; a missing taskId is scout 1; a 4th or later task uses seat 3.
- Handoffs: the replay route sends `handoffFrom` and `handoffTo` (only when they are known agent names). "scout" means every
  scout seen so far. All handoff events have `agent = 'manager'`; the line comes from `from` and `to`, not from `agent`.
- "Goes outside" is a fixed list in the module (`OUTSIDE_AGENTS`: scout and menu), never guessed from text.
- `owner` events and unknown agents have no character (an `approval_decided` still sets the manager idle).

Replay at 1x to 60x (uses the step 11 replay clock):
- The clock says "show every event up to time T". The view runs `reduce` on those events. Seeking backwards is the same call.
- Walks have a real-time cap: at most 2.5 seconds (`CAFE_TIMING.walkRealMs` x speed in replay time), and shorter if the next
  state change of that character is sooner. At 60x a fast scout may skip the walk (length 0: it just appears outside or at its seat).
- The bubble shows the newest shown event of any character, in the same event-granular way as the frame (the 0.3 s
  rate limit from the first plan was dropped: the frame changes only when an event is shown).
- No model calls: the view reads stored rows only, as `docs/DEMO.md` requires.

## 6. Performance, size and not looking like a toy
Budget (check with `gltf-transform inspect` and `renderer.info.render.calls` in the browser):

| Item | Target |
| --- | --- |
| room.glb after compression | under 1.5 MB |
| characters plus shared animations | under 2 MB |
| whole cafe view download (models + code) | under 5 MB |
| triangles on screen | under 150k |
| draw calls | under 150 (repeated desks use instancing: one draw call for many copies) |
| frame rate | 60 fps on a normal laptop with built-in graphics at 1080p |

How: flat palette materials and no textures; `gltfjsx --instance` for repeated desks and chairs; one directional light
with a 1024 or 2048 shadow map plus drei `ContactShadows`; pixel ratio capped at 1.5; cafe view lazy-loaded.

Not a toy:
- Fixed three-quarter camera, like an architect's model. Small zoom only, no free spinning.
- Calm palette, soft light, slow fades. No bouncing or squash-and-stretch.
- Real text everywhere: bubbles, ticker and scoreboard show the actual `summary` and real counts from the log.
- The "Ops view" toggle is always on screen, and clicking a character opens the same detail panel as the ops view.
- Characters are plain adults in regular proportions, told apart by shirt colour and a desk name plate.

## 7. Build plan for step 12 (about 18-20 hours)
| Piece | Hours | Done when |
| --- | --- | --- |
| 12.1 Assets: download packs, pick models, record licences, recolour, export `room.glb` | 3-4 | room opens in gltf.report under 1.5 MB |
| 12.2 Scene: `/cafe` route, client-only canvas, camera, light, room, view toggle | 2 | room renders at 60 fps beside the ops view |
| 12.3 One character: clone, clips, idle / working / walk with fades | 3 | buttons switch the 3 clips smoothly |
| 12.4 `reduce(events)` module and unit tests | 2-3 | tests cover every row in the section 5 table |
| 12.5 Away and back: waypoint paths, door fade, ticker | 3 | a scout walks out and back on a fake event list |
| 12.6 Overlays: bubbles, wall map pins, handoff lines, counter light, scoreboard | 3-4 | all effects show on a recorded mission |
| 12.7 Wire to replay: speed 1x-60x, seek, click to open detail panel; perf pass | 2-3 | step 12 "done when" passes; budget table met |

Can be done before step 4 without breaking "agents first" (about 3-4 hours, no `web/` needed):
install Blender, download the packs, pick the items in the asset list, and build the static room (12.1).
Check it in gltf.report. This also answers open question 1 cheaply. Keep `.blend` files out of git, or in a separate
folder, because they are large. Only the exported `.glb` goes into `web/public/cafe/` at step 12.

## 8. Open questions for Kai
1. Blender: none, some, or comfortable? (OPEN_QUESTIONS 12.) This decides Blender layout versus `layout.ts`.
2. Characters: are plain adult figures with role colours right? Should the manager character look like Kai?
3. Camera: fixed three-quarter view (recommended), or free orbit?
4. Scouts: key characters by `task_id`, or log `scout_1..3` in `events.agent`?
5. Wall map: which region, and is a simple outline map fine (versus a real street-map image)?
6. Spend: $0 only, or OK with about $10 for the paid animation library if typing clips are missing?
7. Is the cafe view meant to work on phones too, or laptop only?
8. Before every agent exists: show empty desks for future agents, or only desks for agents that work?

## 9. Baseline (agreed 2026-12-16)
From three reviews run together: layout and look, Blender workflow, and a design critique.

### 9.1 Who does what
- **Blender makes parts, code places them.** Blender exports the room shell (floor, back wall, left wall, door frame,
  window) and single recoloured props: one desk set (desk, chair, laptop), counter, coffee machine, shelf, plants.
  Positions live in `web/app/cafe/layout.ts`, built from the list of agents that exist. Adding an agent adds a desk
  without opening Blender, and a reviewer can read every position in a diff.
- **No empty desks.** Only agents that are built get a station (proposed answer to open question 8; Kai to confirm).
  Today: none.
- **No bpy build script for now.** Blender work is small once positions are in code, so Kai works by hand and learns
  the tool. Revisit a script (`blender/build_room.py`, `blender --background --python`) if the same export is repeated
  by hand more than a few times.
- **Never join meshes across objects.** Joining deletes the names the code looks up and breaks instancing. Join only
  inside one prop (a plant and its pot).
- **Lights and camera live in code**, never exported from Blender (their brightness does not match three.js).

### 9.2 Room, camera, palette
- Units: metres. Blender Z-up; glTF export turns Blender (x, y, z) into three.js (x, z, -y).
- Floor 11 x 7 m, 0.15 m slab, top at height 0, origin at floor centre. Walls 2.8 m high, 0.15 m thick. Only the back
  wall and the left wall stand (dollhouse cut-away). Door in the left wall, so agents going "away" vanish behind it.
- Work flows left to right: door, scouts and menu agent (front row), analysis team (back row, offset 0.9 m sideways),
  checker set apart at the back right, manager standing behind the counter front right. All seated agents face the camera.
- Desks carry **laptops, not monitors**, so screens do not hide faces. There are 9 desks; the manager stands at the counter.
- Camera (three.js): position [9, 9, 11], target [-0.5, 0.8, -0.3], about 26-30 degrees vertical field of view.
  Small zoom (13-20 m) and about 10 degrees of turn only.
- Palette: **Pixel retro** (chosen 2026-12-17; replaces the Japandi table). Flat materials named `pal_*` so code can
  find them. The source of truth in code is the `pixel` entry in `web/app/styles/artStyles.ts`; keep the two in step.

| Name | Hex | Used for |
| --- | --- | --- |
| `pal_floor` | #c27c4e | floor tiles (light squares) |
| `pal_floor_alt` | #a8653f | floor tiles (dark squares, checked pattern) |
| `pal_wall` | #f2e3c6 | walls, desk tops, map paper, scoreboard face, name plates |
| `pal_dark` | #2d1e2f | wall caps, picture frames, door frame, laptops, coffee machine, metal legs, hair, trousers; also the page background |
| `pal_wood` | #8f4e2f | table tops, desk legs, chair legs, counter body, shelf, door |
| `pal_seat` | #d1495b | chair seats and backs, picture on the wall |
| `pal_plant` | #3e8948 | plant leaves, land on the map |
| `pal_pot` | #edd4b2 | plant pots |
| `pal_skin` | #f2b28c | faces and hands |
| `pal_shirt` | #00798c | shirts (one colour today; team colours below are a proposal) |
| `pal_glow` | #ffe066 | lamp bulbs, door handle; proposed accent for map pins, approval badge and "pending" glow |
| `pal_cup` | #ffffff | cups |

  In `artStyles.ts` the keys are `cap` and `metal` (both #2d1e2f, so one `pal_dark` in Blender) and `floorAlt`.
- Blueprint palette (the "loading" look, section 9.5; source: the `blueprint` entry in `artStyles.ts`):
  faces #3d6fb6 at 45% opacity, edge lines #e8f1ff, blue "paper" under the floor #1d3f73.
- Shirts are coloured **by team**, not per role. Proposal, not yet agreed with Kai: field team (scouts, menu agent)
  `pal_shirt` teal, analysis team `pal_wood`, manager `pal_plant`, checker `pal_dark`. People are told apart by name
  plate and hair.
- Light (in code): one directional "window" light from front-left above, three.js [-6, 9, 5], 2048 shadow map; a
  hemisphere light (sky `pal_wall`, ground `pal_floor`). The prototype uses R3F's default tone mapping; check that the
  pixel hex colours still read true on screen before the full room. `ContactShadows` (soft blurred shadows) fight the
  pixel look; leave them out unless a test shows they help.
- Names: lowercase snake_case, no dots (Blender's `desk.001` breaks three.js and gltfjsx). Props: `desk`, `chair`,
  `laptop`, `counter_manager`, `counter_light`, `coffee_machine`, `map_wall`, `scoreboard_face`. Shell: `floor`,
  `wall_back`, `wall_left`, `door_frame`, `door_leaf`, `window_left`.
- Full coordinates for every station and the walking waypoints (`wp_door`, `wp_outside`, `wp_gap`, `wp_map`) go into
  `layout.ts` when the first station is placed. Manager idle is standing `Idle`, not `Sit_Idle`.

### 9.3 Fixes to earlier sections
- Section 1 "place, recolour, join": do not join (see 9.1).
- Section 3 asset list: 9 desks with laptops, not 10 with monitors; shirts by team, not per role.
- Section 3 hours: 3-4 hours (section 7) is right for the timeboxed first session below; 6-8 hours is the full room.
- Section 7 "before step 4": the brief says "add 3D once two agents work". The first Blender session below is the
  only 3D work allowed before step 5. Everything else in step 12 waits.
- Character scale: Quaternius FBX often imports 100x too big. Use the glTF files, apply scale, and size chairs to the
  sitting clip (seat about 0.45 m). Check in 12.3 before placing chairs.
- Changes from the Pixel retro choice (2026-12-17):
  - Section 3 "the Japandi style is enforced in one place" and section 9.4 "recoloured to the palette": the palette is
    now Pixel retro (9.2). The trick is the same: replace every pack material with the `pal_*` set.
  - Section 3 rejected Kenney Mini Characters and KayKit as "chunky and cute". Under a pixel look, chunky low-poly
    characters may fit better than smooth ones. Revisit at 12.3 with one test character; plain adult proportions still preferred.
  - Section 3 asset list, scoreboard "plane plus drei `Text`": text drawn inside the canvas would be pixelated. All text
    (scoreboard numbers, bubbles, ticker, name plates, labels) is crisp HTML laid over the canvas (9.5).
  - Section 6 performance: pixel ratio is a fixed 0.3, not "capped at 1.5". Drawing at 30% size makes each frame cheaper.
  - Section 6 "Not a toy": Pixel retro is a game look, which Kai chose on purpose. The rule now means: the *data* is
    serious even if the pixels are playful. Keep: fixed three-quarter camera, slow fades, no bouncing, real `summary`
    text in crisp HTML, the "Ops view" toggle always on screen, the same detail panel as the ops view.
    "Calm palette, soft light" no longer holds as written: the pixel palette is warmer and stronger. Kai accepted that by choosing it.
  - Section 9.2 palette names: `pal_white`, `pal_oak`, `pal_sage`, `pal_moss`, `pal_charcoal`, `pal_clay` are gone.
    Use the 9.2 names. `pal_clay` as the one accent becomes `pal_glow` (proposal).

### 9.4 First Blender session (strict 4-hour timebox, after step 1 is finished)
1. Finish step 1 (create the database, run the two scripts). Agents first.
2. Install Blender 5.2 LTS (`winget install --id BlenderFoundation.Blender --version 5.2.3 -e`, then
   `winget pin add --id BlenderFoundation.Blender --version 5.2.*`) and `npm install --global @gltf-transform/cli`.
3. Download Furniture Bits only, into `blender/packs/` (gitignored). Keep its licence file.
4. Build the room shell from boxes and one desk set recoloured to the palette. Export each as its own `.glb` to
   `blender/out/` (gitignored): File > Export > glTF 2.0, format GLB, no cameras, no lights, no compression.
5. Check: `gltf-transform inspect`, then open in https://gltf.report. Six or fewer materials, shell under 200 KB.
6. Stop. Write down what was slow: that is the answer to open question 12.

**Not yet:** characters, animation, the other packs, `layout.ts` stations, map, scoreboard, any money spent.

### 9.5 Style: Pixel retro, busy agents turn blueprint (chosen 2026-12-17; changed same day; effect is a PROTOTYPE)
Kai picked style 9 (Pixel retro) out of 10 on the `/styles` page (that picker has since been removed), plus one effect: a busy agent turns into style 10 (Blueprint: see-through
blue shapes with white edge lines). **Only the agent changes.** The first version spread a blueprint circle over the
floor and props around the agent; Kai dropped that on 2026-12-17. The desk, chairs and floor always stay pixel.

**Prototype:** `/cafe/prototype` (files in `web/app/cafe/prototype/`). A small Pixel retro corner, one agent,
a door in the left wall, and HTML buttons in place of events. `?state=working` (or `away`, `back_with_results`)
opens it in that state, for tests and screenshots.

How the pixel look works:
- The canvas is drawn at pixel ratio 0.3 with antialiasing off, then stretched by the browser with CSS
  `image-rendering: pixelated`. No shader, no post-processing.
- Low-roundness shapes (8 segments) and flat shading keep the faces blocky.

**Text is never pixelated.** Labels, buttons, speech bubbles, the ticker, the scoreboard and name plates are plain HTML
laid over the canvas, at full screen resolution. A bubble follows a character by projecting its head position to the
screen every frame (three.js `Vector3.project`) and moving the HTML element. No text is drawn inside the 3D canvas.

Blueprint rule (the agent's own body, `isAgentBlueprint`):

| Character state (section 4) | The agent's body |
| --- | --- |
| idle | pixel |
| working | blueprint, with a soft hum on the edge lines |
| away | blueprint while it walks to the door |
| back with results | still blueprint while walking back; turns pixel when it sits down, then goes idle |

Blueprint = busy, pixel = done or resting. The rule follows the state, not where the agent stands.

**Inspired by the clean lab feel of Portal** (general ideas only, in our own pixel-retro palette). Explicitly NOT copied:
no orange or blue oval portals, no Aperture logo or signage, no game characters, cubes, turrets, or exact effects or sounds.
What we took, and how it looks:
1. A clean "test lab" blueprint state: crisp 1-pixel edge lines on the figure, plus a soft hum (edge lines pulse slowly) while working.
2. Materialize and dematerialize: when the figure switches between pixel and blueprint, a bright line crosses the body and
   the body is split exactly along it. The line moves in 8 steps over 0.8 s, so it reads as pixel steps. Two variants:
   `scan` (a horizontal line moving up) and `sweep` (a vertical line moving left to right on screen).
3. A doorway: with the door light on, the agent walks right up to the door and steps into a rectangular light frame
   (our own shape, in the pixel palette's yellow glow colour) with a soft glow panel inside, instead of fading out.
   The light lights up as it nears, then fades out in steps once it has gone through. Coming back works the same way.
   With the door light off, the old fade is used.

**Choosing (prototype only):** buttons in the panel (Scan line, Side sweep, Instant, Door light on/off), or the URL:
`/cafe/prototype?fx=scan|sweep|off&door=on|off`. Default is `fx=scan`, `door=on`. Only the character-only blueprint
(not the choosable effects) was ported to `/cafe` (9.6).

**Reduced motion** (`prefers-reduced-motion: reduce`): no moving line, no hum, no door glow, no fade. The agent
switches look instantly and disappears at the door.

How the split works: every part in the agent is drawn twice, once in its own pixel material and once with the shared
see-through blue material and edge lines. Each copy is cut by a plane (three.js clipping planes; the renderer needs
`localClippingEnabled`). Moving the plane up (or sideways) moves the pixel/blueprint border. When the change is over, one plane keeps
everything and the other keeps nothing. Costs about 2 draw calls per part of the agent, only for agents (4 parts each).
A state change halfway through a switch restarts the line the other way and the figure jumps once; accepted for now.

Code:
- `web/lib/cafe/characterState.ts`: the four state names (`idle`, `working`, `away`, `back_with_results`). The
  events-to-state module (12.4) must return these.
- `web/lib/cafe/blueprint.ts`: pure functions. `isAgentBlueprint(state, atDesk)`, `parseFx`, `quantizeFront`, `cutPlanes(mode, front, toBlueprint, feet)`
  (the two cutting planes and the line position). No three.js, ready for unit tests.
- `web/lib/cafe/walk.ts`: pure path helpers (`pathLength`, `pointAlongPath`, `moveTowards`) for walking out and back.
- `web/app/styles/CornerScene.tsx`: the shared parts. Every mesh goes through one `Part`; inside a `BlueprintProvider`
  it is drawn twice and cut by two planes (`makeArea`, `setCut`, `disposeArea`). Parts used outside a provider draw normally (the old `/styles` gallery did; it is gone).

Findings from building it:
- drei `Edges` (thick "fat" lines) did not show at pixel ratio 0.3. Plain three.js `LineSegments` from
  `EdgesGeometry` (1 pixel wide) work and look right in the pixel grid. The edge lines are drawn after the see-through
  faces, so the blue does not tint them.
- drei `Html` logged "Attempted to synchronously unmount a root while React was already rendering" in this stack
  (React 19.3, R3F 9.8, dev mode) and the bubble did not show. The projected HTML overlay above replaced it.
- Blueprint opacity is 45%, not the 25% the old `/styles` card used: over cream walls 25% looked grey, not blue.

Limits and next steps (not built):
- The scan-line and door-light effects only exist in the prototype. The real door swing is in the replay (9.8, front door); `/cafe` does not draw agents walking out.
- Replay at 60x: states can change faster than the 0.8 s switch. Then the line restarts often; check it on a recorded mission at 12.7.
- The sweep direction is fixed for the fixed three-quarter camera (screen left to right is (1, 0, -1) on the floor plan).
- Assets: none downloaded. Everything in the prototype is boxes and cylinders in code (own work).

**Two blueprint looks (2026-12-17, prototype only; Kai compares them, default realistic):** `?bp=real|pixel`, or the
"Blueprint look" buttons. Kai said the blueprint must not look pixelated: it should read as a real technical drawing,
and only turn back to pixel when the agent is done. The scan line and side sweep stay; the line is now the border
between pixel and drawing.
- `pixel` = the look above (blue shapes and white lines inside the 0.3-ratio canvas).
- `real` = a crisp drawing at full screen resolution (device pixel ratio 1 to 2, antialiased). Lines are 1 device pixel
  thin. The figure has: a deeper blueprint-blue see-through body with a fine 6 cm grid and a level line every 30 cm
  (fixed to the figure, so it does not swim when it walks); a 1.5 px white ink outline (the "inverted hull" trick:
  draw the back faces pushed outward along their normals, in screen space); solid white lines on sharp edges; dashed
  pale lines for hidden edges; construction lines (a dashed centre line, a footprint circle with cross marks, a height
  dimension line with slash ends, always on the screen-right side of the figure). Round shapes use 24 segments, so
  curves are smooth. The moving line is drawn crisp too (thin outline plus a faint sheet). No dimension text.

How `real` is built. Options weighed:
- (a) second transparent full-res `<Canvas>` over the pixel one, camera synced: **chosen**. Smallest change. The pixel
  canvas and its pixel pipeline are untouched; the overlay only adds things.
- (b) one canvas rendered to a low-res target and composited: needs a post-processing pass and a depth-aware composite.
  More code and risk, and it would change the room's pixel look. Not chosen.
- (c) drei `<View>`/scissor/layers: they share one canvas size and one pixel ratio, so they cannot give the figure a
  different resolution. Not suitable.

Details:
- Overlay canvas (`web/app/cafe/prototype/PrototypeCanvas.tsx`, `DraftAgent`, `DepthRoom`) is on top and owns the camera
  and `OrbitControls` (damping off). The pixel canvas below copies its camera each frame.
- Both canvases are `frameloop="never"` and one `requestAnimationFrame` loop draws them in order: overlay controls,
  pixel canvas (works out the walk, fade and the line; writes them into a shared `Sim` object), overlay (reads `Sim`,
  draws the figure). Same frame, no lag. Do not draw one canvas from inside the other's `useFrame`: react-three-fiber
  keeps its frame list in module variables, so the outer canvas loses the rest of its frame callbacks (we hit this).
- **Depth:** the overlay also draws the room (same shapes) with `colorWrite = false`: it writes depth, no colour. So desks,
  chairs and walls hide the figure at full resolution. Limit: the room's pixel silhouette is coarser than its full-res
  depth, so the hide edge can differ from the pixel edge by up to a few screen pixels.
- Order per part (`renderOrder`): hidden dashes 0, own-depth prepass 1, blue faces 2, outline and edges 4. The prepass
  makes only the nearest surface blue, so parts overlapping inside the figure do not stack into dark patches.
- Pixel mode (`?bp=pixel`) is the old single canvas, unchanged. Changing the look remounts the canvases (the agent
  restarts from its desk).
- Code: `web/app/cafe/DraftBlueprint.tsx` (materials, shaders, construction lines); `CornerScene.tsx` got an optional
  `layer` ("both" default, "pixel", "blueprint") and `decorate` on `BlueprintArea`; `blueprint.ts` got `parseBpLook`.
- Cost (prototype): about 5 meshes per figure part in the overlay (faces, prepass, outline, edges, dashes) plus the room
  as depth only (about 130 meshes, no shadows). Not ported to `/cafe`: the cost would be about 5 x 4 parts x 10 agents
  plus a depth copy of the whole room on top of 510 calls. `/cafe?stats` is unchanged at 510 (before and after).
  Port only when Kai picks `real`, and then only after the room is merged into fewer meshes (a depth-only room could
  then be one merged mesh) and only for busy agents.
- Honest verdict (screenshots `proto-realbp-*.png`): it reads as a blueprint-blue drawn figure with a crisp ink outline and
  grid. It looks like a 3D technical model more than a flat paper plan, because the figure is a capsule doll and the
  room behind it shows through the 74% blue. Hidden dashed lines are faint. Reduced motion: no line, no hum, steady.

### 9.6 /cafe shows the full room (2026-12-17)

`/cafe` now mounts the pixel-retro room from `cafe-builder` with all 10 agents. A busy agent has a blueprint body; the room stays pixel (no circle).
- Camera: same fixed three-quarter view as before. Pixel ratio 0.3 (`dpr={0.3}`, `imageRendering: pixelated`). The speech bubble is plain HTML over the canvas, so text stays sharp.
- Agents: `web/app/cafe/Staff.tsx` puts one `Figure` at each of the 9 `DESKS` seats and the manager at `MANAGER.stand`, all idle. Walking out ("away") is not drawn yet.
- Demo state: `/cafe` opens with `scout_1` working (blueprint body, bubble). Query options: `?state=idle|working|away|back_with_results` (only idle and working are drawn), `?agent=<role>`, `?stats` (shows draw calls), `?floor=boxes` (the old one-mesh-per-tile floor).
- Blueprint paper colour: `BLUEPRINT_PAPER` in `web/app/styles/artStyles.ts` (cafe-builder request 2, done). Needs `cafe-builder` to import it instead of calling `getArtStyle("blueprint").background`.
- Floor batching (request 1): `web/app/cafe/InstancedFloor.tsx` draws the 216 floor tiles as one instanced mesh with per-tile colour. It used to also carry blueprint tiles and edge lines for the circle; that code was removed on 2026-12-17.
- Measured with `renderer.info.render.calls` (headless Edge, software GL; this count includes the shadow pass, so it is about twice the visible meshes):

| | draw calls | geometries |
|---|---|---|
| old floor (216 boxes) | 928 | 503 |
| instanced floor | 506 | 281 |

  Still over the 150 budget. The rest is about 250 other meshes (walls, desks, 10 figures, props), each drawn twice because of shadows. Next steps for the budget: merge each static group (walls, desk sets) into one mesh (agents stay separate); or drop shadow casting on small props.
- Removed on 2026-12-17 (no more area circle): `BlueprintDriver`, `CircleDriver`, `nextBlueprintRadius`, `blueprintTarget`, `isInsideBlueprint`, `BLUEPRINT_MAX_RADIUS`, `BLUEPRINT_GROW_SECONDS`, the circle's `centre`/`radiusRef`, the blueprint tiles, edge lines and "blue paper" plane in the prototype, and the `area` prop passed to `CafeRoom`/`InstancedFloor`. `Staff.tsx` keeps only the busy figure. Several busy agents now each get a blueprint body with no extra work.
- The draw-call figures below were measured with the circle; the floor now has fewer objects (1 instead of 3), so they are a little lower. Re-measure.
- `/cafe` composes the room itself (floor swapped) instead of mounting `CafeRoom` whole. That list must match `room/CafeRoom.tsx`. `?floor=boxes` mounts `CafeRoom` itself.

### 9.7 Coffee-shop room and grey floor (2026-12-17)
- `cafe-builder` rebuilt the room as a coffee shop from Kai's reference picture, drawn with instanced blocks
  (`web/app/cafe/room/Blocks.tsx`, colours in `room/colours.ts`).
- The floor is light grey polished tile: `floor #bcc1c6`, `floorAlt #b6bbc1` (close on purpose, not a checkerboard), 1 m tiles
  (11 x 7 = 77, one instanced draw call, `InstancedFloor.tsx`). The values live in the `pixel` entry of `artStyles.ts`.
  The pixel light was turned down (sun 2.6 to 2.0, sky 0.8 to 0.6) so grey does not wash out to white.
- Blueprint has two looks, real and pixel (see the note on `?bp=real|pixel` above). The realistic one is the default.
- The `/styles` picker is removed. `artStyles.ts` keeps only `pixel` and `blueprint`. The unused `outlines`, `orthographic`
  fields and the `toon`/`lambert` material cases were left in place (`PrototypeCanvas` still names `outlines`).

### 9.8 Replay in the cafe: D-041 rules (2026-12-17)
The cafe view is the "Cafe view" side of a toggle on `/ops/[id]/replay` (dev only). It is a picture of one pure function of
replay time. Files: `web/lib/cafe/cafeTimeline.ts` (the function), `web/lib/cafe/wallMap.ts` (map to wall),
`web/app/cafe/CafeReplayView.tsx` (what the page imports; loads the canvas with `next/dynamic`, `ssr: false`, wrapped in
`React.memo`), `web/app/cafe/CafeReplay.tsx` (the canvas). It reads stored rows only: no model call, no download, no package.
- `buildCafeTimeline(bundle, timeline, speed)` replays the events once and keeps one `CafeFrame` per prefix. `cafeFrameAt(cafe, t)`
  is `frames[visibleCount]`, the same object between events, so React re-renders only when an event is shown.
- Between events only the walk and the handoff line move. The canvas reads `tRef` each animation frame (`placementAt`,
  `legProgress`, `handoffVisible`) and sets positions directly. No character is hidden: away characters stand at their
  building. Right-click is handled in one place per view: the canvas wrapper's `onContextMenu` blocks the browser menu,
  and the character's own handler opens the character menu.
- Readings of D-041 (also in `cafe.ts`): an error while away keeps the character away (red mark); its own later `task_finished` brings
  it back, still marked errored; the mission end (the `mission_finished` event, else the last event of a finished, untruncated
  bundle) brings back anyone still away and sets everyone else idle; "back with results" lasts until that character's next change.
- Return-walk rule (2026-12-17): a handoff that names a character as SENDER while it is back with results (or still walking in)
  does not cut its walk or change its state. The scout to manager handoff is logged right after the last `task_finished`, and
  used to leave the walk-in only milliseconds long. The character stays back with results through that handoff and becomes idle
  at its next own change or at the mission end. Walk-in length = min(`walkRealMs` x speed, replay ms until that character's next
  own state change, `durationMs` - start). A return at the mission end can still be instant, because t never passes `durationMs`.
- One addition of cafe-3d: a walk may not run past the end of the replay. If no later change cuts it short, it ends at
  `durationMs` (a jump when the event is the last one), so the last frame always shows everyone seated.
- Wall map: `WALL_MAP` (layout.ts) is the paper; the outline is one `LineSegments` and the pins are one `InstancedMesh` of flat
  discs (hidden and off-map pins have scale 0; a faded pin mixes towards the land colour; an approximate pin is drawn smaller).
  The enlarged map (next item) is readable in the room: the state shape and the pins. It has no names or details; those
  are in the HTML `ReplayMap` of the ops view.
- Line art pins (2026-12-25): a screen point has one depth for all its pixels, so the slanted wall cut off half of each
  dot. Each frame `LineReplay` moves the pins straight towards the camera by `screenDotWallClearance` (`wallMap.ts`).
  The camera is orthographic, so this changes only their depth, not their place on screen. A thing closer to the wall
  than that distance (about half a metre along the view at phone width) would not hide a pin. Pixel art pins are discs
  on the wall and are unchanged.
- Wall map size and place (2026-12-25, cafe-builder): in pixel art the canvas is drawn at 30% resolution, and the first
  map (1.4 m wide between the windows) was about 10 rendered pixels wide, unreadable, and out of frame on a phone. The paper
  is now 3.4 x 1.48 m, centred at x -3.3, y 1.7, over the counter on the left half of the back wall: about 24 rendered
  pixels wide at 1280 px, and in frame at 390 px. To make room, the chalkboard on that wall was removed, two of the four
  shelves and the art moved to the old map spot, the other two shelves were dropped, the menu board moved to the right end,
  and the beam at x -2.4 was removed because it hid the top of the map. The size is limited by the unit test that keeps the
  framed map between y 0.9 and 2.5; a wider map (about 4.15 m, 30 pixels) needs that limit raised to the wall top.
- Wall map fill: the 1-pixel outline alone read as dashes in pixel art, so `WallMap` also fills the state shapes in flat
  green (`WALL_MAP_LAND_COLOUR`, `landRings` in `wallMap.ts`, one extra draw call, no tone mapping). Line art keeps the
  outline only.
- Pin size: `WALL_MAP_PIN_RADIUS` stays 0.13 m (about 2 rendered pixels wide), an approximate pin 0.8 of that. The limit is
  the pixel grid, not the map size, so a smaller pin could fall between pixel centres. On the bigger map the demo's three
  places show as three separate pins. Line art draws screen points and does not use this radius. Their width in CSS
  pixels is `screenDotPixels(canvas width)` in `wallMap.ts`: the width / 72, rounded down, never under 4 or over 9. So a
  canvas 648 px or wider keeps 9, and the 356 px canvas of `/demo` on a 390 px phone gets 4. At a fixed 9 the
  Charlottesville and Richmond dots (5 to 8 px apart there) ran together. The same number goes into
  `screenDotWallClearance`.
- Handoffs: one plain three.js `Line` per sender-receiver pair at chest height; an away end is drawn to the door.
- Text equivalent: the canvas wrapper has `role="img"` and `CAFE_TEXT.canvasLabel`; the page's HTML staff list says the same in words.
- Draw-call budget: under 150 at `busiestMs` (about 90 on `/cafe`; 88 measured at the busiest moment of the seeded mission). Busy bodies are blueprint-only (two draw calls per part: faces and
  edges), cast no shadow, and an outside character is hidden. Measured 2026-12-17 (headless Chrome, software GL, same counter as /cafe?stats, shadow pass included) on a made-up 16-event mission at its busiest moment (manager working, 3 scouts and the menu agent walking): about 89 draw calls (web-qa later measured 88 on the seeded mission), 67 geometries; the plain room with no replay shows 56.
- Front door (follow-up of 2026-12-17, Kai: a door animation for when they open and close the door). The glass door in the
  left wall now has a hinged leaf. `doorOpenness(characters, t, reducedMotion = false)` in `cafeTimeline.ts` gives 0 (shut)
  to 1 (open), a pure function of replay time like `walkProgress`. It is measured in metres along each walker's route, not in
  ms: `d = |progress x routeLength - doorAt|`, where `doorAt` is the route distance to the door plane (distance to `WP_DOOR`
  + 0.5 m). Value 1 within 0.3 m (`CAFE_DOOR.fullOpenMetres`), smoothstep down to 0 at 0.8 m (`easeMetres` 0.5), and the
  door shows the largest value over all characters. So it is right at every speed and when scrubbing back, needs no timer,
  ignores a 0 ms walk (a jump) and a walk at progress 0 or 1, and is shut at the start and end of the replay. `CafeReplay`
  runs it in `useFrame`, writes the number to a ref that `CafeRoom` (`doorOpen` prop) turns into the leaf's rotation, and
  rewrites `data-door` ("open" or "closed") on the canvas wrapper only when it flips. No React render per frame.
  The leaf swings INWARD (`DOOR_SWING` in `layout.ts`: hinge at x -5.5, z 0.55, 85 degrees, `outward: false`). The first plan
  swung it outward, but the camera looks from the room side and the outward leaf hid behind the wall. Opened, the leaf lies
  out into the room along +x beside the doorway's back jamb (z about 0.5), clear of the walking lane (z 1.0), the door table and the doormat.
  Reduced motion (read once from `matchMedia`): the value is only 0 or 1, so the door snaps with no swing. Judge the look at
  1x or 5x; at 20x the door is open only 0.15 to 0.6 s real per pass. Measured on `/demo?view=cafe&stats`: `data-door` went
  open then closed, and the busiest draw count was 90 (budget 150).
- Not in tonight's scope: counter light, scoreboard, a realistic blueprint overlay, glTF characters, clips.

### 9.9 Varied staff, night lighting, hover and menu (2026-12-17, follow-up 2, cafe-3d B)
Kai's asks: less copy-paste, a light switch from day to night, hover then click or right-click a character for a menu.
Files: `web/lib/cafe/appearance.ts`, `figureSpec.ts`, `web/app/cafe/CafeFigure.tsx`, `CafeLights.tsx`, `CafeReplay.tsx`.
- **Appearance.** `CAFE_APPEARANCE` (typed `CafeAppearanceTable`) is one fixed entry per role: skin tone, hair style and colour,
  outfit colour, accessory and build. No role shares an entry and nothing is random, so a role always looks the same.
  Colours come from `cafeCharacterColor` in `theme.ts`. `CafeReplay` draws `mergeCafeAppearance(CAFE_APPEARANCE, appearanceOverrides ?? {})`
  inside a `useMemo` on the overrides prop, so a look change re-renders only when that prop changes, never per frame.
- **The figure.** `figureSpec(appearance, style)` turns an appearance into a `PersonSpec`; `buildPerson` (from `characterStyles.ts`)
  makes the boxes and spheres; `mergePerson` joins them into ONE geometry with vertex colours. So a pixel figure is one mesh
  (one draw call, plus one in the shadow pass) and a blueprint figure is one mesh plus one edge-lines object. That is fewer visible
  parts than the old four-part `Figure`, well inside the "at most 3 more" limit. Geometries are cached by look, so the hidden
  pixel and blueprint copies share one. `build` scales width and height (slim, medium, broad, tall).
- **Kai's style pick.** `CAFE_CHARACTER_STYLE_PICK` (in `cafeLook.ts`) is null: today's proportions (`TODAY` in `figureSpec.ts`).
  When Kai names a number 1..10 from `/cafe/characters/concepts`, web-architect sets that one line and `figureSpec` uses the first
  person of that style as the proportions (head, body, legs, shapes), still with each role's colours, hair, accessory and build.
  Styles 8 (animals) and 9 (robots) keep their body shape but not their ears, tails, snouts or visors, because the table has no field for them.
- **Night.** `CafeLights` always renders three lights: a hemisphere light, the one shadow-casting sun, and a warm point light with no
  shadow. By day the point light has intensity 0 and the other two use the style's values; at night the sun and sky go dim and
  warm (`nightLight`) and the point light comes on (`lampGlow`). The count never changes, so three.js does not recompile shaders
  on a toggle, and no new light casts a shadow. The background becomes `cafeLightingColor.nightBackground`.
  The wrapper carries `data-lighting="day|night"`. `CafeRoom` gets `lighting` and `onLightSwitch={onToggleLighting}`.
  Default when the page passes nothing is day.
- **Hover.** Moving over a visible character shows a small HTML label (`CAFE_MENU_TEST_IDS.hoverLabel`) with its name next to the
  pointer and sets the wrapper's cursor to pointer. It is set from pointer events directly on the DOM node: no React render.
  The label is hidden when the pointer leaves. Hovering the light switch is not handled here (the room owns that mesh).
- **Click and right-click.** Left click and right-click on a visible character call `onSelect(role)` then
  `onCharacterMenu({ role, clientX, clientY, opener })` with opener `canvas-click` or `canvas-right-click`. `preventDefault` on the
  browser's context menu runs only when the click hits a visible character. A hidden (outside) character ignores the event and does not
  block what is behind it. A drag to turn the camera is not a click.
- **Draw calls (2026-12-17, headless Chrome, software GL, `/demo?view=cafe&stats`).** Busiest moment of the seeded mission (7 busy):
  41. Whole `/demo` run at 5x: peak 42 in day and 42 in night. Before this change the same moment read 88. Budget 150, aim 125.
- **Not yet.** `/cafe` (`CafeView` / `CafeCanvas`) still shows the old staff and day lighting only; it waits for web-ui's
  `useCafeLighting`, `LightSwitchButton` and `useCafeLooks` (cafe-3d C part 2). (Done since; the button now lives in
  `CafeToolbar`.)

### 9.10 Art toggle and tool buildings (2026-12-17, follow-up 3, D-045)
Kai's asks: a toggle between the line-art look and the pixel cafe (line is the default on `/demo`), and four buildings
outside (Square, Web, Weather, Calendar; a fifth, "phone", came in follow-up 6, see 9.14). When an agent calls a tool, the agent walks to that tool's building.

- **Itinerary** (`web/lib/cafe/cafeTimeline.ts`). One trip per task. Only a `tool_call` moves anyone, and only when
  `toolBuilding(event.tool)` is not null (the save tools map to null). The trip visits the task's distinct buildings in
  first-use order, never revisits one, and walks home on the character's `task_finished` or at the mission end. A scout's
  or menu agent's trip starts at `task_started` with `OUTSIDE_AGENT_BUILDING` (web) as the first stop. Everyone else leaves
  the seat on their first mapped `tool_call`. While at a building the state is "away", so the staff line reads
  "(at the Square building)" (`cafeAtBuildingSuffix`). The tool name comes from the `tool` column, never from summary text.
- **Legs.** Each move is a `CafeLeg` (`from`, `to`, `startMs`, `endMs`) and the frame keeps the newest one in `leg`, the
  buildings visited so far in `trip` and the current building in `destination`. A leg lasts `min(2500 ms x speed, replay
  ms until that character's next change)`, the same rule as before; a leg's start counts as a change, so a quick call
  shortens the walk before it. At 20x (the demo default) legs between two calls a fraction of a second apart are jumps.
  Legs that touch the seat also fill `walk` (`out` or `in`, same start and end as the leg), so `doorOpenness` still works:
  it now measures along the whole route to the building (`legLength`), so the door opens when the walker passes it.
  A building-to-building leg leaves `walk` alone.
- **Routes** (`web/lib/cafe/tripRoute.ts`). `legPath(role, from, to)`: seat route + the site's `path` (cafe-builder,
  `TOOL_BUILDING_SITES`), reversed for the way home. Between two buildings the shared start of the two paths is cut so
  the walker goes straight down the lane. `web/lib/cafe/placement.ts` `placementAt(character, t)` is the one pure
  function both canvases use for position, heading, `moving` and `atSeat`. Nobody is hidden any more: at a building the
  character stands in front of it, and its bubble, selection ring and handoff-line end follow it.
- **Signs.** `web/app/cafe/BuildingLabels.tsx`: four HTML chips with `BUILDING_SIGNS[id]`, projected every animation frame
  from `TOOL_BUILDING_SITES[id].sign`. Not drei `Text` (it loads a font from a CDN). Test ids `cafe-sign-<id>`.
  Three looks: pixel (paper chip), line day, line night (dark chip, mono, lower case).
- **Swap.** `CafeReplayView` picks the canvas from `art` (`"line"` = `LineReplay`, anything else = `CafeReplay`), both
  loaded with `next/dynamic` and `ssr: false`, with a `key` so only one WebGL context is alive. Each canvas wrapper
  carries `data-testid=cafe-replay-canvas`, `data-lighting` and `data-art="line|pixel"`.
- **Line-art replay canvas** (`web/app/cafe/line/LineReplay.tsx`). Same props as the pixel one. Reuses `LineRoom` (now with
  `withTools`, so the buildings and paving go through the same line renderer, no extra draw call) and `LineAgents` (now
  with a `drive` function: `LineReplay` drives it from the real `CafeFrame` and `placementAt`; the prototype's demo loop
  stays for `/cafe/line` only). Night is the dark dot style. Click and right-click on an agent call `onSelect` and
  `onCharacterMenu` exactly as pixel does (an invisible hit box per agent). The wall map shows its outline and one dot per
  shown pin (faded pins are greyed); handoff lines are drawn; the bubble is an HTML chip that follows the agent's head.
  Not in the line view: the door swing (the door is a static box), the animated clickable props (bell, radio, vacuum), the
  red error mark above a head (the bubble border and the staff list show it). The light switch and the hotspot hover names
  (counter, pastry case, door, map, table, switch) work; the switch flips day and night.
- **Camera.** `web/lib/cafe/cameraFrame.ts`. The numbers here were changed in follow-up 5; the current ones are in 9.13.
  Both show the whole room and all four buildings on `/demo` at 738 x 518.
- **/cafe.** `CafeCanvas` uses `useCafeArtMode` (and `?art=`) and web-ui's `CafeToolbar`. In line mode it mounts
  `IdleLineReplay` (the looping idle day, 9.12); in pixel mode the buildings come from `CafeRoom` and the signs from
  `BuildingLabels`. The old static frame (`staticFrame.ts`) and the separate buttons were deleted on 2026-12-18.
- **Off-screen.** Both canvases set `frameloop="never"` while their wrapper is out of view (`useOnScreen`).
- **Draw calls** (headless Chrome, software GL, `/demo?view=cafe&stats`, 1x, busiest moment at 24017 ms): pixel 60 day and 60
  night (budget 150); line 40 day and 19 night (budget 80).
- **Known limits.** Each leg takes up to 2.5 s of real time, so at 20x and 60x a walk that fits no gap is a jump. Since D-049
  the pricer reads through logged MCP calls (`price_history`, `drink_costs`), so in a new mission it walks to the Square
  building. The demo bundle recorded on 2026-12-17 was older than D-049 and had no pricer tool events and no
  `weather_forecast`. The one recorded on 2026-12-24 (D-057) has both, so on `/demo` the pricer walks to Square and the
  forecaster to Weather.


### 9.11 Line mode: camera turn, a living /cafe, idle sway (2026-12-17)

Kai said line mode felt static next to pixel. Three causes, three fixes.

1. Camera turn. `OrbitControls` had `enableRotate={false}`, so line mode only zoomed. It now turns within limits set in
   `LINE_CAMERA` (`web/lib/cafe/cameraFrame.ts`): polar 0.75 to 1.2 rad (polar = angle down from straight up), azimuth
   0.4 to 1.55 rad (azimuth = angle around the room). The start view is polar 1.06, azimuth 0.99, inside both. The room
   has walls only on its -x and -z sides, so any azimuth between 0 and pi/2 shows them from the inside; the limits stop short
   of both edges so a wall is never seen edge-on. A little more turn than pixel (0.5 to 0.9) because an orthographic
   camera (no perspective, no depth shrink) does not distort at wide angles. The low limit stops tool buildings hiding desks.
   Pan stays off. `Fit` runs in a layout effect that depends only on camera and canvas size, so a drag is never undone.
   Click and right-click still work: r3f drops a click when the pointer moved more than 2 px, and the wrapper blocks the browser menu.
   The `/cafe/line` prototype uses the same limits.
2. /cafe line mode moves. It used one still frame with the clock stopped at 0. It now plays a looping made-up day
   (`web/lib/cafe/idleDay.ts`): 23 events through the real `buildTimeline` and `buildCafeTimeline`, so the real walking code
   runs. Scouts go to Web and back, the analyst visits Square then Calendar, the forecaster visits Weather, the drafter and
   pricer work at their desks, two pins land on the wall map, and two handoff lines show. It is built at speed 2 (walks take
   5 s) and the clock runs at 1x, then loops after a 2 s tail. `useIdleDay` (`web/app/cafe/useIdleDay.ts`) keeps the clock
   in a ref and sets React state only when the number of shown events changes. Free, client-only, no /api call.
   With `prefers-reduced-motion` the loop does not start and the room stays at frame 0.
   Pixel /cafe is unchanged: it shows living idle staff already, and its page tests read `?agent=&state=`, which a scripted
   day would replace. A later step can point pixel at the same frames.
3. Idle life. `agentSway` (`web/lib/cafe/idleMotion.ts`, pure and tested) gives each agent a small lift, nod and roll:
   a walk bob, a typing nod while working, a slow sway when idle. `LineAgents` applies it to the agent group's transform,
   so it adds no draw calls, and skips it under `prefers-reduced-motion`.

Measured: /cafe line draw calls 39 to 42 (budget under 80).

### 9.12 Line-art upgrade: docks, glow at a building, depth, colour (2026-12-18, follow-up 4, D-051)

Kai: line art looked "a little boring"; robots at the tool buildings should glow orange like at their desks; robots
should plug into their own slot and never stand on top of each other; "a little bit of colour" as a choice.

Part A (done first).
- `/cafe` line menu: clicking a robot opens the same small menu as `/demo` (`onCharacterMenu`), with the look editor.
- The idle day (`web/lib/cafe/idleDay.ts`, 30 s loop plus the tail): the menu agent now starts at 6000 ms, all four Web
  visitors (scouts 1 to 3 and the menu agent) are at Web together from 11000 to 17500 ms, the pricer calls
  `drink_costs` at 18000 ms and finishes at 24500 ms, the mission ends at 30000 ms. Pins attach to the `finding` event
  of their task, not to a fixed event number, so editing the script cannot break them.
- The `pendingT` pairing in `useIdleDay`: when the number of shown events changes, the hook sets React state and
  holds the new time in `pendingT`. A layout effect copies it into `tRef` only after the new frame has rendered. So
  the frame and the clock always change together; before, a walk could be drawn for one frame with the old leg.

Part B.
1. Dock walks (`web/lib/cafe/tripRoute.ts`, both cafes). Every leg to a building ends at
   `cafeBuildingDock(site, role)` and the next leg starts there. (This describes the buildings in front of the door.
   Since follow-up 5 the buildings are on the west street and the lane runs along x; see 9.13.) A role with
   no dock at a building uses today's stand. `legPath` is still cached per `role|from|to`. Leg timing never read path
   length, so timelines and frames are unchanged.
2. Glow at a building (`LineAgents.stepAgent`): `working` OR (`away` and not walking) gives the working look (fill
   lerp towards the accent with the slow pulse, accent edges, accent night dots). Pixel needed no change:
   `isAgentBlueprint` already treats `away` as the busy blueprint look.
3. Depth (day only; every number is in `LINE_STYLE.depth`, `lineStyle.ts`).
   - Contact darkening in `shadeColours` / `paintShade` (`lineGeometry.ts`): vertical faces darken by up to 26% in
     the lowest 0.3 m (smoothstep), downward faces by 16%. Room and buildings only; agents stay white.
   - One merged ground-shadow mesh (`buildGroundShadow`): a soft square patch under every unrotated, non-glass block that
     starts at the ground (bottom between -0.01 and 0.05 m), is taller than 0.1 m, at least 0.07 m across and at most
     4 m long. It is grown by 0.08 m plus 0.05 m per metre of height and nudged 0.04 m away from the light. The
     camera looks almost along the light, so real cast shadows would hide behind objects; this reads as a contact
     shadow instead. Soft edges come from a small canvas texture (`softSquareTexture`). 1 draw call.
   - One `InstancedMesh` of 10 soft disc shadows under the agents (`AgentShadows`), matrices set each frame from the
     agent positions, not their sway. 1 draw call.
   - A faint 1 m floor grid (`floorGridSegments`, opacity 0.07). 1 draw call.
   - At night all three are hidden (0 draw calls) and night stays dots.
4. Colour (`tint`, line only). A sub-setting, not a third art mode. `LineReplay` takes `tint` and writes `data-tint`.
   `buildRoomParts` builds two vertex-colour arrays once (grey and colour) and `applyTint` copies one into the
   existing `color` attribute and sets `needsUpdate`: a swap costs 0 draw calls. The colour palette is by material in
   `LINE_STYLE.colour.groups` (wood, brick, plants, floor, walls, metal, glass), mixed with the grey tone by a strength
   0.4 to 0.62, so it stays a clean drawing with a little colour. Tints are converted to linear light first, because
   three.js converts vertex colours back to sRGB when it draws; without that the colour came out washed out. Blocks
   with `accent` (dock pads, posts, sign boards) mix 72% of `cafeBuildingAccent`. Robots, the route and handoff lines
   stay as they were. In colour mode the HTML sign chips get an accent border (`BuildingLabelLayer accented`).
5. `/cafe`: `useCafeLineTint` and the Grey/Colour control in `CafeToolbar`, line mode only.
6. Cameras: not changed in this follow-up; the reframe came with the move of the buildings (9.13).
7. Robot colour hook: `LINE_STYLE.agent` (`base` white, `byRole` empty) and `agentBase(role)` in `LineAgents` give each
   robot its fill base colour, so per-role colours need only entries in `byRole` (the working glow still lerps to the accent).

Measured on the dev server at the time (draw calls; later re-measured, see 9.14): `/cafe` line grey 44, colour 45, night 20, pixel 57; `/demo` cafe view line
grey 42, colour 42, night 17, pixel 60. The extra 3 draw calls on line day are the ground shadow, the agent shadows and
the floor grid; colour adds none (the 45 is a walking agent's dashed ring). Budget is under 80.

### 9.13 Tool buildings on the west street, colour robots, a wall clock, the new camera (2026-12-18, follow-up 5, D-052)

Kai: the four tool buildings stood in front of the door and hid the view; robots needed colour and their own looks;
the cafe needed a clock; /cafe needed a black header and a nicer selection menu. The plan and the ownership are in
`docs/WEB.md` "Cafe follow-up 5".

Run C (robots, colour, clock, toolbar).
- Robot looks: `CAFE_ROBOT_LOOKS` in `cafeLook.ts`, one look per role (hat, antenna, gear and so on). In the Colour tint
  the body and head panels take `cafeRoleColor[role]` mixed onto the grey tone by `LINE_STYLE.agent.bodyMix`, which is
  now 0.8 (it was planned at 0.55 and looked washed out). The working glow still lerps to the accent.
- Hit box: each robot has an invisible box of 0.7 x 1.8 x 0.7 m (`HIT_BOX` in `LineAgents.tsx`), tall enough for the
  hats and antennas.
- Geometry cache: `agentGeometryFor(role, standing)` in `agentGeometry.ts` builds each robot's geometry once and keeps
  it in a module-level `Map` keyed `role:standing|seated`, so remounting the canvas (art switch, night) rebuilds nothing.
- Clock: `LineClock` (line art; the pixel cafe draws its clock in `RoomProps`/`shell.ts`) shows the real time from
  `cafeClockHands`; `useClockAttr` writes `data-clock` on the canvas wrapper once a second (once a minute under reduced
  motion). Place and size come from `WALL_CLOCK` in `layout.ts` (cafe-builder): `z 0.9, y 1.9, size 0.7`, moved there
  after web-qa found the clock at `z -0.95, y 2.25, size 0.5` read as a pale blob behind the pergola beam in pixel.
  The pixel clock has a dark rim, dark hands and a red second hand. `new Date()` in `useClockAttr`, `LineClock` and
  `RoomProps` is deliberate (Kai asked for a real clock); tests pin time with Playwright's `page.clock`, and the
  `cafe-look.test.ts` guard against clock reads covers only the look source. Superseded by 9.16: the clock now sits on
  the left wall by the door and shows Eastern Time.
- /cafe toolbar: a black header with the art, tint and light buttons. The click menu shows a role dot from
  `cafeRoleColor[role]` and a status pill from the idle-day frame (`cafeStatusPill(character)`).

Run D (route, facing, camera).
- Street layout (cafe-builder, `TOOL_STREET` in `layout.ts`): all four buildings face pi/2 on the west street. Docks are
  at x -10.6: Square z -1.3, -2.1, -2.9; Web 1.9, 1.1, 0.3, -0.5; Weather 3.0; Calendar 5.0. The walk line is x -10.1.
  Every `site.path` is `[WP_OUTSIDE, [-10.1, 0, DOOR.z], [-10.1, 0, centreZ], [-10.6, 0, centreZ]]`.
- Routes (`tripRoute.ts`, `frontWalkPoints`). The point before a dock keeps the across-front coordinate of
  `site.path[len-2]` and takes the along-front coordinate from the dock. Across is (sin f, cos f), along is
  (cos f, -sin f) for facing f; at pi/2 that is `{ x: lane.x, z: dock.z }`. Out: the way in, then the lane point, then
  the dock. Between buildings: dock, lane point, lane point, dock. The lane is x -10.1, 4.5 m from the door plane, so no
  leg comes near the door. `legPath` is still cached per `role|from|to` and leg timing is unchanged.
- Facing: a docked character (leg start or end at a building, or a leg of length 0) gets `heading` = `site.facing`
  from `placementAt`. `LineAgents` now always applies the frame's heading (idle and seated frames carry 0), and the
  pixel canvas already did. A robot at a dock therefore looks along +x, toward the street, with its face to the camera.
- Cameras (`cameraFrame.ts`). Pixel: target `[-3.0, 1.0, 1.4]`, position `[12.4, 18.1, 19.7]`, fov 30, distance 13 to 40
  (the start distance is 28.3 m, 4.8% farther than before, so the room is under 5% smaller). Line (orthographic): target
  `[-4.9, 0.9, 0.4]`, offset `[12.2, 8.1, 8.0]`, position = target + offset (`LINE_CAMERA.position`, used by
  `LineReplay`), fit width 18.4 m, fit height 12.7 m (4% smaller), zoom 22 to 140. Drag limits are unchanged (polar 0.75
  to 1.2, azimuth 0.4 to 1.55). All four signs are inside the picture on `/demo` at 738 x 518 and on `/cafe` at 1280 x 800
  below the header.
- Idle day: scouts 1 to 3 and the menu agent are all docked at Web from 11000 to 17475 ms of the loop (replay ms, which
  the idle hook runs at 1x). Their docks are 0.8 m apart along z, so no two share a spot.
- Measured on the dev server (software GL, headless) at the end of follow-up 5: `/cafe` line grey 50, colour 50, night
  20, pixel 58; `/demo` cafe view line grey 43, colour 43, night 18, pixel 61. These were later re-measured by web-qa
  after follow-ups 4 and 5 (see 9.14). Budget under 80 (line) and 150 (pixel).

### 9.14 A fifth tool building, "phone" (2026-12-18, follow-up 6, D-053)

Kai asked for a futuristic telephone pole and a phone booth. cafe-builder built them as a fifth tool building, "phone".
It began as a placeholder with no visitors; since D-056 the manager visits it (section 9.15). The plan is in `docs/WEB.md` "Cafe follow-up 6".

- **Site.** It replaces the last west backdrop building. Position first `[-11.8, 0, -4.5]` (footprint z -5.3 to -3.7); moved by the street spacing of 2026-12-21 to z 9.93, the far end of the street (see 9.15). Facing pi/2, footprint `[1.2, 1.6]`.
- **Pole.** A futuristic telephone pole. It first stood at x -11.4, z -5.0. By Kai's choice on 2026-12-18 it moved to beside
  the red post box at the cafe's front-door corner, at `TELEPHONE_POLE` (x -6.5, z 4.1) in `layout.ts`, with two cables to the
  cafe roof edge (x -5.55). It has a thicker shaft, glowing lime bands at y 1.2 and 2.2, a crossarm with three glowing nubs
  at y 2.7, and a tilted holo dish up to about 3.08 m. `TELEPHONE_POLE_HALF` (x 1, z 0.4) is its footprint half-size
  (shaft, crossarm and cable start), used by the street test.
- **Booth.** Glass, first at z -4.6 to -3.7 (it moved with the site), with a handset and a holo screen inside.
- **Slot and sign.** One slot (the site's stand), first at `[-10.6, 0, -3.95]`, now at z 10.48 (`slotZ`), set with the new optional `slotZ` on `ToolSpot`.
  It began with `docks` `{}` and `BUILDING_VISITORS.phone` `[]`; since D-056 the manager has the dock (9.15). The sign was at z -3.95 and moved with the site. The accent is
  `cafeBuildingAccent.phone` `#a0ad4a` (pixel colour `signal` `#b9c94a`).
- **Street changes.** `TOOL_STREET.farWalk` z0 is now -5.6. The near-pavement tree moved from z -2.3 to -3.0 so it does not
  hide a robot at the slot.
- **Cameras.** No reframe at the time (2026-12-18; the 2026-12-21 respacing was framed again by cafe-builder). Draw calls did not change from the cafe-builder's own count (line 49 and pixel 58 on /cafe).
- **Street layout note.** Section 9.13 lists four buildings. The street now has five; the others are unchanged.

web-qa results for follow-ups 4 and 5 (headless, software GL, busiest moment). These replace the older "measured" lines in
9.12 and 9.13.
- `/demo` cafe view: line grey 46, colour 46, night 20, pixel 61.
- `/cafe`: line 52, night 21 to 24, pixel 58.
- Test ceilings: `/demo` grey 48 and pixel 64; `/cafe` line 56, night 26, pixel 62.
- New specs: `cafe-street`, `cafe-clock` and `cafe-toolbar`, all on the CI list.

### 9.14b Street respacing, decor and building changes (2026-12-18, cafe-builder)

Section 9.13 and 9.14 give the first street numbers; these replace them where they differ.
- **Respacing.** Each building has a `TOOL_SPOTS` entry (centre z, reach, sign height and reach) and a `DOCK_ZS` entry (dock
  z values in `BUILDING_VISITORS` order) in `layout.ts`: Square z -2.2 (docks -1.4, -2.2, -3.0), Web 0.8 (2.0, 1.2, 0.4, -0.4),
  Weather 3.35 (3.35), Calendar 5.65 (5.65), Phone -4.8 (slot z -4.25, no docks). These numbers are from 2026-12-18; the street was respaced on 2026-12-21: Square -3.95 (docks -2.8, -3.6, -4.4), Web -0.1 (1.1, 0.3, -0.5, -1.3), Weather 3.4, Calendar 6.63, Phone 9.93 (slot 10.48, manager dock), `TOOL_STREET.z1` 12.2. `BUILDING_SCALE` (1.35) moved from
  `toolBuildings.ts` to `layout.ts`. `TOOL_STREET.z1` changed from 6.5 to 7.2 (the road and near pavement run further
  south). At that time the gaps were limited by a 9 m walk cap. Now the cap is 10 m for every building except the far phone booth, which has 14 m (9.15).
- **Street decor.** `STREET_DECOR` in `layout.ts` is the list (kind, position, optional turn): trees, lamp posts, a bike rack,
  bollards, a bin and a bench on the far and near strips. `web/app/cafe/room/streetDecor.ts` has one small maker per kind and
  places every item. Kinds: tree, planter, bench, bikeRack, bollards, lampPost, bin.
- **Square.** The logo now sits on the roof (`squareLogo` in `toolBuildings.ts`); the old `squareMark` is removed.
- **Web.** Redesigned as a data centre: a cooler block with a neon trim in the Web accent on the front.
- **Weather.** The sun is a mount on the building: `WEATHER_SUN_LOCAL` (x, y, radius) in the building's own units and
  `WEATHER_SUN` (world position, scaled by `BUILDING_SCALE`) in `layout.ts`. cafe-3d's sun glow (9.15) reads `WEATHER_SUN`.
- **Neon docks.** Each dock pad has a neon strip in its building's colour. The names are the `NEON` map in
  `room/colours.ts`: `neonSquare`, `neonWeb`, `neonWeather`, `neonCalendar`, `neonPhone`, each set to that building's
  `cafeBuildingAccent`.
- **Imports.** `room/colours.ts` imports `lib/contracts/cafe.ts` and `lib/theme.ts` by relative path, because the
  plain Node unit runner cannot resolve the `@/` alias from that file.
- **Night draw-call ceilings.** The line night ceilings in `tests/cafe-toolbar.spec.ts` went from 20 to 21 (`/demo` at
  its busiest) and from 26 to 27 (`/cafe` over the idle day) on 2026-12-18. The plug-in glow adds two instanced meshes
  (ground pools and upright auras) and the sun one merged mesh; merging the pools and auras would need hand-written
  billboard shaders to save one call.

### 9.15 Plugged in: neon at the dock, and a lit sun (2026-12-18, follow-up 7)

Kai: bots at a building should look "plugged in", lit in that building's colour; the Weather sun should glow. No camera
change. Renderer only, no new state.
- **Rule.** A robot is plugged in when its state is `away`, it is not walking, and it has a `destination` building
  (`plugBuilding` in `web/lib/cafe/plugGlow.ts`, unit-tested). It then lights in THAT building's accent
  (`cafeBuildingAccent`, brightened by `neonColour`: same hue, more saturation and lightness). An `away` robot with no
  destination (outside) keeps the old accent glow. Working at the desk is unchanged.
- **Short pulse.** On plugging in, `trackPlug` gives a pulse that fades from 1 to 0 over 0.7 s (flash towards white,
  bigger glow).
- **Line.** Day: the body becomes a flat neon-coloured copy of the solid (a second mesh, hidden otherwise, so vertex
  colours never shift the hue), dark neon edges, the back-face halo in neon. Night: dots turn neon and 1.4x bigger.
  Both: one instanced mesh of soft ground pools and one of soft upright auras behind each plugged robot
  (`app/cafe/PlugGlows.tsx`, 2 draw calls total, 0 when nobody is plugged). Day uses normal blending, night additive.
- **Pixel.** The blueprint look is swapped for a neon solid (same figure, vertex colours times the neon colour plus
  emissive) while plugged. The same pools and auras. Five fixed point lights, one per building, with intensity from
  the number of robots docked there (`app/cafe/PlugLights.tsx`; the count never changes, so no shader recompiles).
- **Sun.** `app/cafe/SunGlow.tsx` at `WEATHER_SUN`: a bright disc over the room's sun, a soft halo on the wall, a warm
  pool on the ground (all three are one merged mesh with per-vertex colour and alpha, so 1 draw call; the disc uses the texture's solid centre). Pixel adds one warm point light. Night is brighter. Numbers in `lib/cafe/sunGlow.ts`.
- **Where it is mounted.** `LineAgents` (line, both pages), `CafeReplay` (pixel `/demo`), `SunGlow` also in
  `CafeCanvas` pixel (the `/cafe` desk view, where robots do not walk, so only the sun shows there).
- **Draw calls (web-qa spec, headless).** `/demo` peak: line day 52, line night 24, pixel 64 (day and night).
  `/cafe`: line 47, pixel 61. Budgets: line 80, pixel 150.
- **Test.** `cafe-street.spec.ts` "every docked robot glows in its building's accent colour" now polls the chest hue
  against the Web accent (within 20 degrees) instead of a fixed time.
- **One tuning place.** All plug-in glow numbers live in `PLUG` in `lib/cafe/plugGlow.ts`. The neon colours are built
  once in `app/cafe/neonColours.ts` (`NEON_COLOURS`, building to `THREE.Color`; not the room's `NEON`, which maps a
  building to a colour name). One shared glow canvas texture (`app/cafe/glowTexture.ts`) serves the plug glows and the
  sun. The per-frame plug light update does not allocate.
- **Energy cord (2026-12-19).** While a robot is plugged in, a glowing tube runs from a socket on the building facade to
  the robot's back at chest height, in the building's neon colour. Maths in `lib/cafe/plugCord.ts` (unit-tested): ends,
  a quadratic curve that sags and bows sideways by `out` (0.1 m), and `stepCord` for the 0.3 s shoot-out and 0.25 s
  retract. `app/cafe/PlugCords.tsx` draws ALL cords as one instanced mesh with a custom shader: the tube is built on the
  GPU from per-instance start, control and end points, so no geometry is rebuilt per frame. Bright dashes (0.3 m) scroll
  from the building to the robot, and the plug-in pulse brightens the cord briefly. Reduced motion: no scrolling, a steady
  glow, and the cord appears and vanishes at once. Numbers in `PLUG.cord`: radius 0.1, `pixelRadius` 0.26, `socketY` 1.4.
  The per-frame update does not allocate: it walks `CAFE_ROLES`, caches the dock per building and rewrites the ends only
  when a robot's position changes. At most one cord per role (`CAFE_ROLES.length`).
- **Draw calls for the cord.** One mesh, front faces only (double-sided transparent meshes cost two calls), 0 calls when
  nobody is plugged. Measured +1 only while a robot is plugged in. The `/cafe` idle-day night ceiling in
  `tests/cafe-toolbar.spec.ts` went from 27 to 28 (measured 28). The `/demo` busiest-moment night ceiling went from 21 to 22
  so a plugged-in moment there cannot fail CI (measured 21; nobody is plugged in at that moment).
- **Cord route (2026-12-19, rework).** The cord now starts on the building facade (`TOOL_STREET.frontX`, 1.4 m up, at the
  dock's z) and hangs in an arc to the robot's back at chest height. Depth test is on, so the robot's body hides the plug
  end. Colour is the neon colour scaled by gain, dash and core, capped per channel, never mixed to white. Alpha is
  near solid (blending is normal day and night), so it shows as a coloured line over the line-night dots. The ground
  pool and aura are always drawn at `PLUG.cord.glowKeep` (35%); they only show while a robot is plugged, so the cord
  stays the brightest thing at the dock. Pixel uses `pixelRadius`.
- **Facing assumption.** `socketPoint` and the facade plate assume every site faces PI/2 (toward the street).
- **Known limit.** In pixel the cord is still hard to tell from the neon-lit robots and the green Web building.
- **Line loop destination.** The line-art cafe loop (`lineTimeline.ts`) sends its one scout (`scout_2`) to the Web
  building. The destination is the constant `LINE_DESTINATION`, not read from data.

### 9.16 Eastern Time clock by the door, a matcha cart, chair legs (2026-12-19, cafe-builder)
Kai asked for the clock to come out of the door glass and to replace the framed picture by the door, to show both
hands and digits in Eastern Time, and for a matcha set behind the manager.
- **Place.** `WALL_CLOCK` (`layout.ts`) is on the left wall (`wall "left"`, `z -0.975`, `y 1.8`, `size 0.42`) where
  the framed print was; `LEFT_WALL.prints` is empty. A dark digit panel sits under the face (`panel`). The size
  leaves about 0.065 m to the window and to the chalkboard.
- **Ticking.** The clock checks every 1 s in both motion modes and reads Eastern Time once per tick
  (`easternClock`, then `cafeClockHandsFrom` and `cafeClockTextFrom`). Under reduced motion the second hand is hidden,
  the hands and digits repaint only when the minute text changes, and the click spin does nothing, so the digits
  never lag the real minute.
- **Eastern Time.** `easternClock(date)` in `lib/contracts/cafe.ts` uses one module-level `Intl.DateTimeFormat` with
  `America/New_York` and returns hours, minutes, seconds and `EST`/`EDT`. The hands, the digits and `data-clock`
  all use it, so the clock shows Eastern Time whatever the viewer's zone. `data-clock-zone` holds `EST` or `EDT`.
- **Digits.** `lib/cafe/clockDigits.ts` holds the seven-segment layout and `litSegments(text)`. Pixel merges the 28
  segments and the colon into the clock face geometry and rewrites only their vertex colours when the minute text
  changes; line draws lit segments in the same `lineSegments`. No draw call added, no per-frame text or texture.
- **Matcha cart.** `room/matcha.ts`, placed by `MATCHA_STATION` (x -3.95, z -2.4, 1.4 x 0.55 m) behind the manager:
  tray, matcha-green bowl, whisk on its stand, scoop, tin, iron kettle and a lower shelf. Items are scaled one by one
  so they read in pixel; whisk and scoop are still below one art pixel at the default camera. Merged into the room
  meshes. `cafe-matcha.test.ts` checks it clears the manager and every walk path.
- **Chair legs.** The upholstered chair's legs were 0.2 m under a seat starting at 0.37 m; they now reach the seat.
- **Facade sockets.** Each tool building has a dark plate with a neon inset at every dock, 1.4 m up on the facade,
  where the cord in 9.15 starts.
- **Tests.** `cafe-clock.spec` pins UTC instants (10:10 EDT in June, 10:10 EST in January) and checks a Tokyo browser
  still shows Eastern Time.

### 2026-12-19: more room between the street buildings

- **Why.** The buildings are drawn at BUILDING_SCALE 1.35, but the old layout and its test measured unscaled footprints
  0.2 m apart, so the drawn gaps were only 0.05 to 0.17 m. The test now measures the scaled footprints and needs at least
  0.9 m. The buildings keep their size; they moved apart (about 1 m of visible gap between each pair).
- **New order along the street.** Square, Web, Weather, Calendar, then the phone booth at the far end. The phone moved from
  the cafe-back end (z -4.8) to the end (z 9.93, stand at z 10.48), because the cross street runs at the old spot and the
  nine docks must stay close to the door. The street (`TOOL_STREET` z1 12.2, far sidewalk to z 11.9) and the street decor
  were extended and moved into the gaps between docks so nothing stands on a dock.
- **Walk limit raised from 9 m to 10 m.** Five buildings with 1 m gaps need about 16 m of street; with the door at z 1.0 the
  furthest dock (Square at z -4.4, Calendar at z 6.63) is about 9.9 m of walking from the door. Docks inside a building
  were also shifted toward the door end to keep it under 10 m. Docks may now sit on the far sidewalk anywhere in its z range,
  not only in front of the road.
- **Cameras.** The street is now about 16 m long, so the Phone chip fell off the default frames. `cameraFrame.ts` moved both
  targets about 2 m up the street and zoomed out about 20 percent (pixel position and target, line fit width 22.4 and
  height 14.7).
- **Tree removed.** The backdrop tree at (-7.1, 2.9), 1.3 m from the telephone pole (-6.5, 4.1), next to the door. The near
  strip tree at the old z 6.95 was a different, farther tree and stays (now at z 11.7, the end of the strip).

### 9.17 The mission board (2026-12-25, D-058)

A lit board above the counter that shows, at a glance, how far the mission in the view has got. It does the job of the
"mission title banner" and "scoreboard ticks" that section 5 planned and nobody built. Built on 2026-12-25: the rules
(`web/lib/cafe/missionBoard.ts`), the prop (`room/shell.ts`, `room/MissionBoardLamps.tsx`) and the wiring.
`buildCafeTimeline` puts one board on every frame, so the board follows the same replay clock as the characters and
goes back when you scrub back.

- **What it shows.** Seven lamps in a row, one per stage of the agent graph, left to right: Scouts, Scores, Prices, Forecast,
  Draft, Check, Approval. Under them one long strip in the colour of the mission's status. No text on the board: at 30%
  resolution it would be unreadable (9.5). The words are in visually hidden HTML for screen readers (Text equivalent, below).
- **Lamp states.**

| State | Colour | Meaning |
| --- | --- | --- |
| `todo` | dark plate | not started, or never reached |
| `active` | orange `#f97316` | an agent is working on it |
| `waiting` | yellow `#ffe066` | waits for the owner (Approval only) |
| `done` | light green `#7fe3a0` | finished |
| `stopped` | red `#dc2626`, and only the bottom 45% of the lamp is lit | an error, a check that did not pass, or a rejection |

  The half-height lamp is there so that red against green is not the only difference.
- **Strip.** `MISSION_STATUS_LIGHTS`: queued dark, running orange, waiting for approval yellow, done green, failed and
  cancelled red.
- **Rules (`buildMissionBoards`, one board per number of shown events).** Everything comes from the event at hand, so the
  board never shows a result early:
  - A lamp goes `active` at its agent's `task_started`. Prices starts with the menu agent and ends with the pricer.
  - Scouts is done at the scout to manager handoff (the merge), because one scout's `task_finished` is not all three.
    Scores, Prices, Forecast and Draft are done at their agent's `task_finished`.
  - Check is done only at `approval_requested`. The checker's `task_finished` proves only that it gave a verdict, and the
    verdict is in the payload, which the browser never gets.
  - When the drafter starts again, Draft goes back to `active` and Check back to `todo`. On the demo you see the
    checker send draft 1 back: the row steps from five lamps to four, then on again.
  - An `error` stops that agent's lamp until it starts again. A scout's or the menu agent's error does not: the mission goes on
    with what the others found.
  - `approval_requested` sets the status to waiting for approval, and `mission_finished` right after it does not change
    that. `approval_decided` makes it done or cancelled. Only then, or at the mission's end, is the stored
    `mission.status` read. At the end any lamp still `active` becomes `stopped`.
  - At the end of a `failed` mission where Scores never left `todo`, Scouts is `stopped`, even after the scout to manager
    handoff: that handoff is also logged when every scout errored and found nothing.
- **Label.** `missionBoardLabel`: the title of a demo mission, cut at 60 characters; for a real mission always "Owner's mission",
  so an owner's request text never enters the board. The board holds no cost, no count from the business and no event
  summary.
- **Where it stands.** On top of the back wall, above the wall map, on two short posts, like a cafe's overhead menu.
  Numbers for `MISSION_BOARD` in `layout.ts` (metres):

| Part | Values |
| --- | --- |
| Case | centre [-3.45, 3.4, -3.5], 3.7 wide, 0.95 high, 0.08 deep: x -5.3 to -1.6, y 2.925 to 3.875 |
| Posts | x -4.65 and -2.25, 0.08 square, y 2.86 (the wall's cap) to 2.925 |
| Lamp i (0 to 6) | centre x -4.95 + 0.5 i, y 3.52; 0.36 wide, 0.5 high |
| Status strip | centre x -3.45, y 3.08; 3.36 wide, 0.2 high |
| Lit faces | z -3.44 (the case front is z -3.46, the unlit plates end at z -3.445) |

  - Why there: nothing in the room is above 2.86 m and both cameras look down, so no object can stand between the
    camera and the board at any allowed angle, and the board, standing in the wall's plane, hides only the street
    behind the wall. No other free wall is wide enough: the map, windows, shelves and door take the rest.
  - Calculated from `PIXEL_CAMERA`: in a 738 x 512 canvas a lamp is about 2.3 x 3.6 rendered pixels
    with a gap just under 1, and the board spans x 460 to 544. In a 358 px wide phone canvas its right edge is at about 354,
    so it must not get wider or move right.
  - The speech bubble avoids the board where it can. The board has the lowest weight (1), so a bubble can still cover it
    (see the bubble points below).
- **Drawing.** The case and seven unlit plates plus the strip's plate are ordinary room blocks, so they cost no draw call
  and appear in both arts. The lit faces are one instanced mesh (8 instances, 1 draw call) shared by both canvases. Nothing
  animates, so reduced motion needs no special case.
- **Pages.** `/demo` and the ops replay show the bundle's mission. `/cafe` is not live data: in line art it plays the made-up idle
  day, whose mission has no checker, so it ends with five lamps of seven. In pixel art `/cafe` has no mission at all, so
  the board stays dark.
- **Text equivalent.** The canvas wrapper is `role="img"`, which hides its children from screen readers, so the text sits
  beside it: `web/app/cafe/MissionBoardAlt.tsx` renders `missionBoardSummary(board)` and one `missionStepLine(id, state)`
  per step, test id `CAFE_TEST_IDS.missionBoard`. `CafeReplayView` (replay and `/demo`) and `IdleLineReplay` (`/cafe`
  line) mount it. It is visually hidden. A visible version for sighted users on the replay and demo pages is not built;
  if one is added with the same test id, this one must be removed from `CafeReplayView`. It is not a live region: at 20x
  it would talk over everything else.
- **The manager's bubble hangs below it (2026-12-25).** The manager stands in front of the wall map, so a bubble over its
  head covered the map and its pins, also in the last frame of the demo. `bubbleHangsBelow(role)` in `placement.ts` puts
  that one bubble under the robot's feet, in both arts. Every other bubble prefers to stay above its robot (see the next points).
- **A bubble never leaves the canvas (2026-12-26).** One rule for both arts and `/cafe`:
  `placeCafeBubble` in `web/lib/cafe/bubblePlace.ts`. It takes the robot's head and feet in canvas pixels, the bubble's
  size, the canvas size, `preferBelow` and an optional `avoid` list, and returns `{ left, top, below }`.
  - Sideways: centred on the robot, then pushed in so it stays 4 px (`BUBBLE_EDGE`) from each edge.
  - Up or down: it takes its preferred side. If it does not fit there and fits on the other side, it flips. If it fits
    on neither, it keeps the preferred side and is pushed inside. Below starts 6 px (`BUBBLE_GAP_BELOW`) under the feet.
  - Width: at most 320 px and never more than the canvas less 8 px. Text wraps. Nothing is cut with "...".
  - A robot outside the view keeps its bubble at the nearest edge.
  - `web/app/cafe/bubbleNode.ts` measures the bubble and writes its style inside the frame loop, so there is no React
    state per frame and no extra draw call.
  - In the page the bubble is `[data-cafe-bubble]`, with value `above` or `below`. Before its first placement it has
    no such attribute. Hidden means `opacity: 0`.
- **A bubble keeps clear of the building signs (2026-12-26).** Signs could already be covered before the wrapping change
  (the bubble had the same anchor above the head, on one line). Two-line bubbles made it worse.
  - `avoid` is a list of screen boxes `{ left, top, width, height, weight }`. `web/app/cafe/bubbleKeepClear.ts` builds
    it each frame: the five building signs (label size plus 2 px, `BUBBLE_SIGN_CLEAR`), the speaking robot, the mission
    board and, for the manager only, the wall map (`bubbleKeepsWallMapClear(role)` in `placement.ts`). Weights are in
    `BUBBLE_AVOID_WEIGHT`: sign and wall map 100, robot 10, board 1. The board is avoided where possible and can still
    be covered, because any other box outweighs it.
  - Order: the usual place, if it covers nothing. Else the other side (above or below). Else the closest spot to the
    robot that covers nothing, moved sideways by at most one bubble width, up or down, or both. If nothing is free,
    the spot with the smallest weighted overlap. Overlaps of 0.5 px or less do not count (`BUBBLE_TOUCH`).
  - So a robot plugged in at a building usually gets its bubble below its feet.
  - With no `avoid` list the result is the same as before.
  - The choice is made fresh each frame, so a bubble can jump from one side to the other while its robot walks past a
    sign.
  - First frame of a new canvas (first load or art switch). Signs and bubble are both placed by projecting a 3D point
    with the camera, which means turning a point in the room into a point on the screen. Two things went wrong there:
    - The signs started as `display: none`, so they measured 0 x 0 when the bubble was placed first, and the bubble
      could sit on a sign for one frame. They now start as `visibility: hidden`, so they have their real size at once.
    - The camera was not ready. `OrbitControls` turns it in a frame callback (a function run before every draw) at
      priority -1, lower numbers first. The matrix that projection reads (`matrixWorldInverse`) is only rebuilt when
      the frame is drawn, after all callbacks. So on a canvas's first frame the points were projected with an unturned
      camera.
  - The fix is in `BuildingLabelProjector`: it calls `camera.updateMatrixWorld()` before projecting, and it runs at
    priority -0.5. That is after the camera is turned and before the callbacks that place the bubble (priority 0), so
    they read the rebuilt matrix too. It does not depend on where the component is mounted. A new bubble placer must
    keep a priority above -0.5, and every canvas with a bubble needs the projector.
  - Checked (2026-12-26):
    - The committed tests in `web/tests/demo.spec.ts` scrub `/demo?view=cafe`, paused, to chosen moments with a robot
      at a tool building, at 1280 and 390 px in both arts, by day.
    - The committed art switch tests switch art while playing, in both directions at 1280 and 390 px, by day, at one
      moment of the demo. From the first bubble frame no bubble was on a sign, and the signs on that first frame were
      within 1 px of where they settle. 20 of 20 runs passed.
    - A one-off script recorded every frame of a fresh load of `/demo?view=cafe` and `/cafe`, both arts, at 1280 and
      390 px, 3 loads each. No bubble was on a sign and no sign moved. With the `updateMatrixWorld` line taken out,
      the same script saw signs 160 to 574 px off.
    - Committed tests also check that on a fresh load of `/demo?view=cafe` (both arts, 1280 and 390 px) the signs
      first show where they settle. They were not run against the unfixed code.
  - Not checked: overlap with the robot, board and wall map; art switches at night; window sizes in between; dragged
    cameras; `/cafe` (no committed test for bubbles against signs). The board and wall-map keep-clear areas are
    bounding rectangles, larger than the slanted panels as drawn.
  - At 390 px some signs do not fit (measured on a fresh load of `/demo?view=cafe`). Pixel art: the Calendar and Phone
    signs are fully outside the canvas and Weather is 1 px over. Line art: Phone is 3 px over.
- **Checked on screen (2026-12-25).** `/demo` at 1280 px by day, both arts, at 0, 35, 65, 85 and 100% of the replay and
  back at 35%: the lamps and the strip read apart, and the wall map and its pins stay clear.

## Sources
- Blender glTF exporter options for 5.2: https://github.com/KhronosGroup/glTF-Blender-IO/blob/blender-v5.2-release/addons/io_scene_gltf2/__init__.py
- npm registry (`npm view`), 2026-12-16: https://www.npmjs.com/package/three, https://www.npmjs.com/package/@react-three/fiber,
  https://www.npmjs.com/package/@react-three/drei, https://www.npmjs.com/package/next, https://www.npmjs.com/package/gltfjsx,
  https://www.npmjs.com/package/@gltf-transform/cli
- R3F installation and React pairing, Next.js note: https://r3f.docs.pmnd.rs/getting-started/installation
- drei `useAnimations`: https://drei.docs.pmnd.rs/abstractions/use-animations ; `useGLTF`: https://drei.docs.pmnd.rs/loaders/gltf-use-gltf
- gltfjsx (`--transform`, `--types`, `--instance`): https://github.com/pmndrs/gltfjsx
- glTF Transform CLI: https://gltf-transform.dev/cli
- Blender 5.2 LTS: https://www.blender.org/releases/5-2/
- three.js `AnimationAction` and `SkeletonUtils`: https://threejs.org/docs/
- Asset pages: linked in section 3 tables. Poly Pizza licence mix: https://app.cinevva.com/guides/free-3d-model-sites

### 9.15 The manager calls from the phone booth (2026-12-21, D-056)

When a mission ends the worker texts Kai on Telegram and logs a `tool_call` then a `tool_result` for tool `telegram`,
both by agent "manager". The cafe view now shows this as a trip.

- `telegram` is in `REPLAY_TOOLS`; `TOOL_BUILDINGS.telegram` is `"phone"`; `BUILDING_VISITORS.phone` is `["manager"]`.
- The phone has one dock at the booth slot, z 10.48 (`DOCK_ZS.phone` in `layout.ts`).
- The timeline needed one change. `visit()` already works for any character, so the `tool_call` sends the manager away
  to the phone. Nobody else logs a `task_finished` for the manager, so the matching `telegram` `tool_result` brings it
  back (it walks in as "back with results"). If the replay ends first, the mission-end rule brings it back as for
  everyone.
- The walk from the door to the booth is about 13.8 m, longer than the 10 m limit for the other docks, because the
  booth is at the far end of the street. The street test names two limits, `DOOR_WALK_LIMIT` (10 m) and
  `FAR_BUILDING_WALK_LIMIT` (14 m, phone only). Every walk takes the same time, so the speed is distance divided by
  walk time: the longer street makes the walker cover more metres in that time, nothing is special about the manager.
- The worker logs the call and the result back to back (a few ms apart; demo has no network call) and they are the
  last events of a mission. A walk is capped by the gap to its next state change and by the end of the replay, so the
  trip would have shrunk to nothing. The replay clock (`buildTimeline` in `lib/replay/timeline.ts`) now holds time for
  it: at least `phoneWalkMs + phonePauseMs` (2.5 s + 1.5 s) after a telegram call, at least `phoneWalkMs` (2.5 s)
  after a telegram result, and the same added to `durationMs` when such an event is the last one. At 1x the manager
  walks out for 2.5 s, stands at the booth for 1.5 s, and walks back for 2.5 s. At faster speeds the walk is capped by
  the gap like every other walk. `REPLAY_LIMITS.phoneWalkMs` must equal `CAFE_TIMING.walkRealMs` (a unit test checks it).
  This lengthens the ops timeline by up to 4 s for a mission that ends with a text.
- The test margin in `cafe-trips.test.ts` (web leg longer than square leg minus N) went from 3 to 5 because the Square
  docks moved in the respacing (z -2.8, -3.6, -4.4 instead of -1.4, -2.2, -3.0), so the Square walk got longer.
- The demo bundle recorded on 2026-12-24 (D-057) holds the `telegram` pair, so `/demo` shows the call. Nothing is
  sent: the result says "Demo mission: the call is shown, but no text is sent." Before that date the bundle had no
  telegram event. The bundle is generated by `npm run demo:export` from a recorded mission and marked "do not edit";
  a hand-added event would not be a recording.
