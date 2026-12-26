# Agent map

Kept by the `agent-visualizer` subagent. Do not edit by hand; ask it to update the map instead.

- Artifact: "Open Kitchen agent map" (private to the owner)
- Slug: `b2947aa5-3429-4306-963a-25e10c018c55`
- Link: https://claude.ai/artifact/P41KZjaL4iAzXdQm3xAusS
- Last version: `1798227893-b19f`
- Last updated: 2026-12-25, 19:44 UTC (artifact server time). Status is from the main assistant's prompt for today's batch; the status itself has no time.
- Focus: the **build crew** (the main Claude Code assistant and the 18 subagents in `.claude/agents/`). General-purpose lanes are shown as one box with no count, because the status does not give their number.
  The cafe staff path is parked; it is not drawn on this page until Kai asks for it again.
- The artifact shows structure and the last recorded status. The live status page `/crew` (http://127.0.0.1:3000/crew, dev only, refreshes every 2 seconds) shows who is working right now.

## Diagram 2: how the crew works together (copy of the artifact)

Models: opus = big decisions, sonnet = building and writing, haiku = simple repeated jobs.
Status as of 2026-12-25 (today's batch), from the main assistant's prompt. Its own status was not given.
Working now: web-qa (video), tech-tutor, agent-visualizer, documenter.
Ran today: cafe-3d, web-ui, web-architect, cafe-builder, web-data, reviewer, privacy-check.
Idle (not in today's batch): design-critic, platform-architect, agent-director, test-runner, deleter, version-keeper, x-poster.

```mermaid
flowchart TB
    KAI(["Kai<br/>approves every commit and push"]) <-- "plan, diff: yes or no" --> MAIN["Main assistant<br/>plans, builds, starts the crew"]
    LANES["Lanes in worktrees"] -- "diff" --> REV
    subgraph PLAN["Plan and decide"]
        CRIT["design-critic (opus) IDLE<br/>in: decision, out: options and a pick"]
        PLAT["platform-architect (opus) IDLE<br/>in: question, out: plan"]
        DIR["agent-director (opus) IDLE<br/>in: agent change, out: MODELS.md"]
    end
    subgraph CHECK["Check and commit"]
        REV["reviewer (sonnet) RAN<br/>in: git diff, out: findings"]
        PRIV["privacy-check (sonnet) RAN<br/>in: staged diff, out: verdict"]
        TEST["test-runner (haiku) IDLE<br/>in: built step, out: failures"]
        DEL["deleter (sonnet) IDLE<br/>in: repo, out: proposal for Kai"]
        VK["version-keeper (sonnet) IDLE<br/>in: diff, out: commits"]
    end
    subgraph EXPL["Explain and record"]
        TUT["tech-tutor (sonnet) WORKING<br/>in: finished step, out: lesson"]
        VIS["agent-visualizer (haiku) WORKING<br/>in: status, out: this map"]
        DOC["documenter (sonnet) WORKING<br/>in: step, out: journal and README"]
        XP["x-poster (sonnet) IDLE<br/>in: git log, out: post draft"]
    end
    subgraph WEB["Web crew (docs/WEB.md), in this order"]
        WARCH["web-architect (opus) RAN<br/>owns WEB.md, contracts, config"]
        WDATA["web-data (sonnet) RAN<br/>server, API, replay, trace, demo export"]
        WUI["web-ui (sonnet) RAN<br/>pages, components, accessibility"]
        C3D["cafe-3d (sonnet) RAN<br/>cafe view, timeline, mission board wiring"]
        CB["cafe-builder (sonnet) RAN<br/>room, WALL_MAP, lamps"]
        WQA["web-qa (sonnet) WORKING<br/>web/tests, video capture"]
        WARCH -- "contracts, plan" --> WDATA
        WDATA -- "working API" --> WUI
        WDATA -- "API and replay clock" --> C3D
        C3D -- "style" --> CB
        WUI -- "pages" --> WQA
        CB -- "room" --> WQA
    end
    MAIN <-- "decision: options and pick" --> CRIT
    MAIN <-- "hosting question: plan" --> PLAT
    MAIN <-- "agent change: model, tools" --> DIR
    MAIN <-- "finished step: lesson" --> TUT
    MAIN <-- "crew status: this map" --> VIS
    MAIN <-- "step, decisions: journal" --> DOC
    MAIN <-- "daily: post draft" --> XP
    MAIN <-- "built step: failures only" --> TEST
    MAIN <-- "diff: findings" --> REV
    MAIN <-- "diff: verdict" --> PRIV
    MAIN <-- "cleanup: proposal, Kai approves" --> DEL
    MAIN <-- "diff: commits" --> VK
    MAIN -- "web step starts here" --> WARCH
    WQA -. "Request for owner" .-> MAIN
    classDef human fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef main fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef work fill:#0f6e6e,stroke:#0f6e6e,color:#fff;
    classDef ran fill:#f1e6cf,stroke:#8a5a14,color:#2b2112;
    classDef idle fill:#ffffff,stroke:#8a8a84,stroke-dasharray:5 4,color:#111;
    class TUT,VIS,DOC,WQA work;
    class REV,PRIV,WARCH,WDATA,WUI,C3D,CB ran;
    class CRIT,PLAT,DIR,TEST,DEL,VK,XP idle;
    class LANES main;
```

Plain-text version (for a terminal). `*WORKING*` = running now, `[RAN]` = ran today, `[IDLE]` = not in today's batch:

```
  Kai  (approves every commit and push)
   ^  plan, diff -> yes / no
   |
  MAIN ASSISTANT  (plans, builds, starts the crew)
   ^                                  LANES (worktrees): diff -> reviewer
   |
   +-- PLAN AND DECIDE
   |     design-critic (opus)          [IDLE]         decision -> options and a pick
   |     platform-architect (opus)     [IDLE]         hosting question -> plan
   |     agent-director (opus)         [IDLE]         agent change -> MODELS.md
   |
   +-- CHECK AND COMMIT
   |     reviewer (sonnet)             [RAN]          git diff -> findings
   |     privacy-check (sonnet)        [RAN]          staged diff -> verdict
   |     test-runner (haiku)           [IDLE]         built step -> failures only
   |     deleter (sonnet)              [IDLE]         repo -> proposal, Kai approves
   |     version-keeper (sonnet)       [IDLE]         diff -> commits, never pushes
   |
   +-- EXPLAIN AND RECORD
   |     tech-tutor (sonnet)           *WORKING*      finished step -> lesson
   |     agent-visualizer (haiku)      *WORKING*      status -> this map
   |     documenter (sonnet)           *WORKING*      step -> journal and README
   |     x-poster (sonnet)             [IDLE]         git log -> daily post draft
   |
   +-- WEB CREW (docs/WEB.md, one owner per folder, in this order)
         web-architect (opus)    [RAN]          contracts + plan
              -> web-data (sonnet)   [RAN]      API, replay clock, trace, demo export
              -> web-ui (sonnet)     [RAN]      pages, components, accessibility
              -> cafe-3d (sonnet)    [RAN]      cafe view, mission board wiring
                   cafe-3d style -> cafe-builder (sonnet) [RAN]  room, wall map, lamps
              -> web-qa (sonnet)     *WORKING*  tests, video capture
         "Request for <owner>" goes back to MAIN.
         web-ui and cafe-3d may run side by side (different folders);
         cafe-3d and cafe-builder never run at the same time.
```

## Diagram 3 (copy): the order of a build step

```
1 Plan (Kai and main assistant)
  -> 2 design-critic (big decisions only; not in today's batch)
  -> 3 Build (main assistant, a lane, or web crew in its order)
  -> 4 test-runner (failures only; not run today)
  -> 5 web-qa after each build round, then
       5a reviewer + 5b privacy-check (same time; both must pass)
  -> 6 Kai approves (in chat)
  -> 7 commit (by path; never pushes)
  -> 8 tech-tutor (lesson, after the commit)
  -> 9a agent-visualizer + 9b documenter (same time)
  -> 10 x-poster (daily post draft; after the commit; posts nothing)
```

Waits and same-time rules: 2 waits for 1; 3 waits for 2; 4 waits for 3; 5a and 5b wait for 3 (and 4 if it runs); 6 waits for 5; 7 waits for 6; 8 waits for 7; 9a and 9b wait for 8; 10 waits for 7. 5a with 5b, and 9a with 9b, run at the same time. web-ui may run with cafe-3d or cafe-builder; cafe-3d and cafe-builder never run at the same time. web-data and web-ui may run together when they own different folders.

Push guard (`.claude/settings.json`): `git push` asks first; force-push, `--force-with-lease`, rebase, `reset --hard`, filter-branch, `commit --no-verify` / `-n` and `vercel` are denied. Claude is never a co-author (attribution is blank in settings).

## Who depends on whom

The full dependency table is on the artifact page (18 subagents plus the main assistant). General-purpose lanes are not in it: their tools and model are not in `.claude/agents/`, so they are unknown.

## What changed

- 2026-12-25, today's batch (artifact version `1798227893-b19f`, 19:44 UTC artifact server time; status from the main assistant's prompt):
  - Rounds in order: demo re-record checks (web-qa, cafe-3d, reviewer, privacy-check); injection eval (reviewer, privacy-check); features round (cafe-builder, web-architect, cafe-builder, cafe-3d in one lane, alongside web-data, web-ui, documenter; commit 818b18e); checks (web-qa, reviewer, privacy-check); fix round (web-ui, cafe-3d, web-architect at once, then web-qa, reviewer, privacy-check); narrow-screen pins (cafe-3d, web-qa).
  - Working now: web-qa (video), tech-tutor, agent-visualizer, documenter.
  - Map changes: the 17-lane box is now "Lanes in worktrees" with no count; the old lane table was removed (today's count is not in the status); the dependency table lists web/lib/trace/ under web-data (from docs/WEB.md); the x-poster row is kept.
  - Crew files: 18 subagents, the same set as on 2026-12-19. Models and tools checked against each file's frontmatter, unchanged (opus 4, sonnet 12, haiku 2).
  - Not recorded: the commit's author crew member; whether test-runner, design-critic or version-keeper ran outside the rounds; the number and models of the general-purpose lanes; the main assistant's own status.
  - Watch-points: none given in the status.
- 2026-12-19, tonight's batch (artifact version `1797710234-240b`): cafe-builder (Eastern Time clock, matcha cart, sockets), cafe-3d (energy cords), web-qa (tests), reviewer and privacy-check (clean), design-critic (swarm plan critique), documenter (README showcase and interview tour). 17 lanes were running; x-poster was added to the map as idle.
- 2026-12-17, step 13 batch: public demo `/demo` (D-042). Step 13 built, not ticked.
- 2026-12-17, step 12 batch: cafe view (D-041).
- 2026-12-17, step 11 batch: replay and map (D-040); new folder `web/lib/replay/` owned by web-data.
- 2026-12-17 and 2026-12-16: steps 7 to 10 (checker, approvals, scoreboard, the cafe staff path) and the first versions of the map. Details are in the git history of this file.
