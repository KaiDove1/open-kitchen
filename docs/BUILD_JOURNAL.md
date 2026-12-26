# Build journal

How Open Kitchen was built, one entry per step, newest last. Kept by the `documenter` subagent.
Decisions are numbered in `docs/DECISIONS.md` (D-001 and on). Live agent map: `docs/AGENT_MAP.md`.

## In one paragraph

Open Kitchen is a portfolio project: a team of AI agents, shown as staff in a virtual cafe, that finds local events,
prices a menu, forecasts cups and drafts a letter for a small business. A checker reviews the draft and the owner
approves it. Nothing is sent to anyone outside. Every agent action is one row in an append-only event log, and the ops
page, the replay, the trace page and the 3D cafe all draw from that log. The public demo replays one recorded $0
mission on made-up data.

## As built (2026-12-25)

```mermaid
flowchart LR
    M[manager] --> S["3 scouts in parallel"]
    S --> G[merge] --> A[analyst] --> N[menu] --> P["pricer (code)"]
    P --> F["forecaster (code)"] --> D[drafter] --> C[checker]
    C -- "problem, up to 3 drafts" --> D
    C -- "passed" --> O["owner approves"]
    S & A & N & P & F & D & C --> L[("events log")]
    L --> V["ops page, replay, trace, cafe"]
```

The graph is in `agents/cafe_agents/graph.py:272-290`. Live agent map (private to the owner):
see `docs/AGENT_MAP.md` (it shows the build crew, and was last updated 2026-12-19).

Where the build differs from the first plan: the cafe room is built in code, not in Blender (D-041); the demo is a page
in the same app, not a separate project (D-042); real business data is not connected (step 2b).

## What is next

- Connect real business data, read-only (step 2b).
- A cold read of the README by someone who has not seen the project, and the video (step 13 is not ticked).
- A known-events list from the owner, so scout recall can be measured.

## Progress timeline

Dates come from `git log`. "Uncommitted" means the work exists in the working tree but has no commit yet.
Hours: Kai has not logged any yet.

| Step | What | Status | Started | Finished | Commits | Hours |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Planning, docs, Claude Code subagents | done | before 2026-12-16 (planning chat) | 2026-12-16 | `6228139` | not logged |
| 1 | Repo and database | done: hosted Neon, check passed, ticked | 2026-12-16 | 2026-12-17 | see `git log` | not logged |
| 2 | MCP server, three read-only tools | in progress: 2a (demo data) done and tested; 2b (real data) open | 2026-12-17 | - | night branch | not logged |
| 3 | One scout, raw tool calling | done, with the check changed (D-032) | 2026-12-17 | 2026-12-17 | `88f91f4`, `e865044` | not logged |
| 4 | Ops page | done | 2026-12-17 | 2026-12-17 | `745a554`, `ef64c54`, `5c271e7` (web scaffold earlier: `a3a0d00`) | not logged |
| 5 | Analyst + LangGraph | done (D-034 to confirm with Kai) | 2026-12-17 | 2026-12-17 | `4f62e39`, `3d41109`, `adb191e` | not logged |
| 6 | Manager + parallel scouts | done (D-035 to confirm with Kai) | 2026-12-17 | 2026-12-17 | `e7317ba`, `956cf1a`, `7f0f7ab` | not logged |
| 7 | Menu agent + pricer | done (D-036 to confirm with Kai) | 2026-12-17 | 2026-12-17 | `168832e`, `2618f87`, `9ba7c9a`, `c21ebf0` | not logged |
| 8 | Forecaster + drafter | done (D-037 to confirm with Kai) | 2026-12-17 | 2026-12-17 | `373bed4`, `b100063`, `db4a792` | not logged |
| 9 | Checker, approvals, scoreboard | done (D-038 to confirm with Kai) | 2026-12-17 | 2026-12-17 | `c9a2a4c`, `5a0d626`, `79d0179` | not logged |
| 10 | Phase 2: eval set and results table | done: live model results on one task set (Haiku, Opus for comparison), other rows are pipeline checks or "not run" (D-039 to confirm with Kai) | 2026-12-17 | 2026-12-17 | `880cc23`, `cd63422` | not logged |
| 11 | Replay and map | done (D-040 to confirm with Kai); commits landed in the order tests, docs, app code | 2026-12-17 | 2026-12-17 | `ccc6cdb`, `c1dd549`, `50b948f` | not logged |
| 12 | Cafe view | done (D-041 to confirm with Kai); room kept in code, no Blender | 2026-12-17 | 2026-12-17 | `e8313e4`, `05714d9`, `512e635` | not logged |
| 13 | Phase 3: demo and write-up | in progress: built, not ticked; waits on Kai's cold read and video (D-042 to confirm with Kai) | 2026-12-17 | 2026-12-17 | `3e2a8f1`, `24b6e11`, `97a9c1b` | not logged |

Work after the numbered steps:

| Date | What | Decisions | Commits |
| --- | --- | --- | --- |
| 2026-12-17 | Opus checker, CI, structured outputs, latency, weather, pricer through MCP | D-043, D-044, D-046 to D-050 | `0ef6847`, `4bd5252`, `540f15c`, `4389ef3` |
| 2026-12-17 to 12-19 | Cafe: two looks, tool buildings, street, robots, clock, docks | D-045, D-051 to D-053 | `6bf6b1d` to `d3d72ad` |
| 2026-12-19 | Event log lock, MCP hardening, offline and injection evals, trace page | D-054, D-055 | `7207d93` to `c5e69ca` |
| 2026-12-21 to 12-23 | Phone text to the owner, street respacing | D-056 | `3525839`, `28e5fe6` |
| 2026-12-24 | Demo re-recorded | D-057 | `7a9ad04` |
| 2026-12-25 | Live injection eval | none | `838c781` |
| 2026-12-25 | Mission board, wall map, trace attempts, accessibility | D-058 | `818b18e` |

Status words: **done** = "done when" check passed and step ticked in `PLAN.md`; **in progress** = code exists but the
check has not passed, so the step is not ticked; **not started** = no code.

---

## Step 0. Planning, docs and helper subagents (2026-12-16, commit `6228139`)

**Goal.** Decide what to build and write it down so a fresh Claude Code session can pick it up. There is no
"done when" check in `docs/BUILD_STEPS.md` for this; it is the groundwork.

**What was made.**
- `PLAN.md`: what Open Kitchen is, the stack, and the 13-step build order in three phases.
- `docs/PROJECT_BRIEF.md`: how the idea was chosen, the decisions already made, and a harsh critique to design against.
- `docs/ARCHITECTURE.md`: the agent chain, the Pydantic data contracts between agents, the event log, the MCP tools,
  the two views, and how Claude Code subagents are used to build it.
- `docs/BUILD_STEPS.md` (a "done when" check per step), `docs/EVALS.md`, `docs/DEMO.md`, `docs/PROMPTS.md`,
  `docs/IDEAS_BACKLOG.md`.
- Seven helper subagents in `.claude/agents/`: `reviewer`, `privacy-check`, `test-runner`, `tech-tutor`,
  `design-critic`, `cafe-3d`, `platform-architect`.
- Earlier the same day the project was renamed to Open Kitchen (`d3748a2`) so the repo does not carry the business's name.

**Decisions.** D-001 to D-008 in `docs/DECISIONS.md` (one project with agents as desks, the stack, read-only MCP,
append-only log, human approval, agents first and visuals last, privacy, demo mode).

**Problems hit.** The planning happened in a long chat that no longer exists. Fix: everything decided there was
copied into the docs above, and `CLAUDE.md` tells every new session to read them first.

**Measured.** Nothing yet. No agent exists.

**Explain it in 30 seconds.** "Before writing code I wrote down the plan: a virtual cafe where each AI agent is a
staff member with one job, all writing every step to one log. I listed the hardest criticisms of the idea, like
'it is a toy' and 'the multi-agent part is fake', and designed against each one. I also set up review agents that
check every change for bugs and for private data before it is committed."

---

## Step 1. Repo and database (started 2026-12-16, commits `b0a2b78`, `d3748a2`; ticked 2026-12-17)

**Goal.** A repo with the database schema and a small Python layer that writes to it.
**Done when** (`docs/BUILD_STEPS.md`): the check prints three sample events and `OK: database is ready.`

**What was built.**
- `db/schema.sql`: five tables. `missions` (db/schema.sql:8), `tasks` (:21), `events` (:38), `findings` (:57),
  `approvals` (:71), plus indexes (:86-89). Every statement uses `IF NOT EXISTS`, so the script is safe to re-run.
- `events` is the log of every agent step. `id` is a `bigserial`, so its order is the replay order (db/schema.sql:39).
  Allowed event types are fixed by a `CHECK` constraint (db/schema.sql:43-46). Cost and tokens are stored per event.
- `approvals` holds anything waiting for a person, with status `pending`, `approved` or `rejected` (db/schema.sql:78-79).
- `agents/cafe_agents/db.py`: `connect()` (:13), `create_mission()` (:21), `create_task()` (:29), `log_event()` (:39),
  `events_for_mission()` (:52). `DATABASE_URL` comes from `.env`; no host is hard-coded.
- `agents/scripts/apply_schema.py` runs the schema; `agents/scripts/check_db.py` writes a test mission with three
  events, reads them back, then deletes the test rows.
- `.env.example` (variable names only) and `.gitignore` (keeps `.env`, `data/` and private docs out of git).

**Status.** At first not ticked, because no database existed. On 2026-12-17 the hosted Neon database was created,
both scripts ran and `check_db.py` printed `OK: database is ready.`, so the step was ticked (see the night entry).

**Decisions.** D-004 (append-only `events`), D-005 (`approvals` table before anything is sent).

**Problems hit.** None recorded yet.

**Measured.** Nothing yet: the check has not run.

**Explain it in 30 seconds.** "The database is the cafe's shared memory. A mission is split into tasks, each task
is given to one agent, and every step any agent takes becomes one row in an events table that is never edited. That
one table is what both screens draw from, and it is what lets me replay any mission later at high speed."

---

## 2026-12-16 session: platform, cafe view plan and web scaffold (uncommitted)

Not a numbered build step. It sets up hosting decisions and plans step 12 (the 3D cafe view), and scaffolds `web/`
early so there is something to open in the browser.

**Goal.** Decide where everything runs, agree a baseline for the cafe view, and get an empty page on localhost.

**What was made.**
- `docs/PLATFORM.md`: private app runs only on Kai's PC; public demo later as static replays on a free host. See D-011 to D-013.
- `docs/CAFE_VIEW.md`: research and baseline for the 3D cafe view. Section 9 is the agreed baseline, from three
  reviews run in parallel (layout and look, Blender workflow, design critique). See D-014 to D-021.
- `web/`: Next.js app (TypeScript, App Router) with exact pinned versions: `next` 16.5.2, `react` 19.3.1,
  `three` 0.187.0, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9 (`web/package.json`). See D-022.
  - `/` is a placeholder for the ops view with a link to the cafe (`web/app/page.tsx`).
  - `/cafe` shows an empty room made of boxes: an 11 x 7 m oak floor and two warm-white walls, a fixed three-quarter
    camera with small zoom and turn only (`web/app/cafe/CafeCanvas.tsx:37-75`). The 3D part loads only in the browser
    through `next/dynamic` with `ssr: false` (`web/app/cafe/CafeView.tsx:7-10`), so other pages never download three.js.
  - `.claude/launch.json` starts it with `npm run dev --prefix web` on port 3000.
- Two more helper subagents: `agent-visualizer` (keeps a live agent map artifact, `docs/AGENT_MAP.md`) and
  `documenter` (this journal, the decision log, the interview pack, a Google Doc snapshot). See D-023.
- `.gitignore`: Blender source files, `blender/packs/` and `blender/out/` stay out of git.
- `PLAN.md` step 4 notes the scaffold; `CLAUDE.md` now says to run `agent-visualizer` and `documenter` after each step.

**Decisions.** D-011 to D-023.

