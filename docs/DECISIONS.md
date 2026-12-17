# Decision log

One entry per significant decision, numbered in order. Old entries are never rewritten: if a decision is reversed,
a new entry points back to the old one. Kept by the `documenter` subagent.

Format: date, context (why it came up), decision, alternatives considered, consequences.
Status is **made** unless marked **proposed** (waiting for Kai).

---

## Planning (recorded in the planning docs, committed 2026-12-16 in `6228139`)

### D-001 One cafe, agents as staff
- **Date:** planning, committed 2026-12-16
- **Context:** Several project ideas for the business (pop-up scout map, menu lab, price war room, inquiry-to-quote)
  each looked too small alone. Kai wanted something visual where you can see agents work.
- **Decision:** One project, Open Kitchen: a virtual cafe where each agent (manager, scouts, menu agent, analyst,
  pricer, forecaster, drafter, checker) is a staff member at a desk. Two views of the same log: a 3D cafe view and a
  plain ops view.
- **Alternatives:** separate small projects; an unrelated "wow" project (a prompt-to-playable game studio).
- **Consequences:** a partial version still looks complete (each new agent is a new desk), but scope is large, so the
  build order and "agents first" (D-006) matter. Source: `docs/PROJECT_BRIEF.md`.

### D-002 Stack
- **Date:** planning, committed 2026-12-16
- **Context:** Job postings ask for tool calling, MCP and an agent framework, which Kai had not used.
- **Decision:** Python, Pydantic and LangGraph for agents; raw tool calling first (step 3), LangGraph from step 5.
  The official MCP Python SDK for data tools. PostgreSQL. Next.js + TypeScript for the web; React Three Fiber with
  Blender models for the cafe view. Langfuse for tracing.
- **Alternatives:** starting with a framework from day one (rejected: Kai should first understand the bare loop of
  "model asks for a tool, code runs it, result goes back").
- **Consequences:** two languages (Python and TypeScript) share one database. Source: `PLAN.md`, `docs/ARCHITECTURE.md` section 5.

### D-003 Business data only through a read-only MCP server
- **Date:** planning, committed 2026-12-16
- **Context:** Agents need private sales and cost data, but must not be able to change it or leak it.
- **Decision:** All business data is reached through one MCP server with read-only tools (`sales_for_event`,
  `similar_past_events`, `calendar`; later `drink_costs`, `price_history`). In demo mode every tool returns made-up data
  of the same shape.
- **Alternatives:** agents query the business data directly.
- **Consequences:** one place to control and audit data access; demo mode is a switch, not a rewrite.
  Source: `docs/ARCHITECTURE.md` section 4.

### D-004 Append-only event log
- **Date:** planning; schema written 2026-12-16 (`b0a2b78`)
- **Context:** Both views, replays, the scoreboard and evals need one trustworthy record of what every agent did.
- **Decision:** Every agent action is one row in `events`, written through `cafe_agents.db.log_event`. Rows are never
  updated or deleted. `id` is the replay order. Cost and tokens are stored per event.
- **Alternatives:** per-agent log files; storing only final results.
- **Consequences:** any mission can be replayed fast with no model calls. Note: today append-only is a rule in a
  comment (`db/schema.sql:37`), not enforced by the database. Source: `docs/ARCHITECTURE.md` section 3.

### D-005 A person approves before anything is sent or spent
- **Date:** planning; `approvals` table written 2026-12-16 (`b0a2b78`)
- **Context:** Agents will draft applications and quotes and suggest prices for a real business.
- **Decision:** Tools are read-only unless a human approves. Anything that sends, spends or changes a price waits in
  the `approvals` table as `pending` until Kai approves or rejects it.
- **Alternatives:** let the agents send automatically once the checker passes.
- **Consequences:** slower, but nothing leaves without a person. In the cafe view this is the manager's counter.

### D-006 Agents first, visuals last
- **Date:** planning, committed 2026-12-16
- **Context:** The biggest criticism: a cute 3D cafe can look like a game hiding weak agents, and Blender hours are
  not spent on evals.
