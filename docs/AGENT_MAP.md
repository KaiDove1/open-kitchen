# Agent map

Kept by the `agent-visualizer` subagent. Do not edit by hand; ask it to update the map instead.

- Artifact: "Open Kitchen agent map" (private to the owner)
- Slug: `b2947aa5-3429-4306-963a-25e10c018c55`
- Link: https://claude.ai/artifact/P41KZjaL4iAzXdQm3xAusS
- Last version: `1797500842-2b6b`
- Last updated: 2026-12-17, 09:47 UTC (artifact server time); status as of commit `c21ebf0` (committed 09:43 UTC)
- Focus: the **build crew** (the main Claude Code assistant and the 17 subagents in `.claude/agents/`).
  The cafe staff path is on the page at Kai's request for steps 5 to 7. The rest of the cafe staff map is **parked** until Kai asks for it again.
- The artifact shows structure and the last recorded status. The live status page `/crew` (http://127.0.0.1:3000/crew, dev only, refreshes every 2 seconds) shows who is working right now.

## Diagram 2: how the crew works together (copy of the artifact)

Models: opus = big decisions, sonnet = building and writing, haiku = simple repeated jobs.
Status as of 2026-12-17, commit `c21ebf0` (09:43 UTC), from the main assistant's list for the step 7 batch.
Working now: documenter (step 7 journal), tech-tutor (step 7 lesson), design-critic (step 8 plan), agent-visualizer (this update; not on the main assistant's list).
Ran recently in step 7: agent-director, web-architect, web-data, web-ui, reviewer, web-qa, privacy-check, version-keeper.
Idle (no run recorded in step 7): platform-architect, test-runner, deleter, cafe-3d, cafe-builder.

```mermaid
flowchart TB
    KAI(["Kai<br/>approves every commit and push"]) <-- "plan, diff: yes or no" --> MAIN["Main assistant<br/>plans, builds, starts the crew"]
    subgraph PLAN["Plan and decide"]
        CRIT["design-critic (opus) WORKING<br/>in: decision, out: options and a pick"]
        PLAT["platform-architect (opus) IDLE<br/>in: question, out: hosting plan"]
        DIR["agent-director (opus) RAN<br/>in: agent change, out: MODELS.md"]
    end
    subgraph CHECK["Check"]
        REV["reviewer (sonnet) RAN<br/>in: git diff, out: findings"]
        PRIV["privacy-check (sonnet) RAN<br/>in: staged diff, out: CLEAN or problems"]
        TEST["test-runner (haiku) IDLE<br/>in: built step, out: failures"]
        DEL["deleter (sonnet) IDLE<br/>in: repo, out: proposal for Kai"]
    end
    subgraph EXPL["Explain and record"]
        TUT["tech-tutor (sonnet) WORKING<br/>in: finished step, out: lesson"]
        VIS["agent-visualizer (haiku) WORKING<br/>in: status, out: this map"]
        DOC["documenter (sonnet) WORKING<br/>in: step, out: journal"]
        VK["version-keeper (sonnet) RAN<br/>in: diff, out: commits"]
    end
    subgraph WEB["Web crew (docs/WEB.md): one owner per folder, in this order"]
        WARCH["web-architect (opus) RAN<br/>WEB.md, contracts, config"]
        WDATA["web-data (sonnet) RAN<br/>lib/server, app/api"]
        WUI["web-ui (sonnet) RAN<br/>pages, ops, crew, components"]
        C3D["cafe-3d (sonnet) IDLE<br/>cafe look, styles, blender"]
        CB["cafe-builder (sonnet) IDLE<br/>cafe room only"]
        WQA["web-qa (sonnet) RAN<br/>tests only"]
        WARCH -- "contracts + plan" --> WDATA
        WDATA -- "working API" --> WUI
        WDATA -- "working API" --> C3D
        C3D -- "style, Part" --> CB
        WUI -- "pages" --> WQA
        CB -- "room" --> WQA
    end
    MAIN <-- "decision: options and pick" --> CRIT
    MAIN <-- "hosting question: plan" --> PLAT
    MAIN <-- "agent change: model, tools" --> DIR
    MAIN <-- "finished step: lesson" --> TUT
    MAIN <-- "crew status: this map" --> VIS
    MAIN <-- "step, decisions: journal" --> DOC
    MAIN <-- "built step: failures only" --> TEST
    MAIN <-- "diff: findings" --> REV
    MAIN <-- "diff: CLEAN or problems" --> PRIV
    MAIN <-- "cleanup: proposal, Kai approves" --> DEL
    MAIN <-- "finished batch: commits" --> VK
    MAIN <-- "web step out; Request for owner back" --> WARCH
    WQA -. "hand-off notes, Request for owner" .-> MAIN
    classDef human fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef main fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef work fill:#0f6e6e,stroke:#0f6e6e,color:#fff;
    classDef ran fill:#f1e6cf,stroke:#8a5a14,color:#2b2112;
    classDef idle fill:#ffffff,stroke:#8a8a84,stroke-dasharray:5 4,color:#111;
```

Plain-text version (for a terminal). `*WORKING*` = running now, `[RAN]` = ran recently, `[IDLE]` = no run recorded lately:

```
  Kai  (approves every commit and push)
   |  plan, diff -> yes / no
   v
  MAIN ASSISTANT  (plans, builds, starts the crew)
   |
   +-- PLAN AND DECIDE
   |     design-critic (opus)          *WORKING*      decision -> options and a pick
   |     platform-architect (opus)     [IDLE]         hosting question -> plan
   |     agent-director (opus)         [RAN]          agent change -> MODELS.md
   |
   +-- CHECK
   |     reviewer (sonnet)             [RAN]          git diff -> findings
   |     privacy-check (sonnet)        [RAN]          staged diff -> CLEAN or problems
   |     test-runner (haiku)           [IDLE]         built step -> failures only
   |     deleter (sonnet)              [IDLE]         repo -> proposal, Kai approves
   |
   +-- EXPLAIN AND RECORD
   |     tech-tutor (sonnet)           *WORKING*      finished step -> lesson
   |     agent-visualizer (haiku)      *WORKING*      status -> this map
   |     documenter (sonnet)           *WORKING*      step -> journal
   |     version-keeper (sonnet)       [RAN]          diff -> commits
   |
   +-- WEB CREW (docs/WEB.md, one owner per folder, in this order)
         web-architect (opus)  [RAN]   --contracts + plan-->  web-data (sonnet) [RAN]
              --working API-->  web-ui (sonnet)  [RAN]  --pages-->  web-qa (sonnet) [RAN]
              --working API-->  cafe-3d (sonnet) [IDLE] --style-->  cafe-builder (sonnet) [IDLE] --room-->  web-qa
         Hand-off notes and "Request for <owner>" go back to MAIN.
```

## Diagram 3 (copy): the order of a build step

```
1 Plan (Kai and main assistant)
  -> 2 design-critic (big decisions only)
  -> 3 Build (main assistant, or web crew in its order)
  -> 4 test-runner (failures only)
  -> 5a reviewer + 5b privacy-check (same time; both must pass)
  -> 6 Kai approves (in chat)
  -> 7 version-keeper commits (by path; never pushes)
  -> 8 tech-tutor (lesson, after the commit)
  -> 9a agent-visualizer + 9b documenter (same time)
```

Waits and same-time rules: 2 waits for 1; 3 waits for 2; 4 waits for 3; 5a and 5b wait for 3 (and 4 if it runs); 6 waits for 5; 7 waits for 6; 8 waits for 7; 9a and 9b wait for 8. 5a with 5b, and 9a with 9b, run at the same time. web-ui may run with cafe-3d or cafe-builder; cafe-3d and cafe-builder never run at the same time.

Push guard (`.claude/settings.json`): `git push` asks first; force-push, `--force-with-lease`, rebase, `reset --hard`,
filter-branch, `commit --no-verify` / `-n` and `vercel` are denied. Claude is never a co-author (attribution is blank in settings).

Step 7 as run: design-critic (found the missing price data, the seed trap) and agent-director (MODELS.md: menu agent on Haiku, pricer as code) -> main assistant (Python: demo prices, 2 MCP tools, menu agent, robots matcher, pricer, graph) -> one real run ($0.155) -> web-architect (contracts) -> web-data (queries, mappers) -> web-ui (PricePlanTable, MenuItemsList, AgentTaskStrip) -> reviewer on Python (4 must-fix, 8 should-fix, all fixed) -> web-qa (15 unit, 14 e2e; reported 68/64 pass) -> privacy-check (CLEAN, one test town name swapped) and reviewer on web (no must-fix; 3 should-fix left open) -> version-keeper (168832e, 2618f87, 9ba7c9a, c21ebf0, c0e3e9f). No test-runner run is recorded for step 7.

Step 6 as run (earlier): design-critic and agent-director (plan) -> main assistant (Python side) -> web-architect -> web-data -> web-ui -> web-architect (fields made required) -> web-qa -> reviewer and privacy-check -> version-keeper -> tech-tutor and documenter. No test-runner run is recorded for step 6.

## Cafe staff: the step 7 path (on the page at Kai's request; the rest stays parked)

```
Mission ($1.00 cap, from the ops form)
  -> Manager (plain code, no model; splits by region, merges duplicates)
  -> 3 Scouts in parallel (Haiku 5.5; one per region; LangGraph Send; shared budget)
  -> Merge (code; duplicate leads left out of the findings)
  -> Analyst (Haiku 5.5; words only; score, band, rank in code)
  -> Menu agent (Haiku 5.5; top lead's city; checked prices)
  -> Pricer (plain code; cited price plan; "Proposal only")
  -> ops page (scout strip, merged leads, scores, menu prices, price plan)
```

Source: `agents/cafe_agents/` (manager, graph, analyst, menu, pricer, robots). Cost detail: `docs/MODELS.md`; decisions D-035 (budget) and D-036 (menu agent and pricer).

## Who depends on whom

| Crew member | Job | Tools and what it may write | Needs before it runs | If it is skipped |
| --- | --- | --- | --- | --- |
| design-critic (opus) | Tests a big decision; options and a pick | Read-only (Read, Grep, Glob, WebSearch) | The decision, the options, the files it touches | A big choice is locked in unchallenged |
| platform-architect (opus) | Hosting, access, path to public use | Writes `docs/PLATFORM.md` only (by its rules); no shell | PLAN, PROJECT_BRIEF, ARCHITECTURE 4 and 5, schema | Hosting and login choices made with no plan |
| agent-director (opus) | Model and tools per agent; keeps the record | Writes `docs/MODELS.md` and the model/tools lines of `.claude/agents/` | MODELS.md, every agent file, EVALS, budget question | Models and tools drift; an agent may get too much power |
| test-runner (haiku) | Runs the checks; failures only | Read-only in practice (Bash runs checks; no edits by its rules) | A built step, `.venv`, `web/` installed | Failures show up late |
| reviewer (sonnet) | Reads the diff for bugs and missed rules | Read-only (Read, Grep, Glob, Bash) | git diff, the step's "done when" | Bugs or rule breaks reach a commit |
| privacy-check (sonnet) | Looks for real figures, secrets, data files | Read-only (Read, Grep, Glob, Bash) | git status, staged diff | Real figures or secrets could be committed |
| deleter (sonnet) | Proposes deletions with the search that proves them | Read-only (Read, Grep, Glob); deletes nothing | The repo, its own searches | Dead files pile up |
| tech-tutor (sonnet) | Explains a finished step; private lesson page | Writes no repo files; publishes private artifact pages | A committed step and its code | No plain-words lesson for Kai |
| agent-visualizer (haiku) | Keeps this map current | Writes `docs/AGENT_MAP.md` only, plus the artifact page | Status from main; the slug here | The map goes stale |
| documenter (sonnet) | Journal, decision log, interview pack | Writes `docs/BUILD_JOURNAL.md`, `docs/DECISIONS.md`, `docs/private/`; Google Doc snapshots at milestones | Finished step, git log, design-critic points | No journal or decision record |
| version-keeper (sonnet) | Commits by topic; keeps CHANGELOG.md; never pushes | Commits by explicit path; writes `CHANGELOG.md` | reviewer and privacy-check passed (in the brief); type check passes | Messy history; a failing check could be committed |
| web-architect (opus) | Plans web steps; owns contracts, theme, packages, config | Writes `docs/WEB.md`, `web/lib/contracts/`, `web/lib/theme.ts`, package and config files | BUILD_STEPS step, WEB.md, current code; design-critic first for big choices | Server, ops and cafe views disagree on shapes |
| web-data (sonnet) | Queries and API routes that match the contracts | Writes `web/lib/server/`, `web/app/api/` | web-architect contracts and hand-off | Pages have no matching API |
| web-ui (sonnet) | Ops pages and shared components | Writes `web/app/page.tsx`, `layout.tsx`, `globals.css`, `web/app/ops/`, `web/app/crew/`, `web/components/` | web-architect and web-data hand-offs | Ops view missing or on the wrong shapes |
| cafe-3d (sonnet) | Look of the cafe view; character states | Writes `web/app/cafe/` (not room/), `web/app/styles/`, `web/lib/cafe/`, `web/public/cafe/`, `blender/`, `docs/CAFE_VIEW.md` | web-data API; CAFE_VIEW section 9 | No look, no character states |
| cafe-builder (sonnet) | Cafe room: layout, desks, props | Writes `web/lib/cafe/layout.ts`, `web/app/cafe/room/`, `blender/room/`, `web/public/cafe/room/` | cafe-3d's `Part` and mount point (cafe-3d runs first) | Agents have no room or desks |
| web-qa (sonnet) | Browser tests, accessibility, draw-call budget; never fixes app code | Writes `web/tests/`, `web/playwright.config.ts` | Finished pages; dev server on 127.0.0.1:3000 | Bugs reach Kai unchecked |

## Web crew file ownership (from `docs/WEB.md`; no path has two owners)

| Crew member | Owns |
| --- | --- |
| web-architect | `docs/WEB.md`, `web/lib/contracts/`, `web/lib/theme.ts`, `web/package.json`, `web/package-lock.json`, `web/next.config.ts`, `web/tsconfig.json`, `web/eslint.config.mjs` |
| web-data | `web/lib/server/` (incl. `crew/` and `ops/`), `web/app/api/` (incl. `crew/` and `ops/`) |
| web-ui | `web/app/page.tsx`, `web/app/layout.tsx`, `web/app/globals.css`, `web/app/ops/`, `web/app/crew/`, `web/components/` |
| cafe-3d | `web/app/cafe/` (not `room/`), `web/app/styles/`, `web/lib/cafe/` (not `layout.ts`), `web/public/cafe/` (not `room/`), `blender/` (not `room/`), `docs/CAFE_VIEW.md` |
| cafe-builder | `web/lib/cafe/layout.ts`, `web/app/cafe/room/`, `blender/room/`, `web/public/cafe/room/` |
| web-qa | `web/tests/`, `web/playwright.config.ts` |

## What changed

- 2026-12-17, step 7 batch (artifact version `1797500842-2b6b`, 09:47 UTC; status as of commit `c21ebf0`, committed 09:43 UTC):
  - Step 7 commits recorded: `168832e` (demo prices, price_history and drink_costs tools), `2618f87` (menu agent, robots check, code-only pricer), `9ba7c9a` (price plan and menu prices on the ops page), `c21ebf0` (D-036, menu and pricer rules, measured run), `c0e3e9f` (step 6 journal and crew map).
  - Step 7 ran: design-critic (found the missing price data, the seed trap), agent-director (menu agent on Haiku, pricer as code), the main assistant (Python), one real run ($0.155), web-architect, web-data, web-ui, reviewer on Python (4 must-fix, 8 should-fix, all fixed), web-qa (15 unit, 14 e2e; reported 68/64 pass), privacy-check (CLEAN), reviewer on web (no must-fix; 3 should-fix left open), version-keeper (five commits).
  - Working now: documenter (step 7 journal), tech-tutor (step 7 lesson), design-critic (step 8 plan), agent-visualizer (this update).
  - Cafe staff path now shows the step 7 flow (manager, three parallel scouts, merge, analyst, menu agent, pricer) in place of the step 6 flow.
  - Diagram 2 statuses updated; the web crew lane and the step order (with waits and same-time rules) are unchanged in shape.
  - Crew unchanged at 17 subagents (opus 4, sonnet 11, haiku 2), checked against the frontmatter of each file in `.claude/agents/`.
  - Not recorded: test-runner has no run in step 7. Platform-architect, deleter, cafe-3d and cafe-builder have no run in steps 5 to 7. They show as idle, not as passed.
  - The earlier step 6 lines are kept above as history; the step 6 path was previously shown on the page.
- 2026-12-17, step 6 batch (after commit `7f0f7ab`, 09:16 UTC): step 6 commits recorded; step 6 path added; cafe staff panel showed the step 6 path.
- 2026-12-17, step 5 batch (after commit `b00b028` at 08:52 UTC): step 5 path added to the cafe staff section; status updated; crew at 17 subagents.
- 2026-12-17, 08:39 UTC (overnight run, steps 3 and 4): status updated; platform-architect and tech-tutor moved to idle.
- 2026-12-17, 07:48 UTC (night run update): added `version-keeper`; added the commit and push flow; cafe room rebuilt by cafe-builder.
- 2026-12-17 (third update): added `agent-director`, `cafe-builder` and `deleter`; web crew order and cleanup and model-setup flows added.
- 2026-12-17 (second update): added `web-architect`, `web-data`, `web-ui`, `web-qa`; web crew lane added.
- 2026-12-17: refocused the map on the build crew; cafe staff diagram parked; added the now-working panel, hub diagram, step order and dependency table.
- 2026-12-16: first version (cafe staff diagram).
