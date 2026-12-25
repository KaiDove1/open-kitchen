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
  Switching is one setting, `DATABASE_URL`. **Superseded by D-030 (2026-12-17): hosted Neon for real data too.**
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

### D-024 Pixel retro look chosen; the style picker deleted
- **Date:** 2026-12-17
- **Decided by:** Kai (choice); deletion proposed by `deleter`, approved by Kai.
- **Context:** The cafe view had ten art styles to compare on a `/styles` page.
- **Decision:** Pixel retro. The scene is drawn at a pixel ratio of 0.3 and stretched up, so it looks chunky. The
  `/styles` picker was removed after the choice (`docs/CAFE_VIEW.md` section 9).
- **Alternatives:** the other nine styles, including the earlier Japandi palette.
- **Consequences:** the Japandi palette is replaced; text must be drawn as normal page text, not inside the canvas.

### D-025 Blueprint effect: only the character turns blueprint
- **Date:** 2026-12-17
- **Decided by:** Kai (look); the lead built the prototypes.
- **Decision:** A busy agent turns blueprint, and the room never does. There is no area circle. The scan-line
  transition is Kai's favourite. A second, "realistic blueprint" look (a full-resolution overlay canvas) was built
  next to the pixel one on the prototype. Kai has not picked between them yet. The idea comes from the clean-lab feel
  of Portal, with no copied look.
- **Alternatives:** a circle of blueprint around the agent; turning the whole room blueprint.
- **Consequences:** open choice for Kai. Do not treat either blueprint look as final.

### D-026 Room rebuilt from a reference photo, drawn with instanced blocks
- **Date:** 2026-12-17
- **Decided by:** Kai (reference and concepts); `cafe-builder` built it.
- **Context:** Kai sent a picture of a real coffee shop. The first room cost about 510 draw calls against a budget of 150.
- **Decision:** `cafe-builder` rebuilt the room to match the picture (about 70 percent) and drew it with instanced
  blocks: draw calls fell from about 510 to about 90. It also built three concept rooms (open kitchen, clean lab,
  dollhouse) on a dev-only page. Kai still picks between them.
- **Alternatives:** keep one mesh per item and loosen the budget (rejected: the budget is a rule, see D-027).
- **Consequences:** open choice for Kai. The 90 figure is from the lead's report; rerun the draw-call test to confirm it.

### D-027 Test tooling: node --test and Playwright, draw calls as the automatic perf gate
- **Date:** 2026-12-17
- **Decided by:** `design-critic` recommended; Kai approved.
- **Decision:** unit tests use Node's built-in `node --test`. Browser tests use Playwright 1.66.0. Frames per second is
  a manual headed check on Kai's laptop, because a headless browser has no real graphics card. Draw calls
  (`renderer.info.render.calls`, under 150) are the automatic gate. Details in `docs/WEB.md` section 6.
- **Alternatives:** Jest or Vitest (more setup, not needed); an automatic fps gate (meaningless headless).
- **Consequences:** the draw-call test was red on purpose until the room was instanced; the budget was not loosened.

### D-028 Four more subagents, with a model each
- **Date:** 2026-12-17
- **Decided by:** Kai approved; `agent-director` assigns models.
- **Decision:** added `agent-director` (picks models and tools, records them in `docs/MODELS.md`), `cafe-builder`
  (builds the room), `deleter` (proposes cleanups, deletes nothing), `version-keeper` (checks pinned versions). Each
  subagent has its own model (opus, sonnet or haiku), set in its file and listed in `docs/MODELS.md`.
- **Alternatives:** one model for all (costlier, or weaker where judgment matters).
- **Consequences:** status in `docs/MODELS.md` is "set", not "measured". Cafe staff models stay "proposed" until Kai accepts option B.

### D-029 Git rules: no Claude co-author, and safety rules in settings
- **Date:** 2026-12-17
- **Decided by:** Kai.
- **Decision:** Claude is never a co-author in commits or PRs; `attribution` is off in `.claude/settings.json`. The
  first three commits were rewritten and force-pushed, with Kai's approval. Git safety rules in the same file:
  `git push` asks first; force-push, rebase, hard reset, filter-branch, `--no-verify` and `vercel` are denied.
- **Alternatives:** leave the attribution line; allow the commands and rely on care.
- **Consequences:** history rewrite was a one-off. Commit hashes before 2026-12-17 changed in the rewrite, so
  check `git log` for current ones. Tonight's work is on local branch `overnight-2026-12-17`, nothing pushed.
  Limits (reviewer, 2026-12-17): the deny rules match by prefix, so a flag placed later (`git push origin main
  --force`, `git commit -m x --no-verify`) is not caught; the `git push` ask rule still catches every push, and the
  local hook still runs. A future approved rewrite needs Kai to lift the rebase/reset deny first. The `vercel` deny
  also blocks harmless commands like `vercel env pull`; Kai runs those himself or narrows the rule.

### D-030 Hosted Neon database; $100 monthly model budget
- **Date:** 2026-12-17
- **Decided by:** Kai.
- **Decision:** the database is hosted Neon, created through Vercel on the Launch plan, not local. The monthly budget
  for model calls is $100; the real cap is set in the Anthropic Console by Kai (`docs/MODELS.md`). Connection
  secrets stay in `.env`, never in docs or commits. The Neon project name is still to be chosen.
- **Alternatives:** local Postgres or SQLite (rejected earlier in favour of hosted, open question 1); the free tier
  (Kai chose Launch).
- **Consequences:** the Launch plan is usage-priced, so it can add a cost beyond the $100 model budget. Measure it.
  Step 1 is still not ticked until the database exists and the check passes. (Update: Neon project `open-kitchen`
  created, schema applied, check passed, step 1 ticked on 2026-12-17.)

### D-031 Step 2 split: demo now, real data later; sales looked up by date + city
- **Date:** 2026-12-17 (night run, design-critic option B).
- **Decided by:** main assistant on design-critic's recommendation; Kai to confirm.
- **Decision:** build step 2 as 2a (three read-only MCP tools on fabricated demo data) and leave 2b (real data) open
  until Kai says where the data lives. `sales_for_event` looks up by date + city, with `event_id` optional, because a
  register export usually knows only time and place. Demo files come from a seeded generator with made-up event and
  drink names, which proves no real figure is in the repo. MCP Python SDK 2.x (`MCPServer`), bounded version ranges.
  The tools never write and never log events; the calling agent logs `tool_call` and `tool_result` (step 3). Calls
  made by hand through Claude Code's `/mcp` are not logged; acceptable for development.
- **Alternatives:** `event_id` as the main key (may not exist in real data); plain functions with no interface
  (real data would touch every call site); exact pins (rejected) or open `>=` ranges (would pull in a breaking 3.x).
- **Consequences:** if real sales do carry event ids, `event_id` becomes the fast path with no contract change.
  Trade-off kept: `sales_for_event` takes three optional inputs rather than a union, so a call with neither id nor
  day + city fails at call time (as a tool error), not in the schema. If both are given, `event_id` wins and the day
  and city must agree with it. Two events on the same day and city is an error asking for `event_id`. Input limits:
  month 1-12, limit 1-20, attendance 0 or more, calendar at most 366 days per call.

### D-032 Scout: a hand-written loop with server-side search, a $10 guard, and checked sources
- **Date:** 2026-12-17 (night run; design-critic review first).
- **Decided by:** Kai (real model calls allowed, $10 overall limit, Haiku for scouts, web search OK); details by the
  main assistant on design-critic's recommendations.
- **Decision:** the scout is a plain loop over the Messages API (`agents/cafe_agents/scout.py`), on Haiku 5.5, with
  Anthropic's server-side web search and page fetch (basic versions) and one client tool, `save_lead`. Every call is
  priced in `llm.py` and checked against a per-task limit and an overall $10 limit (sum of `events.cost_usd` since
  2026-12-17) using the call's worst case. `save_lead` rejects a lead whose source url did not come from this task's
  own results, whose quote is not on a fetched page (words compared, punctuation ignored), whose date is past, or
  that is a duplicate. Database connections autocommit, so a crash keeps the trail and the spend record.
- **What the real runs changed:** (1) the tool list must stay identical for the whole task, because the model's
  thinking is bound to it (the API rejected a changing `max_uses`); caps are now a note to the model, then a hard
  stop. (2) Search results are re-sent every turn and pushed one run past 100K tokens, where Haiku costs 5x
  ($0.32 for that run); prompt caching brought a turn from about $0.12 to $0.03. (3) Haiku ends early, so the loop
  sends it back at most twice while it has fewer than 5 leads. (4) Exact-text quote matching failed on curly quotes.
- **Alternatives:** our own page fetcher (more code, SSRF care; later if server fetch disappoints); the SDK tool
  runner (hides the loop Kai must explain); the newer search with code-execution filtering (harder to explain).
- **Review fixes (reviewer, same night):** spend is recorded right after each call, before anything else can fail;
  the SDK makes no hidden retries (`max_retries=0`); any crash still ends the trail with `error` and
  `task_finished`; the 100K price step counts cached tokens; web text fields have length limits, links must be
  http(s), and an `application_url` that never appeared in results is dropped. The cap note to the model is a text
  block after the tool results, not a separate message.
- **Check changed:** the step 3 "done when" asked for 5 leads for "Charlottesville, March". That gave 2, because few
  March 2027 events are announced in December. The check now uses a three-month window; the literal check did
  not pass, and this entry says so.
- **Consequences:** a scout run costs about $0.04 to $0.10. Leads saved straight from search results carry
  `quotes_checked_on_page: false` in `findings.data`; the checker (step 9) should treat them as weaker. Every text
  field in a finding came from the web: later agents must treat it as untrusted data, never as instructions.
  The overall guard reads past spend once per run, so two runs at once could both pass it; fine for one scout,
  revisit for parallel scouts (step 6). Deleting a mission deletes its events and so its spend record.

