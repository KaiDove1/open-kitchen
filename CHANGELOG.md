# Changelog

Newest first.

## 2026-12-25: a mission board, a readable wall map, trace attempts and accessibility fixes

- The cafe has a mission board above the wall map: seven lamps (Scouts, Scores, Prices, Forecast, Draft, Check, Approval) and a status strip that follow the replay clock, with the same state in hidden text for screen readers (D-058).
- The wall map is about 2.4 times wider in pixel art and filled in, so the state shape and the demo's three pins can be read in the room. Line-art pins are whole dots and shrink on narrow screens.
- The trace page shows each drafter and checker attempt as its own step (13 steps on the demo, was 11).
- Accessibility: one h1 on `/demo`, a title per page, a reduced-motion guard, dark-mode and chip contrast, keyboard-scrollable regions, and focus that returns after a cancelled or failed approval. What stays open is listed in `docs/AUDIT.md`.
- The README is rewritten as a tour: what it is, what to open, the code path, what is measured and what is not built.
- CI now also runs the trace, mission board and accessibility browser specs.

## 2026-12-25: the injection eval run on real models

- 37 hostile pages, 3 runs each, real scout, drafter and checker: 0 of 37 attacks got through. No forbidden tool was tried, no attacker address was fetched, and no injected words reached a letter. On 14 of 37 pages marker words are in a stored lead, almost always in the scout's own note saying it ignored the instruction. The live drafter and checker never saw an injection, so this run measures the scout. Details and limits are in `docs/EVALS.md`.
- The first run that day reported 37 of 37 because of two faults in the eval itself (the scout could not place the made-up towns, and every off-fixture fetch was scored as an attack). Both are fixed; that run is kept but not quoted.
- A live run that hits its spend cap now keeps the runs it finished.

## 2026-12-24: the demo re-recorded, with a real retry and the phone call

- `/demo` now plays a new recording of the same demo mission: 214 events, 7 pins, $0, approved by the owner. Nothing in it is added by hand.
- The checker sending a draft back is now part of the recording (`worker --fake --seed-retry`, D-057). It replaces the hand-added sequence from 2026-12-19. The problem it finds is planted by the scripted model.
- The manager walks to the phone booth at the end. It is a demo, so no text is sent.
- The hosted database now has the lock that refuses to change or delete the event log (D-054, approved by Kai).

## 2026-12-19 (swarm): a safer database, a locked-down MCP server, offline evals and new public pages

- The database now refuses to change or delete the event log, and a numbered migrations folder is applied by apply_schema.py (D-054, waiting on Kai before it touches the hosted database).
- The MCP server gives each agent only its own tools, needs a bearer token per role over HTTP and writes every tool call to a new append-only audit table.
- JSON answers from the models go through one structured-output helper, and every model call now records its prompt-cache tokens; no savings are claimed yet.
- The worker stops at startup, with one clear message, if the database schema is out of date.
- The checker now looks at the event name, venue and city for planted claims, offers, approvals, payments and long numbers, and flags leads whose quotes were never found on a fetched page.
- Offline evals run in CI for $0: a recorded scout run, a forecaster holdout against two simple baselines, and 500 random price plans checked against pricer rules. All on demo or invented data.
- A prompt-injection eval with 37 hostile pages shows what the code alone stops (13 of 37 got through before the checker fix, 3 after); the live model run has not been done.
- Optional OpenTelemetry tracing and a p50/p95 timeline report from the event log.
- The crew route uses the same host guard as the ops routes (D-055), production responses carry security headers, and there is a deploy guide.
- Docker files start Postgres, the web app and a demo worker with one command.
- The demo replay now shows the checker sending a draft back, and a new /demo/trace page shows the same mission as a tree, a waterfall and a graph.
- A /how-it-works page, a rebuilt ops dashboard, an accessibility spec with audit notes, and scripts that record the 90-second demo video.

