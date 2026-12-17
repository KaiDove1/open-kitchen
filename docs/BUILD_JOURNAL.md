# Build journal

How Open Kitchen was built, one entry per step, newest last. Kept by the `documenter` subagent.
Decisions are numbered in `docs/DECISIONS.md` (D-001 and on). Live agent map: `docs/AGENT_MAP.md`.

## Progress timeline

Dates come from `git log`. "Uncommitted" means the work exists in the working tree but has no commit yet.
Hours: Kai has not logged any yet.

| Step | What | Status | Started | Finished | Commits | Hours |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Planning, docs, Claude Code subagents | done | before 2026-12-16 (planning chat) | 2026-12-16 | `6228139` | not logged |
| 1 | Repo and database | in progress: schema and code written, database not created, not ticked | 2026-12-16 | - | `b0a2b78`, `d3748a2` | not logged |
| 2 | MCP server, three read-only tools | not started | - | - | - | - |
| 3 | One scout, raw tool calling | not started | - | - | - | - |
| 4 | Ops page | not started (`web/` scaffolded early, see 2026-12-16 entry) | - | - | uncommitted | - |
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
