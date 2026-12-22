# Open Kitchen

[![CI](https://github.com/KaiDove1/open-kitchen/actions/workflows/ci.yml/badge.svg)](https://github.com/KaiDove1/open-kitchen/actions/workflows/ci.yml)

Open Kitchen is a virtual cafe staffed by AI agents. Its first job is a real one: a mobile drinks cart that pours espresso, cold brew and matcha at farmers markets, festivals and campus pop-ups, where the hard part is finding the right events and pricing for each crowd. A manager splits a mission such as "find pop-ups for spring" into tasks. Scouts search the web in parallel and write leads. An analyst scores each lead against past events. A menu agent and a pricer propose a price plan, a forecaster sizes cups and staff, and a drafter writes an application. An independent checker reads the result and can only fail it. If it passes, it waits for the owner to approve. Every step each agent takes is one row in an append-only `events` table, so any mission can be watched or replayed later, as a plain ops view or as a small 3D cafe where the agents walk out and back.

Only the checker's measurements are real results so far. The forecaster and analyst numbers are pipeline checks on made-up data. See [Results](#results).

## Watch the demo

The demo costs $0, needs no database and needs no API key. It replays one recorded mission with made-up data, recorded with a scripted stand-in model, so no real AI model was called.

```powershell
cd web
npm install
npm run dev
```

Then open http://127.0.0.1:3000/demo. Use the play button, the speed control (1x, 5x, 20x, 60x) and the scrubber. The **Cafe view / Ops view** toggle switches between the 3D cafe and the plain log of the same mission (`/demo?view=cafe` opens the cafe view directly).

In the cafe view the scouts walk out of the door and back, pins drop on the wall map as leads arrive, and a line is drawn when one agent hands work to another. Click an agent (or its name in the staff list) to see what it was doing at that moment. The recorded mission ends with **the owner approving the checked application**. Approving sends nothing by itself: the owner sends it. The page also shows what the mission cost: $0 here, because a scripted stand-in model played the agents, next to the measured cost of real missions.

The `/demo` page is built from one JSON file in `web/lib/demo/`. It makes no request to `/api` and does not link to the ops pages. That file is written by an export script that refuses to run unless the mission is a demo mission, its title starts with `Demo:`, its cost is exactly 0 and `DEMO_MODE` is not `false` (D-042).

Nothing is deployed. There is no live URL yet.

## How it works

```mermaid
flowchart TB
    OWNER(["Owner"]) -->|"mission, $1.00 cap"| MGR["Manager<br/>plain code: splits by region"]
    MGR --> S1["Scout 1"]
    MGR --> S2["Scout 2"]
    MGR --> S3["Scout 3"]
    S1 --> MERGE["Merge<br/>plain code: drops duplicate leads"]
    S2 --> MERGE
    S3 --> MERGE
    MERGE --> AN["Analyst<br/>model writes reasons; score and rank in code"]
    AN --> MENU["Menu agent<br/>keeps only checked competitor prices"]
    MENU --> PRICE["Pricer<br/>plain code: every price cites its evidence"]
    PRICE --> FC["Forecaster<br/>plain code: cups, staff, prep"]
    FC --> DR["Drafter<br/>code template plus one model paragraph"]
    DR --> CK["Checker<br/>own data path, code checks plus one model claim check"]
    CK -->|"paragraph problem, 3 drafts at most"| DR
    CK -->|"number, source or private-value problem"| PERSON["Needs a person<br/>no approval is created"]
    CK -->|"passed"| APPR[("approvals<br/>waiting for the owner")]
    APPR -->|"approve: done. reject: cancelled. Nothing is sent."| OWNER
    EV[("events<br/>append-only: the single record")]
    MGR -.-> EV
    S1 -.-> EV
    AN -.-> EV
    DR -.-> EV
    CK -.-> EV
    EV --> OPS["Ops view"]
    EV --> REPLAY["Replay at 1x to 60x, no model calls"]
    REPLAY --> CAFE["Cafe view"]
```

Some agents are plain code on purpose. The pricer, forecaster and manager do not use a model, because a number that can be computed should not be guessed. Models write words only: scout search, the analyst's reasons, the menu agent's reading of competitor pages, one paragraph in the letter, and one claim check.

Three rules hold the design together:

- **`events` is the single record.** Every agent action is one row, added through `cafe_agents.db.log_event`. The table is append-only. The ops view, the replay and the cafe view are all drawn from those rows, which is why a replay costs nothing: it reads stored rows and calls no model.
- **`approvals` for anything that sends, spends or changes a price.** Tools are read-only. A passed draft creates one approval row and the mission waits. Approving records the owner's decision and sends nothing; the owner copies the approved text into the organiser's form by hand. A failed check creates no approval and has no override.
- **Business data is reached through a read-only MCP server** (`agents/cafe_agents/mcp_server.py`), and scouts, which read web pages, never get those tools.

Longer notes: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), the decision log [`docs/DECISIONS.md`](docs/DECISIONS.md) and the step-by-step [`docs/BUILD_JOURNAL.md`](docs/BUILD_JOURNAL.md).

## Results

Full table with every caveat: [`docs/RESULTS.md`](docs/RESULTS.md). It is generated by `python -m cafe_agents.evals.run_all` and every number in it was measured. Rows that need data I do not have yet say "not run".

| What was measured | Result | Caveat |
| --- | --- | --- |
| Checker, code layer: 22 letters with one seeded error, 10 clean letters | seeded errors caught 22 of 22; clean letters passed 10 of 10 | The seeded errors use words from the code's own lists, so this tests the code, not the model. |
| Checker, model layer (Haiku, the baseline): 21 paragraphs with an invented claim, 11 clean ones, 3 runs each | claims caught in 61 of 63 runs; false alarms in 7 of 33 runs; errors in 5 of 96 runs | The labels were written by Claude, not yet by the owner. "Caught" means the model flagged something in a paragraph that holds a claim, so some catches may be for the wrong reason. Small set: it can rule out a weak checker, not prove a perfect one. |
| Checker, model layer (Opus, for comparison): same paragraphs, 1 run each | claims caught in 21 of 21 runs; false alarms in 0 of 11; errors in 0 of 32 | Run once, after seeing Haiku's results, with different settings from Haiku. The owner switched the live checker to Opus on this result (D-043), so it rests on one run; a fresh held-out set must still confirm it. |
| Replay | costs $0 | It reads stored rows and calls no model. |

Not claimed: forecaster or analyst accuracy (those rows are pipeline checks on random demo data and say so), scout recall, or whole-mission quality, which need real data or the owner's judgement that I do not have yet. Model API spend per real mission (15 missions): median $0.102, lowest $0.037, highest $0.32, measured from the event log before the checker moved to Opus, which adds about $0.003 to $0.007 per mission.

## What broke and what I changed

- **The first plan would have printed numbers that mean nothing.** A review before step 10 found that three rows of the results table would measure my own code or the random demo generator, not an agent. I changed the plan: the code layer and the model layer of the checker are reported separately, and the forecaster and analyst rows are labelled "pipeline check, not accuracy" (D-039).
- **The Haiku checker flagged facts and cut off its own answers.** Reading the raw replies, it listed facts about the event (city, month, weather) as claims, and long replies hit the 200-token limit so the JSON broke. I did not tune the prompt on the test paragraphs, because that would fit the test. I ran Opus once on the same frozen set instead. The owner then switched the live claim check to Opus (D-043); a fresh held-out set is still to come.
- **The checker trusted the drafter.** In review, the checker skipped its paragraph checks when the drafter labelled a paragraph "from the template". It now decides from the text itself. A checker that reuses the drafter's data or labels checks nothing, so it now loads the draft, lead, price plan and forecast from the database by id, with its own parser (D-038).
- **Retries cannot fix a wrong number.** The numbers come from fixed data, so sending them back to the drafter only wastes calls. Only paragraph problems go back (3 drafts at most; the third uses the template). Number, source and private-value problems go to a person (D-038).
- **A claim check that was too strict.** The first prompt made Haiku list "fresh" and "quick service" as claims, which would push every letter to the template. It now asks only for checkable facts such as awards, sourcing, licences, experience and partners.
- **Smaller ones.** The MCP SDK had been renamed in version 2, so I checked the installed package instead of trusting memory. A worker killed mid-run left a mission `running` forever and blocked the form, so the worker now marks such missions failed. The first eval builder crashed on a model setting that Sonnet 5.5 refuses, and now closes its mission on failure.
- **Known limit.** A cleverly worded paragraph could still fool the model claim check. That is why the checker can only fail a draft, never pass one, and why the owner reads every letter before approving.

## Run it yourself

Windows and PowerShell. You need Python 3.11 or newer, Node, Git and a PostgreSQL database (a free hosted one works).

With Docker instead: `docker compose up -d --build` starts Postgres, the web app and a $0 demo worker; open http://127.0.0.1:3000/demo (details in [`docs/DOCKER.md`](docs/DOCKER.md)).

```powershell
# 1. Python side, from the repo root
python -m venv .venv
.venv\Scripts\activate
pip install -r agents/requirements.txt

# 2. Settings: copy the example, then fill in DATABASE_URL (and ANTHROPIC_API_KEY for real runs only)
copy .env.example .env

# 3. Create the tables and check the connection (last line should be: OK: database is ready.)
python agents/scripts/apply_schema.py
python agents/scripts/check_db.py

# 4. Web app (ops pages are dev-only)
cd web
npm install
npm run dev
```

In a second PowerShell window, start the worker. `--fake` runs missions with a scripted stand-in model and costs $0. Without `--fake` it makes real model calls within the spend limits.

```powershell
cd agents
..\.venv\Scripts\activate
python -m cafe_agents.worker --fake
```

Queue a mission from the ops page at http://127.0.0.1:3000/ops, watch its events arrive, and open its replay. Tests: `python -m pytest` in `agents/` (after `pip install -r agents/requirements-dev.txt`), and `npm test` in `web/`.

CI: every push and pull request runs `.github/workflows/ci.yml` on GitHub Actions: the Python tests, the checker's code-layer eval, a schema check on a throwaway Postgres, the web typecheck, lint, unit tests and build, and the browser tests that need no database. It holds no secrets and makes no model call (D-044).

## Privacy rules

- `DEMO_MODE=true` (the default in `.env.example`) means agents use made-up numbers. Anything shown publicly uses demo mode.
- `.env`, `data/`, CSV and Excel files and `docs/private/` are git-ignored. Real business numbers are never committed and never put in code, tests, comments or commit messages.
- The business's real name is never written in this repo. A local commit hook rejects it, and the checker refuses any letter that contains it.
- The public demo holds no API key and makes no model call. It replays a recorded mission with made-up data.
- Real runs are capped per mission, and the real limit is the spend cap set at the model provider, not this code.
- The weather tool sends only a city name and a date to Open-Meteo, never business data. Demo mode makes no network call unless `WEATHER_LIVE=true` (default false), which asks live Open-Meteo while the business data stays demo; tests and CI never set it (D-050).

## Credits

- Weather data by [Open-Meteo.com](https://open-meteo.com/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Its free API is for non-commercial use; see D-048.
- Square is a trademark of Block, Inc.; this project is not affiliated with it.
