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
| `web/lib/cafe/cafeTimeline.ts` | `cafe-3d` | the pure events-to-character-state module (`buildCafeTimeline`, `cafeFrameAt`, `walkProgress`, `isOutside`, `handoffVisible`, `characterEvents`) |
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
  `cafe-builder`). `cafe-3d` and `cafe-builder` never run at the same time: their folders sit side by side and
  `cafe-builder` imports `cafe-3d`'s `Part`, so a change on one side can break the other mid-run.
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
- Pages today: `/` (home; it stays the public home page, the ops view lives at `/ops`), `/cafe` (pixel-retro coffee shop with the 10 staff), `/cafe/prototype` (one agent in the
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
  handoff line, error mark, selection and bubble; from step 13 `demoColor` for the /demo banner).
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
or are only for design work (`/cafe/room/concepts`), or show real missions from Postgres (`/ops`). Today: `/crew`,
`/api/crew`, `/cafe/room/concepts`, `/ops`, `/ops/[id]`, `/ops/scoreboard`, `/api/ops/missions`,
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
| `npm run typecheck` | `tsc --noEmit`: type-checks the whole of `web/`, tests included |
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