- **Decision:** Build each agent so its output is useful with the visuals switched off. The 3D cafe view is step 12
  of 13. If time runs short, drop step 12 first, never steps 9, 10 or 13.
- **Alternatives:** full 3D first.
- **Consequences:** the one test: with the cafe view off, is the scout's output good enough that Kai would act on it?

### D-007 Real numbers stay private; public output uses demo mode
- **Date:** planning, committed 2026-12-16
- **Context:** The business is real and its numbers are private.
- **Decision:** Real figures never go into code, tests, commits or public docs. Anything shown uses `DEMO_MODE=true`
  made-up data, and results are reported as percentages. The business's real name is never written in anything public.
- **Alternatives:** none considered acceptable.
- **Consequences:** a demo dataset is needed (step 13); a `privacy-check` subagent runs before every commit.

### D-008 No agent holds private data, untrusted web text and a way to send at once
- **Date:** planning, committed 2026-12-16
- **Context:** Web pages can contain hidden instructions (prompt injection).
- **Decision:** Scouts and the menu agent read the web but have no private data and cannot send. Analyst, pricer and
  forecaster have private data but only read structured findings, never raw web pages. Nothing sends without approval.
- **Alternatives:** one general agent with all tools.
- **Consequences:** web text is turned into fixed Pydantic fields before a private-data agent sees it.
  Source: `docs/ARCHITECTURE.md` section 1.

### D-009 The checker sees only outputs
- **Date:** planning, committed 2026-12-16
- **Context:** "Multi-agent" can be fake if agents never need each other or just agree with each other.
- **Decision:** A real dependency chain (scout, analyst, pricer, forecaster, drafter, checker, approval). The checker
  sees only the draft and findings, recomputes every number in code, and sends failures back (max two retries).
- **Alternatives:** self-review by the drafter.
- **Consequences:** step 9 "done when" includes catching a seeded wrong number.

### D-010 Record runs and replay them fast
- **Date:** planning, committed 2026-12-16
- **Context:** Slow agents make a dull video.
- **Decision:** Record every run in `events` and replay at up to 60x; run scouts in parallel; stream partial results
  (pins drop on a map as found); a live ticker while an agent is away.
- **Alternatives:** live demos.
- **Consequences:** demos never wait on a model and cost nothing.

---

## 2026-12-16 session (uncommitted)

### D-011 The private app runs only on Kai's PC
- **Date:** 2026-12-16
- **Context:** Where to host the app and who can open it. Source: `docs/PLATFORM.md` section 0.
- **Decision:** The private app runs on `localhost` on Kai's PC. Nothing private is hosted, so there is no login to build.
  Missions run only while the PC is on.
- **Alternatives:** Vercel + Neon + Vercel Authentication (rejected: real outputs in a cloud database, free plan
  terms do not fit business use); agents in the cloud on Fly.io, Railway or Render (rejected: costs money, data leaves the PC).
- **Consequences:** $0 a month for hosting. Revisit if Kai needs the app away from the PC.

### D-012 Local PostgreSQL for real data, Neon for demo data (to confirm before step 5)
- **Date:** 2026-12-16
- **Context:** Step 1 needs a database.
- **Decision:** Neon free tier is fine for demo data and getting started; real-data missions use local PostgreSQL.
  Switching is one setting, `DATABASE_URL`.
- **Alternatives:** one hosted database for everything.
- **Consequences:** Kai confirms before step 5.

### D-013 Public demo is a separate static project with no secrets
- **Date:** 2026-12-16
- **Context:** The portfolio needs a link someone can open.
- **Decision:** Later (steps 11-13), a separate free Vercel Hobby project serves recorded demo-mode missions as static
  JSON. It holds no database URL and no model key; replay runs in the browser.
- **Alternatives:** a live public demo (visitors could spend money or reach private data).
- **Consequences:** nothing private can leak from the demo.

### D-014 Blender makes parts, code places them
- **Date:** 2026-12-16
- **Context:** How to build the 3D room with the least Blender time. Source: `docs/CAFE_VIEW.md` sections 3 and 9.1.
- **Decision:** Free CC0 asset packs (public-domain licence) for furniture and characters. Blender exports only the
  room shell and single recoloured props. Every position lives in `web/app/cafe/layout.ts`, built from the list of
  agents that exist.