### D-033 Ops page: the website queues missions, a hand-started Python worker runs them
- **Date:** 2026-12-17 (night run; design-critic review first). To confirm with Kai.
- **Decided by:** main assistant on design-critic's recommendation, while Kai was asleep; easy to change.
- **Decision:** `/ops` and `/ops/[id]` are dev-only pages (404 in production) because they show real missions.
  The form inserts a `queued` mission row. `python -m cafe_agents.worker` (started by Kai; `--fake` plays back a
  made-up run for $0) claims one queued mission at a time with `FOR UPDATE SKIP LOCKED` and runs the scout. The
  page polls every 2 seconds for events after the last id it has.
- **Why:** the website never holds the model API key and never starts Python; the worker never claims a mission
  while another is running (also one started with `run_scout` from the command line), so the spend guard sees
  earlier runs; polling is ten lines and works through Neon's pooler.
- **Guards:** a real run needs a "spends up to $0.50" tick and is refused when less than $0.50 of the $10 is left;
  one mission at a time (busy check and insert under an advisory lock); API routes accept only localhost Host and
  Origin and JSON bodies, so another site open in the browser cannot start a run; queued missions older than 10
  minutes are cancelled, not run; on every pass the worker marks failed a mission "running" with no event for 15
  minutes; any error or Ctrl+C during a run marks that mission failed; a demo mission always runs on the fake model and a `--fake` worker refuses real missions.
- **Alternatives:** Next.js spawning Python (the web process would need the key; runs die with the dev server); a
  small Python HTTP server (a second server to secure); SSE or LISTEN/NOTIFY (no gain for one local user; NOTIFY
  needs Neon's direct connection).
- **Consequences:** Kai must start the worker before a mission runs; the page says so while a mission is queued.

### D-034 Analyst: the score is computed in code, the model only writes reasons; LangGraph runs scout -> analyst
- **Date:** 2026-12-17 (night run; design-critic and agent-director agreed). To confirm with Kai.
- **Decided by:** main assistant on both subagents' recommendation, while Kai was asleep; easy to change.
- **Decision:** for each lead the analyst asks the business data MCP server (in-process MCP client, same server
  code as `python -m cafe_agents.mcp_server`) for similar past events and whether that day is booked. Plain
  Python turns the answers into a 0-100 score with one reason per point: start 40; up to +30 from the profit bands
  of the 3 most similar past events; +10 if the business has sold in that city; +15 for a student crowd; -25 if
  the day is booked; -20 if the application deadline passed; -10 date unknown; -5 each for unknown fee and
  attendance. Haiku 5.5, with no tools and thinking off, adds up to 2 reasons and 2 risks; lines with a link or
  a number not in its input are dropped; if the call fails or the budget says no, the code's reasons stand.
  LangGraph (`agents/cafe_agents/graph.py`) runs scout then analyst, with a `handoff` event between them and no
  checkpointer (`events` is already the record). Each agent gets its own per-task budget, so a mission can spend
  up to $0.50 per agent ($1.00 for scout + analyst), always inside the $10 overall limit.
- **Review fixes (same night):** "sold in that city" compares whole city names ("Washington" = "Washington DC",
  "Charlotte" is not "Charlottesville") over the same 3 events used for the band; a model reply that is not a JSON
  object keeps the code's reasons instead of stopping the run; lead text is escaped so it cannot close the data tag;
  model lines may contain only words and plain punctuation (no links, domains, emails, paths). If the analyst
  scores fewer leads than it was given, its task is marked failed and the `mission_finished` event says how many
  were scored; the mission itself stays done, because the leads are still useful.
- **Why:** the same lead always gets the same score; it can be tested at $0; web text and the model cannot move
  it; Kai can explain every point. LangGraph was already chosen for this step (D-002).
- **Alternatives:** the model picks tools and the score (more "agent-like", but a different answer each run and
  can invent numbers); code only (no model at all; stiff wording).
- **Consequences:** the weights are a first guess on demo data (about 30 made-up past events); the evals (step
  10) should test them against real history. Also fixed: `llm.PRICES` now lists Sonnet and Opus, because an
  unknown model was priced at Haiku's rate (20-40x too low).

### D-035 Manager in code, 3 parallel scouts, one shared $1.00 mission budget
- **Date:** 2026-12-17 (night run; design-critic and agent-director agreed). To confirm with Kai.
- **Decided by:** main assistant on both subagents' recommendation, while Kai was asleep; easy to change.
- **Decision:**
  - **Split (plain code, `agents/cafe_agents/manager.py`):** look for region keywords in the request (whole words).
    No region named: one scout per region (Charlottesville, Richmond, DC and Northern Virginia). One region named:
    3 scouts there, each looking for a different kind of event (markets, university, festivals and city events).
    The rest of the request (the dates) goes to every scout, so "Charlottesville, March" never makes "March" a
    region. At most 3 scouts. A scout refuses leads outside its region.
  - **Parallel (LangGraph `Send`):** the manager node sends one `Send("scout", ...)` per assignment; LangGraph runs
    them in one step on threads, `max_concurrency=3`. Their results are joined by a list reducer; a merge node runs
    once all are back, then the analyst. Each scout: Haiku, 6 searches (was 12), aims for 3 leads (was 5).
  - **Merge:** same event = same city (whole name), same venue when both leads give one, same start date, and
    names equal after cleaning (no "the", "annual", years, or notes in brackets) or at least 85% alike; with no
    date on either, only an exact cleaned name counts. A shared link alone never merges (one calendar page lists
    many events). Nothing is deleted or updated: every scout's leads stay in `findings`, and the merge is one
    `handoff` event (kept ids, and each duplicate with the lead it matched and the rule). The first lead found is
    kept as it is (the duplicate's extra sources are not copied over).
  - **Review fixes (same night):** the first rule ignored city and venue, so two generic "Farmers Market" leads in
    different towns of one region could merge and vanish from the page; a failed model call left its money held
    for the rest of the mission (agents now `release()` when they finish); a scout that found nothing was marked
    failed and one that crashed after a lead was marked done (now: failed only if its run ended on an error).
    Re-running the final rule on both real missions' stored leads gives the same merges as the live runs.
  - **Money:** one `MissionBudget` per mission, $1.00 (MISSION_LIMIT_USD), shared under a lock: before a call an
    agent reserves its worst case, after the call it pays the real cost. Scouts get $0.25 each, the analyst what is
    left. The $10 overall limit still applies. The ops page label and its "not enough left" check use the same $1.00.
  - **Rate limits:** an HTTP 429 (not billed) is retried after 2 s, then 5 s; nothing else is retried.
- **Why:** splitting by region is fixed logic, so code is free, the same every time and testable; the per-agent
  $0.50 caps of D-034 would have let a 3-scout mission spend up to $2.00 while each scout read the same "money left".
  A Postgres advisory lock was rejected: the scouts share one connection (one session), so it would not exclude them.
- **Alternatives:** a model splits the mission (costs money, can invent regions); a thread pool inside one node
  (simpler, but hides the parallel scouts from the graph); scouts one after another (fails the done-when).
- **Consequences:** a `run_scout` CLI run started during a worker mission is not seen by the mission budget (the
  Console limit is the backstop). The merge weights (85%) are a first guess; the evals (step 10) should check them.

### D-036 Menu agent keeps only checked prices; the pricer is plain code and every price cites its evidence
- **Date:** 2026-12-17 (night run; design-critic and agent-director agreed). To confirm with Kai.
- **Decided by:** main assistant on both subagents' recommendation, while Kai was asleep; easy to change.
- **Decision:**
  - **Where it runs:** inside the event mission, after the analyst: one menu agent for the top-scored lead's city,
    then the pricer. One menu-wide plan for that lead (no per-event markup: there is no evidence for one yet).
  - **Menu agent (Haiku 5.5, `agents/cafe_agents/menu.py`):** the scout's loop with a `save_menu_item` tool. A
    price is kept only from a page it opened with web_fetch, with the quote found on that page and the price inside
    the quote, $1-15. Delivery and review sites are blocked in the web tools and again at save. The drink is mapped
    to the business's fixed drink list, and code re-files a mismatch ("Chai Latte" saved as latte) as `other`,
    which is never priced. 4 searches, 4 page reads, $0.25 of the $1.00 mission budget (first set at $0.15; the
    first real run stopped early on it, see Consequences).
  - **robots.txt (`robots.py`):** the fetch runs on Anthropic's side, so we cannot stop the visit; we decide what
    we keep. Data from a host whose robots.txt disallows the page for `Claude-User` or `*` is not kept. No
    robots.txt (404) = allowed; any other error = not kept. Read once per host per run, 5 s, 64 KB, no redirect to
    another host. Policy for site terms (cannot be checked in code): only a cafe's own site, only the facts (drink,
    size, price, link, a short quote).
  - **Pricer (plain code, no model; `pricer.py`):** for each drink start from today's price (MCP `price_history`,
    which cites the past events it was charged at). Competitor range = 25th-75th percentile of regular-size items
    (10-16 oz or no size; not "large") when there are at least 3 items from 2 cafes. Inside the range: keep. Outside:
    nearest edge. Never below the price floor (MCP `drink_costs`, the lowest price that meets the target margin);
    if the floor is above the range, propose it and flag "above market". Round to $0.25. A `PricedItem` cannot be
    built without a citation (past event ids or menu-item finding ids).
  - **Costs stay private:** `drink_costs` returns only the floor, never the cost per cup; the plan stores
    `above_cost_floor`, not a cost. Demo prices, costs and margin in `agents/demo_data/prices.json` are invented
    and fixed (not drawn from the random seed, so the other demo files did not change).
- **Why:** the same evidence always gives the same price; it is tested at $0; web text cannot move a price; every
  number can be traced to a past event or a saved quote; Kai can explain each step.
- **Alternatives:** a separate "price check" mission (cheaper over time, but needs a schema change and a second
  flow); Sonnet as the pricer (MODELS.md had it; costs money and can invent numbers); saving prices from search
  results (cannot be checked, and a number must be checkable).
