# Open Kitchen: plan

## What this is
A virtual cafe where AI agents do real jobs for a real business. Kai gives a mission
("Find pop-ups for March"), agents work on it and hand work to each other, and every step is written to an event log.
Two views draw from that log: a plain **ops view** (dashboard, scoreboard, approvals) and a **cafe view**
(a 3D room where each agent is a character you can send out and watch come back).

The business is a small drinks company Kai co-founded. It sells at farmers markets,
university and city events, and brand pop-ups. Kai is its only engineer.

## Why
A portfolio project for forward deployed, applied AI and AI engineer roles. It has to (1) make someone say "wow"
in 90 seconds, (2) show real multi-agent engineering with numbers, and (3) teach Kai tool calling, MCP and an
agent framework, which job postings ask for and Kai has not used yet. See `docs/PROJECT_BRIEF.md`.

## Architecture in one paragraph
Manager splits a mission into tasks. Scouts search in parallel and write leads. Analyst scores each lead against
similar past events. Pricer sets the event menu and prices, using competitor prices from the Menu agent.
Forecaster sizes cups, prep and staff. Drafter writes the application or quote. Checker sees only outputs and
verifies numbers and sources. A human approves before anything is sent. Business data is reached only through a
read-only MCP server. Details and diagrams: `docs/ARCHITECTURE.md`.

## Stack
- Agents: Python, Pydantic, LangGraph (raw tool calling first, framework from step 5)
- Data tools: official MCP Python SDK
- Database: PostgreSQL, schema in `db/schema.sql`, `events` is append-only
- Web: Next.js + TypeScript in `web/`; cafe view with React Three Fiber, room built in code (Blender models later, D-041)
- Tracing: Langfuse

## Build order (details in docs/BUILD_STEPS.md)
Phase 1: skeleton (about weeks 1 to 3)
- [x] Step 1: repo and database (hosted Neon; schema applied and `check_db.py` passed on 2026-12-17)
- [ ] Step 2: MCP server with three read-only business data tools (2a on demo data done 2026-12-17; 2b real data open)
- [x] Step 3: one scout with raw tool calling, logging every step (2026-12-17; check changed to a three-month window, D-032: 5 to 6 leads per run, $0.04 to $0.10 a run)
- [x] Step 4: ops page: mission list and live event feed (2026-12-17; `/ops`, dev-only, plus a hand-started worker,
  D-033; a real mission started from the page gave 5 leads for $0.04)
- [x] Step 5: analyst + move orchestration to LangGraph (two agents hand off) (2026-12-17; score in code, D-034;
  a real mission scored and ranked 7 leads, $0.04 in all)

Phase 2: real multi-agent (about weeks 4 to 5)
- [x] Step 6 (2026-12-17; manager in code, 3 parallel scouts, shared $1.00 mission budget, D-035; real runs $0.10-0.11): manager and parallel scouts
- [x] Step 7: menu agent and pricer
- [x] Step 8: forecaster and drafter (D-037 to confirm with Kai)
- [x] Step 9: checker, approvals, scoreboard
- [x] Step 10: eval set and results table

Phase 3: the wow (about weeks 6 to 8)
- [x] Step 11: replay with speed control and streaming pins on a map (2026-12-17; D-040 to confirm with Kai; replays at 20x from stored rows, $0, hand-made approximate outline)
- [x] Step 12: cafe view (3D room, characters with four states) (2026-12-17; D-041 to confirm with Kai; a toggle on the replay page, room in code, no Blender; $0)
- [ ] Step 13: demo mode data, video, write-up

## Rules
- Real business numbers are private. Public output uses demo mode and reports percentages, not dollars.
- Every agent action is logged. Tools are read-only unless a human approves. Hard spend cap at the model provider.
- Agents first, visuals last. If time runs short, drop step 12 (the 3D cafe view) first, never steps 9, 10 or 13.
