# Platform: hosting, access and the path to public

The single source of truth for where Open Kitchen runs, who can open it, and how it could grow.
Prices, limits and features were checked against official docs in December 2026. Re-check before paying for anything.

## 0. Decisions (Kai, 2026-12-16)
- **The private app runs only on Kai's PC** (`localhost`, `next dev` or `next start`). Nothing private is hosted, so there
  is no login to set up. Only someone at the PC can open it. (This was "Option B" in the review.)
- **Real business numbers stay on the PC.** Real-data missions use a local PostgreSQL on Windows. Neon (free cloud
  Postgres) is fine for demo data and for getting started. Switching is one line: `DATABASE_URL`. Confirm before step 5.
- **The app does not transact business online.** Vercel Hobby (free) is used only for the public demo, later, on a free
  `*.vercel.app` address. The demo is a separate project with no secrets that serves recorded demo-mode missions as static JSON.
- **Missions run only while the PC is on** and the worker is started. Acceptable for now.
- **Model budget: as close to free as possible.** Exact monthly limit still open (section 8).
- **Multi-business: maybe one day.** Make the cheap choices in section 6 now; skip `business_id`, RLS and auth.

Cost today: **$0/month** for hosting and database. Model calls are the only cost, capped in the Claude Console.

## 1. Where each piece runs
Terms: a *worker* is a program that waits for jobs and runs them. *Polling* means asking the database "anything new?"
on a timer. *Serverless* means the host starts your code per request and stops it after.

```
Browser on the PC ──> Next.js on localhost ──SQL──> Postgres <──SQL── Python worker on the PC
                                                    (local, or Neon     ├── agents (LangGraph)
                                                     for demo data)     └── MCP server (stdio) ──> private data files
```
- **Web app:** `web/` on `localhost:3000`. Not deployed. No Vercel account needed until the public demo.
- **Worker and MCP server:** on the PC, started by hand (`python -m cafe_agents.worker`). The MCP server runs as a local
  subprocess of the worker. It never listens on the network, so no tunnel and no open port.
