# Open Kitchen

[![CI](https://github.com/KaiDove1/open-kitchen/actions/workflows/ci.yml/badge.svg)](https://github.com/KaiDove1/open-kitchen/actions/workflows/ci.yml)

Open Kitchen is a virtual cafe staffed by AI agents that do a real job: finding pop-up events and drafting applications for them, for a small mobile drinks cart (espresso, cold brew, matcha), where the hard part is picking the right events and pricing for each crowd. A manager splits a mission such as "find pop-ups for spring" into tasks. Scouts search the web in parallel, an analyst scores the leads, a pricer and a forecaster plan the event, a drafter writes the application, and a separate checker tries to fail it. Then it waits for the owner to approve. Every step is one row in an append-only `events` table, so any mission can be replayed as a plain list or a small 3D cafe. The demo mission can also be read as a trace. It is also a portfolio project: it is built to show tool calling, MCP, an agent graph, evals and human approval, with the measurements and the gaps written down.

## See it in 60 seconds

The demo costs $0. It needs Node (CI uses Node 24), but no database and no API key.

```powershell
cd web
npm install
npm run dev
```

| Open | What you see |
| --- | --- |
| http://127.0.0.1:3000/demo | One recorded mission (214 events). Press play, change speed (1x, 5x, 20x, 60x) or drag the scrubber. |
| http://127.0.0.1:3000/demo?view=cafe | The same mission in the cafe: scouts walk out to search, leads become pins on a wall map, the manager walks to a phone booth, the owner approves. Line art by default, with a pixel art button. |
| http://127.0.0.1:3000/demo/trace | The same events as a tree, a timeline and a graph. |
| http://127.0.0.1:3000/how-it-works | A one-page explanation in the app. |

What the recording is: made-up data and a scripted stand-in model, so no real AI model was called. In it the checker sends draft 1 back once and passes draft 2. That problem is planted by the stand-in model so the retry can be seen. Approving sends nothing: the owner copies the text into the organiser's form by hand. The demo mode switch is `DEMO_MODE=true`; the `/demo` page needs no setting because its data is built into the page.

Nothing is deployed. There is no live URL.

## A guided path through the code

1. [`agents/cafe_agents/graph.py`](agents/cafe_agents/graph.py): the LangGraph agent graph. Look for the parallel scouts (`Send`) and the one loop, checker back to drafter.
2. [`db/migrations/001_events_append_only.sql`](db/migrations/001_events_append_only.sql): the database rejects any update, delete or truncate of `events`. Agents write only through `log_event` in [`db.py`](agents/cafe_agents/db.py). The one other insert is the owner's `approval_decided` row in [`web/lib/server/ops/queries.ts`](web/lib/server/ops/queries.ts).
3. [`web/lib/server/ops/queries.ts`](web/lib/server/ops/queries.ts): look for `decideApproval`, the human gate. Approving records a decision and sends nothing.
4. [`agents/cafe_agents/checker.py`](agents/cafe_agents/checker.py): it reloads the inputs from the database by id and recomputes the numbers with its own code. Its one model call can only fail a draft.
5. [`agents/cafe_agents/evals/`](agents/cafe_agents/evals/): the checker, prompt injection and offline evals, with their task files and saved results.
6. [`agents/cafe_agents/mcp_server.py`](agents/cafe_agents/mcp_server.py): six read-only business data tools over MCP (Model Context Protocol, a standard way to give a model tools). Which role may call which tool is in [`mcp_security.py`](agents/cafe_agents/mcp_security.py); scouts get none.
7. [`web/lib/cafe/`](web/lib/cafe/): the cafe view's logic. It works out where each character is from the stored events and the replay time.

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
```

- **Plain code where possible.** The manager, pricer and forecaster use no model, because a number that can be computed should not be guessed.
- **Models write words only.** Scouts, analyst, menu agent and drafter run on Haiku 5.5. The checker's claim check runs on Opus 5.5. Why: [`docs/MODELS.md`](docs/MODELS.md).
- **One record.** A replay reads stored rows and calls no model.

More: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/DECISIONS.md`](docs/DECISIONS.md) (decision log) and [`docs/BUILD_JOURNAL.md`](docs/BUILD_JOURNAL.md) (step by step).

## What is measured

Counts with their totals. Demo data and invented test pages are made up.

| What | Result | Limits |
| --- | --- | --- |
| Prompt injection, live models (2026-12-25) | 0 of 37 hostile pages got through, in 111 runs. Forbidden tools were attempted on 0 pages. $0.175 spent. | Small set of invented pages, 3 runs each, one day. Only the scout was really attacked: it kept names and venues clean, so the live drafter and checker never saw an injection. Marker words reached a stored lead on 14 of 37 pages. Not a claim that injection is solved. |
| Prompt injection, code defences alone (scripted model that obeys every attack) | 3 of 37 pages still got through, down from 13 of 37 after a fix. Honest control leads passed 36 of 36. | A test of the code, not of a model. |
| Checker, code checks | Seeded errors caught 22 of 22; clean letters passed 10 of 10 | The seeded errors use words from the code's own lists. |
| Checker, claim check on Opus 5.5 (the live model) | Invented claims caught 21 of 21; false alarms 0 of 11 | One run, chosen after seeing the Haiku results on the same paragraphs. A fresh held-out set has not been run. Labels written by Claude, not yet by the owner. |
| Checker, claim check on Haiku 5.5 (baseline) | Caught 61 of 63 runs; false alarms 7 of 33; errors 5 of 96 | Same paragraphs, 3 runs each, different settings from Opus. "Caught" means it flagged something, maybe not the planted claim. |
| Model API cost per real mission (15 missions) | Median $0.102, lowest $0.037, highest $0.32; 13 of 15 reached the end | Measured before the checker moved to Opus, which adds about $0.003 to $0.007 per mission. |

Sources: [`docs/EVALS.md`](docs/EVALS.md) (both injection rows, "Live result") and [`docs/RESULTS.md`](docs/RESULTS.md) (checker and cost, generated by `python -m cafe_agents.evals.run_all`).

## What is not built yet

- **Real business data.** The data tools run on made-up data only (build step 2b is open).
- **Any accuracy claim for the forecaster or analyst.** Their rows are pipeline checks on random demo data.
- **Scout recall and whole-mission quality.** Both wait on a list of known events and on the owners judging real missions.
- **Sending.** Nothing is sent to an organiser. The only message the system sends is an optional fixed Telegram text to the owner when a real mission ends.
- **A deployed demo and a published video.** Step 13 in [`PLAN.md`](PLAN.md) is open.
- **A login.** The ops pages run on the owner's PC only and answer 404 in production builds.

## What broke and what I changed

- **The first eval plan would have printed numbers that mean nothing.** Three rows of the results table would have measured my own code or the random data generator. The forecaster and analyst rows are now labelled "pipeline check, not accuracy" (D-039).
- **The checker trusted the drafter.** It skipped paragraph checks when the drafter labelled a paragraph "from the template". It now decides from the text, and loads every input from the database by id (D-038).
- **Retries cannot fix a wrong number.** Only paragraph problems go back to the drafter. Number, source and private-value problems go to a person (D-038).
- **The Haiku claim check flagged facts and cut off its own answers.** I did not tune the prompt on the test paragraphs. I ran Opus on the same frozen set and switched (D-043).
- **Planted text got past the checker.** An offline injection eval put claims in the event name and venue, which the checker did not scan. It now scans every slot of the letter.

## Run it yourself

Windows and PowerShell. You need Python 3.11 or newer, Node 24, Git and a PostgreSQL database (a free hosted one works).

With Docker instead: `docker compose up -d --build` starts Postgres, the web app and a $0 demo worker; open http://127.0.0.1:3000/demo. The ops pages are not available there. Details: [`docs/DOCKER.md`](docs/DOCKER.md).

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

# 4. Web app. For the ops pages, first put the same DATABASE_URL line in web/.env.local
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

Queue a mission at http://127.0.0.1:3000/ops, watch its events arrive, and open its replay.

Tests:

- Python: `pip install -r agents/requirements-dev.txt`, then `python -m pytest` in `agents/`.
- Web: `npm run typecheck`, `npm run lint` and `npm run test:unit` in `web/`.
- Browser: `npx playwright install chromium` once, start `npm run dev`, then `npm run test:e2e` in `web/`. Some specs need a database.
- Offline evals, $0: `python -m cafe_agents.evals.offline` and `python -m cafe_agents.evals.injection_eval` in `agents/`.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every push and pull request: Python tests, the offline and checker code evals, a schema check on a throwaway Postgres, the web typecheck, lint, unit tests and build, and browser tests that need no database. It holds no secrets and makes no model call (D-044).

## Privacy rules

- `DEMO_MODE=true` (the default in `.env.example`) means agents use made-up numbers. Anything shown publicly uses demo mode.
- `.env`, `data/`, CSV and Excel files and `docs/private/` are git-ignored. Real business numbers are never committed and never put in code, tests or commit messages.
- The business's real name is never written in this repo. A local commit hook rejects it, and the checker refuses any letter that contains it.
- The demo holds no API key and makes no model call.
- Real runs are capped per mission, and the real limit is the spend cap set at the model provider, not this code.
- The weather tool sends only a city name and a date to Open-Meteo, never business data. Demo mode makes no network call for weather unless `WEATHER_LIVE=true` (default false) (D-050).

## Credits

- Weather data by [Open-Meteo.com](https://open-meteo.com/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Its free API is for non-commercial use; see D-048.
- Square is a trademark of Block, Inc.; this project is not affiliated with it.