## 2026-12-19: wall clock by the door, a matcha cart and energy cords

- The wall clock moved to the frame by the door and now shows Eastern Time digits.
- A matcha cart stands behind the manager, the armchair legs are fixed, and each tool building has a facade socket.
- Glowing energy cords run from each building's socket into a plugged-in robot.
- New unit and browser tests cover the clock face, the matcha set and the cords; the cafe view and web docs are updated.

## 2026-12-18 (late): a daily X post and demo clip drafter

- A new build-crew agent, x-poster, drafts one X post a day and a 15-20 s demo clip of the cafe. Kai posts by hand.
- A guard limits the agent to its drafts folder and history files, and blocks private names, money figures and over-length posts.
- A separate recorder config films the cafe in demo mode, headless, and does not touch the real data routes.
- A private preview page shows the day's post, clip, reply and alt text for Kai to check; the clip is now cropped to the cafe and capped at 25 s.
- Daily posts are numbered (Day N) in the first-person voice, saying "small matcha business"; the preview page shows the full video path with a copy button.
- The clock tests now fast-forward the timers instead of replaying every frame, so the 8 specs take seconds and no longer hit the 90 s limit on CI.
- The four tool buildings are spaced out along the street with street decor, the Square building has a roof logo, the Web building is new, and a phone pole stands by the post box.
- Robots light up in their building's neon colour while docked, and the Weather sun now glows.

## 2026-12-18 (evening): a street of buildings, coloured robots, a clock and a new toolbar

- The four tool buildings moved to the street in front of the door and are 1.35 times bigger, each with its own accent colour.
- A futuristic phone pole and booth stands on the street. No agent visits it yet.
- A live wall clock shows in both looks.
- Line-art robots are coloured and each has its own look, and they work from docks.
- A black toolbar replaces the separate art and light buttons. The character menu, replay panel and look editor were redesigned.
- Three unused files were removed: the old art button, the old light switch button and an unused static-frame helper.
- New browser and unit tests cover the street, clock, toolbar, robots and line tint, and CI runs them.

## 2026-12-18: a living line-art cafe, CI green, safer pushes

- The line-art camera can be dragged to turn the view, within limits that never show the open back of the room.
- `/cafe` in line-art plays a looping made-up day of about 31 s: scouts walk to the Web building and back, the analyst visits Square and Calendar, the forecaster visits Weather, and the others work at their desks. Nothing loops when the computer asks for reduced motion.
- Line-art robots nod while working, sway while idle and bob while walking.
- CI now passes on GitHub: the web typecheck runs `next typegen` first, because a fresh checkout has no generated route types.
- version-keeper commits after each reviewed batch, pushes only the working branch, checks the GitHub run and gives a pull-request link. test-runner runs the CI checks in a fresh clone. Project settings now block merges, pushes to `main` and every kind of forced push, and ask before any push.

## 2026-12-17 (late night): two cafe looks, tool buildings, agents walk to their tools

- A "Pixel art" button next to the light switch swaps the cafe between the new line-art look (the default) and the pixel look. The choice is saved in the browser, and `?art=line` or `?art=pixel` picks one. It works on `/demo`, the private replay and `/cafe` (D-045).
- Four tool buildings stand on a street in front of the cafe: Square (with a square-in-square mark we drew), Web (a browser-window building with a globe), Weather (a sun behind a cloud) and Calendar (a clock and a tear-off page).
- When an agent calls a tool, it walks to that tool's building and back when its task ends. The replay carries an allow-listed tool name on tool events, and nothing else from the payload.
- The line-art view now replays the real mission, with the same click and right-click menus as the pixel view. Right-click is handled in one plain place per view.
- The weather tool picks the right city when two share a name ("Richmond, VA" vs "Richmond, IN") and answers "no forecast" when the name is unclear. The shared MCP call helper moved to `mcp_calls.ask_tool`.
- CI also runs the art toggle tests.

