# Agent map

Kept by the `agent-visualizer` subagent. Do not edit by hand; ask it to update the map instead.

- Artifact: "Open Kitchen agent map" (private to the owner)
- Slug: `b2947aa5-3429-4306-963a-25e10c018c55`
- Link: https://claude.ai/artifact/P41KZjaL4iAzXdQm3xAusS
- Last version: `1797499319-8594`
- Last updated: 2026-12-17, status as of commit `7f0f7ab` (09:16 UTC)
- Focus: the **build crew** (the main Claude Code assistant and the 17 subagents in `.claude/agents/`).
  The cafe staff path is on the page at Kai's request for steps 5 and 6 only. The rest of the cafe staff map is **parked** until Kai asks for it again.
- The artifact shows structure and the last recorded status. The live status page `/crew` (http://127.0.0.1:3000/crew, dev only, refreshes every 2 seconds) shows who is working right now.

## Diagram 2: how the crew works together (copy of the artifact)

Models: opus = big decisions, sonnet = building and writing, haiku = simple repeated jobs.
Status as of 2026-12-17, commit `7f0f7ab` (09:16 UTC), from the main assistant's list for the step 6 batch.
Working now: documenter (step 6 journal), tech-tutor (step 6 lesson), design-critic (step 7 plan), agent-visualizer (this update).
Ran recently in steps 5 and 6: agent-director, web-architect, web-data, web-ui, web-qa, reviewer, privacy-check, version-keeper.
Idle (no run recorded in steps 5 or 6): platform-architect, test-runner, deleter, cafe-3d, cafe-builder.

```mermaid
flowchart TB
    KAI(["Kai<br/>approves every commit and push"]) <-- "plan, diff: yes or no" --> MAIN["Main assistant<br/>plans, builds, starts the crew"]
    subgraph PLAN["Plan and decide"]
        CRIT["design-critic (opus) WORKING<br/>in: decision, out: options and a pick"]
        PLAT["platform-architect (opus) IDLE<br/>in: question, out: hosting plan"]
        DIR["agent-director (opus) RAN RECENTLY<br/>in: agent change, out: MODELS.md"]
    end
    subgraph CHECK["Check"]
        REV["reviewer (sonnet) RAN RECENTLY<br/>in: git diff, out: findings"]
        PRIV["privacy-check (sonnet) RAN RECENTLY<br/>in: staged diff, out: CLEAN or problems"]
        TEST["test-runner (haiku) IDLE<br/>in: built step, out: failures"]
        DEL["deleter (sonnet) IDLE<br/>in: repo, out: proposal for Kai"]
    end
    subgraph EXPL["Explain and record"]
        TUT["tech-tutor (sonnet) WORKING<br/>in: finished step, out: lesson"]
        VIS["agent-visualizer (haiku) WORKING<br/>in: status, out: this map"]
        DOC["documenter (sonnet) WORKING<br/>in: step, out: journal"]
        VK["version-keeper (sonnet) RAN RECENTLY<br/>in: diff, out: commits"]
    end
    subgraph WEB["Web crew (docs/WEB.md): one owner per folder, in this order"]
        WARCH["web-architect (opus) RAN RECENTLY<br/>WEB.md, contracts, config"]
        WDATA["web-data (sonnet) RAN RECENTLY<br/>lib/server, app/api"]
        WUI["web-ui (sonnet) RAN RECENTLY<br/>pages, ops, crew, components"]
        C3D["cafe-3d (sonnet) IDLE<br/>cafe look, styles, blender"]
        CB["cafe-builder (sonnet) IDLE<br/>cafe room only"]
        WQA["web-qa (sonnet) RAN RECENTLY<br/>tests only"]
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
    MAIN -- "web step + last hand-off note" --> WARCH
    WQA -. "hand-off notes, Request for owner" .-> MAIN
    classDef human fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef main fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef work fill:#0f6e6e,stroke:#0f6e6e,color:#fff;
    classDef ran fill:#ebe8e0,stroke:#1f1f1c,color:#111;
    classDef idle fill:#ffffff,stroke:#8a8a84,stroke-dasharray:5 4,color:#111;
```

Plain-text version (for a terminal). `*WORKING*` = running now, `[RAN RECENTLY]`, `[IDLE]`:

```
  Kai  (approves every commit and push)
   |  plan, diff -> yes / no
   v
  MAIN ASSISTANT  (plans, builds, starts the crew)
   |
   +-- PLAN AND DECIDE
   |     design-critic (opus)          *WORKING*      decision -> options and a pick
   |     platform-architect (opus)     [IDLE]         hosting question -> plan
   |     agent-director (opus)         [RAN RECENTLY] agent change -> MODELS.md
   |
   +-- CHECK
   |     reviewer (sonnet)             [RAN RECENTLY] git diff -> findings
   |     privacy-check (sonnet)        [RAN RECENTLY] staged diff -> CLEAN or problems
   |     test-runner (haiku)           [IDLE]         built step -> failures only
   |     deleter (sonnet)              [IDLE]         repo -> proposal, Kai approves
   |
   +-- EXPLAIN AND RECORD
   |     tech-tutor (sonnet)           *WORKING*      finished step -> lesson
   |     agent-visualizer (haiku)      *WORKING*      status -> this map
   |     documenter (sonnet)           *WORKING*      step -> journal
   |     version-keeper (sonnet)       [RAN RECENTLY] diff -> commits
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

Push guard (`.claude/settings.json`): `git push` asks first; force-push, `--force-with-lease`, rebase, `reset --hard`,
filter-branch, `commit --no-verify` / `-n` and `vercel` are denied. Claude is never a co-author (attribution is blank in settings).

Step 6 as run: design-critic and agent-director (plan) -> main assistant (Python side) -> web-architect -> web-data -> web-ui
-> web-architect (fields made required) -> web-qa -> reviewer and privacy-check -> version-keeper -> tech-tutor and documenter.
No test-runner run is recorded for step 6.

Step 5 as run: design-critic and agent-director (plan) -> web-architect -> web-data -> web-ui -> web-qa
-> reviewer and privacy-check (both passed; must-fixes applied before the commit) -> version-keeper -> tech-tutor and documenter.
Test runs were done directly by the main assistant. No test-runner run is recorded for step 5.

## Cafe staff: the step 6 path (on the page at Kai's request; the rest stays parked)

```
Mission ($1.00 cap, from the ops form)
  -> Manager (plain code, no model; splits by region, merges duplicates)
  -> 3 Scouts in parallel (Haiku 5.5; one per region; LangGraph Send; shared budget)
  -> Merge (code; duplicate leads left out of the findings)
  -> Analyst (Haiku 5.5; words only; score, band, rank in code)
  -> ops page (scout strip, merged leads, scores)
```

Source: `agents/cafe_agents/` (manager, graph, analyst). Cost detail: `docs/MODELS.md` and decision D-035.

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

- 2026-12-17, step 6 batch (artifact version `1797499319-8594`; status as of commit `7f0f7ab`, 09:16 UTC):
  - Step 6 commits recorded: `45d58a6` (journal for step 5), `e7317ba` (manager and three parallel scouts), `956cf1a` (scouts and merged leads on the ops page), `7f0f7ab` (D-035, mission budget and measured cost).
  - Correction for step 5: reviewer and privacy-check did run and pass, with reviewer's must-fixes applied before the commit. Step 5 test runs were done directly, not by test-runner. The earlier "no result recorded" is replaced.
  - Step 6 ran: design-critic (plan critique), agent-director (MODELS.md), the main assistant (Python side), web-architect, web-data, web-ui, web-architect (fields made required), web-qa (11 unit tests, 7 e2e tests, fake e2e run), reviewer (3 fixes), privacy-check (CLEAN), version-keeper (four commits).
  - Also ran: tech-tutor (step 5 lesson) and documenter (step 5 journal).
  - Working now: documenter (step 6 journal), tech-tutor (step 6 lesson), design-critic (step 7 plan), agent-visualizer (this update).
  - The cafe staff panel now shows the step 6 path (manager in code, three parallel scouts, merge, analyst) in place of the step 5 path.
  - Diagram 2 now lists each web crew member's owned folders and each box's inputs and outputs. The web crew lane runs left to right with one owner per folder.
  - Crew unchanged at 17 subagents (opus 4, sonnet 11, haiku 2), checked against the frontmatter of each file in `.claude/agents/`.
  - Not recorded: test-runner, platform-architect, deleter, cafe-3d and cafe-builder have no run in steps 5 or 6. They show as idle, not as passed.
- 2026-12-17, step 5 batch (after commit `b00b028` at 08:52 UTC): step 5 path added to the cafe staff section; status updated; crew at 17 subagents.
- 2026-12-17, 08:39 UTC (overnight run, steps 3 and 4): status updated; platform-architect and tech-tutor moved to idle.
- 2026-12-17, 07:48 UTC (night run update): added `version-keeper`; added the commit and push flow; cafe room rebuilt by cafe-builder.
- 2026-12-17 (third update): added `agent-director`, `cafe-builder` and `deleter`; web crew order and cleanup and model-setup flows added.
- 2026-12-17 (second update): added `web-architect`, `web-data`, `web-ui`, `web-qa`; web crew lane added.
- 2026-12-17: refocused the map on the build crew; cafe staff diagram parked; added the now-working panel, hub diagram, step order and dependency table.
- 2026-12-16: first version (cafe staff diagram).