- **Alternatives:** model everything in Blender (30+ hours); one big room file with everything placed in Blender
  (every new agent means reopening Blender).
- **Consequences:** adding an agent adds a desk without opening Blender, and a reviewer can read every position in a diff.

### D-015 No empty desks (proposed, Kai to confirm)
- **Date:** 2026-12-16
- **Context:** `docs/CAFE_VIEW.md` open question 8: show desks for agents not built yet?
- **Decision (proposed):** only agents that are built get a station. Today that is none.
- **Alternatives:** show all ten stations from the start.
- **Consequences:** the room never shows a desk that is not backed by real code.

### D-016 No Blender build script for now
- **Date:** 2026-12-16
- **Decision:** Kai works in Blender by hand and learns the tool. Revisit a script (`blender --background --python`)
  if the same export is repeated by hand more than a few times.
- **Alternatives:** a Python (`bpy`) script that builds the room.
- **Consequences:** less code now; Blender work stays small because positions are in code (D-014).

### D-017 Never join meshes across objects
- **Date:** 2026-12-16
- **Decision:** Join only inside one prop (a plant and its pot). This reverses an earlier line in `docs/CAFE_VIEW.md`
  section 1 ("place, recolour, join").
- **Why:** joining deletes the names the code looks up and breaks instancing (one draw call for many copies).

### D-018 Lights and camera live in code
- **Date:** 2026-12-16
- **Decision:** Never export lights or cameras from Blender; set them in the React Three Fiber scene.
- **Why:** Blender light brightness does not match three.js. Code keeps one place to tune them.

### D-019 Laptops, not monitors
- **Date:** 2026-12-16
- **Decision:** 9 desks with laptops; the manager stands at the counter. Replaces "10 desks with monitors".
- **Why:** monitors hide the characters' faces from the fixed camera.

### D-020 Six-colour palette, shirts by team
- **Date:** 2026-12-16
- **Decision:** six flat materials named `pal_white`, `pal_oak`, `pal_sage`, `pal_moss`, `pal_charcoal`, `pal_clay`
  (clay is the only accent: pins, approval badge, pending glow). Shirts are coloured by team, not per role; people are
  told apart by name plate and hair.
- **Alternatives:** a colour per role (10 shirt colours would break the palette); keeping each pack's own textures.
- **Consequences:** mixed asset packs look like one room, files are smaller, and the calm "not a toy" look is set in one place.

### D-021 First Blender session: strict 4-hour timebox, after step 1
- **Date:** 2026-12-16
- **Context:** The brief says "add 3D once two agents work", which conflicts with starting Blender early.
- **Decision:** One 4-hour session is the only 3D work allowed before step 5, and only after step 1 is finished:
  install Blender, build the room shell and one desk set, export, check size, stop, and write down what was slow.
- **Alternatives:** build the whole room now (6-8 hours); wait for step 12 entirely.
- **Consequences:** answers "how hard is Blender for Kai" cheaply without breaking agents first (D-006).

### D-022 Web app scaffolded early with exact pinned versions
- **Date:** 2026-12-16
- **Context:** Kai wanted something to open on localhost.
- **Decision:** `web/` created with Next.js 16.5.2, React 19.3.1, three 0.187.0, React Three Fiber 9.8.2 and drei
  10.7.9, all pinned exactly (no `^`). `/cafe` shows an empty box room; the 3D code is browser-only and lazy-loaded.
- **Alternatives:** wait for step 4 to create `web/`; React Three Fiber v10 (still beta).
- **Consequences:** R3F 9 needs React below 19.4; check before upgrading React. Step 4 is not ticked by this.

### D-023 Two more helper subagents: agent-visualizer and documenter
- **Date:** 2026-12-16
- **Decision:** `agent-visualizer` keeps a live agent map (`docs/AGENT_MAP.md`). `documenter` keeps this log, the build
  journal, a private interview pack, and a Google Doc snapshot at milestones. `CLAUDE.md` says to run both after each step.
- **Why:** the project's value is that Kai can show how it was built and explain every part.
