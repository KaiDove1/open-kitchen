# Agent map

Kept by the `agent-visualizer` subagent. Do not edit by hand; ask it to update the map instead.

- Artifact: "Open Kitchen agent map" (private to the owner)
- Slug: `b2947aa5-3429-4306-963a-25e10c018c55`
- Link: https://claude.ai/artifact/P41KZjaL4iAzXdQm3xAusS
- Last version: `1797512365-9cee`
- Last updated: 2026-12-17, 12:59 UTC (artifact server time; step 12 commits `e8313e4`, `05714d9`, `512e635`); status as of commit `512e635`
- Focus: the **build crew** (the main Claude Code assistant and the 17 subagents in `.claude/agents/`).
  The cafe staff path is on the page at Kai's request for steps 5 to 12. The rest of the cafe staff map is **parked** until Kai asks for it again.
- The artifact shows structure and the last recorded status. The live status page `/crew` (http://127.0.0.1:3000/crew, dev only, refreshes every 2 seconds) shows who is working right now.

## Diagram 2: how the crew works together (copy of the artifact)

Models: opus = big decisions, sonnet = building and writing, haiku = simple repeated jobs.
Status as of 2026-12-17, commit `512e635` (step 12 batch), from the main assistant's list.
Working now: version-keeper (step 12 records), documenter (step 12 journal), tech-tutor (step 12 lesson), agent-visualizer (this update).
Ran recently in step 12: design-critic (cafe view plan, D-041), web-architect, web-data, cafe-builder (first run), cafe-3d (first run), web-ui, web-qa, reviewer and privacy-check (step 12 diff and fix delta).
Idle (no run recorded lately): platform-architect, agent-director, test-runner (no run in steps 7 to 12), deleter.

```mermaid
flowchart TB
    KAI(["Kai<br/>approves every commit and push"]) <-- "plan, diff: yes or no" --> MAIN["Main assistant<br/>plans, builds, starts the crew"]
    subgraph PLAN["Plan and decide"]
        CRIT["design-critic (opus) RAN<br/>in: decision, out: options and a pick"]
        PLAT["platform-architect (opus) IDLE<br/>in: question, out: hosting plan"]
        DIR["agent-director (opus) IDLE<br/>in: agent change, out: MODELS.md"]
    end
    subgraph CHECK["Check and commit"]
        REV["reviewer (sonnet) RAN<br/>in: git diff, out: findings"]
        PRIV["privacy-check (sonnet) RAN<br/>in: staged diff, out: CLEAN or problems"]
        TEST["test-runner (haiku) IDLE<br/>in: built step, out: failures"]
        DEL["deleter (sonnet) IDLE<br/>in: repo, out: proposal for Kai"]
        VK["version-keeper (sonnet) WORKING<br/>in: diff, out: commits"]
    end
    subgraph EXPL["Explain and record"]
        TUT["tech-tutor (sonnet) WORKING<br/>in: finished step, out: lesson"]
        VIS["agent-visualizer (haiku) WORKING<br/>in: status, out: this map"]
        DOC["documenter (sonnet) WORKING<br/>in: step, out: journal"]
    end
    subgraph WEB["Web crew (docs/WEB.md): one owner per folder, in this order"]
        WARCH["web-architect (opus) RAN<br/>owns WEB.md, contracts, config"]
        WDATA["web-data (sonnet) RAN<br/>web/lib/server, web/app/api, web/lib/replay"]
        WUI["web-ui (sonnet) RAN<br/>ops, crew, replay pages, components"]
        C3D["cafe-3d (sonnet) RAN<br/>cafe view (not room), timeline module"]
        CB["cafe-builder (sonnet) RAN<br/>cafe room and WALL_MAP"]
        WQA["web-qa (sonnet) RAN<br/>web/tests only"]
        WARCH -- "contracts + plan" --> WDATA
        WDATA -- "working API" --> WUI
        WDATA -- "working API + replay clock" --> C3D
        C3D -- "timeline module" --> WUI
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
    WQA -. "Request for owner" .-> MAIN
    classDef human fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef main fill:#ffffff,stroke:#111,stroke-width:3px,color:#111;
    classDef work fill:#0f6e6e,stroke:#0f6e6e,color:#fff;
    classDef ran fill:#f1e6cf,stroke:#8a5a14,color:#2b2112;
    classDef idle fill:#ffffff,stroke:#8a8a84,stroke-dasharray:5 4,color:#111;
    class TUT,VIS,DOC,VK work;
    class CRIT,REV,PRIV,WARCH,WDATA,WUI,C3D,CB,WQA ran;
    class PLAT,DIR,TEST,DEL idle;
```

Plain-text version (for a terminal). `*WORKING*` = running now, `[RAN]` = ran recently, `[IDLE]` = no run recorded lately:

```
  Kai  (approves every commit and push)
   |  plan, diff -> yes / no
   v
  MAIN ASSISTANT  (plans, builds, starts the crew)
   |
   +-- PLAN AND DECIDE
   |     design-critic (opus)          [RAN]          decision -> options and a pick
   |     platform-architect (opus)     [IDLE]         hosting question -> plan
   |     agent-director (opus)         [IDLE]         agent change -> MODELS.md
   |
   +-- CHECK AND COMMIT
   |     reviewer (sonnet)             [RAN]          git diff -> findings
   |     privacy-check (sonnet)        [RAN]          staged diff -> CLEAN or problems
   |     test-runner (haiku)           [IDLE]         built step -> failures only
   |     deleter (sonnet)              [IDLE]         repo -> proposal, Kai approves
   |     version-keeper (sonnet)       *WORKING*      diff -> commits, never pushes
   |
   +-- EXPLAIN AND RECORD
   |     tech-tutor (sonnet)           *WORKING*      finished step -> lesson
   |     agent-visualizer (haiku)      *WORKING*      status -> this map
   |     documenter (sonnet)           *WORKING*      step -> journal
   |
   +-- WEB CREW (docs/WEB.md, one owner per folder, in this order)
         web-architect (opus)  [RAN]  contracts + plan -->  web-data (sonnet) [RAN]
              web/lib/replay: written by web-data, read by web-ui and cafe-3d
              working API -->  web-ui (sonnet) [RAN]
              working API + replay clock -->  cafe-3d (sonnet) [RAN]
              cafe-3d timeline module -->  web-ui
              cafe-3d style -->  cafe-builder (sonnet) [RAN]  --room-->  web-qa (sonnet) [RAN]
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

Waits and same-time rules: 2 waits for 1; 3 waits for 2; 4 waits for 3; 5a and 5b wait for 3 (and 4 if it runs); 6 waits for 5; 7 waits for 6; 8 waits for 7; 9a and 9b wait for 8. 5a with 5b, and 9a with 9b, run at the same time. web-ui may run with cafe-3d or cafe-builder; cafe-3d and cafe-builder never run at the same time. web-data and web-ui may run together when they own different folders.

Push guard (`.claude/settings.json`): `git push` asks first; force-push, `--force-with-lease`, rebase, `reset --hard`, filter-branch, `commit --no-verify` / `-n` and `vercel` are denied. Claude is never a co-author (attribution is blank in settings).

Step 12 as run: design-critic (cafe view plan, D-041) → web-architect (plan and contracts) → web-data and cafe-builder in parallel (cafe-builder for WALL_MAP) → cafe-3d (timeline module and cafe replay room) → web-ui (toggle, staff list, agent panel) → web-qa (no bugs) → reviewer and privacy-check in parallel → cafe-3d and web-ui fixes in parallel → web-qa (unit 172 of 172; e2e 151 of 151; 88 draw calls at the busiest moment) → reviewer and privacy-check on the fix delta (both clear) → commits `e8313e4` (app), `05714d9` (tests), `512e635` (docs and plan tick). None pushed. This is the first run of cafe-3d and cafe-builder.

Step 11 as run: design-critic (replay plan, D-040) → web-architect (plan and routes) → web-data → web-ui → web-qa (3 bugs) → web-ui and web-data in parallel (fixes) → web-qa (arrow-key bug) → web-ui → web-qa, reviewer and privacy-check in parallel → web-architect (contract text) → web-ui and web-data in parallel → web-qa (final: unit 131 of 131, e2e 127 pass) → commits `ccc6cdb` (tests), `c1dd549` (D-040, WEB.md, plan tick) and `50b948f` (app code). No test-runner run is recorded for step 11.

Step 10 as run (earlier): documenter, agent-visualizer and tech-tutor (step 9 records) -> design-critic (step 10 eval plan) -> reviewer and privacy-check (step 9 docs, commit `d0740b5`) -> agent-director (checker model: proposes Opus 5.5, waits on Kai) -> reviewer and privacy-check (step 10 diff) -> commits `880cc23` and `cd63422`. No test-runner run is recorded for step 10.

Step 9 as run (earlier): design-critic (step 9 plan), agent-director (checker row in MODELS.md) and agent-visualizer (step 8 map) -> reviewer on Python while web-architect planned contracts -> web-data -> web-ui -> web-qa -> reviewer on web and Python fixes, and privacy-check -> web-architect (follow-up contracts) -> web-data -> web-ui -> web-qa -> reviewer on the final diff, and privacy-check (CLEAN) -> version-keeper (five step 9 commits, never pushed: c9a2a4c, 5a0d626, 79d0179, dd87cd6, bdb8544). No test-runner run is recorded for step 9.

Step 8 as run (earlier): design-critic and agent-director -> main assistant (Python) -> one real run ($0.164) -> web crew -> reviewer and privacy-check -> follow-up -> version-keeper (0a5356f, 373bed4, b100063, db4a792).

## Cafe staff: the step 10 path (on the page at Kai's request; the rest stays parked)

The path is unchanged from step 9.

```
Mission ($1.00 cap, from the ops form; demo missions take the same path at $0)
  -> Manager (code; splits by region, merges duplicates)
  -> 3 Scouts in parallel (Haiku 5.5; one per region; shared budget)
  -> Merge (code; duplicate leads left out)
  -> Analyst (Haiku 5.5; words only; score, band, rank in code)
  -> Menu agent (Haiku 5.5; checked prices)
  -> Pricer (code; cited price plan; "Proposal only")
  -> Forecaster (code; cups per drink, staff, prep)
  -> Drafter (code template + one Haiku 5.5 paragraph; nothing sent)
  -> Checker (code checks + one Haiku 5.5 claim check; can only fail)
       paragraph problem -> back to Drafter (at most 3 drafts; the 3rd uses the template)
       number, source or private-value problem -> needs a person, no approval
       passed -> one approval waits for Kai ("waiting for approval")
                 approve -> done; reject -> cancelled; approving sends nothing

Replay (step 11, D-040): any mission can be replayed at /ops/[id]/replay (dev only).
Play, pause, speed and a scrubber; a map of city pins. Reads the stored events; no model calls.
Cafe view (step 12, D-041): the same replay can be shown as the 3D cafe, a toggle on /ops/[id]/replay (dev only).
Agents walk out and back; the wall map shows pins. A pure function of replay time; no model calls.
```

The checker's claim check is measured in `docs/RESULTS.md`: Haiku 5.5 now; Opus 5.5 proposed, waiting on Kai.

Source: `agents/cafe_agents/` (manager, graph, analyst, menu, pricer, forecaster, drafter, checker). Checker model: Haiku 5.5 now; Opus 5.5 proposed in step 10 (D-039), waiting on Kai. Retry rule: `docs/MODELS.md`, Checker section. Decisions: D-035 (budget), D-036 (menu agent and pricer), D-037 (forecaster and drafter), D-038 (checker and approvals), D-039 (step 10 eval and checker model proposal), D-040 (replay and map), D-041 (cafe view of a replay).

## Who depends on whom

The full dependency table is on the artifact page. Step 12 changes: `web/lib/replay/` is read by `web-ui` and `cafe-3d`; `cafe-3d` owns the timeline module and the replay room (`web/lib/cafe/cafeTimeline.ts`, `web/app/cafe/CafeReplay*.tsx`); `cafe-builder` owns `WALL_MAP` in `web/lib/cafe/layout.ts`; `web-ui` owns the staff list and agent panel in `web/components/`. See `docs/MODELS.md` for models and tools and `docs/WEB.md` for folder owners. No model or tool changed in step 12.

## What changed

- 2026-12-17, step 12 batch (artifact version `1797512365-9cee`, updated 12:59 UTC artifact server time; status as of commit `512e635`):
  - Step 12 commits recorded: `e8313e4` (cafe view app code), `05714d9` (tests), `512e635` (D-041, cafe view plan, docs and plan tick). None pushed.
  - Cafe view added to `/ops/[id]/replay` as a toggle (dev only, no model calls). `?stats` shows draw calls.
  - Step 12 ran: design-critic (cafe view plan, D-041), web-architect (plan and `web/lib/contracts/cafe.ts`), web-data and cafe-builder in parallel, cafe-3d, web-ui, web-qa (no bugs), reviewer and privacy-check, cafe-3d and web-ui fixes in parallel, web-qa again, reviewer and privacy-check on the fix delta (both clear).
  - Test results recorded: unit 172 of 172; functional e2e 151 of 151; 88 draw calls at the busiest moment of the seeded demo mission (budget under 150).
  - Working now: version-keeper, documenter, tech-tutor, agent-visualizer (step 12 records).
  - cafe-3d and cafe-builder: first runs this night; both moved from idle to ran recently.
  - Idle now: platform-architect, agent-director, test-runner, deleter.
  - Review: reviewer and privacy-check ran on the diff and on the fix delta, so the step 11 timing gap is not repeated.
  - Run order note: the fix round ran cafe-3d and web-ui in parallel. docs/WEB.md says web-ui waits for cafe-3d in step 12 (it calls the module). Recorded as run.
  - Brief wording from step 11 is fixed in the files: web-data lists `web/lib/replay/`, web-qa tests on 127.0.0.1:3000, web-architect says six web crew members, cafe-3d says pixel retro and the shared replay panel.
  - Crew unchanged at 17 subagents (opus 4, sonnet 11, haiku 2), checked against the frontmatter of each file in `.claude/agents/`. No model or tool changes for any subagent.
  - Not recorded: test-runner has no run in steps 7 to 12. Status of the 4 web should-fix items from the step 8 review is unknown.
- 2026-12-17, step 11 batch (artifact version `1797509002-0689`, 12:03 UTC artifact server time; status as of commit `50b948f`):
  - Step 11 commits recorded: `ccc6cdb` (tests), `c1dd549` (D-040, WEB.md, plan tick) and `50b948f` (replay app code). None pushed.
  - New shared folder `web/lib/replay/`: owned by `web-data` (D-040). `web-ui` reads it; `cafe-3d` reads it in step 12.
  - Step 11 ran: design-critic (replay plan), web-architect (plan, then contract text), web-data and web-ui (build, then fixes in parallel), web-qa three times, reviewer and privacy-check (before the commits).
  - Test results recorded: unit 131 of 131; e2e 127 pass (final web-qa run).
  - Review timing gap: reviewer and privacy-check ran before the contract text and the final fixes.
- 2026-12-17, step 10 batch (artifact version `1797506460-634b`, 11:21 UTC; status as of commit `cd63422`): step 10 commits `880cc23` and `cd63422` recorded; step 9 commits corrected to five (`c9a2a4c`, `5a0d626`, `79d0179`, `dd87cd6`, `bdb8544`); `e754080` is a step 8 commit; `d0740b5` journals step 9 and refreshes the map. Crew unchanged at 17 subagents.
- 2026-12-17, step 9 batch (artifact version `1797505357-89c7`, 11:02 UTC; status as of commit `bdb8544`): step 9 commits recorded; step 9 ran; cafe staff path replaced with the step 9 path (checker, retry rule, approval).
- 2026-12-17, step 8 batch (artifact version `1797502447-c300`, 10:14 UTC; status as of commit `db4a792`): step 8 commits recorded (`0a5356f`, `373bed4`, `b100063`, `db4a792`); step 8 path on the cafe staff section; web crew folders shown on the diagram.
- 2026-12-17, step 7 batch (artifact version `1797500842-2b6b`, 09:47 UTC; status as of commit `c21ebf0`): step 7 commits recorded; step 7 path on the cafe staff section; crew at 17 subagents.
- 2026-12-17, step 6 batch (after commit `7f0f7ab`, 09:16 UTC): step 6 commits recorded; step 6 cafe staff path added.
- 2026-12-17, step 5 batch (after commit `b00b028` at 08:52 UTC): step 5 path added to the cafe staff section; status updated; crew at 17 subagents.
- 2026-12-17, 08:39 UTC (overnight run, steps 3 and 4): status updated; platform-architect and tech-tutor moved to idle.
- 2026-12-17, 07:48 UTC (night run update): added `version-keeper`; added the commit and push flow; cafe room rebuilt by cafe-builder.
- 2026-12-17 (third update): added `agent-director`, `cafe-builder` and `deleter`; web crew order and cleanup and model-setup flows added.
- 2026-12-17 (second update): added `web-architect`, `web-data`, `web-ui`, `web-qa`; web crew lane added.
- 2026-12-17: refocused the map on the build crew; cafe staff diagram parked; added the now-working panel, hub diagram, step order and dependency table.
- 2026-12-16: first version (cafe staff diagram).
