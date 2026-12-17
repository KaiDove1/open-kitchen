# Agent map

Kept by the `agent-visualizer` subagent. Do not edit by hand; ask it to update the map instead.

- Artifact: "Open Kitchen agent map" (private to the owner)
- Slug: `b2947aa5-3429-4306-963a-25e10c018c55`
- Link: https://claude.ai/artifact/P41KZjaL4iAzXdQm3xAusS
- Last version: `1797485775-e8eb`
- Last updated: 2026-12-17 (time not recorded)
- Focus: the **build crew** (the main Claude Code assistant and the 16 subagents in `.claude/agents/`).
  The map of the cafe's product agents (manager, scouts, analyst and the rest) is **parked** until Kai asks for it again.
- The artifact shows structure. The live status page `/crew` (http://localhost:3000/crew, dev only, refreshes every 2 seconds) shows who is working right now.

## Diagram 2: how the crew works together (copy of the artifact)

Models: opus = big decisions, sonnet = building and writing, haiku = simple repeated jobs.
Status as of 2026-12-17: no status was given by the main assistant, so every member is shown as idle.

```mermaid
flowchart TB
    KAI(["Kai<br/>approves every commit"]):::human <-- "plan, diff → yes / no" --> MAIN["Main assistant<br/>plans, builds, starts all"]:::main
    subgraph PLAN["Plan and decide"]
        CRIT["design-critic<br/>opus"]:::idle
        PLAT["platform-architect<br/>opus, no shell"]:::idle
        DIR["agent-director<br/>opus"]:::idle
    end
    subgraph EXPL["Explain and record"]
        TUT["tech-tutor<br/>sonnet"]:::idle
        VIS["agent-visualizer<br/>haiku"]:::idle
        DOC["documenter<br/>sonnet"]:::idle
    end
    subgraph CHECK["Check"]
        TEST["test-runner<br/>haiku"]:::idle
        REV["reviewer<br/>sonnet"]:::idle
        PRIV["privacy-check<br/>sonnet"]:::idle
        DEL["deleter<br/>sonnet, proposes only"]:::idle
    end
    subgraph WEB["Web crew (docs/WEB.md): one owner per folder, in this order"]
        WARCH["web-architect<br/>opus"]:::idle
        WDATA["web-data<br/>sonnet"]:::idle
        WUI["web-ui<br/>sonnet"]:::idle
        C3D["cafe-3d<br/>sonnet"]:::idle
        CB["cafe-builder<br/>sonnet"]:::idle
        WQA["web-qa<br/>sonnet"]:::idle
        WARCH -- "contracts + plan" --> WDATA
        WDATA -- "working API" --> WUI
        WDATA -- "working API" --> C3D
        C3D -- "style + effects" --> CB
        WUI -- "pages" --> WQA
        CB -- "room" --> WQA
    end
    MAIN <-- "decision → options + pick" --> CRIT
    MAIN <-- "hosting question → plan" --> PLAT
    MAIN <-- "agent change → model, tools" --> DIR
    MAIN <-- "finished step → lesson" --> TUT
    MAIN <-- "crew status → this map" --> VIS
    MAIN <-- "step, decisions → journal" --> DOC
    MAIN <-- "built step → failures only" --> TEST
    MAIN <-- "diff → findings" --> REV
    MAIN <-- "diff → CLEAN or problems" --> PRIV
    MAIN <-- "cleanup → proposal, Kai approves" --> DEL
    MAIN -- "web step + last hand-off note" --> WEB
    WEB -. "hand-off notes, Request for owner" .-> MAIN
    WQA -- "report" --> TEST
    VIS -. "map link (docs/AGENT_MAP.md)" .-> DOC
    classDef human fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef main fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef working fill:#e4002b,stroke:#e4002b,color:#fff;
    classDef ran fill:#111,stroke:#111,color:#fff;
    classDef idle fill:#ffffff,stroke:#8a8a8a,stroke-dasharray:5 4,color:#111;
```

Plain-text version (for a terminal):

```
  Kai  (approves every commit)
   │  plan, diff -> yes / no
   ▼
  MAIN ASSISTANT  (plans, builds, starts all)
   │
   ├── PLAN AND DECIDE ──────────── EXPLAIN AND RECORD ──────── CHECK
   │   design-critic (opus)         tech-tutor (sonnet)         test-runner (haiku)
   │   platform-architect (opus)   agent-visualizer (haiku)    reviewer (sonnet)
   │   agent-director (opus)       documenter (sonnet)         privacy-check (sonnet)
   │                                                           deleter (sonnet)
   │
   └── WEB CREW (docs/WEB.md, one owner per folder)
       web-architect (opus) --contracts + plan--> web-data (sonnet)
                                                    ├-- working API --> web-ui (sonnet) --pages--------┐
                                                    └-- working API --> cafe-3d (sonnet)               │
                                                                          └-- style + effects -->      │
                                                                              cafe-builder (sonnet)    │
                                                                              └-- room --------------┴--> web-qa (sonnet) --report--> test-runner
   MAIN <-> WEB CREW: "web step + last hand-off note" goes down;
                      "hand-off notes, Request for <owner>" comes back up.
```

## Diagram 4 (copy): the order of a build step

```
Plan -> [design-critic, big decisions only] -> Build -> test-runner
     -> (reviewer + privacy-check, same time) -> Kai approves -> Commit
     -> tech-tutor -> (agent-visualizer + documenter, same time)

Build when web/ is touched:
web-architect -> web-data -> (web-ui  |  cafe-3d -> cafe-builder) -> web-qa
     -> test-runner, then reviewer + privacy-check
```

Web crew file ownership (from `docs/WEB.md`; no path has two owners):

| Crew member | Owns |
| --- | --- |
| web-architect | `docs/WEB.md`, `web/lib/contracts/`, `web/lib/theme.ts`, `web/package.json`, `web/package-lock.json`, `web/next.config.ts`, `web/tsconfig.json`, `web/eslint.config.mjs` |
| web-data | `web/lib/server/` (incl. `crew/`), `web/app/api/` (incl. `crew/`) |
| web-ui | `web/app/page.tsx`, `web/app/layout.tsx`, `web/app/globals.css`, `web/app/ops/`, `web/app/crew/`, `web/components/` |
| cafe-3d | `web/app/cafe/` (not `room/`), `web/app/styles/`, `web/lib/cafe/` (not `layout.ts`), `web/public/cafe/` (not `room/`), `blender/` (not `room/`), `docs/CAFE_VIEW.md` |
| cafe-builder | `web/lib/cafe/layout.ts`, `web/app/cafe/room/`, `blender/room/`, `web/public/cafe/room/` |
| web-qa | `web/tests/`, `web/playwright.config.ts` |

## What changed

- 2026-12-17 (third update): crew is now 16 subagents. Added `agent-director` (plan and decide, opus), `cafe-builder`
  (web crew, sonnet) and `deleter` (check, sonnet). Every member shows its model (opus 4, sonnet 10, haiku 2).
  Web crew order is web-architect, web-data, web-ui beside cafe-3d then cafe-builder, then web-qa, then the checks.
  `platform-architect` lost shell access. Added a cleanup flow and a model-setup flow. Header now points to `/crew` for live status.
  No status was given for this update, so all members show as idle.
- 2026-12-17 (second update): four new subagents `web-architect`, `web-data`, `web-ui`, `web-qa`. With `cafe-3d`
  they form the web crew (`docs/WEB.md`), drawn as its own lane with its order and owned folders. `cafe-3d` moved
  out of "Plan and decide". Added the "Request for <owner>" route and a web crew section. `documenter` finished its first batch.
- 2026-12-17: refocused the map on the build crew. The cafe staff diagram is parked and removed from the artifact.
  Added a "Now working" panel, the hub diagram, the build step order and a dependency table.
  `documenter` joined the crew. `cafe-3d` ran twice on 2026-12-16 (room layout and look; Blender workflow);
  `design-critic` critiqued starting the 3D room early (recommended a strict 4-hour Blender session after step 1).
- 2026-12-16: first version (cafe staff diagram). Step 1 schema and `cafe_agents/db.py` written, not ticked.
  `web/` scaffolded with Next.js and an empty `/cafe` page. `agent-visualizer` added to `.claude/agents/`.
