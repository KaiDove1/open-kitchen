# Agent map

Kept by the `agent-visualizer` subagent. Do not edit by hand; ask it to update the map instead.

- Artifact: "Open Kitchen agent map" (private to the owner)
- Slug: `b2947aa5-3429-4306-963a-25e10c018c55`
- Link: https://claude.ai/artifact/P41KZjaL4iAzXdQm3xAusS
- Last version: `1797502447-c300`
- Last updated: 2026-12-17, 10:14 UTC (artifact server time); status as of commit `db4a792`
- Focus: the **build crew** (the main Claude Code assistant and the 17 subagents in `.claude/agents/`).
  The cafe staff path is on the page at Kai's request for steps 5 to 8. The rest of the cafe staff map is **parked** until Kai asks for it again.
- The artifact shows structure and the last recorded status. The live status page `/crew` (http://127.0.0.1:3000/crew, dev only, refreshes every 2 seconds) shows who is working right now.

## Diagram 2: how the crew works together (copy of the artifact)

Models: opus = big decisions, sonnet = building and writing, haiku = simple repeated jobs.
Status as of 2026-12-17, commit `db4a792`, from the main assistant's list for the step 8 batch.
Working now: documenter (step 8 journal), tech-tutor (step 8 lesson), design-critic (step 9 plan), agent-visualizer (this update; not on the main assistant's list).
Ran recently in step 8: agent-director, web-architect, web-data, web-ui, web-qa, reviewer, privacy-check, version-keeper.
Idle (no run recorded in steps 5 to 8): platform-architect, test-runner (no run in step 8), deleter, cafe-3d, cafe-builder.

```mermaid
flowchart TB
    KAI(["Kai<br/>approves every commit and push"]) <-- "plan, diff: yes or no" --> MAIN["Main assistant<br/>plans, builds, starts the crew"]
    subgraph PLAN["Plan and decide"]
        CRIT["design-critic (opus) WORKING<br/>in: decision, out: options and a pick"]
        PLAT["platform-architect (opus) IDLE<br/>in: question, out: hosting plan"]
        DIR["agent-director (opus) RAN<br/>in: agent change, out: MODELS.md"]
    end
    subgraph CHECK["Check and commit"]
        REV["reviewer (sonnet) RAN<br/>in: git diff, out: findings"]
        PRIV["privacy-check (sonnet) RAN<br/>in: staged diff, out: CLEAN or problems"]
        TEST["test-runner (haiku) IDLE<br/>in: built step, out: failures"]
        DEL["deleter (sonnet) IDLE<br/>in: repo, out: proposal for Kai"]
        VK["version-keeper (sonnet) RAN<br/>in: diff, out: commits"]
    end
    subgraph EXPL["Explain and record"]
        TUT["tech-tutor (sonnet) WORKING<br/>in: finished step, out: lesson"]
        VIS["agent-visualizer (haiku) WORKING<br/>in: status, out: this map"]
        DOC["documenter (sonnet) WORKING<br/>in: step, out: journal"]
    end
    subgraph WEB["Web crew (docs/WEB.md): one owner per folder, in this order"]
        WARCH["web-architect (opus) RAN<br/>owns WEB.md, contracts, config"]
        WDATA["web-data (sonnet) RAN<br/>web/lib/server, web/app/api"]
        WUI["web-ui (sonnet) RAN<br/>web/app/ops, crew, components"]
        C3D["cafe-3d (sonnet) IDLE<br/>web/app/cafe (not room), styles, blender"]
        CB["cafe-builder (sonnet) IDLE<br/>cafe room only"]
        WQA["web-qa (sonnet) RAN<br/>web/tests only"]
        WARCH -- "contracts + plan" --> WDATA
        WDATA -- "working API" --> WUI
        WDATA -- "working API" --> C3D
        WUI -- "pages" --> WQA
        C3D -- "style" --> CB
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
    MAIN <-- "diff: commits" --> VK
    MAIN -- "web step out" --> WARCH
    WQA -. "hand-offs, Request for owner" .-> MAIN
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
   +-- CHECK AND COMMIT
   |     reviewer (sonnet)             [RAN]          git diff -> findings
   |     privacy-check (sonnet)        [RAN]          staged diff -> CLEAN or problems
   |     test-runner (haiku)           [IDLE]         built step -> failures only
   |     deleter (sonnet)              [IDLE]         repo -> proposal, Kai approves
   |     version-keeper (sonnet)       [RAN]          diff -> commits, never pushes
   |
   +-- EXPLAIN AND RECORD
   |     tech-tutor (sonnet)           *WORKING*      finished step -> lesson
   |     agent-visualizer (haiku)      *WORKING*      status -> this map
   |     documenter (sonnet)           *WORKING*      step -> journal
   |
   +-- WEB CREW (docs/WEB.md, one owner per folder, in this order)
         web-architect (opus)  [RAN]   contracts + plan -->  web-data (sonnet) [RAN]
              working API -->  web-ui (sonnet) [RAN]   --pages-->  web-qa (sonnet) [RAN]
              working API -->  cafe-3d (sonnet) [IDLE]  --style-->  cafe-builder (sonnet) [IDLE]  --room-->  web-qa
         Hand-offs and "Request for <owner>" go back to MAIN.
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

Waits and same-time rules: 2 waits for 1; 3 waits for 2; 4 waits for 3; 5a and 5b wait for 3 (and 4 if it runs); 6 waits for 5; 7 waits for 6; 8 waits for 7; 9a and 9b wait for 8. 5a with 5b, and 9a with 9b, run at the same time. web-ui may run with cafe-3d or cafe-builder; cafe-3d and cafe-builder never run at the same time. web-data and web-ui may run together when they own different folders (step 8 follow-up).

Push guard (`.claude/settings.json`): `git push` asks first; force-push, `--force-with-lease`, rebase, `reset --hard`, filter-branch, `commit --no-verify` / `-n` and `vercel` are denied. Claude is never a co-author (attribution is blank in settings).

Step 8 as run: design-critic (whitelist draft input, no attendance scaling, honest baseline) and agent-director (MODELS.md: forecaster as code, drafter on Haiku 5.5) -> main assistant (Python: forecaster, drafter, graph) -> one real run ($0.164) -> web-architect (contracts) -> web-data -> web-ui (ForecastPanel, DraftPanel) -> reviewer on Python (no must-fix, 6 should-fix, all fixed) -> web-qa (86 unit, 81 e2e) -> reviewer on web (no must-fix, 4 should-fix; fix status not recorded) + privacy-check (CLEAN) -> follow-up: web-architect -> web-data and web-ui in parallel -> web-qa (87 unit, 89 e2e) -> privacy-check (CLEAN) -> version-keeper (0a5356f, 373bed4, b100063, db4a792). No test-runner run is recorded for step 8.

Step 7 as run (earlier): design-critic and agent-director -> main assistant (Python) -> one real run ($0.155) -> web-architect -> web-data -> web-ui -> reviewer on Python (4 must-fix, 8 should-fix, all fixed) -> web-qa -> privacy-check (CLEAN) and reviewer on web -> version-keeper. No test-runner run is recorded for step 7.

## Cafe staff: the step 8 path (on the page at Kai's request; the rest stays parked)

```
Mission ($1.00 cap, from the ops form)
  -> Manager (plain code, no model; splits by region, merges duplicates)
  -> 3 Scouts in parallel (Haiku 5.5; one per region; shared budget)
  -> Merge (code; duplicate leads left out of the findings)
  -> Analyst (Haiku 5.5; words only; score, band, rank in code)
  -> Menu agent (Haiku 5.5; top lead's city; checked prices)
  -> Pricer (plain code; cited price plan; "Proposal only")
  -> Forecaster (plain code; cups per drink, staff, prep; no model)
  -> Drafter (code template + one Haiku 5.5 paragraph; nothing sent)
  -> ops page (scout strip, merged leads, scores, menu prices, price plan, forecast, draft)
```

One real step 8 run cost $0.164. Source: `agents/cafe_agents/` (manager, graph, analyst, menu, pricer, robots, forecaster, drafter). Cost detail: `docs/MODELS.md`; decisions D-035 (budget), D-036 (menu agent and pricer) and D-037 (forecaster and drafter).

## Who depends on whom

The full dependency table is on the artifact page. Crew tools and folders are unchanged since step 7; see `docs/MODELS.md` for models and tools and `docs/WEB.md` for folder owners.

## What changed

- 2026-12-17, step 8 batch (artifact version `1797502447-c300`, 10:14 UTC; status as of commit `db4a792`):
  - Step 8 commits recorded: `0a5356f` (step 7 journal and crew map), `373bed4` (forecaster and drafter added to the mission), `b100063` (forecast and draft panels on the ops page), `db4a792` (D-037, model record, architecture, measured run).
  - Step 8 ran: design-critic, agent-director, the main assistant (Python) and one real run ($0.164), web-architect, web-data, web-ui, reviewer on Python (no must-fix, 6 should-fix, all fixed), web-qa (86 unit, 81 e2e), reviewer on web (no must-fix, 4 should-fix; fix status not recorded), privacy-check (CLEAN), follow-up web-architect then web-data and web-ui in parallel, web-qa (87 unit, 89 e2e), privacy-check (CLEAN), version-keeper.
  - Working now: documenter (step 8 journal), tech-tutor (step 8 lesson), design-critic (step 9 plan), agent-visualizer (this update).
  - Diagram 2: version-keeper moved from "Explain and record" to "Check and commit". The web crew shows the folders each owner writes, with web-ui and cafe-3d side by side. The "Request for owner" route is shown as a dashed line back to the main assistant.
  - Cafe staff path now shows the step 8 flow (forecaster as code, drafter on Haiku 5.5). It replaces the step 7 path.
  - Crew unchanged at 17 subagents (opus 4, sonnet 11, haiku 2), checked against the frontmatter of each file in `.claude/agents/`. No model or tool changes since `c21ebf0`.
  - Not recorded: test-runner has no run in step 8. platform-architect, deleter, cafe-3d and cafe-builder have no run in steps 5 to 8; they show as idle, not as passed. Status of the 4 web should-fix items from the step 8 review is unknown.
- 2026-12-17, step 7 batch (artifact version `1797500842-2b6b`, 09:47 UTC; status as of commit `c21ebf0`): step 7 commits recorded (`168832e`, `2618f87`, `9ba7c9a`, `c21ebf0`, `c0e3e9f`); step 7 path on the cafe staff section; crew at 17 subagents.
- 2026-12-17, step 6 batch (after commit `7f0f7ab`, 09:16 UTC): step 6 commits recorded; step 6 cafe staff path added.
- 2026-12-17, step 5 batch (after commit `b00b028` at 08:52 UTC): step 5 path added to the cafe staff section; status updated; crew at 17 subagents.
- 2026-12-17, 08:39 UTC (overnight run, steps 3 and 4): status updated; platform-architect and tech-tutor moved to idle.
- 2026-12-17, 07:48 UTC (night run update): added `version-keeper`; added the commit and push flow; cafe room rebuilt by cafe-builder.
- 2026-12-17 (third update): added `agent-director`, `cafe-builder` and `deleter`; web crew order and cleanup and model-setup flows added.
- 2026-12-17 (second update): added `web-architect`, `web-data`, `web-ui`, `web-qa`; web crew lane added.
- 2026-12-17: refocused the map on the build crew; cafe staff diagram parked; added the now-working panel, hub diagram, step order and dependency table.
- 2026-12-16: first version (cafe staff diagram).
