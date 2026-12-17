# Changelog

Newest first.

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