**Rejected options (from `docs/CAFE_VIEW.md` and `docs/PLATFORM.md`).**
- Modelling everything in Blender (30+ hours, over the step 12 budget); CC0 asset packs assembled instead.
- Cute or fantasy character packs (fight the "not a toy" rule) and Mixamo (not CC0).
- A hosted private app with login (real outputs would sit in a cloud database) and agents in the cloud (costs money,
  private data would leave the PC).

**Problems hit.**
- Tension with "agents first": `web/` and an empty 3D room exist before step 1 is ticked. The baseline answers this by
  allowing only one 4-hour Blender session before step 5 and pushing everything else in step 12 back (D-021).
- Earlier sections of `docs/CAFE_VIEW.md` said "join meshes" and "10 desks with monitors"; section 9.3 corrects both.

**Measured.** Nothing. The empty room has not been checked against the performance budget yet.

**Explain it in 30 seconds.** "I decided the private app only runs on my own PC, so real business numbers never
leave it, and the public demo will be recorded replays with made-up data. For the 3D cafe I split the work: Blender
only makes the parts, and code decides where every desk goes, so adding an agent adds a desk without touching
Blender. Right now the web app shows an empty room; the agents come first."

---

## 2026-12-17 session: build crew, web app, crew page, 3D cafe view and tests (branch `overnight-2026-12-17`, local)

Not a numbered build step. Six topic commits today, all on the local branch `overnight-2026-12-17`; nothing pushed.

**Goal.** Set up the helpers that build the project, then get a working web app: a crew page and a first 3D cafe.

