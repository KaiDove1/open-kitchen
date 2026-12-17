# Build journal

How Open Kitchen was built, one entry per step, newest last. Kept by the `documenter` subagent.
Decisions are numbered in `docs/DECISIONS.md` (D-001 and on). Live agent map: `docs/AGENT_MAP.md`.

## Progress timeline

Dates come from `git log`. "Uncommitted" means the work exists in the working tree but has no commit yet.
Hours: Kai has not logged any yet.

| Step | What | Status | Started | Finished | Commits | Hours |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Planning, docs, Claude Code subagents | done | before 2026-12-16 (planning chat) | 2026-12-16 | `6228139` | not logged |
| 1 | Repo and database | done: hosted Neon, check passed, ticked | 2026-12-16 | 2026-12-17 | see `git log` | not logged |
| 2 | MCP server, three read-only tools | in progress: 2a (demo data) done and tested; 2b (real data) open | 2026-12-17 | - | night branch | not logged |
| 3 | One scout, raw tool calling | not started | - | - | - | - |
| 4 | Ops page | not started (`web/` scaffolded early, see 2026-12-16 and 2026-12-17 entries) | - | - | `a3a0d00` | - |
| 5 | Analyst + LangGraph | not started | - | - | - | - |
| 6-10 | Phase 2: real multi-agent | not started | - | - | - | - |
| 11-13 | Phase 3: replay, cafe view, demo | not started (cafe view planned, see 2026-12-16 entry) | - | - | - | - |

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

## Step 1. Repo and database (started 2026-12-16, commits `b0a2b78`, `d3748a2`; not ticked)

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

**Why not ticked.** No database has been created yet, so the two scripts have never run and the "done when" check
has not passed. Remaining: create the database (Neon for demo data, or local PostgreSQL; see D-012), set
`DATABASE_URL`, create `.venv`, install requirements, run both scripts.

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
