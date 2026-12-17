# Agent map

Kept by the `agent-visualizer` subagent. Do not edit by hand; ask it to update the map instead.

- Artifact: "Open Kitchen agent map" (private to the owner)
- Slug: `b2947aa5-3429-4306-963a-25e10c018c55`
- Link: https://claude.ai/artifact/P41KZjaL4iAzXdQm3xAusS
- Last version: `1797496791-8e91`
- Last updated: 2026-12-17, 08:39 UTC
- Focus: the **build crew** (the main Claude Code assistant and the 17 subagents in `.claude/agents/`).
  The map of the cafe's product agents (manager, scouts, analyst and the rest) is **parked** until Kai asks for it again.
- The artifact shows structure. The live status page `/crew` (http://127.0.0.1:3000/crew, dev only, refreshes every 2 seconds) shows who is working right now.

## Diagram 2: how the crew works together (copy of the artifact)

Models: opus = big decisions, sonnet = building and writing, haiku = simple repeated jobs.
Status as of 2026-12-17, 08:39 UTC: from the main assistant for the overnight run on branch `overnight-2026-12-17`. Working now: documenter, agent-visualizer. Ran recently in steps 3 and 4: design-critic, reviewer, privacy-check, version-keeper, web-architect, web-data, web-ui, web-qa. The rest are idle.

```mermaid
flowchart TB
    KAI(["Kai<br/>approves every commit and push"]):::human <-- "plan, diff: yes or no" --> MAIN["Main assistant<br/>plans, builds, starts the crew"]:::main
    subgraph PLAN["Plan and decide"]
        CRIT["design-critic (opus)<br/>decision: options and a pick"]:::ran
        PLAT["platform-architect (opus)<br/>hosting question: plan"]:::idle
        DIR["agent-director (opus)<br/>agent change: model, tools"]:::idle
    end
    subgraph CHECK["Check"]
        TEST["test-runner (haiku)<br/>built step: failures only"]:::idle
        REV["reviewer (sonnet)<br/>diff: findings"]:::ran
        PRIV["privacy-check (sonnet)<br/>diff: CLEAN or problems"]:::ran
        DEL["deleter (sonnet, proposes only)<br/>cleanup: proposal"]:::idle
    end
    subgraph EXPL["Explain and record"]
        TUT["tech-tutor (sonnet)<br/>finished step: lesson"]:::idle
        VIS["agent-visualizer (haiku)<br/>crew status: this map"]:::work
        DOC["documenter (sonnet)<br/>step, decisions: journal"]:::work
        VK["version-keeper (sonnet)<br/>finished batch: commits, CHANGELOG"]:::ran
    end
    subgraph WEB["Web crew (docs/WEB.md): one owner per folder, in this order"]
        WARCH["web-architect (opus)<br/>plan, contracts, config"]:::ran
        WDATA["web-data (sonnet)<br/>lib/server, app/api"]:::ran
        WUI["web-ui (sonnet)<br/>ops view, crew page, components"]:::ran
        C3D["cafe-3d (sonnet)<br/>cafe look, characters"]:::idle
        CB["cafe-builder (sonnet)<br/>cafe room"]:::idle
        WQA["web-qa (sonnet)<br/>browser tests"]:::ran
        WARCH -- "contracts + plan" --> WDATA
        WDATA -- "working API" --> WUI
        WDATA -- "working API" --> C3D
        C3D -- "style, effects" --> CB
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
    MAIN -- "web step + last hand-off note" --> WARCH
    WEB -. "hand-off notes, Request for owner" .-> MAIN
    WQA -- "report" --> TEST
    classDef human fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef main fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef work fill:#b42318,stroke:#b42318,color:#fff;
    classDef ran fill:#1f1f1d,stroke:#1f1f1d,color:#fff;
    classDef idle fill:#ffffff,stroke:#8a8a85,stroke-dasharray:5 4,color:#111;
```

Plain-text version (for a terminal). Red = working now, [dark] = ran recently, plain = idle:

```
  Kai  (approves every commit and push)
   |  plan, diff -> yes / no
   v
  MAIN ASSISTANT  (plans, builds, starts the crew)
   |
   +-- PLAN AND DECIDE ----------- CHECK -------------------- EXPLAIN AND RECORD
   |   design-critic (opus)         test-runner (haiku)       tech-tutor (sonnet)
   |     [ran recently]              [idle]                     [idle]
   |   platform-architect (opus)    reviewer (sonnet)         agent-visualizer (haiku)
   |     [idle]                      [ran recently]             *working*
   |   agent-director (opus)        privacy-check (sonnet)    documenter (sonnet)
   |     [idle]                      [ran recently]             *working*
   |                                deleter (sonnet)          version-keeper (sonnet)
   |                                  [idle]                     [ran recently]
   |
   +-- WEB CREW (docs/WEB.md, one owner per folder, in this order)
       Main sends a web step and the last hand-off note down;
       hand-off notes and "Request for <owner>" come back up.

       web-architect (opus) [ran] --contracts + plan--> web-data (sonnet) [ran]
                                                          |-- working API --> web-ui (sonnet) [ran] --pages--+
                                                          '-- working API --> cafe-3d (sonnet) [idle]         |
                                                                --style, effects--> cafe-builder (sonnet) [idle]
                                                                --room--> web-qa (sonnet) [ran] <-----------+
                                                                web-qa --report--> test-runner [idle]
```

## Diagram 4 (copy): the order of a build step

```
Plan -> [design-critic, big decisions only] -> Build -> test-runner
     -> (reviewer + privacy-check, same time) -> Kai approves
     -> version-keeper commits (brief says reviewer and privacy-check passed)
     -> main assistant pushes ONLY after Kai's yes (settings ask on git push)
     -> tech-tutor (after the commit, not the push)
     -> (agent-visualizer + documenter, same time)

Build when web/ is touched:
web-architect -> web-data -> (web-ui  |  cafe-3d -> cafe-builder) -> web-qa
     -> test-runner, then reviewer + privacy-check
```

Push guard (`.claude/settings.json`): `git push` asks first; force-push, `--force-with-lease`, rebase, `reset --hard`,
filter-branch, `commit --no-verify` / `-n` and `vercel` are denied. Claude is never a co-author (attribution is blank in settings).

Web crew file ownership (from `docs/WEB.md`; no path has two owners):

| Crew member | Owns |
| --- | --- |
| web-architect | `docs/WEB.md`, `web/lib/contracts/`, `web/lib/theme.ts`, `web/package.json`, `web/package-lock.json`, `web/next.config.ts`, `web/tsconfig.json`, `web/eslint.config.mjs` |
| web-data | `web/lib/server/` (incl. `crew/` and `ops/`), `web/app/api/` (incl. `crew/` and `ops/`) |
| web-ui | `web/app/page.tsx`, `web/app/layout.tsx`, `web/app/globals.css`, `web/app/ops/`, `web/app/crew/`, `web/components/` |
| cafe-3d | `web/app/cafe/` (not `room/`), `web/app/styles/`, `web/lib/cafe/` (not `layout.ts`), `web/public/cafe/` (not `room/`), `blender/` (not `room/`), `docs/CAFE_VIEW.md` |
| cafe-builder | `web/lib/cafe/layout.ts`, `web/app/cafe/room/`, `blender/room/`, `web/public/cafe/room/` |
| web-qa | `web/tests/`, `web/playwright.config.ts` |

## What changed

- 2026-12-17, 08:39 UTC (overnight run, steps 3 and 4): status updated. Working now: documenter (journal for steps 3 and 4)
  and agent-visualizer (this map). platform-architect and tech-tutor moved to idle. Ran recently in the batch: design-critic,
  web-architect, web-data, web-ui, web-qa, reviewer (three runs), privacy-check, version-keeper. Five commits on
  `overnight-2026-12-17`: 88f91f4, e865044 (step 3), 745a554, ef64c54, 5c271e7 (step 4). Not pushed.
  Diagram 2 boxes now show the status: dark for ran recently, red for working. The cafe staff status (scout, worker) is
  not on this map because that map is parked. The page was first updated at 08:39 UTC; the time came from the publish record.
- 2026-12-17, 07:48 UTC (night run update): crew is now 17 subagents (was 16). Added `version-keeper` (sonnet, explain and
  record): topic commits, `CHANGELOG.md`, tags, push advice; never pushes. Added the "commit and push" flow (reviewer and
  privacy-check pass, version-keeper commits, main assistant pushes only after Kai's yes). Models: opus 4, sonnet 11, haiku 2.
  Diagram 2 now shows what each member takes in and what it returns. The cafe room was rebuilt as a coffee shop by cafe-builder
  (reported by the main assistant); `/cafe/room/concepts` is a new dev-only page (owner cafe-builder). Status: unattended
  night run; documenter, tech-tutor, platform-architect and agent-visualizer working.
- 2026-12-17 (third update): crew is now 16 subagents. Added `agent-director` (plan and decide, opus), `cafe-builder`
  (web crew, sonnet) and `deleter` (check, sonnet). Web crew order is web-architect, web-data, web-ui beside cafe-3d then
  cafe-builder, then web-qa, then the checks. `platform-architect` lost shell access. Added a cleanup flow and a model-setup
  flow. Header now points to `/crew` for live status. No status was given for this update, so all members show as idle.
- 2026-12-17 (second update): four new subagents `web-architect`, `web-data`, `web-ui`, `web-qa`. With `cafe-3d`
  they form the web crew (`docs/WEB.md`), drawn as its own lane with its order and owned folders. `cafe-3d` moved
  out of "Plan and decide". Added the "Request for <owner>" route and a web crew section. `documenter` finished its first batch.
- 2026-12-17: refocused the map on the build crew. The cafe staff diagram is parked and removed from the artifact.
  Added a "Now working" panel, the hub diagram, the build step order and a dependency table.
  `documenter` joined the crew. `cafe-3d` ran twice on 2026-12-16 (room layout and look; Blender workflow);
  `design-critic` critiqued starting the 3D room early (recommended a strict 4-hour Blender session after step 1).
- 2026-12-16: first version (cafe staff diagram). Step 1 schema and `cafe_agents/db.py` written, not ticked.
  `web/` scaffolded with Next.js and an empty `/cafe` page. `agent-visualizer` added to `.claude/agents/`.