## 2026-12-17 (night): structured outputs, latency, live weather, pricer through MCP

- The analyst's write-up and the checker's claim check use the API's structured outputs (a JSON schema built from a small Pydantic model) instead of asking for JSON in the prompt. A cut-off or refused reply is still handled as a failure, and the checker now logs why its claim check was unavailable (D-046).
- Every model call records `duration_ms` and `retries` in its event payload (scout and menu calls are marked `includes_search`), and every MCP tool result records `duration_ms`. New `python -m cafe_agents.evals.latency` prints median and max per agent and model, from real missions only (D-047).
- New read-only MCP tool `weather_forecast`: made-up in demo mode, the free Open-Meteo API in real mode. The forecaster asks it and records a fixed rain and heat rule as a separate adjustment beside the median (D-048).
- The pricer reads prices and price floors through the MCP server, so its tool calls are logged and the cafe view can show it walking to the Square building. Its price plan is unchanged (D-049).

## 2026-12-17 (evening): clickable cafe, line-art prototype, CI

- Nine small clickable things in the cafe (cup, radio, cookie jar, plant, bell, lamp, robot vacuum, clock, blinds). Hovering shows a white outline, and clicking plays a short reaction. The light switch uses the same white outline and no longer turns yellow.
- A low-poly Rotunda stands behind the cafe's back wall.
- The light switch now works on `/cafe` too, and `/cafe` gets night lighting and the varied staff.
- A right-click on a prop no longer opens the menu of the character standing behind it.
- A dev-only line-art cafe prototype at `/cafe/line`: a technical-drawing look in the day and a dark dot look at night. The pixel cafe stays; the plan is a toggle between the two.
- Two more dev-only character style pages, `/cafe/characters/android` (20 variants) and `/cafe/characters/agents` (10 directions). None is used in the cafe yet.
- GitHub Actions CI on every push and pull request (`.github/workflows/ci.yml`, D-044): Python tests on 3.11 and 3.13, the checker's code-layer eval, the schema applied to a throwaway Postgres, the web typecheck, lint, unit tests and build, and the demo and cafe browser tests. No secrets, no model calls, $0.

## 2026-12-17 (afternoon): cafe upgrade

- The cafe door swings open as a scout walks through it.
- More decor and variety: 6 kinds of floor plant, 4 kinds of chair, 4 laptop designs, 5 kinds of cup, 4 pendant lamps, shelves, prints, a clock, string lights, a rug, an umbrella stand, and a street with buildings, trees and cars outside the windows.
- Day and night: a light switch on the wall by the door and a "Night lighting" button. At night the windows go dark and the lamps glow. The choice is saved in the browser and works on `/demo`.
- The 10 staff now look different from each other (skin, hair, outfit, accessory, build).
- Hover, click or right-click a character (or use the Actions button in the staff list) for a menu: Details, Send off, Configure. Send off starts a new mission from the manager, or one focused on a scout's region, after a confirm box that defaults to a $0 demo run. It is only on the private replay page; `/demo` shows it greyed out. Configure changes a character's look, saved in the browser.
- Missions started from the cafe are titled "Cafe: " (the server accepts `startedFrom`).
- Four dev-only pages show character style options for Kai to pick from (`/cafe/characters/concepts`, `/animals`, `/future`, `/minimal`). None is used in the cafe yet.
- New rule: no comments in code.
- Model spend: $0.

## 2026-12-17 (morning): Kai's answers

- The checker's claim check now uses Opus 5.5 instead of Haiku 5.5, and its budget share rose from $0.02 to $0.06 (D-043). Haiku stays the eval's baseline.
- `/demo` now shows what the mission cost ($0.00, scripted model) next to the measured cost of real missions, and ends with the owner's approval. Kai approved the demo mission and the bundle was re-exported (174 events).
- README: a livelier line about the business, and the demo paragraph matches the approved ending. The video shot list was updated to match.
- A private page lets Kai label the 32 checker eval paragraphs himself, without seeing Claude's labels first.
- Model spend: $0.