- **Consequences:** many cafe menus are images or built with JavaScript, so expect few usable prices; "too little
  evidence, keep today's price" is a normal answer. When the floor sets the price, the plan shows the floor (not
  the cost). First real run (Charlottesville, $0.155 for the whole mission): the menu agent read 6 pages and kept 4
  prices from 2 cafes, then stopped on its $0.15 share (worst-case check at the over-100K-token rate) after
  spending $0.043; no drink reached 3 prices from 2 cafes, so the plan kept today's prices (each citing past
  events) and raised one drink to its floor. Share raised to $0.25.
- **Review fixes (same night):**
  - A cut-off quote ("$4.2") was found inside "$4.25" because quotes matched as plain substrings. They now match
    whole words only.
  - Any number in a quote counted as the price ("12 oz" passed as $12). Now only "$N" or "N.NN" counts, and the
    quote must also name the drink.
  - "2 cafes" counted the model's typed cafe names. A cafe is now a website (host), and each cafe counts once
    (its median price).
  - A pricer error would have marked the whole mission failed. The menu and pricer nodes now log the error and
    keep the leads and scores.
  - Also fixed:
    - the blocked-site check now reads the real host name, so a port, a user name or a trailing dot can't slip
      past it;
    - drink checks match whole words only ("tea" is not in "steamer");
    - a "large" written only in the menu name is not treated as regular size;
    - prices are rounded before the floor check;
    - robots.txt is read by our own small matcher, since Python's parser ignores `*` and `$`, so a wildcard rule
      would have let data through;
    - a redirect to "www." is followed;
    - the lead's city is cleaned before it goes into the menu agent's prompt, and the lead's name is not passed.
- **To confirm with Kai:** which cafes count as competitors, the robots policy, "regular size", the demo margin.

### D-037 Forecaster is plain code; the drafter fills a template from a whitelist and the model writes one paragraph
- **Date:** 2026-12-17 (night run; design-critic recommended, agent-director recorded it in MODELS.md). To confirm
  with Kai.
