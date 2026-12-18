# Web crew: who builds what in `web/`

Six subagents build the website. They never write the same file, and each one builds on what the one before it
handed over. This file is the rulebook. `web-architect` keeps it current; everyone reads it before starting.

## 1. Who owns which files
Only the owner writes to a path. Everyone may read everything.

| Subagent | Job | Owns (may write) |
| --- | --- | --- |
| `web-architect` | Plans pages and routes, defines the shared contracts (data shapes, theme), manages packages and config | `docs/WEB.md`, `web/lib/contracts/`, `web/lib/theme.ts`, `web/package.json`, `web/package-lock.json`, `web/next.config.ts`, `web/tsconfig.json`, `web/eslint.config.mjs`, `web/.gitignore` |
| `web-data` | Server side: reads Postgres, API routes, the live event feed, the crew activity reader; from step 11 the shared replay logic (clock, city table, map projection and outline); from step 13 the demo export | `web/lib/server/` (includes `web/lib/server/crew/` and `web/lib/server/ops/`), `web/app/api/` (includes `web/app/api/crew/` and `web/app/api/ops/`), `web/lib/replay/`, `web/lib/demo/`, `web/scripts/` |
| `web-ui` | The ops view, the /crew page, the public /demo page and shared UI: pages, components, layout, global CSS | `web/app/page.tsx`, `web/app/layout.tsx`, `web/app/globals.css`, `web/app/ops/`, `web/app/crew/`, `web/app/demo/`, `web/components/` |
| `cafe-3d` | The look of the cafe view: art style, materials, blueprint effect, camera, lights, characters, the events-to-character-state module | `web/app/cafe/` (except `room/`), `web/app/styles/`, `web/lib/cafe/` (except `layout.ts`), `web/public/cafe/` (except `room/`), `blender/` (except `room/`), `docs/CAFE_VIEW.md` |
| `cafe-builder` | The cafe room itself: floor plan, desk and prop positions, walls, bar, desks, booths, plants, lamps, door | `web/lib/cafe/layout.ts`, `web/app/cafe/room/`, `blender/room/`, `web/public/cafe/room/` |
| `web-qa` | Browser tests, accessibility and performance checks of the finished pages | `web/tests/`, `web/playwright.config.ts`, `web/demo-capture/` (git-ignored, step 13) |

A new path belongs to nobody until `web-architect` adds it to this table.

**Why `web/lib/replay/` belongs to `web-data` (step 11, D-040):** it is pure TypeScript with node:test unit tests,
like `web/lib/server/ops/rows.ts`, and it has two readers: `web-ui` (the replay page, step 11) and `cafe-3d` (the
cafe replay, step 12). Those two run side by side, so neither may own it, or one would edit a file the other is
reading mid-run. `web-data` runs before both in every web step, so the clock is finished before either reads it,
and the pin rules (server) and the pin placement (clock) stay with one owner. No React, no fetching, no
`server-only` or `pg` in this folder: the browser and the static public demo (step 13) import it.

**Step 12 paths (cafe view of a replay, D-041).** No new folder; every path sits in a folder that already has an owner:
| Path | Owner | What |
| --- | --- | --- |
| `web/lib/contracts/cafe.ts` | `web-architect` | frame, props and text shapes for the cafe replay |
| `web/lib/cafe/cafeTimeline.ts` | `cafe-3d` | the pure events-to-character-state module (`buildCafeTimeline`, `cafeFrameAt`, `walkProgress`, `handoffVisible`, `characterEvents`), plus `tripRoute.ts`, `placement.ts`, `cameraFrame.ts` and `staticFrame.ts` for the building walks and framing |
| `web/lib/cafe/wallMap.ts` | `cafe-3d` | pure: map viewBox (x, y) to a point on the wall map's paper |
| `web/app/cafe/CafeReplayView.tsx`, `web/app/cafe/CafeReplay.tsx` (and any helper beside them) | `cafe-3d` | the client-only 3D room for a replay: walking characters, wall-map outline and pins, handoff line, bubble |
| `WALL_MAP` in `web/lib/cafe/layout.ts`; the frame mesh in `web/app/cafe/room/` | `cafe-builder` | where the wall map hangs, and its frame and paper |
| `web/components/CafeStaffList.tsx`, `web/components/AgentReplayPanel.tsx` | `web-ui` | the HTML staff list (text equivalent of the canvas) and the agent panel |
| the toggle in `web/app/ops/[id]/replay/ReplayView.tsx` | `web-ui` | "Cafe view / Ops view" |
| `toReplayEvent` in `web/lib/server/ops/rows.ts`, `replayFor` in `web/lib/server/ops/queries.ts` | `web-data` | `handoffFrom` / `handoffTo` |

**Step 13 paths (public demo, D-042):**
| Path | Owner | What |
| --- | --- | --- |
| `web/lib/contracts/demo.ts`; `ReplayPlayerProps`, `ReplayStatusNote` in `replay.ts`; `demoColor` in `theme.ts` | `web-architect` | allow-list, guards, texts, test ids, the player's props |
| `web/lib/demo/exportDemo.ts` | `web-data` | pure: `rebuildDemoBundle(raw)` and `demoExportProblems(bundle, demoModeValue)`; no `fetch`, no `fs`, no `server-only` |
| `web/lib/demo/demoBundle.ts` | `web-data` (written by the script only, never by hand) | `export const DEMO_BUNDLE: ReplayBundle = <JSON>;` |
| `web/scripts/export-demo.ts` | `web-data` | `npm run demo:export -- <missionId>`: fetch, rebuild, guard, write |
| `web/components/ReplayPlayer.tsx` (+ its own `.module.css` and CSS variables) | `web-ui` | the player split out of `ReplayView`, `ReplayPlayerProps` |
| `web/app/ops/[id]/replay/ReplayView.tsx` | `web-ui` | keeps the fetch, the back link, loading and error; renders `ReplayPlayer` |
| `web/app/demo/page.tsx`, `web/app/demo/DemoView.tsx` | `web-ui` | the public page |
| `web/tests/unit/demo-*.test.ts`, `web/tests/demo.spec.ts` | `web-qa` | the bundle test, the refusal test, the page test |
| `web/demo-capture/` | `web-qa` | optional capture, git-ignored |

**Step 13 follow-up (2026-12-17, Kai in chat): cost on /demo, and the approved demo mission.** Kai decided that
/demo shows the cost per mission, that the title "Demo: spring events in Virginia" stays, and he approved the demo
mission (`414393f0-1bbe-40dd-adea-a91d4a8f3775`, now `done`, with one new event by `owner`, type `approval_decided`,
about 3 h after `mission_finished`). No new path; every file below already has its owner:
| Path | Owner | What changes |
| --- | --- | --- |
| `web/lib/contracts/demo.ts`, the `showCost` comment in `replay.ts` | `web-architect` (done) | `demoCostText(costUsd)`, `DEMO_TEXT.realMissionCost`, `DEMO_TEXT.ownerApproved`, `demoOwnerDecided(events)`, `demoStatusNote(bundle)` (now takes the bundle, not the status), `DEMO_TEST_IDS.cost` and `.ownerApproved` |
| `web/lib/demo/demoBundle.ts` | `web-data` | re-export only: `npm run demo:export -- 414393f0-1bbe-40dd-adea-a91d4a8f3775` (dev server on 127.0.0.1:3000). No code change: `done` is in `DEMO_ENDED_STATUSES`, `approval_decided` is in the event-type list, any agent string is accepted, cost is still 0 |
| `web/app/demo/DemoView.tsx`, `web/app/demo/page.tsx` | `web-ui` | `demoStatusNote(DEMO_BUNDLE)`; one `<p data-testid={DEMO_TEST_IDS.cost}>{demoCostText(DEMO_BUNDLE.mission.costUsd)}</p>` under the banner; `showCost` stays `false` |
| `web/tests/demo.spec.ts`, `web/tests/unit/demo-bundle.test.ts` (and `demo-production.spec.ts` if it checks the status line) | `web-qa` | the cost line, the approved line, 174 events, the replaced "no dollar cost" test |

Order, one at a time: `web-data` (re-export) --> `web-ui` (page) --> `web-qa` (tests). `cafe-3d` and `cafe-builder`
are skipped: `cafeTimeline.ts` already gives `owner` no character (its `approval_decided` only sets the manager
idle, and it comes after `mission_finished`), and the feed already shows it as "Owner" through `opsAgentLabel()`.