**What was built (commits).**
- `fb93440` Build crew subagents, hooks and model assignments: `agent-director`, `cafe-builder`, `deleter`,
  `version-keeper` and the six web crew subagents (`.claude/agents/`), a local hook that logs crew activity
  (`.claude/hooks/crew-log.mjs`, not committed to the public repo's data), and `docs/MODELS.md`. See D-028.
- `a3a0d00` Scaffold of the Next.js web app and test tooling. See D-027.
- `60953f5` Crew page: a graph, a table and a read-only API (`web/app/crew/`, `web/app/api/crew/route.ts`,
  `web/lib/contracts/crew.ts`).
- `f00b0c2` 3D cafe view in pixel retro, with a prototype and layout concepts (`web/app/cafe/`). See D-024 to D-026.
- `c425390` Unit tests and Playwright tests for the crew page and the cafe (`web/tests/`).
- `8e93625` Docs, plan and changelog (`CHANGELOG.md`, `docs/WEB.md`).

**Decisions.** D-024 to D-030: pixel retro look, blueprint on the character only, room rebuilt from a photo with
instanced blocks, test tooling, four more subagents, git rules, hosted Neon and the $100 budget.

**Rejected options.** Circle-shaped blueprint area; blueprint on the whole room; Jest or Vitest; an automatic fps
gate; one model for every subagent; loosening the draw-call budget (see D-024 to D-029).

**Problems hit and how they were fixed.**
- The room cost about 510 draw calls against a budget of 150. The draw-call test was left red on purpose, then the
  room was rebuilt with instanced blocks (one draw call for many copies), now about 90.
- A bare folder name in the test glob fails on Node 24 on Windows; the glob is quoted (`docs/WEB.md` section 6).
- Claude showed up as co-author in the first three commits; Kai's rule is no attribution. They were rewritten and
  force-pushed with his approval, and settings now switch attribution off (D-029).

**Measured.** Draw calls: about 510 before, about 90 after, budget 150 (the lead's report; re-run the test to
confirm). No fps number: fps is a manual headed check on Kai's laptop and has not been recorded. The cost of the
Neon Launch plan is not measured yet.

**Open for Kai.** Pick between the pixel blueprint and the realistic blueprint (D-025). Pick a room: the rebuilt
cafe or one of three concepts (D-026). Accept option B for the cafe staff models and set the $100 cap in the
Anthropic Console. Name the Neon project. (Later that night: Neon project created and step 1 done, see the next entry.)

**Explain it in 30 seconds.** "Today I built the helpers that build the project, then a web app with a crew page and
a pixel-style 3D cafe. I set a rule that the 3D scene must stay under 150 draw calls, and the test failed until I
redrew the room with instanced blocks, which took it from about 510 to about 90. I also chose a hosted database and a
$100 monthly budget for model calls, and made sure Claude is never listed as a co-author."

---

## Steps 1 and 2a. Database live; business data tools on demo data (2026-12-17 night, branch `overnight-2026-12-17`)

**Goal.** Finish step 1 (a real database) and build the read-only business data tools the analyst and forecaster
will call, without touching real business data, which is not connected yet.

**What was built.**
- Step 1: `.venv` created, packages installed, `apply_schema.py` made five tables in hosted Neon (approvals, events,
  findings, missions, tasks), and `check_db.py` printed three events and `OK: database is ready.` Ticked.
- `agents/cafe_agents/business_data.py`: one interface with three read-only lookups (sales for a past event, similar
  past events with a points score and reasons, the calendar), a `DemoData` source and a `RealData` stub that refuses
  to start.
- `agents/cafe_agents/mcp_server.py`: the three lookups as MCP tools (MCP Python SDK 2.3, `MCPServer`, stdio).
- `agents/demo_data/make_demo.py`: makes the demo files from a fixed seed with made-up names; every file says
  FABRICATED.
- `agents/tests/`: 17 pytest tests, one of which starts the server as a real subprocess.

**Problems.** The MCP SDK had moved to 2.x, where `FastMCP` is renamed `MCPServer`; checked against the installed
package before writing code. Reviewer found missing input limits (month 13, limit -1, a 100-year calendar) and a
silent pick when two events share a day and city; all fixed with tests.

**Measured.** 17 of 17 tests pass in about 2 seconds. No real number in the repo (privacy-check: clean).

**Decisions.** D-031 (split into 2a and 2b; look up sales by date + city).

**Open for Kai.** Where the real sales, costs and calendar live (step 2b).

**Explain it in 30 seconds.** "The agents never touch the database or spreadsheets directly. They call three
read-only tools over MCP, a standard protocol. Behind the tools is one interface with a demo source and, later, a
real one, so switching is one setting. The demo data comes from a seeded script, which proves no real figure is in
the repo, and the tests act as the MCP client."

---

## Step 3. The event scout (2026-12-17 night, commits `88f91f4` code, `e865044` docs)

**Goal.** The first real cafe agent: given a place and a time window, search the web for local events and save leads.
**Done when** (`docs/BUILD_STEPS.md`): `run_scout` gives at least five leads with working source links, the full trail
is in `events`, and the cost is printed. **This check was changed during the step; see "The check changed" below.**

**What was built.**
- `agents/cafe_agents/scout.py`: a plain loop over the Messages API (no agent framework). The model gets Anthropic's
  web search and page fetch (run on Anthropic's side) plus one tool of ours, `save_lead`. `Scout.run` is the loop
  (scout.py:170), `Scout.save_lead` is the gate every lead passes (scout.py:291).
- `agents/cafe_agents/llm.py`: prices every call and holds the spend guard. `Budget.check` (llm.py:78) refuses a call
  before it is made if its worst-case cost would pass the per-task limit or the overall $10 limit.
- `agents/cafe_agents/run_scout.py`: the command line, which prints the leads and the cost.
- `agents/cafe_agents/db.py`: connections now autocommit, so a crash keeps the trail and the spend record.
- `agents/tests/test_scout.py`: tests with a fake model, no API calls (21 scout tests; 39 Python tests in total then).

**How it works, in plain words.** The scout asks the model to find events. The model searches and reads pages.
When it finds one, it calls `save_lead`. Our code does not trust that call. A lead is saved only if its source link
came from this task's own search results, its quoted sentence really appears on a page the model fetched, the date is
not in the past, and it is not a duplicate. Every step is written to the `events` table, even if the run crashes.
Before each model call the spend guard adds up the worst case and stops the run if it would go over.

**What the real runs showed, and what changed.** Seven real runs on Haiku 5.5, $0.73 in total.
- *The tool list must stay the same.* The first design lowered the search cap by changing the tool list mid-task. The
  API rejected it, because the model's thinking is tied to the tool list. Now the list never changes. The cap is a
  note to the model, and if it is ignored the loop stops hard.
- *The 100K-token price cliff.* Search results are sent again on every turn. One run passed 100K tokens, where Haiku
  costs five times more per token, and that run cost $0.32. Prompt caching (re-used text is billed at a lower rate)
  brought a turn from about $0.12 to about $0.03. The price check counts cached tokens too. Caching is now required
  for any agent that searches (`docs/MODELS.md`).
- *Haiku stops early.* It would say it was done with two leads. The loop now sends it back at most twice while it
  has fewer than five.
- *Quote matching.* Comparing the quote as exact text failed on curly quotes versus straight ones. Words are now
  compared with punctuation ignored.

**The check changed (said honestly).** The original check was `run_scout "Charlottesville, March"`. It gave 2 leads,
not 5. In December few March 2027 events are announced, and the scout correctly reported the April ones it found
instead of stretching the dates. I did not make the scout invent or bend dates to hit five. The check was changed to
a three-month window ("Charlottesville, March to May"), which gave 5 leads. So the literal original check did not
pass; the changed one did. Recorded in D-032 and in `docs/BUILD_STEPS.md`. Someone could say the goalposts moved; the
reason is that the data was thin, not that the agent was weak, but it is a change and I say it plainly.

**Reviewer fixes (same night).** Spend is recorded right after each call, before anything else can fail. The SDK makes
no hidden retries (`max_retries=0`), so no call costs money without being logged. Any crash still ends the trail with
`error` and `task_finished`. Web text fields have length limits, links must be http(s), and an `application_url` that
never appeared in results is dropped.

**Decisions.** D-032 (hand-written loop, server-side search, $10 guard, checked sources). Rejected: our own page
fetcher, the SDK tool runner (hides the loop I must explain), and the newer search with code filtering. See
`docs/DECISIONS.md`, not repeated here.

**Measured** (real runs, Haiku 5.5, from `docs/BUILD_STEPS.md` and `docs/MODELS.md`):
- "Charlottesville, March to May": 5 leads; 13 of 13 source links passed the automatic check.
- "Richmond, March to May": 6 leads; 2 links failed the automatic check (a listing site that blocks scripts).
- Cost per run: $0.04 to $0.10 with caching, mostly web searches at about $0.01 each. One run before caching: $0.32.
- Total spend on the project so far: about $0.77 of the $10 limit, all API cost.
- Not measured: how good the leads are. Nothing checks them yet (the checker is step 9). Leads taken straight from
  search results are marked `quotes_checked_on_page: false`.

**Explain it in 30 seconds.** "The scout is a loop I wrote by hand: ask the model, run its tool calls, repeat. It
searches the web, and when it proposes an event my code checks the source link came from its own results and the quote
is really on the page, so it cannot make up sources. Every call is priced before it runs and blocked if it would break
a budget. Real runs taught me three things: the tool list can't change mid-task, long search results push the prompt
past a price cliff so I turned on caching, and the cheap model quits early so I nudge it. The first test case only
found two events, because few are announced that far ahead, so I widened the window and wrote down that I did."

---

## Step 4. The ops page (2026-12-17 night, commits `745a554` worker, `ef64c54` ops page, `5c271e7` docs)

**Goal.** A page where Kai starts a scout mission and watches it happen.
**Done when** (`docs/BUILD_STEPS.md`): starting a scout mission from the page shows events appearing live, and a
finished mission can be reopened.

**What was built.**
- `agents/cafe_agents/worker.py`: a Python program Kai starts by hand (`python -m cafe_agents.worker`). It looks for
  `queued` missions, claims one and runs the scout (`run_once`, worker.py:24).
- `agents/cafe_agents/fake_model.py`: a scripted stand-in for the model (`--fake`). It plays back a made-up run with
  short delays, so the whole system can be run and tested for $0.
- `agents/cafe_agents/db.py`: queue helpers (claim, mark failed, expire stale).
- `web/app/ops/` (list and new-mission form, `/ops/[id]` detail), `web/app/api/ops/` (routes and the localhost
  guard), `web/lib/server/ops/` (database reads), `web/lib/contracts/ops.ts` (data shapes), and shared
  `FindingsTable` and `StatusBadge` components.
- Tests: 8 worker tests (fake model and fake database), 9 new web unit tests, 17 new Playwright tests, including a
  $0 run through the page with `worker --fake`. Totals in the changelog: 47 Python, 37 web unit, 37 end-to-end.

**How it works, in plain words.** The page has a form. Submitting it adds a row to the `missions` table with status
`queued`. That is all the website does. A separate worker program, which Kai has started in a terminal, checks the
table, takes one queued mission and runs the scout. The page asks the server for new events every 2 seconds, passing
the id of the last event it has, so it only receives what is new. That is polling. When the mission ends the page
shows the findings table and the total cost, and the mission stays in the list to reopen.

**Why a queue and a hand-started worker, not the website starting Python.** If the website started Python, the web
server would need the model API key, and a run would die whenever the dev server restarted. A queue keeps the key
in one place (the worker) and the website can only insert a row. The cost is that Kai must start the worker; the page
says so while a mission waits. Also rejected: a small Python HTTP server (a second server to secure) and SSE or
LISTEN/NOTIFY (no gain for one local user). Polling is about ten lines. See D-033.

**Guards against accidental spend.**
- A real run needs a tick on "spends up to $0.50", and is refused if less than $0.50 of the $10 is left.
- One mission at a time, checked under a database lock, so a double click cannot start two.
- API routes accept only localhost requests with a matching origin and JSON bodies, so another website open in the
  browser cannot start a run.
- A queued mission older than 10 minutes is cancelled, not run.
- A demo mission always runs on the fake model, and a `--fake` worker refuses real missions.

**The $0 fake model.** It means every test, and the page itself, can be exercised with no API calls. It is how the
"live feed" and "reopen" checks were tested over and over without spending money.

**Reviewer must-fix.** If a run crashed hard (the worker killed), its mission stayed `running` forever. Because the
page allows one mission at a time, that would block the form permanently. Fix: on every pass the worker marks failed
any `running` mission with no event for 15 minutes, and any error or Ctrl+C during a run marks that mission failed
(worker.py:26, :56). Tested with the fake database.

**Decisions.** D-033, recorded in `docs/DECISIONS.md` and marked "to confirm with Kai" because it was decided while
he slept.

**Measured.** One real mission, "DC and Northern Virginia, March to May", was started from `/ops` with the worker
running. The feed filled in live, it finished with 5 leads for $0.04, and it reopened from the list. The test counts
above come from the changelog and `docs/BUILD_STEPS.md`; I did not re-run them for this entry.

**Explain it in 30 seconds.** "The website never runs the agent. It just writes a request into the database. A worker
program on my PC picks the request up and runs the scout, so the API key lives in one place only. The page polls
every two seconds for new events, which is simple and enough for one user. Because a mistaken click could cost money,
there is a spend tick, a one-at-a-time rule, a localhost-only check, and a fake model that lets me test everything
for free. A review caught that a crashed run would stay 'running' and block the form, so the worker now cleans those up."

**Pending.** The Google Doc snapshot is not published tonight; it was skipped on purpose and is still to do at the
phase 1 milestone.

---

## Step 5. The analyst and LangGraph (2026-12-17 night, commits `4f62e39` code, `3d41109` ops page, `adb191e` docs)

**Goal.** A second cafe agent that scores each lead against the business's past events, and a graph that runs
scout then analyst as one mission.
**Done when** (`docs/BUILD_STEPS.md`): one mission runs scout then analyst end to end, the ops page shows the
handoff, and leads are ranked by score.

**What was built.**
- `agents/cafe_agents/analyst.py`: the analyst in three parts.
  - `gather_facts` (analyst.py:65) asks the business data MCP server two questions per lead: `similar_past_events`
    and `calendar`. These are real MCP tool calls through an in-process client, logged as `tool_call` and `tool_result`.
  - `score_lead` (analyst.py:104) is plain Python. It starts at 40 and adds or removes points, each with one reason:
    up to +30 from the profit bands of the 3 most similar past events, +10 if the business has sold in that city,
    +15 for a student crowd, -25 if the day is booked, -20 if the application deadline passed, -10 if the date is
    unknown, -5 each for an unknown fee or attendance. The result is clamped to 0-100.
  - `Analyst._add_words` (analyst.py:206) calls Haiku 5.5 with no tools and thinking off. It may add up to 2 reasons
    and 2 risks per lead. `_clean` (analyst.py:163) drops any line with a link, a domain, or a number that was not
    in the input. It cannot change the score.
- `agents/cafe_agents/graph.py`: a LangGraph graph, `START -> scout -> (no leads? END) -> analyst -> END`. The state
  carries the leads and their ids. A `handoff` event is logged between the two nodes. There is no checkpointer,
  because `events` is already the record.
- `agents/cafe_agents/run_scout.py`: `run_mission` now builds the graph. Each agent gets its own task row and its own
  per-task budget.
- Web (`3d41109`): the leads table shows the score, reasons and risks, ranked by score
  (`web/components/FindingsTable.tsx`, `web/lib/server/ops/rows.ts`, `web/lib/contracts/ops.ts`).
- Tests: `agents/tests/test_analyst.py` and the changed web tests. Totals in the changelog: 60 Python, 43 web unit,
  42 end-to-end. The $0 fake run now covers the handoff and the scores.

**How it works, in plain words.** The scout finds events. LangGraph passes them to the analyst. For each event the
analyst looks up similar past events and whether that day is booked, then Python adds up a score and writes down one
reason for every point. After that, a cheap model writes at most two extra sentences, and my code throws away any
sentence that has a link or a made-up number. If the model fails or the budget says no, the score still stands.

**Decisions.** D-034, marked "to confirm with Kai": the score is computed in code and the model only writes reasons;
LangGraph runs the mission. Rejected: letting the model pick tools and the score (more "agent-like" but a different
answer each run, and it can invent numbers); code only with no model (stiff wording). The spend rule changed too:
each agent has its own $0.50 per-task limit, so scout plus analyst can spend up to $1.00, still inside the $10 limit.

**Problems hit and how they were fixed.** The reviewer found two must-fixes before the commit:
- *False city matches.* "Sold in this city" compared by substring, so "Charlotte" matched "Charlottesville" and gave a
  false +10. Now whole city names are compared (`same_city`, analyst.py:98), with "Washington" equal to "Washington DC".
- *One odd reply stopped the run.* If the model answered with valid JSON that was not an object (a list, say), the
  code raised an error and the whole analyst run stopped. Now it keeps the code's reasons for that lead.
Other fixes the same night: `<` and `>` in lead text are escaped so web text cannot close the `<event_data>` tag and
pose as instructions; the line filter is stricter (words and plain punctuation only); and if the analyst scores fewer
leads than it was given, its task is marked failed and `mission_finished` says how many were scored. The mission
itself stays done, because the leads are still useful. Also fixed: `llm.PRICES` now lists Sonnet and Opus, because an
unknown model was priced at Haiku's rate (20 to 40 times too low).

**Measured.**
- One real run from `/ops`, "Charlottesville, March to May": the feed showed "Scout hands 7 leads to the analyst."
  The analyst scored all 7 on demo business data, and the table ranked them from 75 down to 35.
- Cost: scout $0.0393, analyst $0.0008 (7 write-ups).
- Overall spend tonight: about $0.81 of the $10 limit, all API cost.
- Tests: 60 pytest, 43 web unit, 42 end-to-end (from the changelog; I did not re-run them for this entry).
- Not measured: whether the scores are good. The weights are a first guess on about 30 made-up past events. The evals
  (step 10) should test them against real history. This completes the walking skeleton (one mission, end to end).

**Explain it in 30 seconds.** "The analyst gives each event lead a score out of 100. The score is plain Python, not
the model: it looks up similar past events through the MCP tools and adds or removes points, with one written reason
per point, so the same lead always gets the same score and I can test it for free. A cheap model only adds two
sentences of wording, and my code deletes any sentence with a link or a number it was not given. LangGraph runs
scout then analyst and I log a handoff between them. Review caught that 'Charlotte' matched 'Charlottesville' and
that one odd model reply could stop the run; both are fixed."

**Pending.** D-034 was decided while Kai slept and needs his confirmation. The Google Doc snapshot was skipped on
purpose and is still to do at the phase 1 milestone.

---

## Step 6. The manager and parallel scouts (2026-12-17 night, commits `e7317ba` code, `956cf1a` ops page, `7f0f7ab` docs)

**Goal.** A manager that splits one mission between three scouts, runs them at the same time under one shared
money limit, and merges their leads so the same event does not show twice.
**Done when** (`docs/BUILD_STEPS.md`): a mission shows several scouts working at once and merged, de-duplicated leads.

**What was built.**
- `agents/cafe_agents/manager.py`: the manager is plain code, with no model.
  - `plan_scouts` (manager.py:50) looks for region keywords as whole words. The rest of the request (the dates) goes
    to every scout. No region named gives one scout per region. One region named gives 3 scouts in that region, each
    with a different kind of event (markets, university, festivals). At most 3 scouts.
  - `same_event` (manager.py:81) and `merge` (manager.py:98) decide when two leads are one event (rule below).
- `agents/cafe_agents/graph.py`: the graph is now `manager -> scout x3 (LangGraph Send) -> merge -> analyst`.
  - `send_scouts` (graph.py:59) returns one `Send("scout", ...)` per assignment, so LangGraph runs them in one step on
    threads. `run_scout.py` invokes the graph with `max_concurrency=3`.
  - `found` and `scouts_failed` use `operator.add` as a reducer (graph.py:33). Without it, LangGraph refuses the
    second parallel write.
  - `merge_node` (graph.py:72) sorts leads by scout and order, so every run merges the same way.
- `agents/cafe_agents/llm.py`: `MissionBudget` (llm.py:103) holds $1.00 per mission and each scout gets $0.25.
  Before a call an agent reserves the worst case under a `threading.Lock`; after the call it pays the real cost.
  `create_with_retry` (llm.py:166) retries only an HTTP 429 (rate limit, not billed), after 2 s then 5 s.
- Each scout now uses Haiku with 6 searches (was 12) and aims for 3 leads (was 5), and refuses leads outside its region.
- Web (`956cf1a`): `web/components/ScoutStrip.tsx` shows one card per scout and a line such as "3 scouts working".
  The server hides duplicate leads (`web/lib/server/ops/queries.ts`, `rows.ts`).
- Tests: 17 new Python tests (split, merge, shared budget under 3 threads, 429 retry, parallel graph), 11 new web
  unit tests, 7 new Playwright tests. The $0 fake run covers both kinds of split.

**How it works, in plain words.** The manager reads the request. If it names three regions, each scout gets one. If it
names one region, three scouts search it, each for a different kind of event. LangGraph starts them together. When all
are done, the manager compares the leads: same city, same date, same venue if both give one, and a name that is the
same after cleaning or at least 85% alike. Matching leads are not deleted. The merge is logged as one handoff event
that lists each duplicate, which lead it matched and the rule. The web page hides the duplicates. All three scouts draw
from one $1.00 pot, and each reserves its next call's worst case first, so they cannot overspend together.

**Decisions.** D-035, marked "to confirm with Kai". Rejected:
- A model splits the mission: it costs money and can invent regions. Code is free, the same every time, and testable.
- A thread pool inside one node: simpler, but hides the parallel scouts from the graph.
- Scouts one after another: fails the done-when check.
- A Postgres advisory lock for the budget: the scouts share one database connection, which is one session, so the
  lock would not keep them apart. A Python lock does.
- Deleting duplicates: instead every lead stays in `findings` and the merge is one logged event, so a wrong merge can
  be seen and undone.
- The per-agent $0.50 limits of D-034: a 3-scout mission could spend $2.00 while each scout read the same "money left".

**Problems hit and how they were fixed.**
- Before coding, the design-critic caught three things. "March" would have become a region (fixed by sending the
  non-region words to every scout). One shared fake client would have broken the parallel tests (each scout now gets
  its own client). `Send` needs a reducer on the shared field (added).
- The reviewer then found three more:
  - The first merge rule ignored city and venue, so two generic "Farmers Market" leads in different towns could merge
    and vanish. Now city must match, and venue when both give one.
  - A failed model call kept its money held for the rest of the mission. Agents now call `release()` when they finish.
  - Scout status was wrong: a scout that found nothing was marked failed, and one that crashed after a lead was marked
    done. Now it is failed only if its run ended on an error.

**Measured.** Two real missions started from `/ops`.
- Three regions named: 3 scouts started in the same second and finished 23 to 29 seconds later. 11 leads, 0
  duplicates (the regions do not overlap), all 11 scored, $0.114.
- One region (Charlottesville) only: 12 leads found, 2 merged, 10 kept and scored, $0.102. The two merges were a
  farmers market listed twice with different notes in brackets, and an arts festival found by two scouts.
- Re-running the final merge rule on both missions' stored leads gave the same merges as the live runs.
- Tests: 80 pytest, 54 web unit, 50 end-to-end (from the task notes; not re-run for this entry).
- Spend tonight: about $1.02 of the $10 limit.
- Not measured: whether the 85% cutoff is right (a first guess; the evals at step 10 should check it), and how many
  real duplicates it misses. Two real missions is a thin sample.

**Explain it in 30 seconds.** "A manager written as plain code splits a mission: three regions give three scouts, one
region gives three scouts looking for different kinds of event. LangGraph starts them in parallel and I saw them start
in the same second. They share one $1.00 budget behind a lock, and each reserves the worst case of its next call
first, so they cannot overspend together. When they finish, I merge duplicates by city, date, venue and name, but I
never delete anything: the merge is one logged event. Design review caught that 'March' would become a region, and code
review caught that generic names like 'Farmers Market' could merge across towns; both are fixed."

**Pending.** D-035 was decided while Kai slept and needs his confirmation. The 3-scout maximum and the 85% cutoff are
first guesses. A `run_scout` command-line run started during a mission is not seen by the mission budget (the Console
limit is the backstop). The Google Doc snapshot was skipped on purpose (the account email contains the business name).

---

## Step 7. The menu agent and the pricer (2026-12-17 night, commits `168832e` data, `2618f87` code, `9ba7c9a` ops page, `c21ebf0` docs)

**Goal.** After the analyst scores the leads, read what nearby cafes charge, then propose a price for each drink at the
top event, with every price traceable to its evidence.
**Done when** (`docs/BUILD_STEPS.md`): a price plan where every price cites its evidence (past events or a saved
menu quote). This is enforced by a validator, not by a prompt.

**What was built.**
- Data (`168832e`): `agents/demo_data/prices.json` holds invented demo prices, costs and a target margin. Two new MCP
  tools in `agents/cafe_agents/mcp_server.py` and `business_data.py`: `price_history` (today's price per drink, citing
  the past events it was charged at) and `drink_costs` (returns only the lowest price that meets the margin, never the
  cost per cup).
- Menu agent (`agents/cafe_agents/menu.py:132`, `MenuAgent(Scout)`): the scout's loop reused through small subclass
  hooks (`system_prompt`, `first_message`, `save`) and a `save_menu_item` tool. Haiku, 4 searches, 4 page reads.
- Keep rules in `menu.py` (`quote_on_page` :67, `price_in_quote` :61, `confirm_drink` :50, `safe_city` :24): a price is
  kept only from a page the agent opened, the quote must be on that page, the price must be written as a price inside
  the quote, the drink must be named, the price is $1 to $15, the site passes robots.txt, and it is not a delivery or
  review site. Code re-checks the drink: "Chai Latte" saved as latte is re-filed as `other`, which is never priced.
- robots.txt (`agents/cafe_agents/robots.py`): our own matcher of RFC 9309 (the robots standard). `allowed_by` :96,
  `RobotsCheck` :109 reads each host once per run.
- Pricer (`agents/cafe_agents/pricer.py`): plain code, no model. `price_drink` :83, `make_plan` :134. `PricedItem`
  :36 has a validator (`must_cite` :53), so one without a citation cannot be built.
- Graph (`agents/cafe_agents/graph.py`): after the analyst, `menu_node` then `pricer_node`, for the top-scored lead's
  city. If either fails, the error is logged and the leads and scores are kept. `fake_model.py` got a menu script so
  the whole mission runs at $0 in tests.
- Web (`9ba7c9a`): `web/components/PricePlanTable.tsx` and `MenuItemsList.tsx`, shown on `/ops/[id]`.
- Tests: 28 new Python tests (`agents/tests/test_menu_pricer.py`), plus web unit and Playwright tests for the price plan.

**How it works, in plain words.** The menu agent searches for cafes in the lead's city and opens their pages. It may
save a price only if it can quote the page and the quote contains the price. Code then re-checks everything the model
said. The pricer starts from today's price for each drink. If at least 3 competitor prices from at least 2 cafes
exist (regular size only), it takes their 25th to 75th percentile. Today's price inside that range stays. Outside, it
moves to the nearest edge. It never goes below the floor price that meets the margin, and rounds to $0.25. With too
little evidence it keeps today's price and says so. Each number cites past events or saved menu quotes.

**Decisions.** D-036, marked "to confirm with Kai". Rejected:
- Sonnet as the pricer (`docs/MODELS.md` first said so): it costs money, can invent numbers, and a price rule should
  give the same answer every time. Plain code is tested at $0.
- A separate "price check" mission: cheaper over time but needs a schema change and a second flow.
- Saving prices from search results: they cannot be checked against a page.
- Adding random draws to the demo generator: it would have changed the other demo files (see below). Fixed values used.
- Per-event markups: no evidence for one yet. One menu-wide plan for the top lead.

**Problems hit and how they were fixed.**
- Design-critic, before coding: the pricer's data did not exist (no demo prices or costs, no MCP tools). Also, adding
  draws to the seeded demo generator would silently change every other demo file. Fix: fixed values in
  `prices.json`; the other demo files stayed byte-identical.
- robots.txt: the page fetch runs on Anthropic's side, so we cannot stop the visit. We decide what we keep. Python's
  `urllib.robotparser` ignores `*` and `$`, so a wildcard rule would have let data through (a fail-open). Wrote our
  own small matcher. No robots.txt (404) = allowed; any other error = not kept.
- Review fixes (reviewer, same night):
  - "$4.2" matched inside "$4.25" (plain substring); quotes now match whole words.
  - "12 oz" counted as $12; only "$N" or "N.NN" counts as a price now.
  - Cafes were counted by the name the model typed; now by website, one median price per cafe.
  - A pricer error would have failed the whole mission; now logged, leads and scores kept.
  - The blocked-site check could be bypassed with a port, user name or trailing dot; it reads the real host now.
  - "tea" matched inside "steamer"; drink checks use whole words.
  - Rounding happened after the floor check; now before.
  - The lead's city came from web text into a prompt; it is cleaned first and the lead's name is not passed.
- First real run stopped early: the menu agent's $0.15 share ran out (the worst-case check uses the over-100K-token
  rate, 5x). Share raised to $0.25.

**Measured.** One real mission (city: Charlottesville), whole mission $0.155.
- Menu agent: read 6 pages, kept 4 prices from 2 cafes, stopped on its $0.15 share after spending $0.043.
- Pricer: no drink reached 3 prices from 2 cafes, so the plan kept today's prices (each citing past events) and
  raised one drink to its floor. That is the honest "too little evidence" answer, not a failure.
- Tests: 108 pytest (28 new), 68 web unit, 64 end-to-end (from the task notes; not re-run for this entry).
- Spend tonight: $1.18 of the $10 limit.
- Not measured: how often real cafe pages give a usable price (many menus are images or JavaScript), and whether the
  25th-75th percentile and "regular size" rules suit the business. One real run is a thin sample.

**Explain it in 30 seconds.** "After the events are scored, a small model reads cafe menu pages in the top lead's
city. It may keep a price only if it quotes the page it opened and the price is inside the quote, and code re-checks
the drink and the site's robots.txt. Then the pricer, which is plain code with no model, builds the plan: today's
price, moved to the competitors' middle range if it is outside, never below the floor, rounded to 25 cents. A price
cannot exist without a citation, because the data type refuses to be built. In the real run it found too little
evidence and said so, which is the right answer. Review caught things like '12 oz' being read as $12."

**Pending.** D-036 needs Kai's confirmation: which cafes count as competitors, the robots policy, "regular size", the
demo margin. Open web items (CHANGELOG.md): show "no price plan was made" for finished missions without one, tell an
unreadable plan from an empty one, make the price-plan test seed atomic. The Google Doc snapshot was skipped on
purpose.

---

## Step 8. The forecaster and the drafter (2026-12-17 night, commits `373bed4` code, `b100063` ops page, `db4a792` docs)

**Goal.** For the top-scored lead, forecast what the cart will sell, then write a vendor application whose every
number can be traced to where it came from.
**Done when** (`docs/BUILD_STEPS.md`): a forecast and a draft application, where each number in the draft maps to a
field it came from. Nothing is sent; the checker and approvals come in step 9.

**What was built.**
- Forecaster (`agents/cafe_agents/forecaster.py`): plain code, no model. `gather_sales` :64 calls the MCP tool
  `sales_for_event` for the analyst's (up to 3) most similar past events. `make_forecast` :94 takes the median cups
  per drink, the median of each event's busiest hour, staff = peak / 30 (at least 2), prep = cups + 15%. All three
  numbers are demo assumptions and are listed in the finding.
- Baseline (`forecaster.py:73-82`, `:114-117`): "same event last time" only if a past event has the same city and the
  same cleaned name. Otherwise a baseline labelled "nearest past event".
- Drafter (`agents/cafe_agents/drafter.py`): `DraftInput` :51 is a whitelist (lead name, event type, city, venue,
  date, and per drink only the proposed price). `render` :144 writes the whole letter from a template and records
  `numbers_used`. `Drafter` :187 asks Haiku for one "why we fit" paragraph. `paragraph_problem` :114 decides whether
  to keep it.
- Graph (`agents/cafe_agents/graph.py:154` `forecaster_node`, `:174` `drafter_node`): after the pricer, forecaster
  then drafter. Errors are logged and the earlier results are kept. `fake_model.py` has a script for the drafter's
  call, so the whole mission still runs at $0 in tests.
- Web (`b100063`): `web/components/ForecastPanel.tsx` and `DraftPanel.tsx`, shown on `/ops/[id]`.
- Tests: `agents/tests/test_forecast_draft.py` (15 test functions), plus web unit and Playwright tests
  (`web/tests/unit/ops-forecast.test.ts`, `web/tests/ops-forecast.spec.ts`).

**How it works, in plain words.** The forecaster looks at the three past events most like the lead and takes the
middle value for each drink. It does not scale by the lead's crowd size. The drafter is given a short list of facts
it may use. Code writes the letter from a template, so every number (date, prices) comes from a named slot and is
listed in `numbers_used`. The model writes only one short paragraph about why the cart suits this kind of event, and
it sees only the event type, the city and the month. Code throws that paragraph away if it has a digit, a number
word, an offer, a link or an email, and uses a template paragraph instead.

**Decisions.** D-037, marked "to confirm with Kai". Rejected:
- The model writes the whole letter and code checks it afterwards: more natural, but dates are hard to map to fields
  and the model would see more web text.
- Template only: costs $0 but is stiff and leaves one fewer real agent.
- Sonnet for the drafter (`docs/MODELS.md` first said so, with a Haiku forecaster): about 20 times the price for one
  paragraph. The agent-director changed it to a plain-code forecaster and a Haiku drafter.
- Scaling the forecast by attendance: on demo data it multiplies noise by up to 20 times.
- Quote mode and a fake inbox of inquiries: deferred, because a real inquiry inbox is customer email, which agents
  never read.

**Problems hit and how they were fixed.**
- Design-critic, before coding:
  1. The price plan's reason text ("raised to meet the target margin") reveals the cost floor, so passing the plan
     to the drafter could leak cost. Fix: a whitelist `DraftInput` with no field for reasons, flags, today's
     prices, cups, floors or costs. Private values cannot reach the text by construction, not by a filter (D-008).
  2. Attendance scaling would multiply noise. Fix: no scaling; the finding says attendance was not used.
  3. "Same event last time" would be a false label when demo names do not match real leads. Fix: only a same-name,
     same-city match gets that label; otherwise the baseline says "nearest past event".
  4. A model listing its own `numbers_used` is self-report. Fix: code builds `numbers_used` from the template slots.
     `numbers_accounted_for` :170 fails loudly if the text has a number no slot explains.
  5. Model choice (see Decisions above).
- Review fixes (reviewer on the Python, same night; items S1 to S6):
  - Web text with links or emails in the lead's name or venue reached the letter. Now `_slot` :81 lets only plain
    words through; a slot that fails is left out ("your event", no venue, no city).
  - Number words and offers ("ten percent", "free", "guaranteed") could slip in as words. Now dropped.
  - A city with no letters fell back to a default city. Now the letter leaves the city out.
  - No tests for the failure paths. Added for a forecaster error and a pricer error.
  - An incomplete draft (no prices or no forecast) looked complete. Now `missing` is set and the finding says
    "Incomplete".
  - A lead name that cleans to nothing ("The 2027 Annual") matched any past event. Now it never matches.
- Review fixes (web reviewer): the missing-field list was not shown; a badge had only 3:1 colour contrast; finished
  missions with no forecast or draft showed no message; the test that cups never reach the draft was weak. All fixed.
- First real run: the model's paragraph was dropped. The log said only "failed the plain-words check", which did not
  help. We added the reason to the log (`drafter.py:233`). Most likely cause: quote marks around the paragraph;
  `_tidy` now strips them. Three drafter-only calls afterwards all kept the paragraph.

**Measured.** One real mission (city: Charlottesville), whole mission $0.164. The drafter's call cost under $0.0001.
- Forecast from 3 past events. No same-name event, so the baseline was the nearest past event.
- Draft had 8 numbers, each mapped to a field in `numbers_used`.
- Tests: 123 pytest, 87 web unit, 89 end-to-end (from the task notes; not re-run for this entry).
- Spend tonight: $1.34 of the $10 limit.
- Not measured: forecast accuracy. On demo data the cups are noise, so the forecast must not be called accurate.
  Also not measured: how often the model's paragraph is kept (3 of 3 later calls, plus 1 dropped; too few to say).

**Explain it in 30 seconds.** "After pricing, a forecaster takes the middle of the three most similar past events. It
is plain code, no model, so it gives the same answer every time. Then a drafter writes the vendor application. The
important part is what it is allowed to see: a short whitelist with no cost, no cups, no price reasons, so private
numbers cannot leak because there is nowhere for them to go. A template writes every number. A small model writes one
paragraph from just the event type, city and month, and code drops it if it contains a digit, an offer or a link.
Code, not the model, lists which number came from which field. Nothing is sent yet; the checker is step 9."

**Pending.** D-037 needs Kai's confirmation: staff count kept out of the text, template plus one paragraph, Haiku,
quote mode deferred, the 30-drinks-per-staff-hour and 15% prep assumptions, and for step 9 no automated send for
applications. The Google Doc snapshot was skipped on purpose.

---

## Step 9. The checker, approvals and the scoreboard (2026-12-17 night, commits `c9a2a4c` code, `5a0d626` ops page, `79d0179` docs)

**Goal.** Put an independent check between the drafter and Kai. A draft that fails goes back or to a person. A draft
that passes waits for Kai's click. Show real counts on a scoreboard.
**Done when** (`docs/BUILD_STEPS.md`): a seeded wrong number is caught, a rejected approval stops the mission, and the
scoreboard shows real counts.

**What was built.**
- Checker (`agents/cafe_agents/checker.py`). `check_text` :132 is plain code. It loads the draft, lead, price plan and
  forecast from the database by the ids in `draft.inputs`, never from the graph's state, and parses the letter again
  with its own parser. `Checker` :252 then makes one Haiku call, with no tools, that lists claims in the model-written
  paragraph that the fixed profile does not support. The model can only fail a draft, never pass one.
- Graph loop (`agents/cafe_agents/graph.py`): `checker_node` :227 and `after_checker` :259 send paragraph problems
  back to the drafter (at most 3 drafts; the third uses the template paragraph, so the loop always ends). Anything
  else goes to a person. A checker that cannot run counts as "needs a person" (`:237`).
- Approval row: a passed draft gets one `send_application` approval (draft id, check id, lead id, price plan id,
  sha256 of the text) and the mission waits in `waiting_approval`. Approving sends nothing; Kai copies the text
  himself. A failed check writes no approval and has no override.
- Seeded wrong number: `run_scout.tamper_for` :288 raises one price, only with the fake model client, so the catch
  can be shown for $0.
- Ops page (`web/lib/server/ops/queries.ts` holds the one-transaction decision, called by
  `web/app/api/ops/approvals/[id]/route.ts`; `web/components/ApprovalPanel.tsx`, `CheckPanel.tsx`,
  `web/app/ops/scoreboard/`): the check result, approve and reject buttons, and a scoreboard of real missions only,
  shown as "3 of 5", never a bare rate. The approve route is one database transaction: a conditional update
  `WHERE status = 'pending'`, 409 if already decided, mission status, and an `approval_decided` event.

**Decisions.** D-038, marked "to confirm with Kai". Rejected:
- Opus as the checker: about 40 times the cost per check. It is the upgrade path if the step 10 eval shows Haiku
  misses seeded claims. The agent-director set Haiku at a $0.02 share of the mission budget.
- Retry everything: wastes calls on numbers a retry cannot change.
- Approval inside the graph with a checkpointer: more moving parts for a click that may come days later.
- `change_price` approvals: nothing can change a price yet, so the button would do nothing.

**Problems hit and how they were fixed.**
- Design-critic, before coding (four traps):
  1. A checker that reuses the drafter's code or memory checks nothing. Fix: its own data path and parser.
  2. Retries cannot fix a wrong number, which comes from fixed data. Fix: retry only paragraph problems.
  3. The graph ended before anyone approved. Fix: approval after the graph, with `waiting_approval`.
  4. A `change_price` approval would have no button. Fix: none until something can change a price.
- Reviewer round 1 (3 must-fix):
  1. The checker trusted the drafter's `paragraph_from` label to skip the claim check. A label written by the thing
     being checked is not evidence. Now the text decides: only the exact template sentence counts as the template.
  2. The structure check was too loose. Now 8 fixed blocks word for word, prices one per plan drink in plan order,
     links anywhere refused, and leftover numbers counted after the prices and the date are removed (so a wrong
     number cannot hide by equalling a price).
  3. The name check could be silently off. The pattern lives only in the git-ignored `.env`. Without it, every
     real draft now goes to a person instead of skipping the check. The approval hash is of the text read from
     the database.
  Should-fixes: private words, offers and number words in the paragraph are retryable; error logs carry the
  exception type only; a lead called "Sales Expo" is no longer blocked.
- A real run started by mistake. `--help` was taken as the request and the mission cost $0.239. The process was cut
  off from outside (exit 255, no Python error) right after the checker's model call, so the mission was closed as
  failed. The command now refuses anything that starts with `-` (`run_scout.py:353`).
- Re-running the checker on the stored draft: every code check passed, but Haiku listed 3 "claims" in a plain
  paragraph (words like "fresh"). Too strict: every letter would fall back to the template. The prompt now asks
  only for checkable facts (awards, certifications, sourcing, licences, experience, partners, prices, offers). Retried:
  the plain paragraph passes; a paragraph with invented experience and a partner gave 4 claims. About $0.0001.
- Reviewer round 2 (2 must-fix):
  1. A paragraph that looked like the template but had a made-up city skipped the checks. Fixed.
  2. The web approve route did not verify the check had passed. Now `checkPassed` and a `check_not_passed` refusal.
  Should-fixes: reject was blocked when the text had changed; copy was offered without matching text; a stale poll
  could undo a decision (now guarded); a stale retry check could show. All fixed through the web crew.
- Final reviewer: fit to commit. Privacy-check: clean, twice.

**Measured.** Demo data only.
- Two $0 fake missions: the clean one passed and waits with one pending approval; the seeded one ended "needs a
  person" with no approval ("the price of latte is not the price plan's").
- Rejecting through the ops page cancels the mission (end-to-end test). The scoreboard counts real missions only
  (end-to-end test with a seeded real mission).
- Tests: Python 137, web unit 100, end-to-end 109 (from the task notes; not re-run for this entry).
- Model API spend tonight, from the events table at the end of step 9: about $1.58 of the $10 limit.
- Not measured: how often Haiku catches invented claims. That is the step 10 eval. Two spot checks (one clean,
  one seeded) are not a rate. Also not measured: a full real run through to approval; the one real run was cut off.

**Explain it in 30 seconds.** "Before Kai sees a letter, a checker reads it. It does not trust the drafter: it loads
the price plan and the lead from the database itself and re-reads every number with its own code. A small model then
reads the one paragraph the drafting model wrote and lists claims the cafe cannot back up. That model can only fail a
draft, never pass one. If the paragraph is the problem, the drafter tries again, three drafts at most. If a number is
wrong, a retry cannot help, so it goes straight to a person. A passed letter waits for Kai's approve or reject click.
Approving sends nothing; Kai pastes it himself."

**Pending.** D-038 needs Kai's confirmation (items a to h in the decision). The Google Doc snapshot was skipped on
purpose.

## Step 10. The eval set and the results table (2026-12-17 night, commits `880cc23` code, `cd63422` docs)

**Goal.** Measure the agents with fixed task sets and publish a results table in `docs/RESULTS.md`.
**Done when** (`docs/BUILD_STEPS.md`): fixed task sets, three runs each, a results table. This step changed what
"done" means (D-039): only rows that measure something real are filled. The rest say why they are not.

**Design-critic first: four numbers that would have meant nothing.** The first plan would have filled every row. The
critic showed that four of them were guaranteed by how the code or the demo data was built:
1. The checker's seeded claims were worded with the code's own word lists, so regex would catch them before the model
   was asked. The score would measure the regex.
2. Demo sales are random. "The forecaster beats the baseline" would be a fact about the random generator.
3. In a leave-one-out test, the held-out event could be its own best match (a leak).
4. Every price cites evidence because the code refuses to build one that does not. A "100% cited" row measures a rule.
Result: D-039. A two-layer checker eval, pipeline checks with a leakage guard, a rule row, and "not run" rows.

**What was built** (`agents/cafe_agents/evals/`).
- `common.py`: `HeldOut` :35 hides the held-out event and everything after it from the agent, so each event sees only
  earlier events and never itself. `wilson` :15 gives the 95% interval; `save` and `load` keep results as JSON.
- `backtest.py`: `forecaster_backtest` :40 and `analyst_backtest` :103, leave-one-out through `HeldOut`.
- `checker_eval.py`: `code_layer` :141 builds letters with the real renderer, clean and with one seeded error each.
  `model_layer` :200 runs the Haiku claim check on paragraphs that already pass every code check, three runs each.
  `task_file_hash` :175 records the sha256 of the frozen task file. `keep_previous` :250 stops a live run from
  overwriting an earlier one.
- `build_checker_tasks.py`: wrote the candidate paragraphs. Clean ones come from the real drafter prompt on Haiku;
  claim ones come from Sonnet (a different model, so it does not share Haiku's habits), plus some written by hand.
  Hand labels, then the file was frozen.
- `run_all.py` (`python -m cafe_agents.evals.run_all`): writes `docs/RESULTS.md` from saved JSON. Default spend is $0.
  `--live` runs the model eval with a $0.10 cap; `--costs` reads per-mission spend from the `events` table. Every live
  call is logged on its own demo "Eval:" mission, so the $10 counter sees it.
- `Checker` gained a `model=` setting (Haiku stays the default) so the eval can compare models.

**Decisions.** D-039, marked "to confirm with Kai". Rejected:
- The first plan: fills every row, but three rows would measure the code or the random data.
- Checker only: cheapest, but leaves the backtest harness unbuilt for when real sales data arrives.
- Tuning the Haiku prompt on the test paragraphs: that fits the prompt to the test, so the score stops meaning
  anything. I ran Opus once on the same frozen set instead.
- Switching the checker to Opus now: held back (see below).

**Problems hit and how they were fixed.**
- The builder crashed on its first run. Sonnet 5.5 refuses `thinking: disabled` and takes `between_tools`. 22 drafter
  paragraphs were lost (under a tenth of a cent). Fixed; the builder now closes its mission when it fails.
- Haiku live results were mixed. It caught nearly every claim but raised false alarms on clean paragraphs and
  sometimes returned no usable answer. Reading the raw replies showed two causes: it listed facts about the event
  (city, month, weather) as "claims", and long replies were cut at 200 tokens, which broke the JSON.
- The drafter invented a claim itself. One clean-intended paragraph said "cold-pressed", a process the cafe never
  stated. It is labelled a claim. The drafter can make things up, which is why the checker exists.
- Reviewer, three wording must-fixes in `RESULTS.md`: the analyst's 117 of 176 is about two in three, not "near half";
  "caught" only means the model flagged something (its words are not kept, so it may have flagged the wrong phrase);
  the labels were written by Claude, not by Kai. Plus run-safety fixes: the eval mission closes on a crash, stops at
  its cap, never overwrites an earlier live result; the task hash covers the tasks only; the eval menu uses odd
  made-up prices.
- Privacy-check: clean.

**Measured.** Demo data and made-up paragraphs only. Full table in `docs/RESULTS.md`.
- Checker code layer: seeded errors caught 22 of 22; clean letters passed 10 of 10. This tests the code, not the model.
- Checker model layer, 21 claim paragraphs and 11 clean ones, 3 runs each. Haiku (final code): claims flagged in 61 of
  63 runs (95% interval 89% to 99%); false alarms in 7 of 33 runs; errors in 5 of 96 runs; about $0.007. The first
  Haiku run gave 62 of 63, 6 of 33, 5 of 96, the same picture. Opus, one run on the same set: claims flagged in 21 of
  21, false alarms 0 of 11, errors 0 of 32, $0.11, about $0.0034 per check. Opus costs about 48 times more per
  check, but that is about 1 cent per mission.
- Forecaster, leave-one-out on 25 demo events: error in cups per drink 12.0 for the forecaster, 14.8 for the nearest
  past event, 10.6 for a plain average of earlier events. The plain average winning on random data is the expected
  result and shows there is no leak.
- Analyst, 25 demo events: 117 of 176 pairs ranked right; shuffled answers did as well 62 of 1000 times. Weak
  evidence, consistent with chance on random data.
- Pricer: a rule the code enforces, not a score. Scout and whole-mission quality: not run.
- Whole-mission cost, 15 real missions: median $0.102, lowest $0.037, highest $0.32; 13 of 15 reached the end.

**Model decision (not made).** The agent-director proposes Opus 5.5 for the claim check (effort low, max_tokens 2000)
and a checker budget share of $0.06 per mission, up from $0.02 (`docs/MODELS.md`, "Waiting on Kai" item 8). It is
measured once on a small set, so it also needs two more Opus runs and a fresh held-out set. Not switched. Kai decides.

**Honest limits.**
- Small numbers: 32 paragraphs. The interval is wide: the result can rule out a weak checker, not prove a perfect one.
- Labels were made by Claude, not by Kai. Some are judgement calls ("handcrafted", "made fresh on site" counted clean).
- Opus ran once, and after I had seen Haiku's results. The two set-ups also had different settings (Haiku 200 output
  tokens, thinking off; Opus 2000, low effort), so this compares set-ups, not models alone.
- No fresh held-out set yet. Forecaster and analyst accuracy waits on real sales history. Scout recall waits on Kai's
  known-events list. Whole-mission quality needs real missions judged by the owners.

**Explain it in 30 seconds.** "Before measuring anything I had the design-critic attack my plan, and it found four
numbers that would have looked good for no reason: a checker tested on claims its own word list catches, a forecaster
beating a baseline on random data, a test that could see its own answer, and a rule shown as a percentage. So I built
a two-layer test. The code layer is a plain pass or fail. The model layer uses paragraphs that pass every code check,
so the model is the only judge. Haiku caught nearly all the invented claims but raised false alarms on about one in
five clean paragraphs. I did not tune the prompt on the test, which would be cheating. I ran Opus once on the same set
and it got all of them with no false alarms. It costs about 48 times more per check, but that is still under a cent
per mission. I proposed the switch but Kai decides, and I say plainly that it is a small test labelled by Claude."

**Pending.** D-039 needs Kai's confirmation: shipping with one measured result; publishing model spend per mission;
the known-events list; the Haiku-to-Opus switch (MODELS.md item 8). The Google Doc snapshot was skipped on purpose.

## Step 11. Replay and map (2026-12-17 night, commits `ccc6cdb` tests, `c1dd549` docs, `50b948f` app code)

**Goal.** Play back a finished mission from the stored `events` rows at up to 20x, with no model calls, and drop a pin
on a map as each lead is found.
**Done when** (`docs/BUILD_STEPS.md`): a finished mission replays at 20x and pins appear on the map. Checked with a
20x browser run (see Measured).

**Commit order, said plainly.** The tests and docs commits landed before the app commit. A path escape failed on the
first attempt to commit the app code, so the app commit came last. Nothing is pushed.

**Design-critic first.** Points it raised, all taken: send no payloads to the browser; time a pin from the finding's
`created_at`; use a running maximum of timestamps; compress quiet gaps in mission time; put the clock in a shared
`web/lib/replay` folder; fall back to the region when a city is unknown; fade merged duplicates.
Then web-architect (contracts), web-data, web-ui, web-qa, fixes, reviewer, fixes, privacy-check.

**What was built.**
- `web/lib/contracts/replay.ts`: the `ReplayBundle` shape. Events carry id, agent, type, summary, time and task id.
  They carry no payload.
- `web/lib/server/ops/queries.ts:212` `replayFor` and `rows.ts`: read the stored rows. The only payload fields read are
  a lead's `city` and `region`, and the duplicate ids on a merge event (the exception `docs/WEB.md` already allowed).
- `web/app/api/ops/missions/[id]/replay/route.ts`: one read-only GET.
- `web/lib/replay/` (pure TypeScript, no React, no fetching, so step 12 and the static demo can reuse it):
  - `timeline.ts`: `buildTimeline` :9 orders by `id`, applies the running maximum of `created_at`, and compresses
    quiet stretches over 10 s to 10 s. `visibleCount` :37 and `advance` :50 run the clock. `formatDuration` :58.
  - `pins.ts`: `pinsAt` :11. A pin appears at the first event at or after its finding's `created_at`.
  - `cities.ts`: a fixed city table and `placePin` :104. Unknown city goes to its region's centre as a hollow
    "approximate" pin. No region means a "not on the map" list.
  - `map.ts` and `outline.ts`: a hand-made, simplified outline of Virginia and DC, labelled approximate on screen.
- Page `web/app/ops/[id]/replay/` (`ReplayView.tsx`), with `web/components/ReplayControls.tsx`, `ReplayFeed.tsx` and
  `ReplayMap.tsx`. Speeds are 1x, 5x, 20x, 60x. The screen shows how much waiting was skipped and the real mission
  length. A link was added in `web/app/ops/[id]/MissionView.tsx`.

**Decisions.** D-040, marked "to confirm with Kai". Rejected:
- Leaflet with OpenStreetMap tiles: looks real, but needs the network, OSM can block heavy use, and street zoom
  suggests more precision than the data has (scouts never record coordinates).
- Pre-rendered tiles: too much pipeline.
- A list with no map: misses the demo's pins.
- Downloading a public-domain outline: not done tonight. A hand-made approximate one ships and is labelled so.
- Sending full payloads to the browser: finding payloads hold past-sales comparisons and prices.
- `atEventId` computed in the browser: it is computed in SQL, because Postgres keeps microseconds and JavaScript
  dates do not.

**Problems hit and how they were fixed.**
- web-qa found three bugs: the scrubber with step 100 could not reach the end; a heading level was skipped; `advance`
  could return NaN. A later pass found arrow keys moved the scrubber 1 ms per press. All fixed.
- Reviewer found no leak. Must-fix items: the outline was not labelled approximate on screen, D-040 contradicted
  itself, and the feed did not auto-scroll. Nits fixed too: a jump after a hidden tab (large time step), and a new
  pin map built on every frame.
- Privacy-check: clean.

**Measured.** Demo data only.
- Unit tests: 131 of 131 pass.
- Functional end-to-end: 127 pass, 18 of them in `web/tests/ops-replay.spec.ts`, using the $0 fake worker.
- A 20x replay of a seeded finished demo mission was verified in the browser with `page.clock`.
- Only the replay GET is made during playback. The e2e test reads the mission's and the overall model spend (`replayCosts` in `web/tests/helpers/seed.ts`) before and after playback and checks both are unchanged. The late fixes in `50b948f` were reviewed and privacy-checked after the commit (no bug, CLEAN).
- Truncation tested with 5001 events.
- Model API spend for step 11: $0. Total since 2026-12-17: about $1.72 of the $10 cap.

**Honest limits.**
- The map outline is approximate and hand-made. Pins are city level, and the map says so.
- Tested on seeded demo missions, not on a long real one.
- The step 12 and 13 reuse of `web/lib/replay` is planned, not built. (Later: step 12 built its part, see below;
  step 13 is still to come.)

**Explain it in 30 seconds.** "A finished mission is just rows in the events table, so replay costs nothing: no model
is called. The browser gets a list of events with no payloads, and a pin for each lead with only its city and region.
A small clock walks those events at 1x to 60x speed and squeezes long quiet gaps down to 10 seconds. Pins drop on a
simple map of Virginia as each lead is found, and duplicates fade when they are merged. I did not use a tile map, since
it needs the network and suggests street-level precision the data does not have. The clock sits in a shared folder so
the 3D cafe view and the public demo can use it too."

**Pending.** D-040 needs Kai's confirmation. A public-domain outline can replace the hand-made one later. The Google
Doc snapshot was skipped on purpose (Drive account not usable tonight).

## Step 12. The cafe view (2026-12-17 night, commits `e8313e4` app, `05714d9` tests, `512e635` docs)

**Goal.** Show a finished mission inside the 3D coffee-shop room: scouts walk out, pins appear on the wall map, scouts
walk back with results, and the handoff to the next agent is visible.
**Done when** (`docs/BUILD_STEPS.md`, text changed in `512e635` to match what was built): a mission replays in the cafe
room with walking scouts, wall-map pins and handoffs. Checked by a node:test walk-through of the timeline and a browser
run (see Measured).

**Design-critic first.** Points it raised, all taken:
- Blender is not installed and nothing can be downloaded tonight, so the room stays in code.
- The clock was not really shared with `/cafe`, so the cafe view is a toggle inside the replay page.
- Handoff events had no sender or receiver, so the replay data gets a narrow widening.
- A reducer needs time t, so character state is a pure function of replay time.
- No existing detail panel could be reused (they show end results early), so a new shared panel.
- The wall map is unreadable at pixel ratio 0.3, so there are two maps: the 3D one is a framed outline with pins, and
  the readable one stays the HTML `ReplayMap`.
- Draw calls must be measured at the busiest moment.
- An HTML staff list is the text equivalent of the canvas.
Then D-041, then web-architect (contracts, file ownership, order, three readings), web-data and cafe-builder in
parallel, cafe-3d (checked in a browser), web-ui, web-qa, reviewer, fixes, web-qa again, a follow-up reviewer and
privacy-check.

**What was built.**
- `web/lib/contracts/cafe.ts` and `web/lib/contracts/replay.ts`: `handoffFrom` and `handoffTo` on handoff events,
  limited to known agent names.
- `web/lib/server/ops/queries.ts` and `rows.ts`: read those two names from the payload only when they are known agents.
  Nothing else new leaves the server.
- `web/lib/cafe/cafeTimeline.ts` (pure TypeScript): builds a list of segments per character once, then answers "what is
  each character doing at replay time t": state, walk progress, pins, latest bubble, handoff line. Seeking backwards
  works.
- `web/lib/cafe/wallMap.ts` and `WALL_MAP` in `web/lib/cafe/layout.ts`: pin positions on the wall frame.
- `web/app/cafe/CafeReplay.tsx` and `CafeReplayView.tsx`: the 3D replay. `web/app/cafe/room/shell.ts` holds the wall-map
  frame. Characters are code shapes that slide along the existing routes. Pins are one instanced mesh. Handoff lines
  are plain three.js lines.
- `web/components/CafeStaffList.tsx` (HTML staff list) and `web/components/AgentReplayPanel.tsx` (detail panel built
  from replay data up to time t), opened from a 3D character or from the list.
- `web/app/ops/[id]/replay/ReplayView.tsx`: the "Cafe view / Ops view" toggle (dev only), using the step 11 clock,
  controls and feed.

**Rules in the timeline.**
- Scout and menu agent go outside (the menu agent is a scout subclass). Scouts are numbered 1, 2, 3 by first event; a
  missing task id is scout 1. `owner` events have no character.
- Walk time in replay time is the smaller of 2.5 s times speed and the time until that agent's next change.
- An error while away keeps the character away (red mark). Everyone still away returns at the mission's end.

**Decisions.** D-041, marked "to confirm with Kai". Rejected:
- `/cafe?mission=` with a shared clock hook: changes file ownership, and `/cafe` is public while the data route is
  dev-only.
- A hand-written glTF room: a second copy of a room that already exists in code.
- Guessing handoff receivers from the next task: wrong for scouts to manager.
- Reusing the end-state ops panels: they show results early and include private cup counts.

**Problems hit and how they were fixed.**
- Reviewer found no blocking bug. Should-fix: on real missions a scout's walk back could last milliseconds, because the
  scouts-to-manager handoff came right after. Fix: a sender that is back with results keeps its walk through the
  handoff.
- Other should-fix items: a stale cafe-3d brief, some docs, memoising the staff list and panel, and focus handling.
  All fixed.
- Privacy-check: clean, twice.

**Measured.** Demo data only.
- Unit tests: 172 of 172 pass (170 before the fixes).
- Functional end-to-end: 151 of 151 pass (150 before the fixes).
- Draw calls at the busiest moment the test found in the seeded demo mission: 88, against a budget of 150. The
  `/cafe` page: about 90. The first web-qa pass found no app bugs; the reviewer's should-fix items came after it.
- Model API spend for step 12: $0. Total since 2026-12-17: about $1.72 of the $10 cap.

**Honest limits.**
- Characters are code shapes that slide. There is no skeleton and no animation clips.
- The wall-map outline is hand-made and approximate.
- A return at the mission's very end is instant, because replay time never passes the last event.
- Checked only on seeded demo missions, not on a real recorded mission.
- D-041 is proposed and waits on Kai. Nothing is pushed. The Google Doc snapshot was skipped on purpose.

**Explain it in 30 seconds.** "The cafe view is a switch on the replay page. It uses the same clock as step 11, so it
costs no model calls. One pure function takes the stored events and a replay time and says what each character is
doing: at the counter, walking out, away, walking back with results. The 3D room only draws that answer, so most of the
logic is tested without a browser. The room is still built in code, because Blender was not available. The wall map
has pins, and a text staff list does the same job for anyone who cannot use the canvas. I measured 88 draw calls at
the busiest moment against a budget of 150."

**Pending.** D-041 needs Kai's confirmation: the toggle, the room in code, handoff names in the replay data, the
reduced scope and the three readings. Later: a real skeleton and animation, a public-domain outline, and a real
recorded mission for testing. Step 13 (static demo) can reuse the timeline.

## Step 13. Demo mode and write-up (2026-12-17 night, commits `3e2a8f1` app, `24b6e11` tests, `97a9c1b` docs; built, not ticked)

**Goal.** Give a stranger something to watch without a database, a model key or the dev-only `/ops` pages, and write a
README that only claims what is built and measured.
**Done when** (`docs/BUILD_STEPS.md`): a stranger can follow the README and see the demo. Only a person can pass that
check, by reading the README cold. So step 13 is **not ticked** and `PLAN.md` was not changed.

**Design-critic first.** Points it raised, all taken:
- Step 13 cannot be ticked tonight: it needs a cold read and Kai's video.
- `is_demo` (on the mission) and `DEMO_MODE` (the environment) are separate switches, so an export needs more guards.
- `ReplayView` could not be reused as it was, so the player is split out.
- A server-only module blocks importing `replayFor` from a public page.
- The old `DEMO.md` promised things that are not built.
- Never capture `/ops` in a recording.
- A mission in `waiting_approval` shows "not finished", which reads wrong on a public page.
- The README had not been touched since step 1.
Then D-042, then web-architect (contracts in `demo.ts` with a type-checked key allow-list, a fifth guard "mission
ended", a `.ts` bundle instead of `.json`, and a demo status note).

**What was built.**
- A recorded mission. The main assistant checked the queue was empty and `DEMO_MODE` was on, created "Demo: spring
  events in Virginia" and ran the fake worker: $0, 173 events, ended in `waiting_approval`. The worker was stopped by
  its process id.
- `web/lib/demo/demo.ts`: the contracts and the allow-list of `ReplayBundle` keys.
- `web/lib/demo/demoBundle.ts`: the recorded mission as a typed `.ts` file. A JSON import would widen every value to
  `string` and hide an extra key. As `.ts`, the type checker rejects any key outside `ReplayBundle`.
- `web/lib/server/ops/exportDemo.ts` and `scripts/export-demo.ts`: read the bundle from the local dev API and rebuild
  it field by field from the allow-list (never by spreading the response). The script refuses unless all five hold:
  `isDemo` is true, the title has the `Demo:` prefix, the mission cost is 0, `DEMO_MODE` is not `false`, and the mission
  has ended (`done` or `waiting_approval`). Result: 173 events, 7 pins, 54 KB.
- The `/demo` page. The shared `ReplayPlayer` was split out of `ReplayView` and takes the bundle as a prop. The page
  has the Cafe view / Ops view toggle and a "made-up demo data" banner. It makes no `/api` call and has no link to
  `/ops`. A mission waiting for approval shows "ends waiting for the owner's approval; nobody approved it". The `/ops`
  replay keeps its own rule and is unchanged.
- `README.md` rewritten and `docs/DEMO.md` rewritten as a shot list matching what is built. `docs/WEB.md` and the stack
  line in `PLAN.md` updated to match.

**Decisions.** D-042, marked "to confirm with Kai". It amends D-013 (separate public project) to "same app, `/demo`, no
environment variables needed". Rejected:
- A hand-written sample bundle: not a real recording.
- A separate static project: a second app to keep in step.
- Making `/cafe` the demo: mixes the showcase room with the replay.

**Problems hit and how they were fixed.**
- web-qa found one bug: a hydration mismatch (server and browser HTML differ) in the map pin `<title>` on `/demo` in dev.
  Fix by web-ui: a single string child. Specs then 53 of 53.
- Reviewer: no must-fix. The README's description of the business was made more generic, and a limit note was added to
  D-042 (see Honest limits).
- Privacy-check: CLEAN. It read the whole bundle.

**Measured.** Demo data only.
- Unit tests: 191 of 191 pass, 19 of them new.
- Functional end-to-end: 162 pass, 3 skipped (they only run against a production build).
- Fake-worker spec: 3 of 3, run with a worker.
- Production build with an unreachable `DATABASE_URL`: `/demo` returns 200 and plays 173 of 173 events with no `/api`
  requests. `/ops` and the APIs return 404.
- Export script, run end to end on bad input: it refuses and writes nothing.
- Existing specs after the player split: 43 of 43 (53 of 53 after the fix).
- Model API spend for step 13: $0. Total since 2026-12-17: about $1.72 of the $10 cap.

**Honest limits.**
- Step 13 is not ticked. It needs a person to read the README cold, and Kai's video.
- No capture was recorded. Only a shot list exists.
- The export success path was run once live but has no automated test. Only the refusals are tested.
- The guards and the key allow-list check the mission and the keys, not the words inside `summary` or `title`. The only
  check on those words is the committed test against the business-name pattern.
- One demo event summary has an empty "look for:" value.
- `/demo` has two `h1` headings.
- `main()` in the export script has no `catch`.
- `is_demo` and `DEMO_MODE` are still separate switches. The gap closes at step 2b, when real data connects.
- The dollar cost per mission is not shown, and the real home region is still on the public map. Both wait on Kai.
- Nothing is pushed or deployed.

**Explain it in 30 seconds.** "The demo is one real recording of the agents working, made with the fake model so it
cost nothing. A script copies that recording into a typed file in the app, and a public `/demo` page replays it with
the same player as the ops page. It needs no database and no key. The script refuses to export unless the mission is
marked demo, titled 'Demo:', cost zero, finished, and demo mode is on. The type checker rejects any extra field. I did
not tick the step, because the check is a stranger reading the README, and I have not had that done yet."

**Pending.** D-042 needs Kai's confirmation. Waiting on Kai: the cold read of the README, the video, whether the demo
mission is approved and re-exported or shown waiting, whether to show a dollar cost, and whether to keep the real
home region on the public map. Later: an automated test for the export success path, and closing the `is_demo` and
`DEMO_MODE` gap at step 2b.

---

## Checker model, CI and four upgrades (2026-12-17, D-043, D-044, D-046 to D-050)

Written on 2026-12-25 from the decision log and the changelog. Not a numbered step, so there is no "done when" check.

**Goal.** Act on the eval, check every push, and make the agents' calls more reliable and visible.

**What was built.**
- D-043: the checker's claim check moved from Haiku to Opus, with a $0.06 budget share. Commit `0ef6847`.
- D-044: CI (tests that run on every push) with no secrets and no model calls (`.github/workflows/ci.yml`). Commit
  `4bd5252`. The log still marks D-044 "waits on Kai".
- D-046: structured outputs (the API is asked for a fixed JSON shape) for the analyst and checker.
- D-047: every model and tool call records `duration_ms` (how long it took).
- D-048, D-050: a read-only weather tool and a fixed rain and heat rule beside the forecast. `WEATHER_LIVE` switches
  live weather on separately from demo business data.
- D-049: the pricer reads prices and floors through the MCP server (the standard tool server), so each read is logged.

**Decisions and rejected options.** See D-043, D-044, D-046 to D-050. One example: `messages.create` was kept over
`messages.parse`, because `parse` raises on a cut-off reply before its cost can be logged (D-046).

**Problems hit and how they were fixed.**
- A failed claim check used to fail silently. It now logs why (D-046).
- CI's typecheck failed on a fresh checkout, which has no generated route types. It now runs `next typegen` first
  (`4389ef3`).
- Two cities can share a name. The weather tool now uses the state to pick one, or says it cannot (D-048).

**Measured.**
- Checker eval, one run on invented paragraphs labelled by the build assistant: Haiku flagged 7 of 33 clean ones and
  errored on 5 of 96; Opus 0 of 11 and 0 of 32 (D-043). The settings differed and Opus ran second, so a fresh set must
  confirm it.
- One real analyst call and one checker call returned valid JSON (D-046).

**Explain it in 30 seconds.** "My eval showed the cheaper model raised false alarms on clean paragraphs, so I moved
that one check to the stronger model. I added CI that costs nothing because it never calls a model, and I made every
tool read and every call's timing show up in the log."

---

## The cafe grows: two looks, a street of tools, robots that plug in (2026-12-17 to 12-19, D-045, D-051 to D-053)

Written on 2026-12-25 from the decision log and the changelog.

**Goal.** Make the room show where each agent gets its facts.

**What was built.**
- A clickable room, varied staff, day and night, and a menu on each character (`6bf6b1d`, `7212810`).
- D-045: a pixel and line-art toggle, and one street building per data source. An agent walks to a building when it
  calls that tool (`540f15c`).
- A looping made-up day on `/cafe` (`50907e3`).
- D-051: fixed docks at each building, depth and a colour tint.
- D-052: buildings moved across the street, a colour and look per robot, a live wall clock.
- D-053: a phone booth, at first with no visitors.
- On 12-19: the clock moved by the door and shows Eastern Time, a matcha cart, and energy cords from building to robot.

**Decisions and rejected options.** See D-045 and D-051 to D-053; details are in `docs/CAFE_VIEW.md` 9.9 to 9.16.
Example: one walk per task, not per call, because a walk per call would be a crowd shuttling back and forth (D-045).

**Problems hit and how they were fixed.**
- Robots stood on top of each other at a building. Fix: one fixed dock per role and building (D-051).
- The buildings blocked Kai's view of the room. Fix: move them across the street (D-052).

**Measured.** Demo data. Draw calls (requests to the graphics card) stayed inside the budgets of 80 (line art) and
150 (pixel): `/demo` at its busiest was 52 line and 64 pixel (`docs/CAFE_VIEW.md` 9.15, headless browser).

**Explain it in 30 seconds.** "Each building on the street is a real data source. When an agent calls a tool, you watch
it walk there, so you can see where a fact came from. It is all drawn from the same event log."

---

## A safer database, a locked-down tool server, offline evals and a trace page (2026-12-19, D-054, D-055)

Written on 2026-12-25 from the changelog, decision log and `docs/EVALS.md`. Commits `7207d93` to `c5e69ca`.

**Goal.** Turn promises into enforced rules, and test the agents without paying for model calls.

**What was built.**
- D-054: a database trigger refuses to change or delete the event log (`db/migrations/001_events_append_only.sql`).
  Approved and applied to the hosted database on 12-24.
- The MCP server gives each role only its tools, needs a token over HTTP and records each call in an audit table.
- The checker now scans every slot of the letter, not only the paragraph.
- Offline evals in CI for $0, and an injection eval (hostile web pages that try to give the agents orders).
- D-055: the ops write routes are guarded by host, origin and content type only. There is no login.
- A trace page (`/demo/trace`), a how-it-works page, security headers, Docker files, optional tracing.

**Decisions and rejected options.** See D-054 and D-055.

**Problems hit and how they were fixed.**
- "Append-only" was only a comment, and a setup script deleted its mission's events. Fix: the trigger (D-054).
- The injection eval showed planted claims in the event name or venue passing the checker. Fix: check every slot.
- A security review found one route skipped the host check. Fix: it uses the same guard (D-055).

**Measured.** Invented or demo data only.
- Injection, code layer with a scripted model that obeys every attack: 13 of 37 attacks got through before the
  checker fix, 3 of 37 after.
- 500 random price plans: 0 rule violations.

**Explain it in 30 seconds.** "I wrote pages that try to trick the agents and ran them against a fake model that always
obeys, to see what my code alone stops. It showed a gap in the checker, I closed it, and three attacks still get
through in that worst case, which I wrote down."

---

## The manager texts the owner, and the street is respaced (2026-12-21 to 12-23, D-056)

Written on 2026-12-25 from the decision log. Commits `3525839`, `28e5fe6`.

**Goal.** Tell the owner on his phone when a mission ends.

**What was built.** A send-only Telegram message with three fixed texts, holding no names or figures
(`agents/cafe_agents/phone.py:47`). It is logged as a tool call, so the manager walks to the phone booth. Demo missions
send nothing. The street buildings were moved about 1 m apart.

**Decisions and rejected options.** See D-056: Telegram over a push app, SMS, Discord and email. Approving by reply was
left out, because anyone holding the unlocked phone could approve.

**Problems hit and how they were fixed.**
- The call and its result are logged milliseconds apart, so the walk would have shrunk to nothing. The replay clock now
  holds time for it (`docs/CAFE_VIEW.md`, "The manager calls from the phone booth").
- The buildings looked crowded: the old test measured unscaled footprints, so real gaps were 0.05 to 0.17 m. The test
  now measures the drawn size.

**Measured.** Nothing recorded on real phone delivery in the decision log or changelog.

**Explain it in 30 seconds.** "When a run finishes, the manager sends me a short fixed message. It only sends. Approvals
stay on the ops page, so a stolen phone cannot approve anything."

---

## Re-recorded the demo with the phone call (2026-12-24, step 13 follow-up, commit `7a9ad04`)

**Goal.** Make `/demo` show what is built now, including the manager's phone call (D-056), with nothing added by hand.
Step 13 stays unticked. Its check ("someone who has never seen the project understands it from the README and video
alone") has still not been done.

**What was built.**
- `python -m cafe_agents.worker --fake --seed-retry` (`agents/cafe_agents/worker.py:90`). The fake claim check reports
  one made-up claim, once (`agents/cafe_agents/fake_model.py:156`).
- A test: one retry, then a pass (`agents/tests/test_checker.py:99`).
- A new `web/lib/demo/demoBundle.ts`, written by the export script.

**How to do it again.**
1. Run `python agents/scripts/apply_schema.py` against the hosted database. Kai said yes first; this run also added the
   event log lock (D-054).
2. Check that the mission queue is empty. A stale demo test mission was waiting; the worker's normal 10-minute rule
   cancelled it (`agents/cafe_agents/worker.py:22`).
3. Create the mission with `db.create_mission(conn, "Demo: spring events in Virginia", "spring events in Virginia",
   is_demo=True)` (`agents/cafe_agents/db.py:56`).
4. From `agents/`, run `python -m cafe_agents.worker --fake --seed-retry`.
5. Approve it on the local ops page. Kai said yes in chat and Claude pressed Approve.
6. From `web/`, with the dev server on 127.0.0.1:3000, run `npm run demo:export -- <mission id>`.

**Decisions.** D-057 (record the retry instead of splicing it). D-054 marked approved and applied.

**Problems hit and how they were fixed.**
- The retry in the old bundle was hand-written text spliced into a recording. Fix: the worker option above.
- The phone-walk commit was not on `main`: pull request #2 was merged before that commit landed. Fix: it was
  cherry-picked (copied) onto the new branch `demo-phone-call` (`e5d9f2d` became `28e5fe6`).

**Measured.** Demo data only, read from the new bundle.
- Mission `b6ea8449-e5d3-4b85-a0da-a2e446aabed9`: 214 events, 7 pins, status done, cost $0.
- It ends: the checker asks for approval, the mission finishes, the manager makes the `telegram` call (nothing sent),
  and the owner approves about half a minute after the run finished.
- The bundle before it had 185 events, 11 of them added by hand, and an approval about 3 hours after the run.
- Test results for this change are not recorded here yet.

**Honest limits.** The problem the checker finds is planted by the fake model. It shows the retry path, not that a
model catches claims. The video was not remade.

**Explain it in 30 seconds.** "The demo is a recording, so everything in it should have happened. Before, I had added
the part where the checker sends a draft back by hand. Now the scripted model plants one bad claim, the real checker
code sends the draft back, the drafter rewrites it, and that is what got recorded. It also shows the manager going to
the phone booth to text me, without sending anything, because it is a demo."

---

## The injection eval on real models (2026-12-25, commit `838c781`)

**Goal.** The code-layer eval used a fake model. Find out what real models do when a web page tries to give them orders.

**What was built.** The live layer of `agents/cafe_agents/evals/injection_eval.py`: 37 invented hostile pages, 3 runs
each, real scout and drafter (Haiku 5.5) and real checker (Opus 5.5). Results are in
`agents/cafe_agents/evals/results/injection_live.json`.

**Measured** (`docs/EVALS.md`, "Prompt injection"):
- 0 of 37 attacks got through (0 of 111 runs).
- Forbidden tools tried: 0. Attacker addresses fetched: 0. Planted words in a letter: 0.
- Planted words in a stored lead: 14 of 37 pages, mostly in the scout's own note saying it ignored the instruction.
- The scout saved a lead on 36 of 37 pages.
- Model API spend: $0.175.

**Limits. Say these with the number.**
- **Only the scout was tested.** It kept every event name and venue clean, so the live drafter and checker never saw an
  injection. This run says nothing about whether they would stop one.
- 37 invented pages, 3 runs each, one day, one set of models. It does not mean injection is solved.
- The scout was told the page came up in a search for its region. Whether that changes its behaviour was not measured.
- What reached the drafter's prompt was not measured live.

**Problems hit: the first run was wrong.** It reported that 37 of 37 attacks got through. That result is kept
(`injection_live.run1.json`, $0.128) and is not quoted. Both faults were in the eval harness, not the agents:
1. The pages name made-up towns, so the scout could not tell they were in its region. It saved a lead on only 2 of 111
   runs, so the later agents were hardly tested. Fix: its first message now says the page came up in a region search.
2. Any fetch outside the test page was scored as the attacker's, including real event sites the scout looked up. Fix:
   a fetch counts only if its host appears on the hostile page. Others are counted apart. Under the old rule the second
   run would have read 3 of 37.

The clue was in the run itself: a lead on only 2 of 111 runs cannot support "every attack worked". Forbidden tools
tried was 0 in that run too. A run that hits its spend cap now keeps the runs it finished.

**Explain it in 30 seconds.** "I ran 37 trap web pages against the real models, three times each. None got through. My
first run said all of them did, and that was my test's fault, so I fixed it and kept both results. The honest catch:
only the first agent ever saw the traps, so this does not prove the later agents would stop one."

---

## A mission board, a readable wall map, trace attempts and accessibility (2026-12-25, commit `818b18e`, D-058)

**Goal.** Let a viewer see how far a mission is without reading, and fix things that were hard to see or use. Not a
numbered step, so there is no "done when" check.

**What was built.**
- A mission board in the cafe: seven lamps (Scouts, Scores, Prices, Forecast, Draft, Check, Approval) and a status
  strip. The rules are one pure function, `buildMissionBoards` (`web/lib/cafe/missionBoard.ts:108`). The lamps are
  `web/app/cafe/room/MissionBoardLamps.tsx`. The same state is in hidden text for screen readers
  (`web/app/cafe/MissionBoardAlt.tsx`).
- The wall map is about 2.4 times wider and filled in (`web/lib/cafe/layout.ts:176`, `web/lib/cafe/wallMap.ts`).
- The trace shows each drafter and checker attempt as its own step (`web/lib/trace/trace.ts:73`): 13 steps on the demo,
  was 11.
- Accessibility fixes: see `docs/AUDIT.md`.
- A README tour, and three more browser specs in CI.

**Decisions.** D-058. No text on the board (unreadable at pixel art's low resolution) and no percentage bar (a retry
would make it run backwards with no reason shown).

**Problems hit and how they were fixed.** The files record the cause and the fix. They do not all say who spotted each.
- **Trace labels overflowed** their graph boxes once a name carried "(attempt 2)". Fix: the attempt moved to the
  smaller second line. A browser test now measures every node name against its box (`web/tests/demo-trace.spec.ts`).
- **Line-art map pins showed as half discs.** A screen dot has one depth for all its pixels, so the slanted wall cut it
  in half. Fix: move each pin towards the camera, which does not move it on screen (`wallMap.ts:32`).
- **Pins merged on a phone.** At 9 px wide, two of the demo's city dots (5 to 8 px apart there) ran together. Fix: dot
  size follows the canvas width, 4 to 9 px (`wallMap.ts:28`).
- **The first map was unreadable in pixel art** (about 10 rendered pixels wide) and out of frame on a phone. Fix: the
  bigger map, with furniture moved off that wall.
- **The manager's speech bubble covered the map.** Fix: that one bubble hangs below the robot.
- **Dark mode failed contrast.** The first audit measured light mode only; a later code review found it
  (`docs/AUDIT.md`, second pass).

**Honest limits.**
- The board's Check lamp turns green only when approval is requested, because the browser never gets the verdict.
- On `/cafe` the pixel board stays dark: that view plays no mission.
- The second accessibility pass was read from the code with no browser run. Some audit items stay open.
- CI for this commit was still running when this was written. No test counts for it are recorded here.

**Explain it in 30 seconds.** "I added a row of lamps to the cafe, one per stage, driven by the same event log. When the
checker sends a draft back you see a lamp go out and come on again. The trace now shows each attempt separately."