- **Decided by:** main assistant on the subagents' recommendation, while Kai was asleep; easy to change.
- **Decision:**
  - **Where it runs:** after the pricer, for the same top lead: forecaster, then drafter. Nothing is sent: the draft
    is a finding. The checker and approvals come in step 9.
  - **Forecaster (plain code, no model; `agents/cafe_agents/forecaster.py`):** asks MCP `sales_for_event` for the
    analyst's (up to 3) most similar past events. Cups per drink = their median. No scaling by attendance: cups are
    limited by how fast staff make drinks, and demo cups do not depend on attendance. Peak hour = median of each
    event's busiest hour. Staff = ceil(peak / 30), at least 2. Prep = cups + 15%. All three numbers are demo
    assumptions. Baseline: "same event last time" only when a past event (among the 20 most similar) has the same
    city and the same cleaned name (the manager's cleaner), most recent wins; otherwise a baseline clearly labelled
    "nearest past event". Multi-day events are flagged, not multiplied.
  - **Drafter (`drafter.py`):** code builds `DraftInput`, a whitelist: lead name, event type, city, venue, date, and
    per drink only its proposed price. Price reasons, flags, today's prices, cups, floors and costs have no field,
    so they cannot reach the text (D-008: this agent reads web text and its output will leave the business, so it
    holds no private data). A template writes the whole letter. Haiku 5.5 writes one "why we fit" paragraph from the
    event type, city and month only (never the lead's free text); code drops it if it has a digit, a link, a domain,
    an `@`, or is not 20-300 characters, and uses a template paragraph instead. Code lists every number in the text
    and the field it came from (`numbers_used`) and stores the input finding ids, so the step 9 checker can
    recompute each one. $0.05 share of the mission budget.
  - **Kind:** `application` only. Quote mode and a "fake inbox" of made-up inquiries wait for Kai: a real inquiry
    inbox is customer email, which agents never read.
- **Why:** every number in the draft is checkable by construction; private numbers cannot leak because they are
  never given to the drafter; the forecast is the same for the same data and costs $0; Kai can explain each step.
- **Alternatives:** the model writes the whole letter and code checks its numbers afterwards (more natural, but
  numbers like dates are hard to map and the model sees more web text); template only ($0, but stiff, and one less
  real agent); Sonnet as in the old MODELS.md (20x the price for one paragraph); scaling the forecast by attendance
  (multiplies noise by up to 20x on demo data).
- **Consequences:** drafts read a little stiff; the forecast on demo data is noise and must not be called accurate.
  First real run (Charlottesville, $0.164 for the whole mission; the drafter's call cost under $0.0001): forecast
  from 3 past events, no same-name event, so the nearest-past-event baseline; the draft had 8 numbers, all from
  listed fields. The model's paragraph was dropped by the plain-words check that time (most likely quote marks
  around it, now taken off) and the template paragraph was used; three drafter-only calls afterwards all kept it.
- **Review fixes (same night):**
  - The lead's name, venue and city (web text) went into the letter with only control characters removed. They
    now pass the same kind of gate as the paragraph (no link, domain, `@`, control or direction-changing
    characters, nothing outside plain words); a slot that fails is left out ("your event", no venue, no city).
  - Number words and offers ("half", "ten percent", "free", "guaranteed"), `$` and `%` are now dropped from the
    paragraph, so no figure or promise slips into a letter as words.
  - A city with no letters used to fall back to a default city; now the letter leaves the city out.
  - A draft with no prices or no forecast is marked `missing` and its finding says "Incomplete".
  - A lead name that cleans to nothing ("The 2027 Annual") can no longer match a past event.
  - Tests for the failure paths (forecaster error, pricer error) were added.
- **To confirm with Kai:** staff count kept out of the text (proposed); style (template + one paragraph); Haiku;
  quote mode deferred; 30 drinks per staff-hour, at least 2 staff; +15% prep; for step 9, no automated send for
  applications (Kai pastes the approved text into the organiser's form).

## D-038 Step 9: an independent checker, retries for the paragraph only, approval after the graph (2026-12-17)
- **Context:** step 9 puts a check between the draft and Kai, and adds the approvals page and a scoreboard.
  design-critic found four traps in the first plan: a checker that reuses the drafter's code or memory checks
  nothing; retries cannot fix a wrong number (it comes from fixed data); the mission graph ends before anyone
  approves; and a `change_price` approval would have no button behind it, because nothing can change a price.
- **Decision:**
  - **Checker = code + one Haiku claim check** (`agents/cafe_agents/checker.py`). Code loads the draft, lead,
    price plan and forecast from the database by the ids in `draft.inputs` (never from the graph's state), checks
    each belongs to the mission and is the right kind, and recomputes with its own parser: every price line, the
    date, every number in the text, `numbers_used`, sources and citations, private words and forecast numbers,
    the template's parts. Then one Haiku call (no tools, thinking off) lists claims in the model-written paragraph
    that the fixed profile does not support. The model can only fail a draft; if it errors or the budget says no,
    the draft needs a person. $0.02 share of the mission budget.
  - **Retries:** only paragraph problems (plain words, invented claims) go back to the drafter, with the checker's
    fixed problem sentences. At most 3 drafts; the third uses the template paragraph, so the loop always ends.
    Number, source, private and structure problems go straight to a person.
  - **Approval after the graph:** a passed draft gets one `send_application` approval row (draft id, check id,
    lead id, price plan id and a sha256 of the text) and the mission waits in `waiting_approval`. Approve sets it
    `done`, reject sets it `cancelled`. A failed check writes no approval row and has no override. Approving sends
    nothing: Kai copies the approved text into the organiser's form himself.
  - **No `change_price` approvals** until something can change a price.
  - **Web:** `POST /api/ops/approvals/[id]` through the existing owner guard, one transaction (conditional update
    `WHERE status = 'pending'`, 409 if already decided; mission status; an `approval_decided` event by 'owner').
  - **Scoreboard:** real (non-demo) missions only, counts shown with their totals ("3 of 5"), never a bare rate.
  - **Seeded wrong number:** a $0 demo mission whose request says "seed wrong number" raises one price in the
    draft, to show the catch. Only the fake model client can do it (`run_scout.tamper_for`, tested).
- **Why:** the check is independent by construction (own data path, own parser), so a drafter bug cannot hide
  itself; retries are spent only where they can help; approval fits the real flow (the mission is finished work
  waiting for a person).
- **Alternatives:** Opus as the checker (about 40x the cost per check; the upgrade path if the step 10 eval shows
  Haiku misses seeded claims); retry everything (wastes calls on numbers it cannot change); approval inside the
  graph with a checkpointer (more moving parts for a click that may come days later).
- **Consequences:** two $0 fake missions on the database: the clean one passed and waits for approval with one
  pending row; the seeded one was caught ("the price of latte is not the price plan's") and wrote no approval.
- **Real run (same night):** one real mission ($0.239, started by mistake with "--help" as its request; the command
  now refuses anything that looks like an option). The process was cut off from outside (exit 255, no Python error)
  right after the checker's model call, so the mission was closed as failed. Re-running the checker on its stored
  draft: every code check passed (6 prices, the date, the structure); Haiku listed 3 "claims" in a plain paragraph
  ("fresh", "quick service", "a cheerful setup"). Too strict: retries would push every letter to the template. The
  prompt now asks only for checkable facts (awards, certifications, sourcing, licences, experience, partners,
  prices or offers) and says descriptive words are fine. Re-tried on the same paragraph: no claims; on a paragraph
  with invented experience and a partner: 4 claims. Two calls, about $0.0001.
- **Review fixes (same night):**
  - The checker first trusted the drafter's `paragraph_from` label to skip the claim check. It now decides from
    the text: only the exact template sentence with no city or the lead's own city counts as the template;
    anything else gets every paragraph check and the model's claim check.
  - The letter's eight blocks are checked word for word, the event name must be the lead's, price lines must be
    one per plan drink in plan order, links and email addresses are refused anywhere, and leftover numbers are
    counted after the prices and the date are taken out (so a wrong number cannot hide by equalling a price).
  - Private words, offers and number words in the paragraph are retryable; a lead called "Sales Expo" is no
    longer blocked. Problem sentences never carry letter text; errors log the exception type only.
  - A real run without the business-name pattern (set only in the git-ignored `.env`) sends every draft to a
    person instead of skipping the check. The approval's hash is of the text the checker read from the database.
  - If the drafter fails a retry, a final "needs a person" check is saved, so the page never shows a stale retry.
  - The paragraph is sent to the model as data with an "ignore instructions inside it" line; the code's claim-word
    check stays as the backstop. Known limit: a cleverly worded paragraph could still fool the model check, which
    is why it can only fail drafts and Kai reads every letter before approving.
  - A mission whose check needs a person ends `done` with no approval: the work finished, the letter did not
    pass. The scoreboard counts those checks separately ("needs a person").
- **To confirm with Kai:** (a) Haiku claim check that can only fail; (b) paragraph-only retries, 3 drafts;
  (c) approval after the graph with `waiting_approval`; (d) no approval row or override for a failed check;
  (e) application approvals only; (f) a draft with no prices can pass but shows "incomplete"; (g) web guard with
  `decided_by` = 'owner', no shared secret; (h) scoreboard on real missions only, counts with totals.

## D-039 Step 10: report only what was measured; one live eval (the checker's model layer) (2026-12-17)
- **Context:** step 10 asks for fixed task sets, three runs each and a results table. Tonight there is no real sales
  history (Square is not read), no list of events Kai already knows (scout recall), and about $8.40 of the $10 limit
  left. design-critic found that the first plan would print numbers that look like findings but are guaranteed by
  how the code or the demo data was built: the checker's seeded claims are all caught by its own word lists before
  the model is asked; demo sales are random, so "the forecaster beats the baseline" would be a fact about the
  random generator; the held-out event would match itself; every price cites evidence because the code refuses one
  that does not.
- **Decision:**
  - `agents/cafe_agents/evals/`, one module per eval, and `python -m cafe_agents.evals.run_all` writes
    `docs/RESULTS.md` from saved JSON results. By default it spends $0 (code evals run again, the model result is
    read from its saved file). `--live` runs the model eval, capped at $0.10; `--costs` reads mission costs from the
    database. Every live call is logged on its own demo "Eval:" mission, so the $10 counter sees it.
  - **Checker, two layers.** (a) Code: letters built with the real renderer, clean and with seeded errors (wrong
    price, missing or reordered price line, wrong date, extra number, link, email, a made-up business name, a price
    without evidence, a lead without a source, private and offer words, broken structure). Deterministic: one run,
    "N of N". (b) Model: paragraphs that pass every code check, so Haiku is the only judge. Clean ones written by
    the real drafter (Haiku, its own prompt); claim ones written by Sonnet (a different model) and by hand, worded
    to avoid the code's word lists. Three runs each; caught, false alarms, all-three-runs counts. The task file is
    frozen and its sha256 recorded before the first run.
  - **Forecaster and analyst: pipeline checks, not accuracy.** Leave-one-out on demo data where each held-out event
    sees only events strictly before it (and never itself). Results say "harness verified on random demo data;
    accuracy waits on real history". Near-chance numbers are the expected result and show there is no leak.
  - **Pricer:** stated as a rule the code enforces (a price without evidence cannot be built), not a percentage.
  - **Cost per mission:** model spend per real mission from the `events` table, as counts and a median. This is
    API spend, not business money.
  - **Scout and whole mission:** task files and code are not run; marked "waiting on Kai's known-events list".
  - Counts with totals everywhere ("12 of 15"); one overall rate gets a 95% interval; no per-kind percentages.
- **Why:** every number in the table means what it says, and the checker's model layer is the evidence D-038 asked
  for (Haiku vs Opus). Re-rendering the table never spends money.
- **Alternatives:** the first plan (fills every row, but three rows measure the code or the random data); checker
  only (cheapest, but leaves the backtest harness unbuilt for when real data arrives); add an Opus run now (about
  +$0.35; only worth it if Haiku misses claims).
- **What happened:** the first builder run crashed (Sonnet 5.5 refuses `thinking: disabled`; it takes
  `between_tools`), losing 22 drafter paragraphs (under a tenth of a cent); fixed, and the builder now closes its
  mission on failure. The labelled set: 11 clean drafter paragraphs, 21 claims (14 Sonnet, 6 by hand, 1 by the
  drafter itself: "cold-pressed", an invented process). Haiku, 3 runs: claims caught 62 of 63 runs, false alarms
  6 of 33, errors 5 of 96 ($0.007). Reading the raw replies: Haiku lists facts about the event (city, month,
  weather) as claims, and long replies are cut at 200 tokens, so the JSON breaks and a person must read the letter.
  The prompt was NOT tuned on these paragraphs (that would fit the test). Instead Opus ran once on the same frozen
  set: 21 of 21, 0 false alarms, 0 errors ($0.11, about $0.0034 per check). `Checker` gained a `model=` setting
  (Haiku stays the default) so the eval can compare models.
- **Review fixes (reviewer, privacy-check):** RESULTS.md no longer calls the analyst's 117 of 176 "near half"; it
  says a "catch" only means the model flagged something; it names Claude as the labeller (Kai has not reviewed the
  labels) and says the two models ran with different settings. The eval mission now closes on a crash, stops when
  its cap is reached, and never overwrites an earlier live result (`checker_model.run1.json` is the first run).
  The task hash now covers the tasks only (the file's note was corrected after the first runs; tasks unchanged).
  The eval menu uses odd made-up prices. Haiku was run again on the final code: claims caught in 61 of 63 runs,
  false alarms in 7 of 33, errors in 5 of 96 (about $0.007) - the same picture as the first run.
- **Model decision (agent-director, docs/MODELS.md):** recommends Opus 5.5 for the claim check (effort low,
  max_tokens 2000) and a checker share of $0.06 per mission (from $0.02). Measured once on a small set, so it needs
  two more Opus runs and a fresh held-out set. **Not switched: waits on Kai** (MODELS.md "Waiting on Kai" item 8).
- **To confirm with Kai:** shipping step 10 with one measured result and "pipeline verified" rows; publishing model
  spend per mission; the known-events list for the scout eval; the Haiku-to-Opus switch above.

## D-040 Step 11: replay in the browser from stored rows, an outline map, no payloads (2026-12-17)
- **Context:** step 11 replays a finished mission from `events` at up to 20x with no model calls, and drops a pin
  on a map as each lead is found. Step 12 (cafe view) and step 13 (public demo from static JSON, D-013) reuse the
  same replay. design-critic reviewed the draft.
- **Decision:**
  - One read-only route `GET /api/ops/missions/[id]/replay` returns a `ReplayBundle`: mission info, events WITHOUT
    payloads (id, agent, type, summary, created_at, task_id), and pins `{findingId, title, city, region, atEventId,
    mergedAwayAtEventId}`. The payload rule of docs/WEB.md holds: finding payloads carry past-sales comparisons and
    prices, so the server reads only `city` and `region` from a lead and, under the same merge exception WEB.md
    already allows, only the duplicate ids from the merge event's payload.
  - The replay clock, the city table and `ReplayBundle` live in a shared `web/lib/replay/` (pure TypeScript, no React,
    no fetching), so step 12 and the static public demo use the same code. Page: `/ops/[id]/replay` (dev only, like
    all of `/ops`).
  - Timeline in `id` order with a running maximum of `created_at` (timestamps from separate connections can go
    backwards). Quiet stretches longer than 10 s of mission time are compressed to 10 s, and the screen says how
    much waiting was skipped; speed (1x, 5x, 20x, 60x) is a plain multiplier on that timeline, and the real mission
    length is shown too.
  - A pin appears at the first event (in `id` order) at or after its finding's `created_at`.
  - Map: a committed, hand-simplified outline of Virginia and DC, labelled approximate on screen (a Natural Earth
    public-domain outline can replace it later), with a fixed city table; a city not in the
    table goes to its region's centre as a hollow "approximate" pin; only a lead with no region goes to a "not on the
    map" list. Pins are city level and the map says so. No tile server, no geocoder, no new package.
  - Duplicates: every lead pin drops when found; pins merged away as duplicates fade at the merge event.
- **Why:** $0 by construction (replay reads only stored rows), nothing about a lead's location leaves the app, the
  map is no more precise than the data (scouts never record coordinates), and the clock is built once for steps
  11-13.
- **Alternatives:** Leaflet with OpenStreetMap tiles (looks real, but needs the network, OSM can block "heavy use",
  and street zoom suggests precision the data lacks); pre-rendered tiles (too much pipeline); a list with no map
  (misses the demo's pins).
- **Crew plan (web-architect):** `web/lib/replay/` belongs to web-data (pure TS like `rows.ts`; it runs before both
  readers, web-ui in step 11 and cafe-3d in step 12). The running maximum of timestamps is applied in the clock, so
  the static demo JSON goes through the same tested rule; a pin's `atEventId` is computed in SQL, because Postgres
  keeps microseconds and a JS comparison could pick an event from just before the lead was saved. `taskId` is sent
  (a column, not payload) so step 12 can tell the scouts apart. Unit tests stay in `web/tests/` (web-qa).
  The outline is not downloaded tonight (downloading a file needs Kai's yes): web-data writes a simplified
  Virginia + DC outline from known border points, labelled approximate; a Natural Earth or Census outline can
  replace it later.
- **To confirm with Kai:** option A as above; web-data owning `web/lib/replay/`; the hand-made outline (or a
  Natural Earth download); fading duplicates rather than showing kept leads only; leaving `finding_id` out of the scout's event payload for now.

## D-041 Step 12: the cafe view is a toggle on the replay page, driven by a pure function of replay time (2026-12-17, proposed: waits on Kai)
- **Context:** step 12 shows a mission in the 3D coffee-shop room: the scout leaves, pins appear, the scout returns,
  and the handoff to the analyst is visible. `/cafe` already draws the room in code (no Blender on this machine, no
  downloads tonight), and step 11 built the replay clock. design-critic reviewed the plan.
- **Decision:**
  - The room stays built in code (instanced blocks, React Three Fiber); no Blender, no glTF tonight. Characters are
    code shapes that slide along the existing routes. The step 12 text in docs/BUILD_STEPS.md is changed to say so.
  - The cafe view is a "Cafe view / Ops view" toggle on `/ops/[id]/replay` (dev only), so it uses the step 11 clock,
    controls and feed with no second clock. `/cafe` stays the showcase room until step 13's static demo.
  - A pure module builds per-character segments from the replay bundle once and answers "what is each character
    doing at replay time t" (state, walk progress, pins, latest bubble, handoff line). Walk time in replay time is
    min(2.5 s x speed, time until that agent's next change). Seeking backwards works; node:test covers the
    "done when" with no browser.
  - Characters that go outside: scout and menu (the menu agent is a scout subclass). Scouts are numbered 1, 2, 3 by
    their first event; a missing task id is scout 1. An error while away keeps the character away (red mark);
    everyone away returns at the mission's end. `owner` events have no character.
  - Handoffs: the replay route also sends `handoffFrom` / `handoffTo` for handoff events, read from the payload
    only when they are known agent names (a narrow widening of D-040's payload rule; nothing else from payloads).
  - A new shared detail panel built from the replay data up to time t (not the end-state ops panels, which show
    results early and include private cup counts), opened from the 3D character or from an HTML staff list. The
    staff list is the text equivalent of the canvas and what the tests click.
  - Wall map: a framed outline with pins as one instanced mesh in 3D; the readable map stays the HTML `ReplayMap`.
  - Performance: measure at the busiest moment; blueprint copies cast no shadows; handoff lines use plain three.js
    lines. Scope tonight: only what the "done when" needs; the counter light, scoreboard and a realistic blueprint
    overlay wait.
- **Why:** $0 (reads stored rows only), no new package, no download, one clock for ops and cafe, testable as pure
  code, and the public demo in step 13 can reuse it with static data.
- **Alternatives:** `/cafe?mission=` with a shared clock hook (ownership change, and `/cafe` is public while the data
  route is dev-only); a hand-written glTF room (a second copy of an existing room); guessing handoff receivers from
  the next task (wrong for scouts to manager).
- **Crew plan (web-architect):** contracts in `web/lib/contracts/cafe.ts` and `replay.ts` (`handoffFrom`/`handoffTo`
  limited to `HANDOFF_AGENTS`; `?view=cafe` on the replay page). Order this step: web-data and cafe-builder (wall-map
  frame, `WALL_MAP` in `layout.ts`) in parallel, then cafe-3d (pure `web/lib/cafe/cafeTimeline.ts`, `wallMap.ts`,
  `web/app/cafe/CafeReplayView.tsx`), then web-ui (toggle, `CafeStaffList`, `AgentReplayPanel`), then web-qa.
  cafe-builder goes before cafe-3d because the pins sit on `WALL_MAP`. Readings of this decision: an error while
  away keeps the character away (red); its own later `task_finished` brings it back marked errored, and the
  mission's end brings back anyone still away; a fourth scout task uses scout seat 3; "back with results" lasts
  until that character's next change. After reviewer: a scout's walk back is not cut short by the scouts-to-manager
  handoff (it stays back with results through it); a return at the mission's very end is instant, because replay
  time never passes the last event.
- **To confirm with Kai:** the toggle inside the replay page; the room in code with no Blender; handoff from/to names
  in the replay data; tonight's reduced scope; the three readings above.

## D-042: Step 13 demo: a `/demo` page in the same app, fed by a guarded export of one $0 demo mission (2026-12-17, proposed: waits on Kai)
- **Context:** step 13 needs something a stranger can watch without a database, a key or the dev-only `/ops`
  pages. The replay (D-040) and cafe view (D-041) already run from a `ReplayBundle` alone. D-013 planned a separate
  public project.
- **Decision (from design-critic):**
  - One demo mission is recorded with the fake worker ($0, scripted model) and titled with a fixed `Demo:` prefix.
  - An export script reads that mission's bundle from the local dev API, rebuilds it field by field from an
    allow-list of `ReplayBundle` keys (never by spreading the response) and writes JSON under `web/lib/demo/`,
    imported so the type checker checks it. The script refuses unless all hold: `isDemo` is true, the title has
    the `Demo:` prefix, the mission cost is 0, and `DEMO_MODE` is not `false`. A committed test checks the JSON's
    keys against the allow-list, `isDemo`, cost 0, the prefix, and the business-name hook pattern.
  - A public `/demo` page in the same app shares the replay player (split out of `ReplayView`, taking the bundle as
    a prop), with the Cafe view / Ops view toggle, a "made-up demo data" banner, no `/api` call and no link to
    `/ops`. This amends D-013's "separate project" to "same app, `/demo`, no environment variables needed".
  - Video: tonight only a shot list and script in `docs/DEMO.md`, rewritten to match what is built. An optional
    browser capture goes to a git-ignored folder; no video file is committed.
  - Write-up: a rewritten `README.md`, with only built-and-measured claims, each with its caveat.
- **Why:** $0, reuses tested code, and the export guards stop real figures from reaching a public file even after
  step 2b connects real data (today `is_demo` and `DEMO_MODE` are separate switches).
- **Alternatives:** a hand-written sample bundle (not a real recording); a separate static project (a second app to
  keep in step); making `/cafe` the demo (mixes the showcase room with the replay).
- **Readings (web-architect):** a fifth export guard: the mission must have ended (`done` or `waiting_approval`).
  The bundle is written as a typed `web/lib/demo/demoBundle.ts`, not `.json`, because a JSON import widens every
  value to `string` and would hide an extra key; the type checker now rejects any key outside `ReplayBundle`. On
  `/demo` a mission waiting for approval shows "ends waiting for the owner's approval; nobody approved it" instead
  of "not finished"; no agent approves it, and `/ops` keeps its rule. The recorded mission is
  "Demo: spring events in Virginia" (173 events, 7 pins, $0). Event summaries keep the agents' "($0.0000)" cost
  text word for word.
- **Not done tonight, waits on Kai:** recording and narrating the video; pushing or deploying anything; whether the
  demo mission is approved by Kai (and re-exported) or shown waiting for the owner; whether the public page shows
  the dollar cost per mission (no dollar figure is shown until then) and keeps the real home region on the map;
  reading the README cold for the "done when" check, which only a person can pass, so step 13 stays unticked.
- **Limit (after reviewer):** the guards and the key allow-list check the mission and the keys, not the words inside
  `summary` or `title`. The only check on those words is the committed test against the business-name pattern; the
  demo text itself comes from the scripted model and the made-up demo files.
- **Kai's answers (2026-12-17, in chat):** `/demo` shows the cost (this mission's $0.00 from the bundle, next to the
  measured median of real missions from `docs/RESULTS.md`); the Virginia region and title stay; the demo mission is
  approved. Kai approved it in chat and Claude pressed approve for him (the approval's note says so). The bundle was
  re-exported: 174 events, ending with the owner's `approval_decided` event, status done, cost $0. Because the
  approval came about 3 hours after the run, the page's "real mission length" includes that wait; the approved line
  says so. Still open: the README cold read and the video, so step 13 stays unticked.
- **Update (2026-12-24):** the demo was re-recorded as a new mission (`b6ea8449-e5d3-4b85-a0da-a2e446aabed9`, 214
  events, 7 pins, done, $0). Kai said yes in chat and Claude pressed Approve on the local ops page, so the 3 hour wait
  above no longer applies: the approval came about half a minute after the run. See D-057.

## D-043: the checker's claim check moves from Haiku 5.5 to Opus 5.5 (2026-12-17, approved by Kai)

- **Decision:** the live claim check is `claude-opus-5-5` (effort low, no thinking setting, max_tokens 2000) and the
  checker's budget share is $0.06 (was $0.02). Replaces D-038 (a) for the model. Haiku 5.5 stays the checker eval's
  baseline (`checker.HAIKU_MODEL`).
- **Why:** the step 10 eval (D-039): both models caught the invented claims; Haiku flagged 7 of 33 clean paragraphs
  and errored on 5 of 96, Opus 0 of 11 and 0 of 32 (one run). A false alarm throws away a good paragraph.
- **Cost:** about $0.0034 per check, $0.35 to $0.70 per 100 missions (measured once). The $1.00 mission cap is unchanged.
- **Process:** Kai decided directly on agent-director's measured proposal; design-critic was not run.
- **Still to measure:** two more Opus runs, a fresh held-out set, and per-mission counts (docs/MODELS.md "Measure next").

## D-044: CI on every push and pull request, with no secrets and no model calls (2026-12-17, proposed: waits on Kai)

- **Decision:** one GitHub Actions workflow, `.github/workflows/ci.yml`, on `push` and `pull_request`, three jobs:
  - **python** (Ubuntu, Python 3.11 and 3.13): `python -m pytest` in `agents/`; the checker's code-layer eval
    (`checker_eval.code_layer()`), failing on any missed seed, wrong kind or false alarm; then `apply_schema.py`
    twice (it must be safe to rerun) and `check_db.py` against a `postgres:17` service container.
  - **web** (Node 24): `npm ci`, `typecheck` (runs `next typegen` first, because a fresh checkout has no
    `.next` folder and so no generated route types such as `LayoutProps`), `lint`, `test:unit`, `build`.
  - **browser** (after web passes): Playwright Chromium. First `demo-production.spec.ts` and `dev-only-production.spec.ts` against `next start` on
    port 3100 with a dummy `DATABASE_URL` (the public `/demo` must work with no database, and `/ops` and every
    dev-only design page must 404). `cafe-props` and `cafe-line` stay local for now: they read the three.js scene
    through devtools hooks and scan the canvas pointer by pointer, which is slow on CI's software WebGL.
    Then `demo.spec.ts` and the cafe specs (`cafe-door`, `cafe-prototype`, `cafe-room`, `cafe-switch-click`)
    against `npm run dev` on port 3000, the port `playwright.config.ts` expects. The HTML report, test results
    and server logs are uploaded as an artifact when the job fails.
- **Why the Python tests need no database:** none of them connects. The worker tests swap the db module for a
  fake, and the rest use the demo data and in-memory recorders (checked: 149 pass with `DATABASE_URL` and
  `ANTHROPIC_API_KEY` empty). The Postgres service checks the schema and the db
  helpers on a real server instead, and the tests stay honest about needing nothing.
- **Excluded from CI, and why:** every spec that seeds rows through `tests/helpers/seed.ts` (`ops*.spec.ts`,
  `cafe-replay`, `cafe-upgrade`, `demo-export`); it reads `web/.env.local` and needs a database. `ops-e2e-fake`
  also needs the Python worker running. The perf project (`cafe-prototype.perf.spec.ts`) runs headed on Kai's
  laptop and measures his GPU. The cafe specs run on the dev server because the style pages they open
  (`/cafe/room/concepts`) are dev-only. The checker's model layer and `run_all --live`/`--costs` are excluded
  because they call a model or read the real database.
- **No secrets, no model calls:** the workflow sets no API key and calls no model. The Postgres password is a
  throwaway for a container that lives for one job. `DEMO_MODE` is `true`.
- **Business-name check in CI:** `demo-bundle.test.ts` fails without `PRIVATE_NAME_PATTERN`, on purpose. CI sets
  it to the same made-up pattern the checker eval uses (`fictional[[:space:]]*bean`), so the test's code runs but
  CI does not check the real name. The real-name guard stays local: the commit hook and the test run with the
  git-ignored `.env`. A repository secret could close the gap later, at the cost of a secret in CI.
- **Limits:** CI's Chromium renders WebGL in software, so the 3D specs are slower there than on Kai's laptop and
  their 40-second waits may need raising. Nothing here deploys anything.

## D-045: the cafe view toggles between pixel and line art, and agents walk to one building per data source (2026-12-17, decided by Kai)

- **Decision:** (1) The cafe view toggles between the pixel cafe and the line-art cafe (the `/cafe/line`
  prototype). Line art is the default, so `/demo` opens in it; the choice is saved in this browser
  (`open-kitchen:cafe-art`) and `?art=line|pixel` overrides it for one visit. Day and night stay one shared switch;
  line art draws night as its dark dot style. (2) Four buildings stand outside the cafe, each a real data source:
  `square` (the MCP business-data tools, sign "Square" and a simple square-in-square mark drawn by us in block style,
  `squareMark` in `web/app/cafe/room/toolBuildings.ts`, not Square's official logo file; Kai asked for the mark, and
  README carries the line "Square is a trademark of Block, Inc.; this project is not affiliated with it."), `web` (web search and fetch),
  `weather` (the new `weather_forecast` MCP tool) and `calendar` (the calendar tool). Internal writes (`save_lead`,
  `save_menu_item`) have no building. (3) An agent that calls a tool walks to its building: one trip per task,
  visiting the task's distinct buildings in the order of first use, then back. Scouts and the menu agent go to
  `web` when their task starts. (4) Replay events gain one field, `tool`, read from `payload->>'tool'` of
  `tool_call` and `tool_result` events and kept only when the name is on a fixed allow-list (`REPLAY_TOOLS`), else
  null.
- **Why:** Kai liked both looks and wanted to keep the pixel cafe. Buildings make the agents' tool use visible:
  the cafe shows where each fact came from, which is the point of the project (agents that cite their sources).
  One trip per task, not one walk per call, because the analyst calls the same tools once per lead: a walk per call
  would be a crowd shuttling back and forth at 20x and would say nothing more.
- **Privacy:** the new field is a tool NAME from a fixed list; the tool's input, URLs and errors stay in the
  database. This is the third narrow payload read (after the merge ids in step 11 and handoff ends in D-041), and
  the public demo allow-list lists it explicitly.
- **Contracts and plan:** `docs/WEB.md` section 1, "Cafe follow-up 3". Contracts in `web/lib/contracts/cafeLook.ts`,
  `replay.ts`, `cafe.ts`, `demo.ts`.
- **Limits:** since D-049 the pricer reads prices and floors through logged MCP calls, so in a new mission it walks
  to the Square building. The demo bundle was recorded before D-049, so it has no pricer tool events and on `/demo`
  the pricer stays seated. The approved demo mission was recorded before `weather_forecast`
  existed, so on `/demo` nobody visits the weather building until a new demo mission is recorded and approved.
  (Update 2026-12-24: that mission was recorded and approved, D-057. It has pricer and `weather_forecast` calls.)

## D-046: structured outputs for the analyst's write-up and the checker's claim check (2026-12-17, approved by Kai)

- **Decision:** both calls send `output_config={"format": {"type": "json_schema", "schema": ...}}` through the
  usual `client.messages.create`. The schema comes from a small Pydantic model (`analyst.AnalystWords`,
  `checker.ClaimReply`) converted by the SDK's own `anthropic.transform_schema`, via `llm.json_format`. The checker's
  Opus call merges it into the same `output_config` as `effort: low`; the analyst keeps Haiku with thinking off.
  The reply is validated again with Pydantic (`llm.structured_reply`).
- **Why `create` and not `messages.parse`:** read in the installed SDK (anthropic 2.22.0,
  `resources/messages/messages.py`): `parse` builds the same `output_config` (it merges `format` into a given
  `output_config`), but its post-parser runs `validate_json` on every text block before the response is returned.
  On a cut-off reply that raises, and the call's tokens could not be priced and logged first. With `create`, the
  spend is recorded, then `stop_reason` is checked, then the text is validated.
- **Honest framing:** the API guarantees the shape only when a reply finishes. `max_tokens` and `refusal` are
  handled explicitly as failures (`llm.NoStructuredReply`), as is a reply that does not validate. The checker now
  logs a `thought` event with `payload.claim_check = "unavailable"` and the cause (`max_tokens`, `refusal`, `spend
  guard said no`, an API error, or a schema mismatch); before, it fell to `review_unavailable` silently. The model
  still can only fail a draft, never pass it.
- **max_tokens:** unchanged (Opus 2000, Haiku 200). D-043's run had no Opus errors in 32 checks, and 2000 keeps the
  worst case under the $0.06 checker share. If the new cause events show `max_tokens`, raise it.
- **Confirmed on the real API on 2026-12-17:** one analyst call (Haiku 5.5, thinking off) and one checker claim
  check (Opus 5.5, `effort: low` and `format` in one `output_config`), sent by the unchanged code on made-up demo
  text, in the eval mission "Eval: structured outputs smoke" (`is_demo = true`, like the other eval missions; never
  queued, so the worker never claims it). Both returned `stop_reason: end_turn` and JSON that `structured_reply`
  validated with the Pydantic model. Haiku: 637 tokens in, 104 out, $0.00012 logged, 2614 ms. Opus: 594 in, 15 out,
  $0.00268 logged, 2177 ms. Total $0.0028. No schema change was needed.
- **Tests:** `test_evals.py` asserts the new request shape per model and the logged cause for each failure;
  `test_analyst.py` asserts the analyst's request and its handling of `max_tokens` and `refusal`. The fake model
  answers by the schema's field names.

## D-047: latency is recorded per call in the event payload (2026-12-17, approved by Kai)

- **Decision:** `llm.create_timed` times each attempt with `time.perf_counter` and returns the response with
  `duration_ms` (the successful attempt) and `retries` (how many 429s came first). Retry waits are not counted.
  `llm.create_with_retry` stays, returning only the response. Callers put `duration_ms` and `retries` in the
  event payload; scout and menu-agent calls add `includes_search: true`, because server-side web search and fetch
  (and `pause_turn` resumes) are inside the timed call. MCP tool results carry `duration_ms` too (`mcp_calls.ask_tool`, moved out of the analyst in a review fix).
- **Schema:** unchanged; payload only.
- **Report:** `python -m cafe_agents.evals.latency` prints n, median and max per agent and model or tool, p95 only
  from 20 calls, and per-mission totals (sums of timed calls; parallel scouts overlap, so this is not wall time).
  It ignores demo missions: `missions.is_demo = true` is how fake-model runs are marked (the worker refuses to run a
  demo mission on a real model or the reverse). It prints a clear line when there are no rows yet.
- **Not yet:** nothing in `docs/RESULTS.md` until new real runs exist.

## D-048: a live, read-only weather tool, and a fixed weather rule beside the forecast (2026-12-17, approved by Kai)

- **Decision:** a sixth MCP tool, `weather_forecast(city, day)`, through the `BusinessData` interface. `DemoData`
  returns made-up weather that is the same for a given city and day and makes no network call. `RealData` calls
  Open-Meteo (`agents/cafe_agents/weather.py`): geocode the city name (US only), then the daily max temperature and
  precipitation probability for that one day. Timeout 5 s. Only the city name (text before the first comma) and the
  date are sent; no business data. An answer that is not a JSON object is a `WeatherError`.
- **Which city (review fix, 2026-12-17):** "Richmond, VA" and "Richmond, IN" share a name, so the text after the comma
  is read as the state: a two-letter code (mapped to the state name by `US_STATES`) or a full name. The geocoder is
  asked for up to 10 US results (`count=10`, `countryCode=US`) and the result whose `admin1` equals the state is used.
  The state never leaves the machine; it only picks among the answers. No state and more than one result, or a state
  with no matching result, returns `available: false` with a note that says why (no guess). No state and exactly one
  result uses it. The `city` input on the MCP tool is limited to 80 characters. HTTP uses the standard library (`urllib.request`), so no new dependency.
- **Horizon:** Open-Meteo forecasts 16 days ahead. A later (or past) day returns `available: false` with "no
  forecast available yet", not an error. A city it cannot find, a timeout or an unreadable answer is a tool error,
  and the forecaster carries on without weather.
- **The rule (an assumption, not learned from sales):** rain chance 60% or more: total cups -15%. Max 27 C or more:
  cold drinks (cold brew, iced tea, lemonade) +10% of their cups. Recorded as `Forecast.weather`
  (`WeatherAdjustment`: the readings, the rules that fired, `adjusted_total_cups`) next to the median, which is
  unchanged, so the forecaster backtest stays comparable. Kai should confirm or replace the numbers once real
  history with weather exists.
- **Attribution and terms:** Open-Meteo data is CC BY 4.0: "Weather data by Open-Meteo.com", in README.md (Credits)
  and in each live result's note. Its free API is for non-commercial use only. Open Kitchen is a portfolio project
  today; if it is ever used commercially, Open-Meteo's paid API (or another provider) is needed.
- **Limit:** `RealData` is still a stub that refuses to start (build step 2b). The business-data source and the
  weather source were chosen together by `DEMO_MODE`, so every run got demo weather; D-050 adds a separate switch.

## D-049: the pricer reads prices and floors through the MCP server (2026-12-17, approved by Kai)

- **Decision:** `pricer.gather_prices` asks `price_history` and `drink_costs` for each drink through the same
  in-process MCP client and the shared `mcp_calls.ask_tool` as the analyst and forecaster, so each read is a logged `tool_call` and
  `tool_result` with `payload.tool`. `pricer.plan_from` holds the unchanged pricing rule; `make_plan` is the two
  together and takes the pricer's recorder (the graph passes it).
- **Why:** every agent action goes through the event log, and the cafe view (D-045) can now show the pricer
  walking to the Square building. This closes the pricer limit noted in D-045.
- **Same numbers:** a test builds the plan from direct reads and through MCP and asserts the two plans are equal;
  the existing pricer tests pass unchanged. A missing price or floor still stops the pricer with an error, as before.

## D-050: `WEATHER_LIVE` picks the weather source on its own (2026-12-17, approved by Kai)

- **Decision:** a separate env setting, `WEATHER_LIVE` (default `false`; only the word `true` turns it on). With
  `DEMO_MODE=true`, `business_data.load_source` gives `DemoData` the live `OpenMeteo` source when it is on and the
  made-up `DemoWeather` when it is off. The business data stays demo either way. `RealData` always uses Open-Meteo.
- **Why:** real-model missions run on demo business data until step 2b, and they should be able to see real weather
  without real business numbers. Only a city name and a date leave the machine (D-048).
- **Tests and CI never use the network:** CI does not set it, `agents/tests/conftest.py` clears it before every
  test (so a value in Kai's `.env` cannot reach a test), the MCP subprocess test passes `WEATHER_LIVE=false`, and
  the tests that cover the live path stub HTTP.
- **Smoke check (2026-12-17):** one live call for Richmond, VA, tomorrow, through `load_source()` with
  `DEMO_MODE=true` and `WEATHER_LIVE=true`: `DemoData` with `OpenMeteo`, about 0.7 s, a `Weather` with
  `available: true`, a max temperature in C, a rain chance in %, `source: "open-meteo"` and the CC BY note.

## D-051: docks at the tool buildings, the working glow at a building, depth and a colour tint for line art (2026-12-18, decided by Kai)

- **Decision:** (1) Each tool building has fixed docks per role, in `layout.ts`, used by BOTH cafes: Web takes
  scouts 1-3 and the menu agent, Square the analyst, forecaster and pricer, Weather the forecaster, Calendar the
  analyst (`BUILDING_VISITORS`). A dock is a thin plug pad with a charging post behind the robot. Any two docks are at
  least 0.7 m apart (the click box's width; 0.8 m at Web). A role without a dock uses today's stand point. (2) In
  line art an agent at a building (away and not walking) glows orange like a working agent; renderer only, no new
  state. (3) Line art gets depth from contact darkening baked into the vertex colours, one merged ground-shadow mesh
  and one instanced set of disc shadows under the agents: about 2 draw calls, day only. (4) A "Colour" button, shown
  only in line art, switches between today's grey and a soft palette by material with one accent per building on its
  sign and dock pads; agents stay white. Saved in this browser (`open-kitchen:cafe-line-tint`), no URL parameter;
  ignored in pixel art; night stays monochrome dots. (5) Building signs move up to the roof line.
- **Why:** Kai asked for more detail and depth, the orange highlight "when they are at the MCP", robots that plug
  in instead of standing on top of each other, and "a little bit of colour". Docks are fixed per (building, role)
  rather than handed out at run time, so the timeline and every frame stay as they are (only positions change), a
  role is always at the same spot (testable, and a screenshot taken twice matches), and the pixel cafe loses its
  pile-up for free. Colour is a sub-setting of line art, not a third art mode, so the art toggle, `?art=` and every
  existing test keep their meaning. Agents stay white so orange keeps one meaning: working.
- **Alternatives turned down (design-critic):** a slot handed out at run time (needs a `docked` flag and changes
  frames); booths with walls (hide the robots from the camera); hatching or thick lines for depth (many more draw
  calls); a third art mode "colour" (breaks the meaning of `CafeArtMode`).
- **Cost:** line about 42 draw calls in day (budget under 80); the colour swap rewrites one vertex-colour attribute,
  0 draw calls; pixel unchanged (pads and posts are in the instanced lists). No package, no schema change, no event.
- **Contracts and plan:** `docs/WEB.md` section 1, "Cafe follow-up 4". Contracts in `web/lib/contracts/cafe.ts`,
  `cafeLook.ts`, and `cafeBuildingAccent` in `web/lib/theme.ts`.

## D-052: tool buildings across the street, robot colours and looks, a live wall clock (2026-12-18, Kai asked; details decided for him)

- **Decision:** (1) The Square, Web, Weather and Calendar buildings move across the street west of the front door,
  facing the door, in place of four of the five generic buildings there (Square z -2.1, Web 0.7 straight across
  from the door, Weather 3.0, Calendar 5.0; fronts on x -11.2). Their docks stand on the far sidewalk at x -10.6. The
  front plaza becomes a plain 1.5 m sidewalk; the lane from the door becomes a short path and a zebra crossing; the
  two parked cars move to the north street. Both cameras keep their view direction and are re-centred on the room
  plus the street. (2) In the line art's Colour tint each robot takes its role's colour (`cafeRoleColor`: no red,
  orange or pink, every hue at least 60 degrees from the working orange), and a working or docked robot also shows an
  orange halo. Every role gets its own head, antenna and job gear (`CAFE_ROBOT_LOOKS`) in both tints. The pixel staff
  stay as they are. (3) In the Colour tint the outside buildings show their own colours more strongly, and each tool
  building carries its accent on its roof trim and door frame. (4) The wall clock on the left wall grows to 0.7 m and
  moves to z 0.9, y 1.9, clear of the pergola beam (at 0.5 m in its old spot it read as a blob in pixel), and shows the viewer's real local time in both arts, with a second hand that ticks; with reduced motion it
  changes once a minute and has no second hand. (5) `/cafe` gets web-ui's black `CafeToolbar`.
- **Why:** Kai said the buildings block his view of the cafe. Everything west of the left wall is behind the wall's
  plane from both default cameras, so it can never cover the room, and the far sidewalk is far enough out that each
  docked robot is seen whole over the wall (sight lines cross the wall at 3.39 m and 4.01 m, above its 2.86 m top).
  Walks get shorter (at most about 8.5 m from the door, was about 17 m). The halo keeps orange meaning "working" once
  the robots are coloured, which is why D-051 had kept them white; colour stays a sub-setting of line art. Looks by
  job (bow tie, satchel, chef hat, magnifier, price tag, umbrella, pen, clipboard) make each robot explainable at a
  glance. The clock reuses the spot and the clickable prop that already exist.
- **Alternatives turned down:** keeping the buildings in front and making them lower or see-through (still in front
  of the room); buildings along the open right side (more camera widening, and long walks through the room);
  run-time colour per mission (a role should always look the same); a clock that shows replay time (the player
  already shows it; Kai asked for a real clock).
- **Cost:** the move adds 0 draw calls; the line clock hands 1; the pixel second hand 1; the halo only while an agent
  glows (worst case 10, line still under 80). No package, no schema change, no event, no new data read.
- **Contracts and plan:** `docs/WEB.md` section 1, "Cafe follow-up 5". `CAFE_CLOCK`, `cafeClockHands()`,
  `cafeClockText()` in `web/lib/contracts/cafe.ts`; `CAFE_ROBOT_LOOKS` in `cafeLook.ts`; `cafeRoleColor` in
  `web/lib/theme.ts`.

## D-053: a fifth tool building, Phone, as a placeholder with no visitors (2026-12-18, Kai asked; details decided for him)

- **Decision:** A fifth tool building, `"phone"`: a futuristic telephone pole (slim steel shaft, glowing lime bands,
  a crossarm with glowing insulators, a small holo dish on top, cables to Square's roof) and one glass phone booth,
  with one docking slot on the sidewalk in front of the booth. It stands across the street north of Square, in place
  of the last generic west backdrop building (footprint z -5.3..-3.7, front on x -11.2, slot at x -10.6, z -4.15).
  Its sign says "Phone"; its accent is a soft lime, `#a0ad4a`. `BUILDING_VISITORS.phone` is empty, no tool maps to
  it, and the idle day does not change, so no agent goes there yet (changed by D-056: the manager calls from the
  booth; the 2026-12-19 respacing moved the booth to the far end of the street). The slot is the site's stand point,
  drawn with
  the same dock as the others.
- **Why:** Kai asked for an old-school telephone pole made futuristic, with one booth, and said not to send any agent
  there for now. There is no phone tool today; the building is a placeholder for a future one (for example, calling
  suppliers), which would then need only a `TOOL_BUILDINGS` entry (and a dock if one role always calls it). North of
  Square it is behind the left wall's plane and further from the camera than the room, so it cannot cover the room,
  and it fits both cameras with no reframe. Lime is 62 degrees of hue from the working orange and at least 60 from the
  other four accents. The near-pavement tree moves 0.7 m north so it does not hide the slot from the line camera.
- **Alternatives turned down:** south of Calendar (the line camera would have to widen about 15%, more than the 5%
  allowed); on the front sidewalk or the right side (in front of, or beside, the room); a gold or amber accent (too
  close to the working orange); a slot keyed to a role (no role visits; the stand already serves any future caller);
  wiring a fake phone tool into the idle day (Kai said no agent goes there now, and nothing fake should look built).
- **Cost:** 0 draw calls (all blocks in the instanced tool list; one new pixel colour name). No package, no schema
  change, no event, no new data read, no new route.
- **Contracts and plan:** `docs/WEB.md` section 1, "Cafe follow-up 6". `CAFE_BUILDING_IDS`, `BUILDING_SIGNS`,
  `BUILDING_VISITORS` in `web/lib/contracts/cafe.ts`; `cafeBuildingAccent` in `web/lib/theme.ts`.
## D-054: the database enforces the append-only event log (2026-12-19, approved by Kai 2026-12-24, applied)

- **Status:** approved by Kai on 2026-12-24 and applied to the hosted database that day with
  `agents/scripts/apply_schema.py`. Before that (from 2026-12-19) it was proposed: the migration shipped on branch
  `swarm-2026-12-19` for review and was not applied.
- **Context:** D-004 says `events` rows are never updated or deleted, but that was only a rule in a comment. The
  database allowed both, and `ON DELETE CASCADE` from `missions` meant deleting one mission silently erased its whole
  trail. `agents/scripts/check_db.py` did exactly that after each run.
- **Decision:** `db/migrations/001_events_append_only.sql` adds a statement-level trigger, `events_append_only`, that
  raises `restrict_violation` on any `UPDATE`, `DELETE` or `TRUNCATE` of `events`, and changes both foreign keys on
  `events` (`mission_id` and `task_id`) to `ON DELETE RESTRICT`. Deleting a mission or task that has events now fails;
  one with no events can still be deleted (the web tests rely on that for their "Test: real scoreboard" mission).
  `task_id` had `ON DELETE SET NULL`, which is an update of an event row, so it moves to `RESTRICT` too.
- **Migrations convention (new):** numbered SQL files in `db/migrations/` (`001_...sql`, `002_...sql`), each safe to
  run again (`IF EXISTS`, `CREATE OR REPLACE`, drop-then-create). `agents/scripts/apply_schema.py` runs
  `db/schema.sql` and then every migration in file-name order, so a fresh install and an existing database end up the
  same. There is no tracking table: every run re-applies them all, which is cheap at this size. `schema.sql` also
  carries the new foreign-key wording so the table definition reads true on its own; the trigger lives only in the
  migration. `psql -f db/schema.sql` alone is no longer a full install.
- **Tests:** `agents/tests/test_events_append_only.py` (insert works; update, delete and truncate are rejected;
  deleting a mission or task with events is blocked; a mission without events can be deleted; applying twice keeps the
  rules). They read `TEST_DATABASE_URL`, not `DATABASE_URL`, because `cafe_agents.db` loads `.env` and a test must
  never reach the hosted database; without it they skip. CI runs them against its Postgres service after the schema
  step.
- **Consequences:** `check_db.py` no longer deletes its setup mission: it marks it `done` and leaves it, as a
  demo mission titled "Test: setup check", so the latency eval and the web test helpers skip it like the other
  "Test: ..." missions. Test and setup missions with events now stay in the database for good; cleaning them up needs a
  deliberate step by the database owner. A superuser can still disable the trigger, so this guards against mistakes
  and agent bugs, not against the owner. The hosted database gets the change the next time `apply_schema.py` runs.
- **Alternatives:** revoke `UPDATE`/`DELETE` on `events` from the app's role (stronger, but the app and the owner
  share one role today); a row-level trigger (would let a zero-row `UPDATE` through, which hides bugs); keep it as a
  convention (what D-004 left open).
## D-055: the ops POSTs have no login; the host, origin and content-type guard is the only check (2026-12-19)

- **Decision:** `POST /api/ops/missions` (queue a mission) and `POST /api/ops/approvals/[id]` (decide an approval)
  rely on `guard()` in `web/app/api/ops/guard.ts`: production answers 404, the Host must be `127.0.0.1:3000` or
  `localhost:3000`, and a POST needs a same-host `Origin` and `Content-Type: application/json`. There is no login,
  session or token. `GET /api/crew` now calls the same `guard()` (a security review found it skipped the Host
  allow-list, which left the dev server open to DNS rebinding).
- **Why this is acceptable:** the ops view is a single-owner, localhost-only, dev-only tool (D-040, D-041). The guard
  stops other websites in the owner's browser (CSRF) and rebinding hostnames from reaching it.
- **Limit:** this is not enough for any hosting. Before the ops view or its API is served anywhere but the owner's
  machine, add a session or token check to `guard()` and to every ops route, and test it.
- **Tests:** `web/tests/dev-only-production.spec.ts` asserts 404 in production for the ops and crew pages, their GET
  endpoints and both POST endpoints. `web-qa` owns that spec (docs/WEB.md); the change was made by `web-data` at the
  request of the security review.

## D-056: the manager texts Kai on Telegram when a mission ends, send-only (2026-12-21, Kai chose Telegram)

- **Decision:** When the worker finishes a mission as `done`, `waiting_approval` or `failed`, `cafe_agents/phone.py`
  sends Kai one Telegram message through the Bot API (`sendMessage`, HTTPS, 5 s timeout). The text is one of three
  fixed templates: no mission title, prompt, figures or names. It is logged as a `tool_call` and a `tool_result`
  event with `payload.tool` `"telegram"`, which `TOOL_BUILDINGS` maps to the phone booth (D-053), so the cafe shows
  the manager making the call. Only real missions send; a demo mission logs the booth visit with `sent: false` and
  reason `demo`, with or without a bot set up, so the demo shows the call. At most 6 texts an hour; past that the
  manager logs a `thought` instead of calling. With no `TELEGRAM_BOT_TOKEN` or `TELEGRAM_CHAT_ID` in `.env`, real
  missions send and log nothing. Only missions the worker ran (or refused to run) are texted; missions it marks stuck
  or stale are not. `agents/scripts/telegram_setup.py` reads the last private message to the bot, names its sender
  and saves that chat id to `.env` only after Kai confirms it is him (a bot's username is public, so a stranger could
  message it too); it does not replace a saved id without `--force`, and it sends a test text.
- **Why:** Kai wanted the agents to reach his phone. Five ways were compared (Telegram, a push app, Twilio SMS, a
  Discord webhook, email). Telegram is free, needs no carrier registration (US SMS needs A2P 10DLC or toll-free
  verification first) and can take replies later. The design-critic review set the rules: a plain function, not an
  MCP tool (the MCP server stays read-only); fixed templates, because bot chats are not end-to-end encrypted; send
  after the mission's status is saved, and a failed send never fails a mission; the token is part of the request URL,
  so only the exception type and HTTP status are logged (standard-library `urllib`, which logs no URLs), and a test
  checks that no event holds the token; the hourly cap stays well under Telegram's limits.
- **In the cafe view:** `telegram` maps to the phone booth, which the street respacing (`docs/CAFE_VIEW.md` 9.15)
  moved to the far end of the street; the manager's walk there is up to 14 m, the only one over the 10 m limit.
- **Not in v1:** approving or rejecting by reply. A reply would let anyone holding Kai's unlocked phone approve a
  send or a spend, so approvals stay on the ops page until that is designed.
- **Update (2026-12-24):** the demo was re-recorded and now holds the `telegram` pair (nothing sent), so `/demo` shows
  the call (D-057).

## D-057: the demo's checker retry is recorded, not spliced: worker `--seed-retry` (2026-12-24)

- **Context:** since 2026-12-19 (commit `43d3772`) the demo bundle showed the checker sending a draft back. That
  sequence was invented text spliced into the recorded bundle by hand (174 events became 185). Its "under $4" against
  "$4.25" problem never happened in any run.
- **Decision:** `python -m cafe_agents.worker --fake --seed-retry` makes the fake model's claim check report one
  made-up claim, once. The checker sends draft 1 back, the drafter writes attempt 2 and the checker passes it. The demo
  was recorded this way, and nothing in the bundle is edited by hand.
- **Why:** a demo that calls itself a recording should be one.
- **What is still staged:** the claim itself is planted by the fake model. The retry path through the graph, the checker
  and the event log is the real code. It does not show that any model catches claims; that is the eval (D-039).
- **Limits:** only the `FakeClient` has the switch, so a real run cannot use it (`agents/cafe_agents/fake_model.py`).
  Test: `agents/tests/test_checker.py`, `test_a_claim_reported_once_is_fixed_by_one_retry`.
- **Alternatives:** keep the splice (not a recording); record a run with no retry (the demo would not show one agent
  sending work back to another).

## D-058: a mission board in the cafe: seven lamps from the event log, no text on the prop (2026-12-25, Kai asked for the remaining features; details decided for him)

- **Decision:** a board above the back wall shows the mission's progress: one lamp per stage of the graph (Scouts, Scores,
  Prices, Forecast, Draft, Check, Approval) and one strip for the status. A pure function, `buildMissionBoards` in
  `web/lib/cafe/missionBoard.ts`, turns the replay bundle into one board per number of shown events, and the cafe
  frame carries it. No new route, query, event or payload field. Rules, colours and place: `docs/CAFE_VIEW.md` 9.17.
- **Why:** the room showed who is busy but not how far the mission is. The board answers that without reading anything.
- **Honest limits:** the browser never gets the checker's verdict, so Check turns green only when an approval is requested. The
  stored mission status is read only once the replay reaches the decision or the end, so the board never gives the
  ending away. Pixel `/cafe` plays no mission, so its board is dark.
- **Privacy:** the board's label is the title only for demo missions; a real mission is always "Owner's mission". It holds no
  cost, no figures and no event summary.
- **Alternatives rejected:**
  - Text on the board (title, percent): unreadable at 30% resolution, and the room's rule is that text is HTML.
  - A percentage or a single bar: the stages differ a lot in length, and a retry would make it run backwards with no reason
    shown. Lamps show which stage went back.
  - Six lamps with the forecast left out: the row would show nothing active while the forecaster works.
  - Between the back wall's windows: the first wall map hung there and was out of frame on a phone.
  - A standing board on the floor: it would hide seats or walk paths from the fixed camera.
  - Sending the checker's verdict to the browser: one more field out of the payload, for a lamp that
    `approval_requested` already settles.
  - Working it out in each canvas: two copies of the rules, and none for the HTML text.