**Cafe door animation (step 12 follow-up, 2026-12-17, Kai in chat: "a door animation for when they open and close
the door").** The glass front door in the left wall (`DOOR`, z 1.0, 0.9 wide, 2.0 high) swings open while a walker
passes it and shuts behind them. Today it is a picture on a solid wall. No new path, no package, no new data: the door
reads the same `CafeFrame` and `tRef` as the walkers.
| Path | Owner | What changes |
| --- | --- | --- |
| `web/lib/contracts/cafe.ts` | `web-architect` (done) | `CAFE_DOOR` (`fullOpenMetres` 0.3, `easeMetres` 0.5, the `data-door` test attribute), `CafeDoorOpenRef`, `CafeRoomProps`, `doorOpenness` in the function list |
| `DOOR_SWING` in `web/lib/cafe/layout.ts`; `CafeRoom.tsx`, `shell.ts` and a new `Door.tsx` (or similar) in `web/app/cafe/room/` | `cafe-builder` | a real doorway and a hinged leaf that `CafeRoom` turns from `doorOpen` |
| `doorOpenness` in `web/lib/cafe/cafeTimeline.ts`; `web/app/cafe/CafeReplay.tsx`; `docs/CAFE_VIEW.md` 9.8 | `cafe-3d` | the pure openness function, driving the ref, reduced motion, the `data-door` attribute |
| `web/tests/unit/cafe-timeline.test.ts` (or a new `cafe-door.test.ts`), the step 12 cafe browser spec or `web/tests/demo.spec.ts` | `web-qa` | unit tests of `doorOpenness`, a browser check of `data-door`, draw calls |

- **The seam.** `CafeRoom` takes `doorOpen?: CafeDoorOpenRef` (`{ readonly current: number }`, 0 shut .. 1 open),
  typed by `CafeRoomProps`. `cafe-3d` writes `doorOpen.current` in `useFrame`; `CafeRoom` reads it in its own
  `useFrame` and sets the leaf's `rotation.y`. No React render per frame, the same pattern as the walkers. `cafe-3d`
  never learns the hinge or the angle; `cafe-builder` never learns who walks. No `doorOpen` (on `/cafe`, the concepts
  page) = shut.
- **How open (pure, `cafe-3d`).** `doorOpenness(characters, t, reducedMotion = false)` in `cafeTimeline.ts`. Per
  character with a walk and `0 < walkProgress(walk, t) < 1`: `d = |p x L - doorAt|` metres, where `L` is the role's
  route length (seat plus `layout.ts` route, the same path `CafeReplay` walks) and `doorAt` is the route distance to
  the door plane `x = -FLOOR.width / 2` (= distance to `WP_DOOR` + 0.5, because every route's last leg `WP_DOOR` to
  `WP_OUTSIDE` runs straight along -x at `DOOR.z`). Value 1 when `d <= 0.3`, smoothstep down to 0 at `d = 0.8`;
  the door takes the largest value. Measured in metres along the route rather than in ms, because then it needs no
  timer and no saved state: it is right at every speed and when scrubbing backwards; a 0 ms walk (a jump, common at
  60x) never moves it; and with nobody mid-walk it is 0, so it is shut at the start and the end of every replay. On
  the demo mission the door is open about 1.5 s real per pass at 1x and about 0.15 to 0.6 s at 20x (walks there last
  190 ms to 1.1 s real), so judge the look at 1x or 5x.
- **The swing (`cafe-builder`).** `DOOR_SWING` in `layout.ts`: hinge on the BACK edge (`z = DOOR.z - DOOR.width / 2`
  = 0.55) at the wall's INNER face (`x = -FLOOR.width / 2` = -5.5), opening INWARD (free edge goes to x > -5.5) by
  85 degrees, so the open leaf stands out into the room along +x beside the doorway's back jamb, clear of the lane
  (z 1.0), the door table and the doormat. The plan first said outward, but an outward leaf sat behind the wall and
  could not be seen from the camera (checked on screen 2026-12-17), so it was changed to inward. From the default
  camera the open leaf is still seen nearly edge-on (a thin dark strip); Kai accepted that look.
- **The doorway.** The left wall slab becomes three: z -3.5..0.55 and 1.45..3.5 at full height, and a lintel over
  the door (y `DOOR.height`..2.8) with the transom window drawn on it. The skirting splits the same way. The jambs,
  head and sill stay in the room's block list.
- **The leaf.** Its own `<group>` at the hinge holding its own `<Blocks blocks={leafBlocks} shadows={false} />` (frame,
  glass panel, handle, sign, in coordinates relative to the hinge). It is NOT in the room's big instanced list:
  turning it there would rewrite instance matrices every frame. Cost: about 2 draw calls (one solid, one glass mesh).
- **Reduced motion (`prefers-reduced-motion: reduce`).** The door snaps: `doorOpenness(..., true)` returns 1 for any
  value above 0, else 0. Not "stays still": the walkers still walk (the replay is the content), and a door that never
  opens would show them passing through closed glass. A snap carries the same fact with no swing. `cafe-3d` reads the
  media query once on mount (the canvas is client only).
- **A way to check it.** `CafeReplay` sets `data-door="open"` / `"closed"` (`CAFE_DOOR.testAttr`, `.testOpen`,
  `.testClosed`) on the canvas wrapper, written only when the value flips (not every frame). `web-qa` and Kai (dev
  tools) can watch it.

Order, one at a time (`cafe-builder` and `cafe-3d` never together):
```
web-architect (done) --> cafe-builder (doorway, DOOR_SWING, hinged leaf, doorOpen prop)
                     --> cafe-3d (doorOpenness, drive the ref, reduced motion, data-door, CAFE_VIEW.md 9.8)
                     --> web-qa (unit + browser + draw calls) --> test-runner, reviewer, privacy-check
```
`cafe-builder` goes first so `cafe-3d` can pass `doorOpen` to a `CafeRoom` that already takes it. Until `cafe-3d` runs
the door is simply shut, so nothing is broken in between. `web-data` and `web-ui` are skipped: no data or page change.

Done when: `npm run typecheck`, `npm run lint` and `npm run test:unit` pass; on `/demo?view=cafe` at 5x scout 1's
door opens as it reaches the door, shuts behind it, and the same happens on the way back; at 20x and 60x it never
stays open; scrubbing to the start and to the end shows it shut; with reduced motion it snaps with no swing;
`data-door` goes `open` then `closed` while a scout walks; draw calls stay under 150 at `busiestMs` (88 before, about
90 expected) and on `/cafe`; `/cafe` and `/cafe/room/concepts` show the door shut and nothing else moved.

**Cafe upgrade (step 12 follow-up 2, 2026-12-17, Kai in chat).** More decor and background, a light switch by the
door that turns the cafe from day to night, less copy-paste (different plants, chairs, laptops and people), a page of
10 character styles to pick from, and a menu on a character (hover, then click or right-click) to "send it off" and
"configure it". Kai asked for a swarm, so crew members whose files do not overlap run at the same time (waves below).
Kai's rule of the same day applies to every file here: **no comments in code**. The why lives in this section and in
`docs/CAFE_VIEW.md`; the new contract files have no comments, so their notes are in the table below.

New contract files (web-architect, done) and who produces and reads each piece:
| Piece | File | Produced by | Read by |
| --- | --- | --- | --- |
| `CafeLightingMode` ("day" / "night"), `CAFE_LIGHTING_MODES`, `CAFE_LIGHTING` (`defaultMode` "day", `storageKey` "open-kitchen:cafe-lighting", `testAttr` "data-lighting"), `CAFE_LIGHTING_TEXT`, `CAFE_LIGHTING_TEST_IDS.button`, `isCafeLightingMode`, `toggleCafeLighting`, `readCafeLighting(storage)`, `writeCafeLighting(storage, mode)` | `web/lib/contracts/cafeLook.ts` | web-architect | web-ui (the state and the button), cafe-3d (lights, background, `data-lighting`, /cafe), cafe-builder (night windows and lamps, the switch mesh), web-qa |
| `CafeAppearance` (`skinTone`, `hairStyle`, `hairColour`, `outfitColour`, `accessory`, `build`) and the option lists `CAFE_SKIN_TONES`, `CAFE_HAIR_STYLES`, `CAFE_HAIR_COLOURS`, `CAFE_OUTFIT_COLOURS`, `CAFE_ACCESSORIES`, `CAFE_BUILDS`; `CafeAppearanceTable` | `web/lib/contracts/cafeLook.ts` | web-architect (types); cafe-3d (the one table, `CAFE_APPEARANCE` in `web/lib/cafe/appearance.ts`) | cafe-3d (figures), web-qa (determinism test) |
| `CafeCharacterStyleNumber` (1..10), `CAFE_CHARACTER_STYLE_PICK` (null until Kai picks), `CafeCharacterLook`, `CafeFigureProps` | `web/lib/contracts/cafeLook.ts` | web-architect (sets the pick) | cafe-3d (the figure and the concepts page) |
| Wave 2: `CafeLookField`, `CAFE_LOOK_OPTIONS`, `CAFE_LOOK_FIELDS`, `CAFE_LOOK_FIELD_LABELS`, `cafeLookOptionLabel`, `CafeAppearanceOverride(s)`, `CAFE_LOOK` (`storageKey` "open-kitchen:cafe-looks"), `CAFE_LOOK_TEXT`, `CAFE_LOOK_TEST_IDS`, `cafeLookFieldTestId`, `CafeLookEditorProps`, `CafeLookStorage`, `parseCafeAppearanceOverrides`, `readCafeAppearanceOverrides`, `writeCafeAppearanceOverrides`, `setCafeLookField`, `resetCafeLook`, `mergeCafeAppearance` | `web/lib/contracts/cafeLook.ts` | web-architect | web-ui (hook, editor), cafe-3d (merge), web-qa |
| Wave 2: `CAFE_SCOUT_ROLES`, `CAFE_SCOUT_DEFAULT_REGION`, `isCafeScoutRole`, `CAFE_ACTION_TEXT`, `cafeSendLabel`, `CafeSendDraft`, `cafeDefaultSendDraft`, `cafeFocusMaxChars`, `cafeSendRequestText`, `CafeSendChoice`, `CAFE_SEND_DEFAULT_CHOICE`, `CafeSendStatus`, `CafeSendProblem`, `CAFE_SEND_PROBLEM_TEXT`, `cafeSendProblems`, `cafeSendBody`, `cafeBudgetText`, `CAFE_SEND_TEXT`, `CafeSendActions`, `CafeSendDialogProps`, `CAFE_SEND_TEST_IDS` | `web/lib/contracts/cafeMenu.ts` | web-architect | web-ui (dialog, `sendActions.ts`), web-qa |
| Wave 2: `NewMissionRequest.startedFrom?`, `MISSION_STARTED_FROM`, `MissionStartedFrom`, `MISSION_TITLE_PREFIXES`, `SCOUT_REGION_KEYWORDS`, `scoutRegionsNamed`; `ReplayPlayerProps.sendActions?` in `replay.ts`; `CafeReplayProps.appearanceOverrides?` in `cafe.ts` | `ops.ts`, `replay.ts`, `cafe.ts` | web-architect | web-data (POST), web-ui, cafe-3d |
| `CafeCharacterActionId`, `CAFE_CHARACTER_ACTIONS` ("details", "send_off", "configure"), `CafeCharacterAction`, `cafeCharacterActions(role, canSend)`, `CafeMenuOpener`, `CafeCharacterMenuRequest`, `CafeCharacterMenuProps`, `CAFE_MENU_KEYS`, `CAFE_MENU_TEXT`, `cafeMenuLabel`, `CAFE_MENU_TEST_IDS`, `cafeMenuItemTestId`, `cafeStaffActionsTestId` | `web/lib/contracts/cafeMenu.ts` | web-architect | cafe-3d (opens it from the canvas), web-ui (the menu, the staff-list opener, the actions), web-qa |
| Optional new props: `CafeRoomProps.lighting`, `.onLightSwitch`, `.onLightSwitchHover` (with `CafeHoverPoint`; called by cafe-builder's `LightSwitch`, passed by cafe-3d's `CafeReplay`); `CafeReplayProps.lighting`, `.onToggleLighting`, `.onCharacterMenu`; `CafeStaffListProps.menuFor`, `.onOpenMenu` | `web/lib/contracts/cafe.ts` | web-architect | cafe-builder, cafe-3d, web-ui |
| `cafeLightingColor` (`nightBackground`, `nightWindow`, `lampGlow`, `nightLight`, `switchPlate`), `cafeCharacterColor` (`skin`, `hair`, `outfit`, `accessory`, keyed by the unions above, checked with `satisfies`) | `web/lib/theme.ts` | web-architect | cafe-3d, cafe-builder |

Every new prop is OPTIONAL, so no crew member's code breaks before it is updated: no `lighting` = day, no
`onLightSwitch` = the switch mesh does nothing, no `onCharacterMenu` = clicks only select (today's behaviour).

New paths (all inside folders that already have an owner):
| Path | Owner | What |
| --- | --- | --- |
| `web/app/cafe/characters/concepts/` (page at `/cafe/characters/concepts`) and `web/lib/cafe/characterStyles.ts` | `cafe-3d` | the 10 character styles side by side, numbered 1..10. Kai then asked for three more rounds, each a new page with its own style file: `/cafe/characters/animals` (`animalStyles.ts`), `/future` (`futureStyles.ts`) and `/minimal` (`minimalStyles.ts`, the full team of 10 per style). All four are DEV ONLY, like `/cafe/room/concepts`: 404 in production (section 5) |
| `web/lib/cafe/appearance.ts` | `cafe-3d` | `CAFE_APPEARANCE: CafeAppearanceTable`, one fixed entry per role |
| `web/app/cafe/CafeFigure.tsx` | `cafe-3d` | the varied figure, `CafeFigureProps`. A NEW file, so `Figure` and `Part` in `CornerScene.tsx` do not change while cafe-builder runs |
| `LIGHT_SWITCH` and the prop-variety data (plant, chair and laptop kinds) in `web/lib/cafe/layout.ts`; the switch mesh, night windows and lamps, new decor in `web/app/cafe/room/` | `cafe-builder` | the room side |
| `web/components/LightSwitchButton.tsx`, `web/components/useCafeLighting.ts`, `web/components/CafeCharacterMenu.tsx` (+ `.module.css`) | `web-ui` | the accessible button, the saved state, the menu |
| `ReplayPlayer.tsx`, `CafeStaffList.tsx` | `web-ui` | wiring: state, button, menu, the staff list's "Actions" button |
| `web/components/CafeSendDialog.tsx`, `web/components/CafeLookEditor.tsx` (+ `.module.css`), `web/components/useCafeLooks.ts` | `web-ui` | wave 2: the send dialog, the look editor, the saved overrides |
| `web/app/ops/[id]/replay/sendActions.ts`, and passing it from that folder's page or `ReplayView.tsx` | `web-ui` | wave 2: the only file with the cafe's POST; never imported by `/demo` |
| `checkNewMission` in `web/lib/server/ops/rows.ts`, `insertQueuedMission` in `queries.ts` | `web-data` | wave 2: accept `startedFrom`, pick the title prefix |
| `web/tests/unit/cafe-look.test.ts`, `web/tests/unit/cafe-menu.test.ts`, `web/tests/cafe-upgrade.spec.ts` | `web-qa` | the tests below |

- **Who owns the lighting state.** The PAGE that mounts the cafe: `ReplayPlayer` (web-ui) for `/ops/[id]/replay` and
  `/demo`, `CafeView` / `CafeCanvas` (cafe-3d) for `/cafe`. Both use one hook, `useCafeLighting()` in
  `web/components/useCafeLighting.ts` (web-ui): `[mode, toggle]`. It starts at `CAFE_LIGHTING.defaultMode` ("day") on
  the first render (so the server HTML and the first client render match), then in a `useEffect` reads
  `readCafeLighting(window.localStorage)`; `toggle` sets the state and calls `writeCafeLighting`. Both helpers catch a
  storage error (private windows), so the switch still works there, it just is not remembered. `toggle` is stable
  (`useCallback`), because `CafeReplayView` is `memo`.
- **Saved.** Yes, in `localStorage` under `open-kitchen:cafe-lighting`, one value for the whole site, so the replay,
  `/demo` and `/cafe` agree. It is a pure UI preference: no API, no database, no event. Nothing else about the view
  is stored.
- **On `/demo`.** Yes. It needs no server, so it works in the production build with no `DATABASE_URL` (section 5).
- **Two ways to switch.** (1) Click the switch mesh on the left wall by the door: `CafeRoom` calls `onLightSwitch`
  (stop the event so it does not select a character behind it; give it an invisible hit box about 0.3 m, like the
  characters'). `cafe-3d` passes `onToggleLighting` through as `onLightSwitch`. (2) The accessible button,
  `LightSwitchButton` (web-ui): a real `<button type="button" aria-pressed={mode === "night"}
  data-testid="cafe-light-switch">` with the fixed text `CAFE_LIGHTING_TEXT.button` ("Night lighting"), shown above
  the canvas next to the Cafe view / Ops view toggle, only in the cafe view. The canvas is not focusable, so the
  button is the keyboard and screen-reader way; the mesh is the fun way. Both call the same `toggle`.
- **What changes at night.** `cafe-3d` (lights, outside the room): the background becomes
  `cafeLightingColor.nightBackground`; the hemisphere and directional lights go dim and warm (`nightLight`); one or
  two warm point lights near the lamps come on WITHOUT shadows. Keep the number of lights the same in both modes
  (set intensity to 0 by day) so three.js does not recompile every shader on a toggle, and add NO shadow-casting
  light (each one adds shadow passes, which count as draw calls). `cafe-builder` (the room): window panes take
  `nightWindow`, the pendant lamp bulbs take `lampGlow` (a colour or emissive change on the existing instanced
  meshes, not new lights, not new meshes), and the switch plate is `switchPlate` with its toggle flipped. The change
  is instant, no fade, so reduced motion needs nothing extra. The canvas wrapper carries
  `data-lighting="day" | "night"` (`CAFE_LIGHTING.testAttr`), set by `cafe-3d`.
- **Character variety, deterministic.** One fixed table, `CAFE_APPEARANCE` (cafe-3d, `web/lib/cafe/appearance.ts`),
  typed `CafeAppearanceTable`, so a missing role fails `npm run typecheck`. No `Math.random`, no seed from time or
  from the mission: a role always looks the same, so the unit tests, the replays and a screenshot taken twice match.
  `scout_1` keeps its look whatever task it is given. No two roles share the same entry. Colours come from
  `cafeCharacterColor` in the theme; `build` scales the chosen style's body. The vocabulary (hair kinds, accessories)
  is the one `web/lib/cafe/characterStyles.ts` already uses, minus the animal and robot parts.
- **Where Kai's pick plugs in.** `CAFE_CHARACTER_STYLE_PICK` in `cafeLook.ts`, null today (= today's `Figure`
  proportions). When Kai names a number from `/cafe/characters/concepts`, web-architect sets it (one line) and
  `CafeFigure` draws that style's proportions with each role's `CafeAppearance`. Keep the styles numbered 1..10 and
  in the same order, because the pick is the number Kai sees on the page.
- **The character menu.** `CAFE_CHARACTER_ACTIONS` is `["details", "send_off", "configure"]` (wave 2, Kai's
  decisions below); `cafeCharacterActions(role, canSend)` gives the three with labels and `disabledReason`.
  "Details" selects the character, which opens the existing agent panel. Behaviour of the shell:
  - Hover a character on the canvas: the cursor becomes a pointer and a small HTML label with its name shows over
    the canvas (`CAFE_MENU_TEST_IDS.hoverLabel`), set from `onPointerOver` / `onPointerOut`, no React render per
    frame. Hovering the switch mesh shows `CAFE_LIGHTING_TEXT.switchHover` ("Light switch") in the same label, in
    the same way. The mesh is cafe-builder's and the label is cafe-3d's, so they meet at one optional prop,
    `CafeRoomProps.onLightSwitchHover?: (point: CafeHoverPoint | null) => void` (`CafeHoverPoint` =
    `{ clientX, clientY }`). `LightSwitch` calls it with the pointer's point on `onPointerOver` and
    `onPointerMove` (after `stopPropagation`, so no character behind it gets the hover too) and with `null` on
    `onPointerOut`. `CafeReplay` passes a stable callback that moves the existing label to that point with the switch
    text, sets the wrapper's cursor, and hides both on `null`, through the same refs as `showHoverLabel` and
    `hideHoverLabel`, so there is no React render per move. `null` and not a `hovering` flag, so a point is never
    sent with "not hovering". Without the prop the mesh only lights up, as before (web-qa, 2026-12-17).
  - Left click or right-click a visible character: it is selected as today (`onSelect`) AND `onCharacterMenu` is
    called with `{ role, clientX, clientY, opener }`. Right-click calls `preventDefault` on the browser menu only
    when it hits a character. A hidden (outside) character opens nothing.
  - Keyboard: each staff-list row gets a second small button, text `CAFE_MENU_TEXT.staffActions` ("Actions"),
    `aria-label={cafeMenuLabel(label)}`, `aria-haspopup="menu"`, `aria-expanded={menuFor === role}`,
    `data-testid={cafeStaffActionsTestId(role)}` (= `cafe-actions-<role>`; NOT `cafe-staff-actions-<role>`, which
    the step 12 test's `[data-testid^="cafe-staff-"]` selector also matched, so it counted 20 rows, not 10; renamed
    after web-qa's run, 2026-12-17); the ContextMenu key and Shift+F10 on a row open it too. It calls
    `onOpenMenu` with the button's rectangle as the point and opener "staff-list". The existing row button and its
    test id do not change, so the step 12 tests still pass.
  - The menu (`CafeCharacterMenu`, web-ui): `position: fixed` at the point, kept inside the window, `role="menu"`,
    `aria-label={cafeMenuLabel(label)}`, items `role="menuitem"` with `data-testid={cafeMenuItemTestId(id)}`. On open,
    focus moves to the first enabled item. ArrowDown / ArrowUp move and wrap, Home / End jump, Enter or Space
    chooses, Escape closes and puts focus back where it was before the menu opened (the Actions button, or nothing
    for a canvas click), Tab closes, a click outside closes, scrolling or resizing closes. Choosing calls
    `onAction(role, id)` and closes. A disabled item shows its `disabledReason` and cannot be chosen. One menu at a
    time; the page (`ReplayPlayer`) holds the open request. Not on `/cafe` (it has no replay data and no panel).
- **Send off = "start a mission" (Kai, 2026-12-17, design-critic's option B).** No schema change, no worker change,
  no model, tools or budget settings in the UI. Contracts: `cafeMenu.ts` (web-architect, done).
  - Who offers it: the manager, "Start a full mission" (Kai types the request). Each scout, "Start a mission focused
    on <region>" (`cafeSendLabel`): the region is a `SCOUT_REGIONS` key, pre-set by seat (`CAFE_SCOUT_DEFAULT_REGION`:
    scout 1 Charlottesville, scout 2 Richmond, scout 3 DC and Northern Virginia) and changeable in the dialog, plus an
    optional focus phrase. The request text is `cafeSendRequestText(draft)` = "<region label>, <focus>", at most
    `OPS_LIMITS.requestMaxChars` (120; `cafeFocusMaxChars(region)` is what is left for the focus). The dialog says
    `CAFE_SEND_TEXT.regionNote(region)`: 3 scouts there, then the whole mission. That is what the manager does with
    exactly one named region (`plan_scouts` in `agents/cafe_agents/manager.py`). If the focus names ANOTHER region
    the manager would split by region instead, so `cafeSendProblems` refuses it (`other_region`), using
    `SCOUT_REGION_KEYWORDS` and `scoutRegionsNamed()` in `ops.ts`, a mirror of `REGIONS` keywords in `manager.py`
    (change both together, like `SCOUT_REGIONS`). Every other role: disabled, "Needs results from earlier agents;
    start a mission from the manager". On `/demo` every send is disabled, "Demo: read only".
  - The dialog (`CafeSendDialog`, web-ui, `CafeSendDialogProps`): the request or region and focus fields, the exact
    text that will be sent (`CAFE_SEND_TEST_IDS.preview`), "Demo run ($0)" ticked by default. Unticked, it shows
    `OPS_LIMITS.confirmSpendLabel` ("This spends up to $1.00") as a required tick box and
    `cafeBudgetText(remainingUsd)` ("$x.xx left of $10.00"). Always `CAFE_SEND_TEXT.approvalNote` ("The draft still
    waits for your approval; nothing is sent."). Send is disabled while `cafeSendProblems(draft, choice, status)` is
    not empty, and each problem's `CAFE_SEND_PROBLEM_TEXT` is shown. On open it calls `actions.loadStatus()` (the
    existing `GET /api/ops/missions`: `busy` and `budget.remainingUsd`). Send posts `cafeSendBody(draft, choice)`
    through `actions.start`. A 4xx answer shows its `message` and keeps the dialog open; 201 calls
    `actions.openMission(id)`. `/ops/[id]` already shows "Waiting for the worker. Start it in agents/ with: ..."
    for a queued mission, so that is the reminder; the dialog also shows `CAFE_SEND_TEXT.workerReminder` while it
    navigates. It is a modal `<dialog>` (focus trapped, Escape closes, focus back to where the menu was opened).
  - Where the POST code lives: `ReplayPlayerProps.sendActions?: CafeSendActions` (in `replay.ts`). ONLY the ops
    replay page passes it, from a new `web/app/ops/[id]/replay/sendActions.ts` (web-ui) that does the two `fetch`
    calls (same headers as `NewMissionForm`) and `router.push("/ops/<id>")`. `/demo` never imports that file, so no
    POST code ships in the public bundle. `ReplayPlayer` passes `canSend = sendActions !== undefined` to
    `cafeCharacterActions`.
  - Title "Cafe: <request>". The POST today rejects unknown fields and always writes `OPS_LIMITS.titlePrefix`
    ("Scout: "), so this needs ONE small web-data change: `NewMissionRequest.startedFrom?: "form" | "cafe"`
    (`MISSION_STARTED_FROM`) and `MISSION_TITLE_PREFIXES` (form "Scout: ", cafe "Cafe: ") in `ops.ts` (web-architect,
    done). web-data: `checkNewMission` in `web/lib/server/ops/rows.ts` accepts the optional `startedFrom` (only
    those two values, else `invalid`) and `insertQueuedMission` in `queries.ts` uses `MISSION_TITLE_PREFIXES[startedFrom
    ?? "form"]`. Same guards, same `busy`, `no_budget` and `confirm_needed` rules, same transaction, no new route, no
    new event. Until web-data runs, a cafe send answers 400 "Unknown fields", so web-data goes before web-ui B.
    `demo.ts` is not affected: the demo export still requires the "Demo:" prefix.
- **Configure = the character's look (Kai: "Also the look").** Region and focus are chosen per send in the send
  dialog and are not saved. "Configure" opens `CafeLookEditor` (web-ui, `CafeLookEditorProps`) beside the staff
  list, like the agent panel: one `<select>` per field in `CAFE_LOOK_FIELDS` order (outfit colour, hair style, hair
  colour, accessory, skin tone, build), options from `CAFE_LOOK_OPTIONS`, shown with `cafeLookOptionLabel` and
  labelled `CAFE_LOOK_FIELD_LABELS`, plus "Reset to default" and "Close". Its state is the page's, through one hook
  `useCafeLooks()` (web-ui, `web/components/useCafeLooks.ts`), built like `useCafeLighting`: `{}` on the first
  render, then `readCafeAppearanceOverrides(localStorage)` in an effect. Changes go through `setCafeLookField` and
  `resetCafeLook`, then `writeCafeAppearanceOverrides` (which removes the key when nothing is left). Saved under
  `open-kitchen:cafe-looks` as OVERRIDES on top of the fixed `CAFE_APPEARANCE`, never a copy of it. A broken or
  edited value is dropped field by field by `parseCafeAppearanceOverrides`; reading and writing never throw. The page
  passes the overrides to the canvas as `CafeReplayProps.appearanceOverrides`, and cafe-3d draws
  `mergeCafeAppearance(CAFE_APPEARANCE, overrides)`. Changing a look is a React render of the canvas (rare, on a
  click), not per frame. Allowed on `/demo` (pure UI, this browser only); `/cafe` reads the same overrides (cafe-3d
  C) but has no editor. Tests clear localStorage first, so they always see the defaults; the "no two roles identical"
  rule is about the defaults only.
- **Prop variety (cafe-builder, already running).** Different plants, chairs and laptops are room data: each entry in
  `PLANTS`, the chair lists and the desks gets a kind, chosen by a FIXED list in `layout.ts` (no random), so the room
  is the same on every load. More decor and background (shelves, frames, the street seen through the windows) stays
  in the same instanced block lists. If a new kind needs a new geometry, it is one more instanced mesh, not one mesh
  per prop.

Order (waves; crew members in the same wave share no file and may run at the same time):
```
wave 0 (running now)  cafe-3d A (/cafe/characters/concepts, characterStyles.ts)
                      cafe-builder A (prop variety, LIGHT_SWITCH, switch mesh)
                      design-critic (send off / configure, read only)
                      web-architect (this plan and the contracts; done)
wave 1                cafe-builder B (night windows and lamps, onLightSwitch on the mesh)
                      cafe-3d B (appearance.ts, CafeFigure.tsx, night lights and background, hover label,
                                 click / right-click -> onCharacterMenu, lighting and onLightSwitch into CafeRoom,
                                 data-lighting, CAFE_VIEW.md)
                      web-ui A (useCafeLighting, LightSwitchButton, CafeCharacterMenu, ReplayPlayer and
                                CafeStaffList wiring)
wave 2                web-architect (send off and configure contracts; done) and, later, Kai's style pick
                      web-data (startedFrom + "Cafe: " prefix) || cafe-3d C (merge appearanceOverrides in the replay
                                 and /cafe; /cafe: useCafeLighting, LightSwitchButton, useCafeLooks; the pick)
                      then web-ui B (CafeSendDialog, sendActions.ts, CafeLookEditor, useCafeLooks, menu actions)
wave 3                web-qa --> test-runner, reviewer, privacy-check
```
- **Which pairs may run at once.** cafe-builder with cafe-3d: yes in waves 0 and 1, ONLY because in this follow-up
  cafe-3d does not edit `web/app/styles/CornerScene.tsx` (`Part`, `Figure`, `StyleProvider`, `Lights`' signature),
  `web/app/styles/artStyles.ts` or `web/app/cafe/InstancedFloor.tsx`, which cafe-builder reads; the varied figure
  goes in the new `CafeFigure.tsx`, and the night lighting goes in `CafeReplay.tsx` / `CafeCanvas.tsx` (a `Lights`
  change that only ADDS an optional prop is allowed). cafe-builder in turn does not edit anything outside `room/`
  and `layout.ts`. If either needs a file of the other, it sends a `Request for` line and waits for the next wave.
  web-ui with either: yes (no shared file; web-ui reads only contracts and imports `CafeReplayView` as today).
  cafe-builder A and B, cafe-3d A, B and C, web-ui A and B: never two runs of the same member at once.
- **Mid-run type errors.** When two members run together, `npm run typecheck` can fail in the OTHER member's
  half-written file. That is not yours: say so in your note, check that your own files are clean, and the main
  assistant runs the full check after the wave.
- **Why cafe-3d C waits for web-ui A:** `/cafe` uses web-ui's `useCafeLighting` and `LightSwitchButton`, so there is
  one hook and one button. It also needs `useCafeLooks`: if web-ui B has not written it yet, cafe-3d C merges the
  overrides in the replay canvas now and wires `/cafe` after web-ui B (a short cafe-3d D).
- **Why web-ui B waits for web-data and cafe-3d B:** the dialog's POST is refused until web-data accepts
  `startedFrom`, and the look editor shows the defaults from cafe-3d's `CAFE_APPEARANCE` (`web/lib/cafe/appearance.ts`).
- web-data and cafe-3d C share no file and may run together.
- **Fix-ups after web-qa's run (2026-12-17).** web-architect: `cafeStaffActionsTestId` gives `cafe-actions-<role>`
  and `CafeRoomProps.onLightSwitchHover` is added (done). Then cafe-builder D (`LightSwitch` calls
  `onLightSwitchHover`; `CafeRoom` passes it down) and cafe-3d D (`CafeReplay` passes a callback that shows the
  switch label) may run at the same time: no shared file. Both are optional props, so nothing breaks in between; the
  switch just has no label until both have run. Then web-qa re-runs `cafe-replay.spec.ts` and `cafe-upgrade.spec.ts`.

Done when:
- `npm run typecheck`, `npm run lint` and `npm run test:unit` pass; no new comment in any changed code file.
- Unit (web-qa): `readCafeLighting` gives "day" for a missing, wrong or throwing storage and the saved value
  otherwise; `writeCafeLighting` returns false and does not throw when storage throws; `toggleCafeLighting` flips;
  `CAFE_APPEARANCE` has all 10 roles, every value is in its option list, no two roles are identical, and two
  imports give equal tables; every `cafeCharacterColor` key exists for every option; `cafeCharacterActions()` ids
  are unique and all have labels.
- Browser (web-qa, new `cafe-upgrade.spec.ts`; the step 12 cafe spec, `cafe-door.spec.ts` and `demo.spec.ts` still
  pass unchanged): on `/demo?view=cafe` the button flips `aria-pressed` and the canvas `data-lighting`; after a
  reload it is still night; a fresh context starts at day; no request to `/api` while toggling; right-click on a
  character (or its Actions button) opens `[data-testid=cafe-character-menu]` with focus on "Details", Escape
  closes it and returns focus to the Actions button, "Details" opens the agent panel; the browser's own menu is not
  blocked on empty canvas.
- Wave 2 unit (web-qa): `cafeCharacterActions` for all 10 roles with `canSend` true and false (manager and scouts
  enabled, others "Needs results...", all disabled "Demo: read only" when false; details and configure always
  enabled); `cafeSendRequestText` and `cafeSendProblems` (too short, too long, another region in the focus,
  busy, no budget only for a real run, confirm needed only for a real run, loading); `cafeSendBody` always has
  `startedFrom: "cafe"` and `confirmSpend` false on a demo run; `scoutRegionsNamed` agrees with
  `plan_scouts` on the same strings (a Python test with the same table is welcome); the look helpers (a bad JSON, an
  unknown role, an unknown value are dropped; a throwing storage gives `{}` and `false`; reset removes the role;
  merge keeps unchanged fields); web-data's `checkNewMission` accepts `startedFrom` "cafe" and "form", refuses any
  other value, and the stored title starts "Cafe: ".
- Wave 2 browser (web-qa): on `/ops/[id]/replay?view=cafe`, the manager's and a scout's "Start a mission" open the
  dialog with demo ticked and the request preview; a demo send with `worker --fake` running lands on `/ops/<id>` with
  title "Cafe: ..." (an `is_demo` mission; finish it so it does not block the form; follow the test rules in section
  6); the analyst's item is disabled with its reason. On `/demo?view=cafe`, both send items are disabled "Demo: read
  only" and no request goes to `/api`; "Configure" changes a character's look, it survives a reload, and "Reset to
  default" brings it back. Draw calls stay under 150 with a changed look.
- Draw calls (`renderer.info.render.calls`, `?stats`) stay under 150 at `busiestMs` in BOTH day and night, on the
  replay and on `/cafe` (about 90 before this follow-up; leave about 40 for the new figures and decor: at most 3 more
  visible parts per character, decor in the existing instanced lists). Do not loosen the budget.
- `/demo` and `/demo?view=cafe` still work in the production build with no `DATABASE_URL` (section 5 check), with
  the switch working; the four style pages `/cafe/characters/concepts`, `/animals`, `/future` and `/minimal` answer
  404 there.

**Cafe follow-up 3: art toggle and tool buildings (2026-12-17, Kai in chat, D-045).** Two changes to the cafe view.
(1) It toggles between the PIXEL cafe (today's room) and the LINE-ART cafe (the `/cafe/line` prototype); `/demo`
opens in line art. (2) Four buildings stand outside the cafe, one per real data source, and an agent that calls a
tool WALKS to that tool's building. No new route, no package, no schema change, no new event. One new data read: the
`tool` name of `tool_call` / `tool_result` events (section 4). The contract files carry no comments (Kai's rule), so
their notes are here.

Contracts (web-architect, done) and who produces and reads each piece:
| Piece | File | Produced by | Read by |
| --- | --- | --- | --- |
| `CAFE_ART_MODES` (`"line"`, `"pixel"`), `CafeArtMode`, `CAFE_ART` (`defaultMode` "line", `storageKey` "open-kitchen:cafe-art", `param` "art", `testAttr` "data-art"), `CAFE_ART_TEXT.button` ("Pixel art"), `CAFE_ART_TEST_IDS.button` ("cafe-art-toggle"), `isCafeArtMode`, `toggleCafeArtMode`, `parseCafeArtParam(value)`, `readCafeArtMode(storage, override)`, `writeCafeArtMode(storage, mode)` | `web/lib/contracts/cafeLook.ts` (beside the lighting, same pattern) | web-architect | web-ui (hook, button, pages), cafe-3d (canvas swap, `data-art`, /cafe), web-qa |
| `ReplayEvent.tool?: ReplayTool \| null`, `REPLAY_TOOLS` (the allow-list), `ReplayTool`, `REPLAY_TOOL_EVENT_TYPES` (`tool_call`, `tool_result`), `toReplayTool(value)` | `web/lib/contracts/replay.ts` | web-data (SQL, `toReplayEvent`, the demo rebuild) | cafe-3d (walking), web-ui (may show it in the feed later; not this step), web-qa |
| `ReplayPlayerProps.artOverride?: CafeArtMode \| null` | `replay.ts` | the pages (web-ui) | `ReplayPlayer` (web-ui) |
| `tool: true` in the demo `EVENT_KEYS` (so `DEMO_BUNDLE_KEYS.event` has `tool`) | `web/lib/contracts/demo.ts` | web-architect | web-data (rebuild), web-qa |
| `CAFE_BUILDING_IDS` (`square`, `web`, `weather`, `calendar`), `CafeBuildingId`, `TOOL_BUILDINGS: Record<ReplayTool, CafeBuildingId \| null>`, `toolBuilding(tool)`, `OUTSIDE_AGENT_BUILDING` (scout and menu: `web`), `BUILDING_SIGNS` | `web/lib/contracts/cafe.ts` | web-architect | cafe-builder (meshes, sites), cafe-3d (walking, labels), web-ui (staff line), web-qa |
| `CafePoint`, `CafeBuildingSite` (`at`, `facing`, `footprint`, `height`, `sign`, `path`), `CafeBuildingSites` | `cafe.ts` | cafe-builder (`TOOL_BUILDING_SITES` in `layout.ts`) | cafe-3d (routes, labels, camera) |
| `CafePlace` (`"seat"` or a building), `CafeLeg` (`from`, `to`, `startMs`, `endMs`); optional `CafeCharacterFrame.destination`, `.leg`, `.trip` | `cafe.ts` | cafe-3d (`buildCafeTimeline`) | cafe-3d (canvas), web-ui (staff list), web-qa |
| `CafeReplayProps.art?: CafeArtMode` | `cafe.ts` | web-ui (`ReplayPlayer`) | cafe-3d (`CafeReplayView` picks the canvas) |
| `cafeStaffLine` now reads an optional `destination`; `cafeAtBuildingSuffix(building)` | `cafe.ts` | web-architect | web-ui (staff list, unchanged call), web-qa |

Every new field and prop is OPTIONAL, so no code breaks before its owner updates it: no `art` = pixel (today's
canvas), no `tool` = no walk, no `destination` = "(outside)" as today. `DEMO_BUNDLE_KEYS.event` lists `tool` (the
allow-list is typed `satisfies Record<keyof ReplayEvent, true>`, so it must), and the re-exported bundle carries it.

**The buildings.**
- `square`: the MCP server's business-data tools `similar_past_events`, `sales_for_event`, `price_history`,
  `drink_costs` (`agents/cafe_agents/mcp_server.py`). Its sign reads "Square", and the building carries a simple
  square-in-square mark that we draw in block style (`squareMark` in `web/app/cafe/room/toolBuildings.ts`), at Kai's
  request; it is not Square's official logo file. README carries the trademark line ("Square is a trademark of Block,
  Inc.; this project is not affiliated with it."). The analyst, forecaster and (since D-049) the pricer call these
  tools through MCP and log each `tool_call`, so all three walk here. The demo bundle was recorded before D-049, so it
  has no pricer tool events and on `/demo` the pricer stays seated until a new demo mission is recorded.
- `web`: `web_search` and `web_fetch` (scouts and menu agent).
- `weather`: `weather_forecast`, a new MCP tool the Python side is adding now (live Open-Meteo). The name here must
  match the logged `payload.tool` exactly; a different name falls outside `REPLAY_TOOLS` and simply never walks.
- `calendar`: `calendar` (analyst), drawn as an events hall or clock tower.
- `save_lead` and `save_menu_item` are internal writes: `null`, no building, no walk.
- A tool not in `REPLAY_TOOLS` reaches the browser as `tool: null`. `TOOL_BUILDINGS` is typed
  `Record<ReplayTool, ...>`, so the allow-list and the map cannot drift: a new name in `REPLAY_TOOLS` fails
  typecheck until it gets a building or `null`. When a Python agent logs a new tool, add it to both.

**Walking: one trip per task (rules for `buildCafeTimeline`, cafe-3d).** States stay the four of
`characterState.ts`; a character at or walking to a building is `"away"` with `destination` set.
- Trip start, OUTSIDE agents (`scout`, `menu`): at `task_started` they walk out as today, but to
  `OUTSIDE_AGENT_BUILDING[agent]` (`web`): `destination` "web", `trip` ["web"], `leg` seat to web.
- Trip start or next stop, everyone: a `tool_call` event (not `tool_result`) whose `toolBuilding(event.tool)` is a
  building `b`:
  - not away: becomes away, `destination` b, `trip` [b], `leg` seat to b;
  - away and `b` not yet in `trip`: `trip` gains b, `leg` from the current destination to b, `destination` b;
  - away and `b` already in `trip`: nothing. The trip visits the task's DISTINCT buildings in the order of first
    use, and never goes back to one.
- Back: exactly today's rules (the character's own `task_finished`, or the mission's end): `leg` from the
  destination to `"seat"`, state `back_with_results`, `destination` null; `trip` stays until the next trip starts
  (so the panel can say where it went). An error while away still leaves it away.
- Leg timing: each leg is a walk with today's rule, `min(CAFE_TIMING.walkRealMs x speed, replay ms until that
  character's next leg or state change)`, so 60x can make a leg 0 ms (a jump).
- The frame stays event-granular: `destination`, `leg` and `trip` change only on events; leg progress is read from
  `tRef` per animation frame like `walkProgress`.
- Paths: a leg from the seat is the station's route (seat to `WP_OUTSIDE`) then `site.path`; building to building
  is `site.path` of the first reversed, then the second's; to the seat is the reverse of the way out. Every
  `site.path` starts at `WP_OUTSIDE`, so every leg through the cafe passes the door, and `doorOpenness` keeps its
  rule (metres along the route to the door plane). A building-to-building leg never comes within 0.8 m of the
  door plane, so the door stays shut then. `walk` stays filled for legs that touch the seat, so today's door and
  tests keep working; cafe-3d may move `doorOpenness` onto `leg` if that is simpler.
- At a building the character stands at the last point of `site.path`, VISIBLE (no character is ever hidden;
  `isOutside` was removed). Its bubble and handoff-line end follow its position, not the door.
- Text equivalent: `cafeStaffLine` says "Scout 1: Away (at the Web building)" when `destination` is set, else
  "(outside)" as today.

**The art toggle.**
- State: `useCafeArtMode(override)` in `web/components/useCafeArtMode.ts` (web-ui), next to `useCafeLighting` and
  built the same way (`useSyncExternalStore`, server snapshot `CAFE_ART.defaultMode`, a stable `toggle`). The value
  is `chosen ?? readCafeArtMode(localStorage, override)`: a valid `?art=` wins over the saved value, which wins over
  "line". Toggling writes `open-kitchen:cafe-art`; it never rewrites the URL.
- The URL: the page reads `?art=` once with `parseCafeArtParam(searchParams.get(CAFE_ART.param))` and passes it as
  `ReplayPlayerProps.artOverride` (the player never reads the URL itself, step 13 rule). `/demo` (DemoView) and
  `/ops/[id]/replay` both do this; `/cafe` (cafe-3d) does the same in `CafeView`.
- The button: `CafeArtButton` in `web/components/CafeArtButton.tsx` (web-ui), beside `LightSwitchButton` and styled
  like it: `<button type="button" aria-pressed={mode === "pixel"} data-testid="cafe-art-toggle">Pixel art</button>`.
  Shown only in the cafe view. Unpressed is line art, the default.
- Day and night stay ONE shared state (`useCafeLighting`). Line art maps day to its light style and night to its dark
  dot style (`LINE_STYLE.day` / `.night`; `LineMode` has the same two values as `CafeLightingMode`).
- The canvas swap (cafe-3d): `CafeReplayView` takes `art` and loads the pixel canvas (`CafeReplay`, unchanged
  behaviour) or a new line-art replay canvas, each with `next/dynamic` and `ssr: false`, so only the chosen one
  downloads its code. The line replay canvas takes the same `CafeReplayProps`, draws the same frame (walkers,
  buildings, door, wall-map pins, handoff line, bubble, hover label, character menu, light switch), and reuses the
  line geometry from `web/app/cafe/line/`. The `/cafe/line` prototype's looping `lineTimeline.ts` is NOT used by the
  replay. The wrapper carries `data-art="line" | "pixel"` (`CAFE_ART.testAttr`) beside `data-lighting`. Switching
  art remounts the canvas (one WebGL context at a time; dispose on unmount).
- Line mode has no door swing (the door is a static box) and no animated clickable props (bell, radio, vacuum);
  `docs/CAFE_VIEW.md` 9.10 lists what the line view leaves out.
- `/demo` opens in line art because the default is "line" and a fresh visitor has nothing saved. Kai's saved choice
  then applies everywhere (replay, `/demo`, `/cafe`), like the lighting.

**Building looks and placement.**
- Positions (cafe-builder, `layout.ts`): `TOOL_BUILDING_SITES: CafeBuildingSites`. `at` is the centre of the
  footprint on the ground, `facing` the turn in radians, `footprint` [width, depth] and `height` in metres, `sign` the
  point where the sign's text is centred, `path` from `WP_OUTSIDE` to the spot in front of the building's door
  (where the character stands). Positions only, so both art modes and the walkers read the same numbers.
- They must be VISIBLE from the default camera (`[9, 9, 11]`, fov 30, looking at the origin). The left wall (x -5.5,
  2.8 m high) hides the ground just outside the door, so put the buildings on the open sides (in front, z > 3.5,
  and/or to the front left), with paths that turn the corner out of the door into view. Small (a footprint of about
  1.5 m, under 2.5 m high), each a different silhouette (a shop front for Square, a mast or antenna house for Web, a
  weather station with a vane, an events hall or clock tower). cafe-builder reports the bounding box of everything
  it adds, so cafe-3d can widen the camera if needed.
- Pixel meshes (cafe-builder, `web/app/cafe/room/`): inside the room's existing instanced block lists, drawn by
  `CafeRoom`, so the pixel view (replay and `/cafe`) shows them with no cafe-3d change and almost no new draw
  calls. Each has a blank sign board at `sign`; it writes no text.
- Line meshes (cafe-3d): the line view's own building geometry, built from the same sites (ideally from the same
  part lists cafe-builder exposes, the way `LineRoom` already reuses `buildCafeParts`).
- Sign text (cafe-3d, both modes): an HTML label at each `sign` point with `BUILDING_SIGNS[id]`, like the line
  view's labels. Real text, so it is readable, zoom-safe and testable with `getByText`. No drei `Text` (it fetches a
  font from a CDN by default, which `/demo` must not do) and no logo image files (the Square mark is block geometry, see "The buildings").
- Draw calls: pixel under 150 at `busiestMs` in day and night (about 90 now); line under
  `LINE_STYLE.drawCallBudget` (80). Do not loosen either.

New paths (all inside folders that already have an owner):
| Path | Owner | What |
| --- | --- | --- |
| `TOOL_BUILDING_SITES` (and any street waypoint) in `web/lib/cafe/layout.ts`; building meshes in `web/app/cafe/room/` (a new `buildings.ts` or similar, mounted by `CafeRoom`) | `cafe-builder` | positions, paths and the pixel buildings |
| the itinerary in `web/lib/cafe/cafeTimeline.ts` (`destination`, `leg`, `trip`, a leg-progress helper, `doorOpenness` on legs); `CafeReplayView.tsx` (the `art` swap), a new line-art replay canvas in `web/app/cafe/` (for example `LineReplay.tsx`) and its line buildings; `CafeReplay.tsx` (walkers to buildings, visible outside, building labels); `CafeView.tsx` / `CafeCanvas.tsx` (/cafe: the toggle, both art modes, `?art=`); `docs/CAFE_VIEW.md` | `cafe-3d` | the itinerary, the canvas swap, line buildings, labels |
| `web/components/useCafeArtMode.ts`, `web/components/CafeArtButton.tsx`; wiring in `ReplayPlayer.tsx`, `web/app/demo/DemoView.tsx`, `web/app/ops/[id]/replay/ReplayView.tsx` | `web-ui` | the hook, the button, `artOverride`, passing `art` to `CafeReplayView` |
| the `tool` column in `replayFor` (`web/lib/server/ops/queries.ts`), `toReplayEvent` (`rows.ts`), `rebuildEvent` (`web/lib/demo/exportDemo.ts`); re-running `npm run demo:export -- 414393f0-1bbe-40dd-adea-a91d4a8f3775` | `web-data` | the tool field and the demo re-export |
| `web/tests/unit/cafe-timeline.test.ts` (itinerary), `cafe-art.test.ts` (art helpers), the demo tests, a new `web/tests/cafe-buildings.spec.ts`; the step 12 cafe spec's "(outside)" lines | `web-qa` | the tests below |

- **web-data.** SQL: `CASE WHEN type IN ('tool_call', 'tool_result') THEN payload->>'tool' END AS tool` (one more
  text column; never the payload). `toReplayEvent`: `tool: toReplayTool(r.tool)`. `rebuildEvent` in the export:
  `tool: toReplayTool(o.tool)`, so every rebuilt event has the key (null when absent), like the handoff fields.
  Then re-export the approved demo mission (dev server on 127.0.0.1:3000): the bundle gains `tool` on every event
  and no other change; the demo unit tests pass (all 240 unit tests pass). No re-recording: the demo mission keeps its 174
  events and Kai's approval. It has no `weather_forecast` call (recorded before the tool existed), so on `/demo`
  nobody visits the weather building until a new demo mission is recorded (open question for Kai).

Order (waves; members in one wave share no file):
```
wave 0 (done)   web-architect (contracts, this plan, the decision)
wave 1          cafe-builder (TOOL_BUILDING_SITES, paths, pixel buildings with blank signs)
                web-ui (useCafeArtMode, CafeArtButton, artOverride from ?art= on /demo and the replay, art into CafeReplayView)
wave 2          web-data (tool column, toReplayEvent, rebuildEvent, demo re-export)
                cafe-3d (itinerary in cafeTimeline, CafeReplayView swap, line replay canvas and line buildings,
                         walkers to buildings, sign labels, /cafe toggle, data-art, camera, CAFE_VIEW.md)
wave 3          web-qa --> test-runner, reviewer, privacy-check
```
- web-ui runs in wave 1 (Kai's plan had waves 1 to 3 without it): its files (`web/components/`, `web/app/demo/`,
  the replay page) touch no file of cafe-builder's, and cafe-3d's `/cafe` needs the hook and the button to exist,
  the same reason cafe-3d C waited for web-ui A in the cafe upgrade. Until cafe-3d runs, `art` reaches a
  `CafeReplayView` that ignores it: the button flips and is saved, and the canvas stays pixel. Nothing breaks.
- cafe-builder runs before cafe-3d because the line buildings, the camera and the walkers read `TOOL_BUILDING_SITES`.
  If cafe-3d needs a room change it sends `Request for cafe-builder:` and waits.
- web-data and cafe-3d share no file. cafe-3d's walkers need `event.tool`: its unit tests use hand-made events; on
  `/demo` it works once web-data's re-export lands.
- cafe-3d must not edit `CornerScene.tsx`, `artStyles.ts` or `InstancedFloor.tsx` while cafe-builder could still read
  them (it does not run with cafe-builder here, but keep the seam).

Done when:
- `npm run typecheck`, `npm run lint` and `npm run test:unit` pass; no new comment in any changed code file.
- Unit (web-qa): the art helpers (`readCafeArtMode` gives "line" for a missing, wrong or throwing storage, the saved
  value otherwise, and the override over both; `parseCafeArtParam` refuses anything but the two words;
  `writeCafeArtMode` never throws); `toReplayTool` keeps only `REPLAY_TOOLS`; every `REPLAY_TOOLS` key has a
  `TOOL_BUILDINGS` entry and `save_lead` / `save_menu_item` are null; the itinerary (an analyst calling
  `similar_past_events`, `calendar`, then `similar_past_events` again makes ONE trip square then calendar, then walks
  back at `task_finished`; a scout's trip starts at `task_started` to web; a `tool_result` moves nobody; an unknown or
  null tool moves nobody; the mission end brings everyone back); web-data's `toReplayEvent` and `rebuildEvent` drop
  an unknown tool name to null; the demo bundle's events all have `tool`.
- Browser (web-qa): on a fresh `/demo?view=cafe` the canvas has `data-art="line"` and the button is unpressed;
  clicking it gives `data-art="pixel"`, it survives a reload, and `?art=line` overrides the saved value; the night
  switch works in both art modes; the four signs "Square", "Web", "Weather", "Calendar" are on the page; at the
  scouts' busiest point a scout's staff line reads "(at the Web building)" (update the step 12 spec's "(outside)"
  lines where a destination now applies); no request to `/api` while toggling; draw calls under 150 (pixel) and
  under 80 (line) at `busiestMs`.
- `/demo` and `/demo?view=cafe` (both arts) still work in the production build with no `DATABASE_URL` (section 5).
- `/cafe/line` stays a dev-only prototype for now; whether to delete it once the line replay exists goes through
  `deleter`.

**Why the bundle is a `.ts` file and not a `.json` file (step 13):** D-042 says the JSON is "imported so the type
checker checks it". A `.json` import widens every value to `string`, so `status: "done"` no longer matches
`MissionStatus` and the only way to use it is a cast, which checks nothing. A `.ts` module whose body is the same JSON,
annotated `: ReplayBundle`, gets TypeScript's excess-property check on every nested object: an extra key (a
`payload`, a `prompt`) or a wrong value fails `npm run typecheck`. The data is still plain JSON text.

**Why the cafe module belongs to `cafe-3d` and not to `web-data` (step 12):** the events-to-state module is named
in `cafe-3d`'s job above, and its rules (who goes outside, how long a walk takes) are cafe rules. `web-ui` reads it
too (staff list and panel), so in step 12 `web-ui` runs AFTER `cafe-3d`, not beside it (section 2). `web-ui`'s two
components take plain props from `web/lib/contracts/cafe.ts`; only `ReplayView` calls the module.

**Why `blender/` and `web/public/cafe/` are split by subfolder:** an asset file has the same owner as the code that
places it. Room props (walls, bar, desks, plants) live in `blender/room/` and their exported `.glb` files in
`web/public/cafe/room/`, owned by `cafe-builder`. Characters and style assets (textures, palettes) stay in the rest of
`blender/` and `web/public/cafe/`, owned by `cafe-3d`. So no folder has two writers, and the `room/` name means the
same owner in all three places (`web/app/cafe/room/`, `blender/room/`, `web/public/cafe/room/`).

**The seam between `cafe-3d` and `cafe-builder`:**
- `cafe-builder` exports one component, `CafeRoom`, from `web/app/cafe/room/CafeRoom.tsx`. `cafe-3d` mounts it once
  in the cafe canvas. After that, room changes stay inside `room/` and need no edit from `cafe-3d`. Its props are
  `CafeRoomProps` in `web/lib/contracts/cafe.ts`: `floor`, and (door follow-up) `doorOpen`, a 0..1 ref that `cafe-3d`
  writes per frame and the room reads per frame to turn the door leaf.
- Room components build every mesh from the shared `Part` in `web/app/styles/CornerScene.tsx` (owned by `cafe-3d`), so
  the art style and blueprint effect apply to them. `cafe-builder` reads it and never edits it.
- Agents and their desks: `layout.ts` holds the positions; `cafe-3d`'s character code reads them to seat each agent.

## 2. Order of work for a web step
```
web-architect  --contracts + plan-->  web-data  --working API-->  web-ui  -------------------------------+
                                                                   cafe-3d --style + effects--> cafe-builder --+--> web-qa --> test-runner, reviewer, privacy-check
```
1. **web-architect** first: the plan for the step, the route list, and any new or changed contract in `web/lib/contracts/`.
2. **web-data** builds the server side against those contracts.
3. **web-ui** runs alongside the cafe pair: its folders do not overlap with theirs, and all of them read data only
   through the contracts and the API.
4. **cafe-3d** then **cafe-builder**, one after the other, never at the same time. `cafe-3d` first sets the style,
   `Part`, the blueprint effect, camera and lights, and mounts `CafeRoom`. `cafe-builder` then builds the room on top,
   using its hand-off note. If `cafe-builder` needs a style or `Part` change, it sends `Request for cafe-3d:` and the
   main assistant runs `cafe-3d` again after `cafe-builder` has finished, not during.
5. **web-qa** tests the result in a browser. It reports bugs to the owner; it never fixes app code itself.
6. Then the project-wide checks: `test-runner`, then `reviewer` and `privacy-check`.

Skip a crew member when the step does not touch its area.

**Step 12 order (D-041):** the style is already set, and two of the readers need a file another member writes, so:
```
web-architect --> web-data  ------------------+
              --> cafe-builder (WALL_MAP) ----+--> cafe-3d (module + CafeReplay) --> web-ui (toggle, staff list, panel) --> web-qa
```
`web-data` and `cafe-builder` may run at the same time (no shared files). `cafe-builder` goes first this time
because `cafe-3d` places the pins on `WALL_MAP`. `web-ui` waits for `cafe-3d` because it calls the module. If
`cafe-3d` needs a room change, it sends `Request for cafe-builder:` and the main assistant runs `cafe-builder` after
`cafe-3d` has finished.

**Step 13 order (D-042):** one line, nobody in parallel, because each member reads what the one before wrote:
```
main assistant (records one "Demo:" mission with the fake worker, $0)
  --> web-data (exportDemo.ts, export-demo.ts, runs the export, writes demoBundle.ts)
  --> web-ui (ReplayPlayer split, ReplayView on top of it, /demo page)
  --> web-qa (unit: bundle keys and guards, refusals; e2e: /demo, steps 11-12 replay tests unchanged; production check)
```
`cafe-3d` and `cafe-builder` are skipped: the player mounts the existing `CafeReplayView` unchanged.

## 3. Rules that prevent conflicts
- **Stay in your lane.** Need a change in a file you do not own? Do not make it. Put a line in your reply:
  `Request for <owner>: <what and why>`. The main assistant passes it on.
- **Contracts are the handshake.** Data shapes shared between server, ops view and cafe view live in
  `web/lib/contracts/`. Only `web-architect` changes them, and it lists every crew member who must update after a change.
- **Build on top, do not rewrite.** Read the last hand-off and the current code first. Extend what is there.
  Replacing another crew member's approach needs a reason and `design-critic`.
- **One writer per area at a time.** The main assistant runs at most one crew member per row of the table at once.
  Parallel runs only for rows that do not share files (for example `web-ui` with `cafe-3d`, or `web-ui` with
  `cafe-builder`). By default `cafe-3d` and `cafe-builder` do not run at the same time: their folders sit side by
  side and `cafe-builder` imports `cafe-3d`'s `Part`, so a change on one side can break the other mid-run. They MAY
  run together when the step's plan here names the files each touches and `cafe-3d` leaves `CornerScene.tsx`,
  `artStyles.ts` and `InstancedFloor.tsx` alone for that run (the cafe upgrade, step 12 follow-up 2, is the first).
- **No comments in code** (Kai's rule, 2026-12-17). New and changed code carries none; the why goes in `docs/`.
- **Packages are pinned exactly** and only `web-architect` adds them. Ask for one with a request line.
- **Hand-off note.** Every crew member ends its reply with: what it built (files), which contracts it used, what it
  did not finish, and what the next crew member needs to know. The main assistant passes that note to the next one,
  and the `documenter` records it.
- **Cafe hand-offs.** `cafe-3d`'s note to `cafe-builder` names any change to `Part`, the palette, the blueprint effect
  or the room size in `docs/CAFE_VIEW.md` 9.1 to 9.5. `cafe-builder`'s note names any change to `layout.ts` (added,
  moved or removed desks), because `cafe-3d`'s characters read it.

## 4. Shared facts
- Stack: Next.js 16.5.2 (App Router, TypeScript), React 19.3.1, three 0.187.0, React Three Fiber 9.8.2, drei 10.7.9.
- Dev server: `npm run dev` in `web/`, bound to 127.0.0.1 (this PC only), http://127.0.0.1:3000 (tests use this address, not
  `localhost`, which on Windows can resolve to the IPv6 `::1` where nothing listens).
- Pages today: `/` (home; it stays the public home page, the ops view lives at `/ops`), `/cafe` (the coffee shop with the 10 staff; from cafe follow-up 3 it toggles between pixel and line art, `?art=`, with four tool buildings outside), `/cafe/prototype` (one agent in the
  cafe corner in Pixel retro with the blueprint effect; buttons stand in for events until step 12.4; owner `cafe-3d`).
  The `/styles` picker (ten art styles) was removed once Pixel retro was chosen.
  Dev only: `/crew` (live build-crew map) with its API `GET /api/crew`, `/cafe/room/concepts` (four room
  concepts side by side, owner `cafe-builder`), and from step 4 `/ops` (mission list and new-mission form) and
  `/ops/[id]` (mission detail with live feed; from step 6 also a strip of scout cards and merged leads; from step 7
  the menu agent and pricer in the strip, the collected menu prices and the price plan with its citations; from
  step 8 the forecaster and drafter in the strip, a Forecast panel and a Draft panel; from step 9 the checker in the
  strip, a Check panel and an Approval panel) with `GET`/`POST /api/ops/missions` and `GET /api/ops/missions/[id]`.
  From step 9 also `/ops/scoreboard` (per-agent counts, real missions only, linked from `/ops`) with
  `GET /api/ops/scoreboard`, and `POST /api/ops/approvals/[id]` (the owner's Approve or Reject). These new paths
  sit inside folders that already have an owner: `web/app/ops/scoreboard/` (web-ui), `web/app/api/ops/approvals/`
  and `web/app/api/ops/scoreboard/` (web-data), `web/lib/server/ops/` (web-data), `web/lib/contracts/scoreboard.ts`
  (web-architect).
  From step 11 (D-040) also `/ops/[id]/replay` (replay with play, pause, speed and scrubber, and an outline map of
  Virginia and DC with city-level pins; linked from `/ops/[id]`) with `GET /api/ops/missions/[id]/replay`. These sit
  in folders that already have an owner: `web/app/ops/[id]/replay/` (web-ui), `web/app/api/ops/missions/[id]/replay/`
  (web-data), plus the new `web/lib/replay/` (web-data, see section 1).
  From step 12 (D-041) `/ops/[id]/replay` has a "Cafe view / Ops view" toggle (`?view=cafe` opens the cafe view;
  `?stats` shows draw calls). No new route: the cafe view uses the same bundle, clock and controls.
  The ops view shows real (`is_demo = false`) missions, so it is never public.
  From step 13 (D-042) `/demo` is PUBLIC: one recorded demo mission in the same replay player (`web/components/ReplayPlayer.tsx`,
  shared with `/ops/[id]/replay`), with the Cafe view / Ops view toggle (`?view=cafe`), a "made-up demo data"
  banner, one cost line (this mission's own $0.00 from the bundle, then the measured spend of real missions from
  `docs/RESULTS.md`; Kai's decision of 2026-12-17), no `/api` call, no link to any `/ops` page. Its data is `DEMO_BUNDLE` from
  `web/lib/demo/demoBundle.ts`, built into the page; it must work in a production build with no `DATABASE_URL`,
  while `/ops/...` and `/api/ops/...` still answer 404 there (section 5). It may be linked from `/`.
- Every page shown publicly uses demo data. Never the business's real name or real numbers.
- Contracts today: `web/lib/contracts/crew.ts` (build-crew map), `web/lib/contracts/ops.ts` (missions, events,
  findings, spend budget, the ops API bodies, `OPS_LIMITS`; from step 5 the analyst's scores, `EventScoreView`,
  in `MissionDetailResponse.scores`, while `findings` carries `event_lead` rows only). Two score scales: a lead's
  `Finding.score` is the scout's 0..1 confidence, `EventScoreView.score` is the analyst's 0..100.
  From step 6 (manager and parallel scouts): `ScoutView` (one per `tasks` row with agent `scout`, for the
  "who is working" strip), `MergeView` and `DuplicateView` (the manager's merge), `TaskStatus`, `SCOUT_REGIONS`
  (region keys and labels, mirror of `agents/cafe_agents/manager.py`) and `OpsEvent.taskId`. A lead listed as a
  duplicate in the merge is left out of `findings` and of `Mission.leadCount` (one rule for both); before the merge
  every lead is listed, so the table fills live. One spend cap per mission: `OPS_LIMITS.missionLimitUsd` ($1.00,
  mirror of `MISSION_LIMIT_USD` in `agents/cafe_agents/llm.py`); the form label and the POST budget check both use it.
  From step 7 (menu agent and pricer): `OPS_AGENTS` and `opsAgentLabel()` (agent names and labels for the feed;
  `OpsEvent.agent` stays a string), `PRICED_DRINKS` and `MenuDrink` (mirror of `DRINKS` in
  `agents/cafe_agents/menu.py`), `AgentTaskView` (the `menu` and `pricer` task rows), `MenuItemView` (`menu_item`
  findings), `PricePlanView`, `PricedItemView`, `PriceCitationsView` and `PriceBasis` (the one `price_plan` finding,
  mirror of `PricePlan` in `agents/cafe_agents/pricer.py`), and `PRICE_PLAN_NOTE` (the fixed "Proposal only" line).
  They travel in `MissionDetailResponse.agentTasks`, `.menuItems` and `.pricePlan`. Every query that reads
  `findings` filters by `kind`, so `menu_item` and `price_plan` rows never count as leads; keep it that way.
  From step 8 (forecaster and drafter): `LATER_AGENTS` (menu, pricer, forecaster, drafter; `AgentTaskView.agent`
  is one of them), `ForecastView` with `ForecastDrinkRow` and `BaselineView` (the one `forecast` finding, mirror of
  `Forecast` and `Baseline` in `agents/cafe_agents/forecaster.py`; `BASELINE_LABELS` gives "Same event last time"
  or "Nearest past event (no same-name event found)"), `DraftView` and `DraftNumberView` (the one `draft` finding,
  mirror of `Draft` in `agents/cafe_agents/drafter.py`; `draftNumberSource()` turns a `numbers_used` field into
  plain words), `OPS_SECTION_IDS` (anchor ids, so the draft links to the plan and forecast it used), and the fixed
  texts `FORECAST_NOTE`, `FORECAST_ASSUMPTIONS_HEADING`, `DRAFT_NOTE`, `DRAFT_TEMPLATE_BADGE`. They travel in
  `MissionDetailResponse.forecast` and `.draft` (optional, like step 7). Two rules: forecast cups are private
  business volume, shown only on the dev-only ops page and never inside the Draft panel (it links, never copies);
  and the draft text is untrusted, rendered as React text in a `<pre>`, never as HTML or Markdown.
  From step 9 (checker, approvals, scoreboard; D-038): `OPS_AGENTS` gains `checker` and `owner`, `LATER_AGENTS`
  gains `checker`; `MISSION_STATUS_LABELS` (StatusBadge's word, "waiting for approval"); `DraftView.attempt` (up to
  `CHECK_MAX_ATTEMPTS` = 3 drafts per mission, the newest counts); `CheckView` with `CheckProblemView`,
  `CheckVerdict`, `CheckProblemKind` and `CHECK_VERDICT_LABELS` (the newest `check_result` finding; `checked`
  reuses `DraftNumberView`); `ApprovalView` and `ApprovalStatus` (the newest `approvals` row; `textMatches` is the
  server's sha256 check of the draft text; `checkPassed` is the server's check that `payload.check_id` names a
  passed `check_result` of the same draft in the same mission); `ApprovalDecisionRequest`, `ApprovalDecision`,
  `ApprovalDecisionResponse`, `APPROVAL_LIMITS` (note up to 500 chars) and `APPROVAL_DECIDED_SUMMARIES` (the fixed
  `approval_decided` event sentence); fixed texts `APPROVAL_NOTE`, `CHECK_NO_OVERRIDE_NOTE`, `CHECK_RETRY_NOTE`,
  `CHECK_OLDER_DRAFT_NOTE`, `CHECK_NOT_SAVED`, `APPROVAL_TEXT_CHANGED`, `APPROVAL_CHECK_NOT_PASSED`,
  `APPROVAL_CONFIRM`, `APPROVAL_COPY_LABEL`, and `APPROVAL_ERROR_MESSAGES` (the fixed 409 messages);
  `OpsErrorCode` gains `already_decided`, `text_changed` and `check_not_passed` (all 409). `text_changed` and
  `check_not_passed` refuse only "approve": "reject" stays possible while pending, so no mission is stuck in
  `waiting_approval`. They travel in `MissionDetailResponse.check`
  and `.approval`. `web/lib/contracts/scoreboard.ts`: `ScoreboardView`, `CountOf`, `AgentScoreView`,
  `CheckerScoreView`, `ApprovalScoreView`, `MissionScoreView`, `SCOREBOARD_AGENTS`, `countOf()`, `SCOREBOARD_NOTE`,
  `SCOREBOARD_EMPTY`. Three rules: approving sends nothing (the owner pastes the text into the organiser's form);
  a failed check has no approval row and no override button; the scoreboard counts `is_demo = false` missions only
  and shows every count as "N of M", never a bare rate.
  From step 11 (replay and map; D-040): `web/lib/contracts/replay.ts`: `ReplayBundle` (the route's answer:
  `ReplayMission`, `ReplayEvent[]`, `ReplayPin[]`, `truncated`, `totalEvents`), `replayApiPath()`,
  `replayPagePath()`, `REPLAY_LIMITS` (`maxEvents` 5000, `gapCapMs` 10 000), `REPLAY_SPEEDS` (1, 5, 20, 60) and
  `REPLAY_DEFAULT_SPEED` (20), the shapes `web/lib/replay/` produces (`ReplayTimeline`, `PlacedPin`,
  `PinPlacement`, `PinState`, `MapProjection`), and the fixed texts `REPLAY_TEXT`, `replaySkippedText()`,
  `replayRealLengthText()`, `replayTruncatedText()`. Four rules: no payload and no findings data in the bundle
  (city and region only, as pin fields); the server sends stored `createdAt` and the clock applies the running
  maximum; a pin's `atEventId` is computed in SQL; pins are city level, an unknown city is a hollow "approximate"
  pin at its region's centre, and only a lead with neither is listed "Not on the map".
  From step 12 (cafe view; D-041): `replay.ts` gains `ReplayEvent.handoffFrom` / `handoffTo` (optional,
  `HandoffAgent | null`), `HANDOFF_AGENTS`, `toHandoffAgent()`, `REPLAY_VIEWS`, `ReplayView`, `REPLAY_VIEW_PARAM`,
  `parseReplayView()` and an optional `view` argument on `replayPagePath()`. New `web/lib/contracts/cafe.ts`:
  `CafeRole`, `CAFE_ROLES`, `CAFE_ROLE_LABELS`, `OUTSIDE_AGENTS`, `CAFE_TIMING`, `CAFE_LIMITS`, `CafeWalk`,
  `CafeCharacterFrame` (with the state rules), `CafePinFrame`, `CafeBubble`, `CafeHandoffLine`, `CafeFrame`,
  `CafeTimeline` (and the module's function list), the props `CafeReplayProps`, `CafeStaffListProps`,
  `AgentReplayPanelProps`, the texts `CAFE_TEXT`, `cafeStaffLine()`, `cafeHandoffText()`, and `CAFE_TEST_IDS`,
  `cafeStaffTestId()`. Three rules: the agent panel is built from replay data up to t only, never from
  `MissionDetailResponse`; the HTML staff list is the canvas's text equivalent and what tests click; a `CafeFrame`
  changes only when the number of shown events changes (walk progress and the handoff line are read from `tRef` per
  animation frame, with no React render). Door follow-up (2026-12-17): `CAFE_DOOR`, `CafeDoorOpenRef`,
  `CafeRoomProps` and the `doorOpenness()` rule (metres along the walker's route; snaps under reduced motion).
  Cafe upgrade (step 12 follow-up 2, 2026-12-17): new `web/lib/contracts/cafeLook.ts` (day/night lighting and its
  saved value, `CafeAppearance` and its option lists, the character style pick) and `web/lib/contracts/cafeMenu.ts`
  (the character menu shell, today only "Details"); optional `lighting` / `onLightSwitch` on `CafeRoomProps`,
  `lighting` / `onToggleLighting` / `onCharacterMenu` on `CafeReplayProps`, `menuFor` / `onOpenMenu` on
  `CafeStaffListProps`. These two files carry no comments (Kai's rule); their notes are in section 1.
  Cafe follow-up 3 (D-045): the art mode in `cafeLook.ts` (`CafeArtMode`, `CAFE_ART`, `open-kitchen:cafe-art`,
  `?art=`); `ReplayEvent.tool`, `REPLAY_TOOLS` and `toReplayTool()` in `replay.ts`; `ReplayPlayerProps.artOverride`;
  the buildings in `cafe.ts` (`CafeBuildingId`, `TOOL_BUILDINGS`, `BUILDING_SIGNS`, `CafeBuildingSite`, `CafeLeg`,
  the frame's `destination` / `leg` / `trip`, `CafeReplayProps.art`); `tool` in the demo allow-list. Notes in section 1.
  Wave 2: the menu's three actions, the send dialog (`cafeSendProblems`, `cafeSendBody`, `CafeSendActions`), the look
  overrides (`open-kitchen:cafe-looks`, `mergeCafeAppearance`), `ReplayPlayerProps.sendActions`,
  `CafeReplayProps.appearanceOverrides`, and in `ops.ts` `NewMissionRequest.startedFrom`, `MISSION_TITLE_PREFIXES`,
  `SCOUT_REGION_KEYWORDS` and `scoutRegionsNamed()` (mirror of `manager.py`'s region keywords).
  From step 13 (public demo; D-042): `replay.ts` gains `ReplayPlayerProps` (`bundle`, `initialView`, `showStats`,
  `showCost`, `statusNote`) and `ReplayStatusNote`. New `web/lib/contracts/demo.ts`: `DEMO_PATH`, `demoPagePath()`,
  `DEMO_TITLE_PREFIX` ("Demo:"), `DEMO_ENDED_STATUSES` (done, waiting_approval), `isDemoModeOn()` (mirror of
  `business_data.load_source`), `DEMO_BUNDLE_KEYS` (the deep allow-list, typed `satisfies Record<keyof T, true>`
  per level so it cannot drift from `ReplayBundle`), `DEMO_EXPORT_REFUSALS` and `DemoExportRefusal`, `DEMO_EXPORT`
  (dev server address, output file, env file), `DEMO_CAPTURE_DIR`, `demoStatusNote()`, `DEMO_TEXT`, `DEMO_TEST_IDS`.
  Three rules: the bundle is rebuilt key by key from the allow-list, never spread from the response; the export
  writes nothing unless `isDemo`, the `Demo:` prefix, cost exactly 0, `DEMO_MODE` not "false" and an ended status
  all hold; the status line never claims more than the bundle shows (a `waiting_approval` mission shows
  `DEMO_TEXT.waitingForOwner`; a `done` mission with the owner's `approval_decided` event shows
  `DEMO_TEXT.ownerApproved`, never the step 11 "not finished" line). Follow-up of 2026-12-17: `demoStatusNote()`
  takes the bundle; `demoOwnerDecided()`, `demoCostText()` (own cost from `mission.costUsd`, never hard-coded, plus
  the fixed `DEMO_TEXT.realMissionCost` from `docs/RESULTS.md` with the D-043 caveat), `DEMO_TEST_IDS.cost` and
  `.ownerApproved`. The player's own "Cost $x" fact stays off on /demo (`showCost: false`), so the cost is said once.
  Shared colours and spacing: `web/lib/theme.ts` (`missionStatusColor` for mission states; it also covers every
  `TaskStatus`, so scout cards reuse it and `StatusBadge`; from step 7 `priceChangeColor` for the plan's change
  column and flag chips; from step 8 `findingBadgeColor` for the draft's "template paragraph" badge and the
  forecast's "private" tag; from step 9 `checkVerdictColor` and `approvalStatusColor`; from step 11
  `replayMapColor` for the replay map and, in step 12, the cafe wall map; from step 12 `cafeReplayColor` for the
  handoff line, error mark, selection and bubble; from step 13 `demoColor` for the /demo banner; from the cafe
  upgrade `cafeLightingColor` for night and the switch, and `cafeCharacterColor` for skin, hair, outfit and
  accessory colours, keyed by the `cafeLook.ts` unions).
- The one write from the website besides starting a mission (step 9): `POST /api/ops/approvals/[id]`, through
  `guard(req, true)` (host, origin, JSON). It updates `approvals` (pending only) and `missions` (waiting_approval
  only) and appends one `approval_decided` event by `owner`, all in one transaction. `events` stays append-only.
- Event payloads: the server never sends `events.payload` to the browser. One narrow exception from step 6: the
  server reads the payload of the manager's merge event (`handoff`, `scout` to `manager`) to build `MergeView`,
  and sends only ids, counts and the rule text. Duplicate names come from `findings.title`, not from the payload.
  Step 11 reuses that same exception and nothing more: the replay route reads the merge event's
  `payload.duplicates[].id` to set `ReplayPin.mergedAwayAtEventId` (the merge event's id). From findings it reads
  only `title`, `data->>'city'` and `data->>'region'` (and the scout task's `input->>'region'` as a fallback), never
  `data` or `sources` as a whole.
  Step 12 (D-041) widens it by exactly two text values: for `type = 'handoff'` events only, `payload->>'from'` and
  `payload->>'to'`, sent as `ReplayEvent.handoffFrom` / `handoffTo` only when the value is a `HANDOFF_AGENTS` name
  (`toHandoffAgent()`), else null. Nothing else from any payload.
  Cafe follow-up 3 (D-045) widens it by one more text value: for `type IN ('tool_call', 'tool_result')` only,
  `payload->>'tool'`, sent as `ReplayEvent.tool` only when it is a `REPLAY_TOOLS` name (`toReplayTool()`), else null.
  Never the tool's `input`, `urls`, `url` or `error`.
- Database: `pg` 8.23.1 (`@types/pg` 8.23.1), used only in `web/lib/server/ops/`, behind `import "server-only"`
  (`server-only` 0.0.1). Connection string: `DATABASE_URL` in `web/.env.local` (git-ignored by `web/.gitignore`'s
  `.env*`; same value as the repo-root `.env`). The website never holds the model API key and never starts Python:
  it inserts a `queued` mission and the worker (`python -m cafe_agents.worker`, `--fake` for $0) picks it up.
- Dev tools, all pinned exactly: TypeScript 5.9.3, ESLint 10.17.0, `@types/node` 24.19.5 (matches Node 24.19 on
  Kai's PC), `@types/react` 19.3.4, `@types/react-dom` 19.3.0, `@types/three` 0.187.0.
- Test tools: `@playwright/test` 1.66.0 (browser tests, Chromium only) and Node's built-in `node:test` (unit tests,
  no extra package). Node 24.19 runs the `.ts` test files directly by stripping the types.

## 5. Dev-only pages
Some pages read local files from this PC (for example `/crew` reads `.claude/agents/` and `.claude/crew-activity.jsonl`),
or are only for design work (`/cafe/room/concepts`, `/cafe/characters/concepts`), or show real missions from Postgres (`/ops`). Today: `/crew`,
`/api/crew`, `/cafe/room/concepts`, `/cafe/characters/concepts`, `/cafe/characters/animals`, `/cafe/characters/future`,
`/cafe/characters/minimal`, `/cafe/characters/android`, `/cafe/characters/agents`, `/cafe/line`, `/ops`, `/ops/[id]`, `/ops/scoreboard`, `/api/ops/missions`,
`/api/ops/missions/[id]`, `/api/ops/scoreboard`, `/api/ops/approvals/[id]`, `/ops/[id]/replay`,
`/api/ops/missions/[id]/replay`.
- The page and its API route both answer 404 when `process.env.NODE_ENV === "production"`, checked first, before any file is read.
- File paths are fixed in the server code and resolved from the repo root (`web/` is the working directory, so the
  repo root is one level up). No part of a path ever comes from the request.
- Never link a dev-only page from a public page.
- API routes that read the database also refuse requests whose `Host` is not `127.0.0.1:3000` or `localhost:3000`
  (403), and a `POST` also needs an `Origin` whose host matches that `Host` and `Content-Type: application/json`.
  This stops another website open in Kai's browser from starting a mission on the dev server. The port is fixed at
  3000: if `next dev` falls back to 3001 because 3000 is taken, every ops call answers 403 "Wrong host".
- Checked 2026-12-17 with `npm run build` and `next start`: `/crew`, `/api/crew` and `/cafe/room/concepts` answer 404;
  `/`, `/cafe` and `/cafe/prototype` answer 200. Repeat this check when a dev-only page is added.
- `/cafe/line` is the line-art cafe prototype (`web/app/cafe/line/`, `web/lib/cafe/lineStyle.ts`,
  `web/lib/cafe/lineTimeline.ts`, owner `cafe-3d`). It answers 404 in production, checked by
  `tests/dev-only-production.spec.ts` against the production server at `DEMO_PROD_URL`, which CI runs on every push.
  That spec also checks `/cafe/characters/android` and `/cafe/characters/agents`; add any new dev-only page to it.
- Clickable room props (`web/app/cafe/room/Clickable.tsx`, positions in `CLICKABLE_PROPS` in `web/lib/cafe/layout.ts`,
  owner `cafe-builder`): each `at` is the spot on the floor or surface the prop stands on. Their scene names start
  with `prop-` (the light switch is `light-switch`); `CafeReplay.tsx` relies on those names so a right-click on a prop
  never opens the character behind it. The white hover outline is a copy of the prop drawn slightly larger with
  only its back faces showing, so it looks like a rim around the prop.
- `/demo` (step 13) is public, NOT dev only: no `NODE_ENV` check, no import from `web/lib/server/`, `pg`,
  `server-only` or `web/app/ops/`, no `fetch`. The step 13 check (web-qa): `npm run build`, then start with a
  `DATABASE_URL` that points nowhere, which overrides `.env.local` (PowerShell:
  `$env:DATABASE_URL="postgres://none@127.0.0.1:1/none"; npx next start -H 127.0.0.1 -p 3000`). `/demo` and
  `/demo?view=cafe` answer 200 and play with no request to `/api`; `/ops`, `/ops/<any id>/replay` and
  `/api/ops/missions/<any id>/replay` answer 404.

## 6. Tests
All tests live in `web/tests/` (owner `web-qa`). Run them from `web/`.

| Command | What it runs |
| --- | --- |
| `npm run typecheck` | `next typegen && tsc --noEmit`: generates Next's route types (`LayoutProps`, `PageProps`) into `.next/types`, then type-checks the whole of `web/`, tests included. The typegen step is what lets a fresh clone (CI) pass without a prior build or dev server |
| `npm run test:unit` | `node --test "tests/unit/**/*.test.ts"`: unit tests of plain logic in `web/lib/`, no browser, no server |
| `npm run test:e2e` | `playwright test --project=functional`: headless browser tests against the dev server, which must already be running (`npm run dev`) |
| `npm run test:perf` | `playwright test --project=perf`: the manual, headed fps check; opens a browser window. Run it by hand only |
| `npm test` | typecheck, then unit, then e2e (functional only, never perf); stops at the first failure. The fake e2e (`ops-e2e-fake.spec.ts`) also needs the $0 worker running: `python -m cafe_agents.worker --fake` from `agents/` |

Rules:
- **Unit tests use `node --test`** (Node's built-in runner, `node:test` and `node:assert/strict`). Files are named
  `*.test.ts` under `web/tests/unit/`. The glob is quoted so Node expands it the same way on Windows and Linux (a bare
  folder name does not work on Node 24).
- **Files in `web/lib/` import each other by relative path with the `.ts` extension** (`./walk.ts`,
  `../../contracts/crew.ts`), never with `@/`. Node runs these files without Next.js, so it cannot resolve `@/` and
  does not guess extensions. `tsconfig.json` allows `.ts` extensions (`allowImportingTsExtensions`, legal because
  `noEmit` is on). Pages and components in `web/app/` and `web/components/` may keep using `@/`.
- **No TypeScript-only runtime syntax in `web/lib/`**: no `enum`, no `namespace`, no constructor parameter properties
  (`constructor(private x: number)`). Node only strips types; it cannot run these. Use a union of string literals or
  an `as const` object instead of an enum.
- **Server code that unit tests import stays free of `server-only` and `pg`**: put pure logic (row mapping,
  request checks) in its own file (for example `web/lib/server/ops/rows.ts`) and keep the database code in another.
- **Tests that write to Postgres** insert only `is_demo = true` missions with titles starting `Test:`, leave them in a
  finished state (never `queued` or `running`, which would block the form), and never delete rows from `events`.
- **`tsc --noEmit` runs alongside the tests**, because Node's type stripping skips type checking: a unit test can pass
  while the types are wrong.
- **Do not add `"type": "module"`** to `package.json`. The test script turns off Node's warning about it instead.
- **Playwright runs one worker at a time.** Each 3D page uses a WebGL context and parallel browsers run out of them.
- **Performance gates.**
  - Frames per second is a **manual, headed check on Kai's laptop** (the separate `perf` Playwright project, run with
    `npm run test:perf`; `test:e2e` and `npm test` never start it). A headless browser renders without the real graphics card, so its fps means nothing.
  - **Draw calls are the automatic gate**: `renderer.info.render.calls` on `/cafe` must be under the budget in
    `docs/CAFE_VIEW.md` section 6 (under 150). It failed at 510 until the room was rebuilt with instanced
    blocks; it now passes at about 90 (2026-12-17). Do not loosen the budget to make it pass.
- No `webServer` block in the Playwright config yet: Kai starts the dev server himself. Add one when tests move to CI.