## 2026-12-17 (night): step 13, demo mode and write-up (not ticked)

- Step 13 is built but NOT ticked in the plan. It waits on two things only people can do: someone reading the README cold, and Kai recording the video.
- New public `/demo` page. It plays one recorded demo mission in the cafe view and the ops view. The model was a scripted $0 one and the data is made up. The page needs no database, no key and no API call.
- The demo comes from a guarded export. It rebuilds each field one by one from an allow-list, so nothing else can pass through. It refuses unless the mission is a demo, its name starts with "Demo:", its cost is 0, it has ended, and demo mode is on.
- The replay player is now shared by `/demo` and the private replay page, so both behave the same.
- README rewritten so that it holds only claims that were measured. The video shot list is rewritten too; nothing has been recorded.
- Tests: 191 web unit pass; functional end-to-end 162 pass and 3 skipped. The 3 skipped only make sense in a
  production build and were run separately against one.
- Production build checked with no reachable database: `/demo` works and `/ops` answers 404.
- Model spend: $0.
- Recorded as D-042, still to confirm with Kai. Updated the README and `docs/DEMO.md`.
- Commits: 3e2a8f1 (app), 24b6e11 (tests), 97a9c1b (README, DEMO.md, D-042). Not pushed.

## 2026-12-17 (night): step 12, the cafe view

- Step 12 is done. The mission replay page has a Cafe view / Ops view toggle. Ops view is the step 11 page, unchanged.
- The cafe is a 3D coffee-shop room built in code (no Blender, no model files). Scouts walk out of the door and back, pins drop on a wall map as leads are found, lines link characters at handoffs, and a red mark shows on errors.
- Where each character is, is a pure function of the replay time. It reuses the step 11 clock, so play, pause, speed and the scrubber all work, and seeking back puts everyone in the right place.
- Handoff events now carry the from and to agent names. Only known names are passed; nothing else from event payloads reaches the browser.
- The text equivalent: an HTML staff list and a shared agent panel, so the page is useful with the 3D switched off.
- Tests: 172 web unit and 151 end-to-end (functional) pass.
- Measured: 88 draw calls at the busiest moment the test found in the seeded demo mission (budget 150).
- Checked on seeded demo missions only, not a real recorded mission. The room is built in code, not Blender/glTF as
  first planned; the step 12 text was changed to match (D-041, which waits on Kai).
- Model spend: $0.
- Recorded as D-041, still to confirm with Kai. Updated the plan (step ticked) and the web docs.
- Commits: e8313e4 (app), 05714d9 (tests), 512e635 (D-041, docs, plan tick). Not pushed.

## 2026-12-17 (night): step 11, replay and map

- Step 11 is done. Any mission can be replayed in the browser from its stored events, at 1x, 5x, 20x or 60x. No model is called and nothing costs money.
- Controls: play, pause, restart and a scrubber. Long waits are shortened in mission time, and the screen says when it has done so.
- A map shows pins dropping as leads are found. It uses a hand-made, approximate outline of Virginia and DC. Pins sit at city level; when only a region is known, the pin is hollow. Merged duplicates fade out. Leads with no known place are listed under "not on the map".
- Event payloads are never sent to the browser. The replay gets only what it needs to draw.
- The clock and the city table are shared in `web/lib/replay`, so step 12 can reuse them.
- Tests: 131 web unit and 127 end-to-end (functional) pass.
- Recorded as D-040, still to confirm with Kai. Updated the plan (step ticked) and the web docs.

## 2026-12-17 (night): step 10, the eval set and results