- **Database, two choices, same code:**
  - *Local PostgreSQL on Windows* ([installer](https://www.postgresql.org/download/windows/)). Required for real-data
    missions. Nothing leaves the PC. No usage limits.
  - *Neon Free* for demo data: 1 GB storage, 100 CU-hours a month (about 400 hours of the smallest compute), scales to
    zero after 5 idle minutes ([Neon plans](https://neon.com/docs/introduction/plans)). Useful from step 1 because no install is needed.
- **Model calls:** from the worker only, with `ANTHROPIC_API_KEY` from the repo `.env`.
- **What breaks:** PC off or asleep means missions wait as `queued`. The page says "waiting for the worker" if a mission
  stays queued for more than 30 seconds.

## 2. How the website starts agents and shows progress
1. **Start:** the "New mission" form inserts a `missions` row with `status='queued'`.
2. **Claim:** the worker polls every 2 seconds and claims one mission in its own short transaction:
   `SELECT id FROM missions WHERE status='queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1`, then
   `status='running', started_at=now()`, then **commits** before running the mission. A long mission must not hold a
   row lock or an open transaction. `SKIP LOCKED` means two workers never take the same mission
   ([Postgres SELECT locking](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)).
3. **Stale missions:** on start, the worker marks any mission still `running` as `failed` and logs an `error` event
   ("worker restarted"). That cleans up after a crash or a PC shutdown mid-mission.
4. **Idle stop:** after about 15 minutes with nothing queued, the worker exits. It polls every 2 s only while running.
   So Neon's free compute is not kept awake all day. With local Postgres this does not matter, but it is still tidy.
5. **Progress:** the page polls a route handler every 2 seconds for `events WHERE mission_id=$1 AND id > $last_seen`.
   `id` is the replay order. Polling stops when the mission is finished.
6. **Cancel:** the page sets `status='cancelled'`; the worker checks the status between steps and stops.
7. **Approvals:** the page writes `approvals.status` and `decided_by='owner'`; the worker polls pending approvals.

Why poll instead of push: one person polling every 2 s is trivial for Postgres, and `LISTEN/NOTIFY` does not work on
Neon's pooled connections ([Neon pooling](https://neon.com/docs/connect/connection-pooling)). Revisit only if the feed feels slow.

## 3. Owner-only access
Nothing private is on the internet, so access control today is: the app and database run on Kai's PC.
- Next.js `next dev` and `next start` listen on all network interfaces by default. Start them with `-H 127.0.0.1`
  (for example `next dev -H 127.0.0.1`) so other devices on the Wi-Fi cannot open the app.
- Local Postgres: keep the installer default of listening on `localhost` only. Use a strong password anyway.
- Windows: if the firewall asks to allow Node or Postgres on networks, choose "Cancel" or private networks only.
- The browser never talks to Postgres; only Next.js route handlers do. Nothing secret gets a `NEXT_PUBLIC_` prefix,
  because those values are sent to the browser.

## 4. Domain and linking
- Public demo only, later: the free `<project>.vercel.app` URL. Use a neutral name such as `open-kitchen-demo`.
  Never the business's name, and never its domain.
- Optional later: `kitchen.<personal-domain>` on a personal domain Kai already owns.
- The portfolio site links to the **public demo**, the repo and the video. There is no private URL to link to.

## 5. Later: public demo (step 13)
- A **separate** Vercel Hobby project, free. Hobby is for personal or non-commercial use
  ([terms, section 4](https://vercel.com/legal/terms)); a portfolio demo with made-up data fits.
  Hobby limits: 1M function invocations, 100 GB transfer a month ([Hobby plan](https://vercel.com/docs/plans/hobby)).
- It serves only missions with `is_demo = true`, exported from `events` to static JSON files at build time
  (a small export script, step 11 to 13). It holds **no database URL and no model key**. Replay runs in the browser.
  Nothing private can leak and no visitor can spend money.
- Before each export: check that every exported mission has `is_demo = true` and was run with `DEMO_MODE=true`.
- If a live demo is ever added: a separate Claude Console workspace with a low spend limit
  ([spend limits](https://platform.claude.com/docs/en/api/rate-limits)), a Vercel WAF rate-limit rule
  ([rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)) and Vercel BotID
  ([BotID](https://vercel.com/docs/botid)). Demo-mode data only.

## 6. Later: many businesses on one platform
What would change:
- **Tenants.** A `businesses` table; a `business_id` on every table; Postgres row-level security (RLS: the database
  itself hides rows of other businesses) ([RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)).
- **Accounts.** Real auth with organizations and roles, e.g. Better Auth's organization plugin
  ([plugin](https://www.better-auth.com/docs/plugins/organization)).
- **Data connections per business.** The MCP server takes a business id and reads only that business's read-only connection.
- **Agents run in the cloud** (section 7). Nobody else's data can depend on Kai's PC.
- **Per-business settings and spend caps,** enforced by the worker from `events.cost_usd`, plus billing.

Cheap choices to make now:
- Keep all SQL in one place per side: `agents/cafe_agents/db.py` and one `web/lib/db.ts`. A `business_id` filter then touches two files.
- Keep agent settings (regions, models, limits) in one config module, not scattered constants.
- Give the MCP tools one data-source object, so "which business" becomes one argument later.
- Keep `cost_usd` on every event (already done): the base for per-business caps and billing.
- Keep the public demo a separate project with no secrets (section 5).
- Read the database from `DATABASE_URL` only, never a hard-coded host, so local, Neon or a cloud database is a config change.

Skip now (wasted effort today):
- `business_id` columns and RLS. Postgres adds a column with a constant default without rewriting the table
  ([ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)), so it is cheap to add later.
- A login system, sign-up pages, billing, or hosting the agents in the cloud.

## 7. Considered and rejected, and when to revisit
- **Hosted private app: Vercel + Neon + Vercel Authentication** (old Option A). Free login with no code, scope
  "All Deployments" ([Vercel Auth](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication)).
  Rejected: real outputs would sit in a cloud database, and Hobby terms do not fit business use.
  *Revisit if Kai needs the app from a phone or away from the PC.* Then use Vercel Pro, $20/month
  ([pricing](https://vercel.com/pricing)), with Vercel Authentication on "All Deployments", and decide where real outputs live.
- **Agents in the cloud: Vercel Daemons or Workflows, Railway, Fly.io, Render** (old Options B/C, "D" in review).
  Vercel Functions stop at 300 s on Hobby ([limits](https://vercel.com/docs/functions/limitations)), too short for a mission.
  Always-on workers cost about $4 to $7/month: Fly.io shared-cpu-1x 512 MB $3.69 ([Fly pricing](https://docs.fly.io/about/pricing)),
  Railway Hobby $5 ([Railway plans](https://docs.railway.com/reference/pricing/plans)), Render $7 ([Render pricing](https://render.com/pricing)).
  Vercel Daemons need Pro for all-month use ([Daemons limits](https://vercel.com/docs/daemons/limits)).
  Rejected: costs money, private data would have to leave the PC.
  *Revisit if missions must run while the PC is off, or for multi-business.* Cheapest: Fly.io.
- **Other login options** (Better Auth, Clerk, Cloudflare Access). Not needed while nothing private is hosted.
  *Revisit when a second person needs an account;* Better Auth is free and keeps users in your own Postgres.

## 8. Secrets, environment variables and model spend
| Variable | Repo `.env` (Python) | `web/.env.local` (Next.js) | Public demo project |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | yes | **no** |
| `ANTHROPIC_API_KEY` | yes | no | **no** |
| `DEMO_MODE` | yes | yes | not needed (static JSON) |
| Langfuse keys (step 5+) | yes | no | no |

- `.env` and `.env.*` are git-ignored; `.env.example` holds names only.
- **Schema script, as it is today:** `agents/scripts/apply_schema.py` uses `DATABASE_URL` through `db.connect()`.
  On local Postgres there is only one URL. On Neon, put the **direct (unpooled)** string in `DATABASE_URL`; it works for
  both the app and the script at this size. Option for later: add `DATABASE_URL_UNPOOLED` and have only the script use it,
  if pooled connections are ever needed for the app.
- **Model spend.** API calls are billed per token (input and output), not per month. To stay near free:
  use cheaper models where eval quality holds, keep step limits low, and use `DEMO_MODE` replays, which make no model calls
  and cost nothing. Create a dedicated Claude Console workspace for Open Kitchen with its own key and a **hard monthly
  spend limit** ([spend limits](https://platform.claude.com/docs/en/api/rate-limits)). When the limit is hit, calls fail;
  the worker logs that as an `error` event and stops the mission.
- If a key ever lands in git or a log: rotate it first, then clean up.

## 9. Setup checklist
**Step 1 (now)**
1. Kai: create a free Neon project with a neutral name, region `us-east`. Or install local PostgreSQL now and skip Neon.
2. Put the connection string in `.env` as `DATABASE_URL` (on Neon, the direct one). Run `python agents/scripts/apply_schema.py`,
   then `check_db.py`. Keep `DEMO_MODE=true`.
3. Kai: in the Claude Console, create an Open Kitchen workspace, a key and a hard monthly spend limit (needed by step 3).

**Step 4 (ops page)**
4. Build `web/`; run with `next dev -H 127.0.0.1`. No hosting, no Vercel account.
5. Add `agents/cafe_agents/worker.py`: claim and commit (section 2), stale-mission cleanup, 15-minute idle stop, log every step.

**Before step 5 (first real data)**
6. Confirm: real-data missions use local PostgreSQL. Install it, create the database, point `DATABASE_URL` at it, apply the schema.
   Neon keeps demo data only.

**Later**
7. Steps 11 to 13: export demo missions to static JSON; create the separate `open-kitchen-demo` Vercel Hobby project;
   open it in a private window to check it needs no login and shows only demo data. Link it from the portfolio.

What Kai does by hand: Neon or Postgres setup, the Claude Console workspace and spend limit, starting the worker, and
(later) the Vercel sign-up for the demo. Claude Code writes code and plans but does not create accounts or deploy.

## 10. Open questions for Kai
1. The monthly model spend limit: what dollar amount? (Same as OPEN_QUESTIONS 6.) A small number such as $5 to $10 is
   enough to build and test; demo replays cost nothing.
2. Before step 5: confirm local PostgreSQL for real-data missions, with Neon for demo data only.
