# Agent map

Kept by the `agent-visualizer` subagent. Do not edit by hand; ask it to update the map instead.

- Artifact: "Open Kitchen agent map" (private to the owner)
- Slug: `b2947aa5-3429-4306-963a-25e10c018c55`
- Link: https://claude.ai/artifact/P41KZjaL4iAzXdQm3xAusS
- Last version: `1797514434-3959`
- Last updated: 2026-12-17, 13:33 UTC (artifact server time; step 13 commits `3e2a8f1`, `24b6e11`, `97a9c1b`); status as of commit `97a9c1b`. Step 13 is built but not ticked in `PLAN.md`.
- Focus: the **build crew** (the main Claude Code assistant and the 17 subagents in `.claude/agents/`).
  The cafe staff path is on the page at Kai's request for steps 5 to 13. The rest of the cafe staff map is **parked** until Kai asks for it again.
- The artifact shows structure and the last recorded status. The live status page `/crew` (http://127.0.0.1:3000/crew, dev only, refreshes every 2 seconds) shows who is working right now.

## Diagram 2: how the crew works together (copy of the artifact)

Models: opus = big decisions, sonnet = building and writing, haiku = simple repeated jobs.
Status as of 2026-12-17, commit `97a9c1b` (step 13 batch), from the main assistant's list.
Working now: documenter (step 13 journal, README and DEMO.md), version-keeper (step 13 records), tech-tutor (step 13 lesson), agent-visualizer (this update).
Ran recently in step 13: design-critic (public demo plan, D-042), web-architect, web-data (demo export), web-ui (shared ReplayPlayer and /demo; pin title fix), web-qa, reviewer and privacy-check (no must-fix; CLEAN).
Idle (no run recorded lately): cafe-3d and cafe-builder (not needed in step 13), platform-architect, agent-director, test-runner (no run in steps 7 to 13), deleter.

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
        WDATA["web-data (sonnet) RAN<br/>web/lib/server, web/app/api, web/lib/replay, web/lib/demo"]
        WUI["web-ui (sonnet) RAN<br/>ops, crew, replay and /demo pages, components"]
        C3D["cafe-3d (sonnet) IDLE<br/>cafe view (not room), timeline module"]
        CB["cafe-builder (sonnet) IDLE<br/>cafe room and WALL_MAP"]
        WQA["web-qa (sonnet) RAN<br/>web/tests and demo-capture only"]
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
    class CRIT,REV,PRIV,WARCH,WDATA,WUI,WQA ran;
    class PLAT,DIR,TEST,DEL,C3D,CB idle;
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
              web/lib/replay and web/lib/demo: written by web-data, read by web-ui and cafe-3d
              working API -->  web-ui (sonnet) [RAN]
              working API + replay clock -->  cafe-3d (sonnet) [IDLE]
              cafe-3d timeline module -->  web-ui
              cafe-3d style -->  cafe-builder (sonnet) [IDLE]  --room-->  web-qa (sonnet) [RAN]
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

Step 13 as run (public demo, D-042): design-critic (public demo plan) → web-architect (plan and contracts) → main assistant (one demo mission with the fake worker, $0) → web-data (export) → web-ui (shared ReplayPlayer and /demo) → web-qa in parallel with documenter (README, docs/DEMO.md) → web-ui (fix: map pin title hydration) → reviewer and privacy-check (no must-fix; CLEAN) → commits `3e2a8f1` (app), `24b6e11` (tests), `97a9c1b` (docs). None pushed. cafe-3d and cafe-builder were not needed. Results: unit 191 of 191; functional e2e 162 pass, with 3 production-only checks run separately; production build without a database: `/demo` works, `/ops` answers 404. Step 13 is built but not ticked: it waits for a cold read of the README and Kai's video.

Step 12 as run: design-critic (cafe view plan, D-041) → web-architect (plan and contracts) → web-data and cafe-builder in parallel (cafe-builder for WALL_MAP) → cafe-3d (timeline module and cafe replay room) → web-ui (toggle, staff list, agent panel) → web-qa (no bugs) → reviewer and privacy-check in parallel → cafe-3d and web-ui fixes in parallel → web-qa (unit 172 of 172; e2e 151 of 151; 88 draw calls at the busiest moment) → reviewer and privacy-check on the fix delta (both clear) → commits `e8313e4` (app), `05714d9` (tests), `512e635` (docs and plan tick). None pushed. This is the first run of cafe-3d and cafe-builder.

Step 11 as run: design-critic (replay plan, D-040) → web-architect (plan and routes) → web-data → web-ui → web-qa (3 bugs) → web-ui and web-data in parallel (fixes) → web-qa (arrow-key bug) → web-ui → web-qa, reviewer and privacy-check in parallel → web-architect (contract text) → web-ui and web-data in parallel → web-qa (final: unit 131 of 131, e2e 127 pass) → commits `ccc6cdb` (tests), `c1dd549` (D-040, WEB.md, plan tick) and `50b948f` (app code). No test-runner run is recorded for step 11.

Steps 8 to 10 as run: see the artifact page's "How the crew works together" section and the git history of this file.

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
  -> Checker (code checks + one Opus 5.5 claim check; can only fail)
       paragraph problem -> back to Drafter (at most 3 drafts; the 3rd uses the template)
       number, source or private-value problem -> needs a person, no approval
       passed -> one approval waits for Kai ("waiting for approval")
                 approve -> done; reject -> cancelled; approving sends nothing

Replay (step 11, D-040): any mission can be replayed at /ops/[id]/replay (dev only).
Play, pause, speed and a scrubber; a map of city pins. Reads the stored events; no model calls.
Cafe view (step 12, D-041): the same replay can be shown as the 3D cafe, a toggle on /ops/[id]/replay (dev only).
Agents walk out and back; the wall map shows pins. A pure function of replay time; no model calls.
Public demo (step 13, D-042): /demo replays one recorded demo mission in the same player, with the cafe view toggle.
It uses a bundle stored in the code: no database, no model calls, no dollar cost. Local only, not deployed.
```

The checker's claim check is measured in `docs/RESULTS.md`: Opus 5.5 is live since 2026-12-17 (D-043, approved by Kai); Haiku 5.5 is the eval's baseline.

Source: `agents/cafe_agents/` (manager, graph, analyst, menu, pricer, forecaster, drafter, checker). Checker model: Opus 5.5 (D-043; proposed in step 10, D-039; was Haiku 5.5). Retry rule: `docs/MODELS.md`, Checker section. Decisions: D-035 (budget), D-036 (menu agent and pricer), D-037 (forecaster and drafter), D-038 (checker and approvals), D-039 (step 10 eval and checker model proposal), D-040 (replay and map), D-041 (cafe view of a replay), D-042 (public demo), D-043 (checker claim check on Opus).

## Who depends on whom

The full dependency table is on the artifact page. Step 13 changes: `web/lib/demo/` and `web/scripts/` are written by `web-data` (demo export); `web/components/ReplayPlayer.tsx` and `web/app/demo/` are written by `web-ui`; `web-qa` may also write `web/demo-capture/` (git-ignored). The step 13 README and `docs/DEMO.md` were written by `documenter` per the main assistant; the table's documenter row still lists only the journal and decision files, so check the agent brief. See `docs/MODELS.md` for models and tools and `docs/WEB.md` for folder owners. No model or tool changed in step 13.

## What changed

- 2026-12-17, step 13 batch (artifact version `1797514434-3959`, 13:33 UTC artifact server time; status as of commit `97a9c1b`):
  - Step 13 commits recorded: `3e2a8f1` (public demo app code), `24b6e11` (tests), `97a9c1b` (README, video shot list, D-042). None pushed. Step 13 is built but not ticked; it waits for a cold read of the README and Kai's video.
  - New public page `/demo`: one recorded demo mission in the shared replay player, with the cafe view toggle. No database, no `/api` call, no dollar cost. Local only, not deployed.
  - `web/components/ReplayPlayer.tsx` split out of the replay page; `/ops/[id]/replay` and `/demo` both use it.
  - Step 13 ran: design-critic (D-042), web-architect, main assistant (demo mission with the fake worker, $0), web-data (export), web-ui, web-qa in parallel with documenter (README, docs/DEMO.md), web-ui fix (map pin title hydration), reviewer and privacy-check (no must-fix; CLEAN).
  - Test results recorded: unit 191 of 191; functional e2e 162 pass, with 3 production-only checks run separately. Production build without a database: `/demo` works, `/ops` answers 404.
  - Working now: documenter, version-keeper, tech-tutor, agent-visualizer.
  - cafe-3d and cafe-builder: not needed in step 13; moved from ran recently to idle.
  - Idle now: cafe-3d, cafe-builder, platform-architect, agent-director, test-runner, deleter.
  - Crew unchanged at 17 subagents (opus 4, sonnet 11, haiku 2). No model or tool changes for any subagent.
  - Not recorded: test-runner has no run in steps 7 to 13. Status of the 4 web should-fix items from the step 8 review is unknown.
- 2026-12-17, step 12 batch (artifact version `1797512365-9cee`, 12:59 UTC; status as of commit `512e635`): cafe view commits `e8313e4`, `05714d9`, `512e635`; cafe-3d and cafe-builder first runs; cafe view toggle on the replay page; test results unit 172 of 172, e2e 151 of 151.
- 2026-12-17, step 11 batch (`1797509002-0689`, 12:03 UTC; status as of `50b948f`): replay and map; commits `ccc6cdb`, `c1dd549`, `50b948f`; new folder `web/lib/replay/` owned by web-data.
- 2026-12-17, steps 10 to 5 batches: checker and approvals (step 9), scoreboard, model checker proposal (step 10), and the cafe staff path per step. Details are in the git history of this file.
- 2026-12-17, earlier updates: version-keeper, agent-director, cafe-builder and deleter added; web crew (architect, data, ui, qa) added; map refocused on the build crew; first version of the cafe staff diagram on 2026-12-16.

## Earlier history (kept word for word from the step 12 version of this file)

Step 12 as run: design-critic (cafe view plan, D-041) → web-architect (plan and contracts) → web-data and cafe-builder in parallel (cafe-builder for WALL_MAP) → cafe-3d (timeline module and cafe replay room) → web-ui (toggle, staff list, agent panel) → web-qa (no bugs) → reviewer and privacy-check in parallel → cafe-3d and web-ui fixes in parallel → web-qa (unit 172 of 172; e2e 151 of 151; 88 draw calls at the busiest moment) → reviewer and privacy-check on the fix delta (both clear) → commits `e8313e4` (app), `05714d9` (tests), `512e635` (docs and plan tick). None pushed. This is the first run of cafe-3d and cafe-builder.

Step 11 as run: design-critic (replay plan, D-040) → web-architect (plan and routes) → web-data → web-ui → web-qa (3 bugs) → web-ui and web-data in parallel (fixes) → web-qa (arrow-key bug) → web-ui → web-qa, reviewer and privacy-check in parallel → web-architect (contract text) → web-ui and web-data in parallel → web-qa (final: unit 131 of 131, e2e 127 pass) → commits `ccc6cdb` (tests), `c1dd549` (D-040, WEB.md, plan tick) and `50b948f` (app code). No test-runner run is recorded for step 11.

Step 10 as run (earlier): documenter, agent-visualizer and tech-tutor (step 9 records) -> design-critic (step 10 eval plan) -> reviewer and privacy-check (step 9 docs, commit `d0740b5`) -> agent-director (checker model: proposes Opus 5.5, waits on Kai) -> reviewer and privacy-check (step 10 diff) -> commits `880cc23` and `cd63422`. No test-runner run is recorded for step 10.

Step 9 as run (earlier): design-critic (step 9 plan), agent-director (checker row in MODELS.md) and agent-visualizer (step 8 map) -> reviewer on Python while web-architect planned contracts -> web-data -> web-ui -> web-qa -> reviewer on web and Python fixes, and privacy-check -> web-architect (follow-up contracts) -> web-data -> web-ui -> web-qa -> reviewer on the final diff, and privacy-check (CLEAN) -> version-keeper (five step 9 commits, never pushed: c9a2a4c, 5a0d626, 79d0179, dd87cd6, bdb8544). No test-runner run is recorded for step 9.

Step 8 as run (earlier): design-critic and agent-director -> main assistant (Python) -> one real run ($0.164) -> web crew -> reviewer and privacy-check -> follow-up -> version-keeper (0a5356f, 373bed4, b100063, db4a792).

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