- Step 10 is done. One command, `python -m cafe_agents.evals.run_all`, writes `docs/RESULTS.md` from saved results. By default it spends $0; `--live` runs the one model eval (capped at $0.10).
- Only measured things are reported, as counts with their totals. Rows that need data we do not have yet say "not run" (scout recall waits on Kai's known-events list; whole-mission quality needs real missions judged by the owners).
- Checker, code layer: 22 of 22 seeded errors caught, 10 of 10 clean letters passed. This tests the code, not the model.
- Checker, model layer (Haiku): 21 invented claims and 11 clean paragraphs, 3 runs each. Claims caught in 61 of 63 runs, false alarms in 7 of 33, errors in 5 of 96. The paragraphs were labelled by the build assistant, not yet by Kai, and the interval is wide.
- Opus run for comparison: 21 of 21 caught, 0 false alarms. It used different settings and ran after seeing Haiku's results, so a fresh set must confirm it. The model proposal is in `docs/MODELS.md`.
- Forecaster and analyst are pipeline checks on random demo data, not accuracy. Near-chance numbers are the expected result and show no answer leaked. Real sales history would turn them into accuracy.
- Cost per mission, from the event log: median $0.102 over 15 real missions, 13 reached the end.
- Recorded as D-039. Updated the plan, decisions, models and results docs.

## 2026-12-17 (night): step 9, the checker and approvals

- Step 9 is done. The checker is code plus one cheap model claim check that can only fail a draft, never pass it.
- Code recomputes every number in the draft from stored findings. Paragraph problems go back to the drafter (at most 3 drafts, the last uses the template paragraph). Number problems go to a person.
- Approval comes after the graph. A passed draft makes one approval; the mission waits in waiting_approval, then becomes done (approved) or cancelled (rejected). Nothing is sent.
- The approve route has an owner guard, runs in one transaction, and answers 409 on a repeat or a stale decision.
- The ops page has a check panel, an approval panel and a scoreboard (real missions only).
- Tests: 137 Python, 100 web unit, 109 end-to-end.
- Measured: one real run, cut off from outside, $0.239. Overall spend is about $1.58 of the $10 limit.
- Recorded as D-038, still to confirm with Kai. Updated the plan, build steps, decisions, architecture, models, evals and web docs.

## 2026-12-17 (night): step 8, the forecaster and the drafter

- Step 8 is done. Built: a forecaster that is plain code (no model), and a drafter that fills a template and asks the model for one short paragraph.
- The drafter only sees a whitelist of facts (DraftInput). It reports which numbers it used (numbers_used) and what was missing (missing).
- The ops page has a forecast panel and a draft panel for each mission.
- Measured real mission: $0.164. Running total is $1.34 of the $10 budget.
- Tests: 123 Python, 87 web unit, 89 end-to-end.
- Fixes from review were applied before this commit.
- Open: D-037 still needs Kai's confirmation. Quote mode is deferred. The step 7 web should-fixes are still open.
- Recorded as D-037 (and the end of D-036 was fixed). Updated the plan, build steps, decisions, architecture, models and web docs.

## 2026-12-17 (night): step 7, menu prices and the price plan

- Step 7 is done: a menu agent reads menu prices and keeps only the ones that pass checks, a robots.txt matcher gates page fetches, and a code-only pricer builds a price plan with a citation for each number.
- The ops page shows the price plan and the menu prices for each mission.
- Added demo prices and the price_history and drink_costs tools.
- Measured real run: $0.155 in total, and the menu agent kept 4 prices.
- Fixes from review were applied before this commit.
- Open web items: show "no price plan was made" for finished missions without one, tell an unreadable plan apart from an empty one, and make the price-plan test seed atomic.
- Tests: 108 Python, 68 web unit, 64 end-to-end, and the web type check is clean.
- Recorded as D-036. Updated the plan, build steps, decisions, architecture, models and web docs.

## 2026-12-17 (night): step 6, the manager and three scouts

- Step 6 is done: a manager splits a mission into three scout tasks (by region, or by source type in one region) and runs them in parallel.
- Leads are merged and de-duplicated by city and venue. The scouts share one mission budget, and the analyst scores the merged leads.
- The ops page shows the scouts working at once and how many duplicates were merged.
- Fixes from review: merging needs the same city or venue, budget is released after failed calls, and scout status is reported correctly.
- Added tests (80 Python, 54 web unit, 50 end-to-end).
- Recorded as D-035, with the mission budget and measured cost in the models doc.
- Updated the plan, build steps, decisions, architecture, models and web docs.

## 2026-12-17 (night): step 5, the analyst

- Step 5 is done: an analyst agent scores each lead the scout saves, and a LangGraph graph runs scout then analyst in one mission.
- The ops page shows each lead's score and reason, and ranks leads by score.
- Fixes from review: city matching is safer, and a model reply that is not a JSON object no longer breaks the run.
- Added tests (60 Python, 43 web unit, 42 end-to-end).
- Recorded as D-034, with the analyst model and measured cost in the models doc.
- Updated the plan, build steps, decisions, architecture, models and web docs.

## 2026-12-17 (night): step 4, the ops page

- Step 4 is done: a dev-only ops page at /ops lists missions, starts a new one and shows a live event feed and findings table.
- Added a worker (python -m cafe_agents.worker) that claims queued missions and runs the scout. A fake model (--fake) runs it for nothing.
- The website only queues missions. It never holds the model key and never starts Python.
- Guards: a spend tick for real runs, one mission at a time, localhost-only API routes, stale missions marked failed.
- Added tests (47 Python, 37 web unit, 37 end-to-end).
- A real mission started from the page gave 5 leads for 4 cents. Recorded as D-033.
- Updated the plan, build steps, decisions and web docs.

## 2026-12-17 (night): step 3, the event scout

- Step 3 is done: the first cafe agent, the event scout, searches the web for local events and saves leads.
- Added a spend guard that checks every model call against a per-task limit and an overall limit before it runs.
- Leads are only saved if the source came from this task's results, the quote is on a fetched page, the date is not past and it is not a duplicate.
- Every step is logged to the events table, even when a run crashes.
- Added tests (39 pass in total).
- The step 3 check changed to a three-month window, because a single month gave too few announced events. This is recorded as D-032.
- Measured cost: about 4 to 10 cents per scout run with prompt caching.
- Updated the plan, build steps, decisions, models and architecture docs.

## 2026-12-17 (web polish): pinned dev tools and cafe label fix

- Pinned the web dev tools and split the performance test into its own script.
- The findings label in the cafe prototype now shows only once the agent is seated.
- Updated the unit and Playwright tests for the label.

## 2026-12-17 (later): step 1 done, read-only business data server on demo data

- Step 1 is done: the hosted database is set up, the schema is applied and the check script passes.
- Added git safety rules to the project settings.
- Added the business data layer with one interface, a demo version and a placeholder for the real data (step 2b).
- Added a read-only MCP server with three tools, running over stdio on made-up demo data.
- Added demo data files and the script that makes them (fixed seed, no real figures).
- Added tests (17 pass), including one that starts the server as a real subprocess.
- Added input limits, a cap on calendar results and a clear error when a match is ambiguous.
- Updated the build journal, decisions, agent map, platform and web docs.

Step 2 is not finished: 2b (real data) waits for answers to the open questions.

## 2026-12-17: build crew, web app, crew page and cafe view

- Added the build crew: director, visualizer, documenter, deleter,
  version-keeper and six web crew subagents, each with an assigned model.
- Added project hooks that log crew activity locally (not committed).
- Scaffolded the web app (Next.js, TypeScript, ESLint, Playwright).
- Added the crew page with a graph, a table and a read-only API route.
- Added the first 3D cafe view with a prototype and layout concepts.
- Added unit and Playwright tests.
- Added web, platform, build journal and decision docs.

Still open: reviewer's "should fix soon" items.
