# Open Kitchen

A cafe run by AI agents that you can watch at work. The agents do real jobs (scouting pop-ups, scoring events, pricing, checking)
and every step they take is recorded so it can be watched live or replayed.

## Layout

| Folder | What it holds |
| --- | --- |
| `db/` | `schema.sql`: the five tables (missions, tasks, events, findings, approvals) |
| `agents/` | Python: database helpers now, the MCP server and agents in later steps |
| `web/` | The Next.js app (ops view first, cafe view later), created in step 4 |
| `docs/` | Brief, architecture, build steps, evals, demo plan, prompts (`docs/private/` stays local) |
| `.claude/agents/` | Subagents for Claude Code: reviewer, privacy-check, test-runner, tech-tutor, design-critic, cafe-3d, platform-architect |

The plan and build order are in `PLAN.md`.

## Step 1 setup

1. Install Python 3.11 or newer and Git.
2. Create a PostgreSQL database and copy its connection string.
3. Copy `.env.example` to `.env` and paste the connection string into `DATABASE_URL`.
4. Install the Python packages:
   ```
   python -m venv .venv
   .venv\Scripts\activate        (Windows)      source .venv/bin/activate   (Mac/Linux)
   pip install -r agents/requirements.txt
   ```
5. Create the tables: `python agents/scripts/apply_schema.py`
6. Check it works: `python agents/scripts/check_db.py` (last line should be `OK: database is ready.`)

## Rules for this repo

- `.env`, `data/`, CSV and Excel files are ignored by git. Real business numbers never get committed.
- The `events` table is append-only. Agents add rows and never change old ones, so any mission can be replayed.
- `DEMO_MODE=true` means agents use made-up numbers. Anything shown publicly uses demo mode.
