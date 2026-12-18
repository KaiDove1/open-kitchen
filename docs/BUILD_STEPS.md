# Build steps

Each step ends with a "done when" check. Do not start the next step until the check passes.
Hours assume 15 to 20 a week. If behind, drop step 12 (the 3D cafe view) first, never steps 9, 10 or 13.

## Phase 1: skeleton

### Step 1. Repo and database
Files already exist: `db/schema.sql`, `agents/cafe_agents/db.py`, `agents/scripts/apply_schema.py`, `agents/scripts/check_db.py`.
All done on 2026-12-17 (step ticked):
1. Commit and push to `origin`.
2. Create a PostgreSQL database: hosted Neon, see `docs/PLATFORM.md` section 0 and D-030.
3. Copy `.env.example` to `.env`, set `DATABASE_URL`.
4. `python -m venv .venv`, activate, `pip install -r agents/requirements.txt`.
5. `python agents/scripts/apply_schema.py` then `python agents/scripts/check_db.py`: passed.
**Done when:** the check prints three sample events and `OK: database is ready.`

### Step 2. MCP server with three read-only tools
- Find where business data and the existing Python profit engine live on this PC (ask Kai; see OPEN_QUESTIONS).
- Build `agents/cafe_agents/mcp_server.py` with the official MCP Python SDK exposing `sales_for_event`,
  `similar_past_events`, `calendar`. Read-only. Typed inputs and outputs.
- Add `agents/demo_data/` with made-up events and sales of the same shape. `DEMO_MODE=true` serves these.
- Add tests that call each tool in demo mode.
**Done when:** an MCP client (Claude Code itself via `/mcp`, or a test script) lists the three tools and gets
correct demo answers, and no real number appears anywhere in the repo.

Split into two parts (2026-12-17, see D-031):
- **2a, demo (done 2026-12-17).** `agents/cafe_agents/business_data.py` (one interface, `DemoData`, a `RealData`
  stub), `agents/cafe_agents/mcp_server.py` (MCP Python SDK 2.x, `MCPServer`, stdio), demo files made by
  `agents/demo_data/make_demo.py` (fixed seed, fabricated names and numbers), tests in `agents/tests/`
  (`cd agents; ..\.venv\Scripts\python.exe -m pytest`): 13 pass, including one over a real stdio subprocess.
- **2b, real data (open).** Needs Kai's answers to open questions 2 to 5. Implement `RealData` behind the same
  interface; sales are looked up by date + city so a register export that only knows time and place still fits.

### Step 3. One scout with raw tool calling
- No framework. Call the model API directly with a tool list: `web_search`, `fetch_page`, `save_lead`.
- Kai should read and understand the loop: model asks for a tool, code runs it, result goes back, repeat.
- The scout writes `task_started`, each `tool_call` and `tool_result`, each `finding`, and `task_finished` to `events`,
  and each lead to `findings` as an `EventLead` with at least one source.
- Guardrails: max steps, max dollars per task, timeout, and web text treated as data, never instructions.
**Done when:** `python -m cafe_agents.run_scout "Charlottesville, March"` produces at least five leads with working
source links, the full trail is in `events`, and the cost of the run is printed.

**Check changed on 2026-12-17 (D-032):** the literal command above gave 2 leads, not 5. In December only a few
March 2027 Charlottesville events are announced, and the scout correctly named the April ones it found instead of
stretching the dates. The check now reads: `run_scout "Charlottesville, March to May"` (or another region over a
three-month window) gives at least five leads, the trail is in `events`, and the cost is printed.

Passed 2026-12-17: `agents/cafe_agents/{llm,scout,run_scout}.py`, 21 scout tests with a fake model.
Real runs on Haiku 5.5: "Charlottesville, March to May" gave 5 leads (13 of 13 source links passed the automatic
check); "Richmond, March to May" gave 6 leads (2 links failed the automatic check, a listing site that blocks
scripts). A run costs $0.04 to $0.10; one early run before prompt caching cost $0.32. Seven real runs, $0.73 total.

### Step 4. Ops page
- Next.js app in `web/` (already created). The ops view lives at `/ops` (list + new-mission form) and `/ops/[id]`
  (detail), dev-only: 404 in production, because it shows real missions.
- Detail: live event feed (polls every 2 seconds), findings table, total cost, status.
- The form inserts a `queued` mission; the Python worker (`python -m cafe_agents.worker`, `--fake` for $0) claims
  it. The website never holds the model key or starts Python. The worker marks missions that have been
  "running" with no event for 15 minutes as failed, so a crashed run cannot block the form.
**Done when:** starting a scout mission from the page shows events appearing live, and a finished mission can be reopened.

Passed 2026-12-17 (D-033): a real mission "DC and Northern Virginia, March to May" was started from `/ops`
with the worker running; the feed filled in live, it finished with 5 leads for $0.04, and it reopened from the
list. Tests: 8 worker tests (Python, fake model and fake database), 9 new web unit tests, 17 new Playwright tests
including a $0 run through the page with `worker --fake`.

### Step 5. Analyst + LangGraph
- Add the analyst: for each lead, call the MCP tools, produce an `EventScore`.
- Move orchestration to LangGraph: nodes scout -> analyst, state carried between them, every node logging events.
- Log a `handoff` event when work passes from scout to analyst.
**Done when:** one mission runs scout then analyst end to end, the ops page shows the handoff, and leads are ranked by score.

Passed 2026-12-17 (D-034): a real mission "Charlottesville, March to May" started from `/ops` ran scout then
analyst (`agents/cafe_agents/graph.py`); the feed showed "Scout hands 7 leads to the analyst.", the analyst
scored all 7 through the MCP tools on demo business data, and the leads table ranked them 75 to 35 with
reasons and risks. Cost $0.04 for the scout and $0.0008 for the analyst's 7 write-ups. Tests: 13 analyst and
graph tests (Python, $0; 60 in all), 6 new web unit tests, 4 new Playwright tests, and the $0 fake run now covers the
handoff and the scores.
This completes the walking skeleton.

## Phase 2: real multi-agent

### Step 6. Manager and parallel scouts
Manager splits a mission into regions or sources and runs 3 to 5 scouts in parallel. De-duplicate leads on the board.
**Done when:** a mission shows several scouts working at once and merged, de-duplicated leads.

Passed 2026-12-17 (D-035): two real missions started from `/ops`. "Charlottesville, Richmond, DC and Northern
Virginia, March to May": the page showed "3 scouts working" (one per region, all started in the same second,
finished 23-29 s later), 11 leads, 0 duplicates (the regions don't overlap), all 11 scored, $0.11.
"Charlottesville, April to June": 3 scouts in one region (markets, university, festivals), 12 leads found, 2 merged
as duplicates (the same farmers market under two names; one festival found by two scouts), 10 shown and scored,
$0.10. Tests: 17 new Python tests (split, merge, shared budget under 3 threads, 429 retry, parallel graph), 11 new
web unit tests, 7 new Playwright tests, and the $0 fake run covers both kinds of split.

### Step 7. Menu agent and pricer
Menu agent collects public menu prices from other cafes (respect robots.txt and site terms; store source links).
Pricer produces a `PricePlan` using analyst output, competitor ranges and the business's costs.
**Done when:** every price in a plan cites either past events or a competitor source.

Passed 2026-12-17 (D-036): a `PricedItem` cannot be built without a citation (tested). One real mission,
"Charlottesville, April to May", ran scouts, analyst, menu agent and pricer for $0.155 in all. The menu agent read
6 cafe pages and kept 4 checked prices from 2 cafes ($0.043) before its first $0.15 share stopped it (now $0.25).
No drink had 3 prices from 2 cafes, so the plan kept today's prices, each citing past events, and raised one drink
to its price floor. The $0 fake run gives a full range (prices kept, raised to the range, raised to the floor) and
shows the plan on `/ops/[id]`. Tests: 108 Python (28 for menu agent, robots.txt and pricer), 68 web unit, 64
Playwright.

### Step 8. Forecaster and drafter
Forecaster produces a `Forecast` with the "same event last time" baseline beside it. Drafter writes the application or quote
and lists every number it used.
**Done when:** a top lead has a complete draft with forecast and prices attached.
**Passed (2026-12-17 night, D-037):** a real mission (Charlottesville, $0.164 for the whole mission) ended with a
forecast and an application draft for the top lead. The draft links the price plan and forecast by id, lists every
number it holds (8) and where each came from, and holds no cost, floor, cups or lead free text. "Attached" means
linked by id: the forecast's cups are private and stay out of the letter. The $0 graph test checks the same.

### Step 9. Checker, approvals, scoreboard
Checker sees only the draft and findings. It recomputes every number in code and verifies each claim has a source.
Paragraph problems go back to the drafter (at most 3 drafts, the third uses the template); number, source and
private problems go straight to a human (D-038). Approvals UI on the ops page. Scoreboard of real missions ("N of M").
**Done when:** a seeded wrong number is caught, a rejected approval stops the mission, and the scoreboard shows real counts.
**Passed (2026-12-17 night, D-038):** a $0 demo mission with a seeded wrong price ended "needs a person" with no
approval ("the price of latte is not the price plan's"); a clean one waited for approval. Rejecting through the
ops page cancels the mission (e2e). The scoreboard counts only real missions, as "N of M" (e2e with a seeded real
mission). Retries are for the paragraph only (at most 3 drafts), not "two retries for anything" as first written.
One real run was cut off from outside during the check; re-running the checker on its stored draft passed every
code check and led to a narrower claim prompt (D-038).

### Step 10. Eval set and results table
See `docs/EVALS.md`. Fixed task sets, three runs each where a model decides, cost per mission, results written to
`docs/RESULTS.md` as counts with their totals (D-039: report only what was measured).
**Done when:** `python -m cafe_agents.evals.run_all` regenerates the results table.
**Passed (2026-12-17):** `run_all` rebuilds the table at $0 from saved results (`--live` / `--live-opus` spend,
capped). Measured: the checker's model layer on a frozen set of 32 paragraphs that pass every code check (Haiku,
3 runs; Opus, 1 run for comparison), the checker's code layer (22 seeds, 10 clean letters), model spend per real
mission. Forecaster and analyst are leakage-guarded pipeline checks on random demo data, not accuracy. Scout and
mission-quality rows wait on Kai's known-events list and owner judgement.

## Phase 3: the wow

### Step 11. Replay and map
Replay any mission from `events` with a speed slider. A map where pins drop as leads are found.
**Done when:** a finished mission replays at 20x with no model calls.

### Step 12. Cafe view
One low-poly room built in code (React Three Fiber in `web/`; Blender and glTF later, D-041), characters with four states driven by events.
Click a character to open its detail panel. Toggle between cafe view and ops view.
**Done when:** replaying a mission shows the scout leave, pins appear, the scout return, and the handoff to the analyst.

### Step 13. Demo mode, video, write-up
Demo dataset with made-up numbers. 90-second video and 20-second cut (see `docs/DEMO.md`). README with results table,
architecture diagram and "what broke and what I changed".
**Done when:** someone who has never seen the project understands it from the README and video alone.
