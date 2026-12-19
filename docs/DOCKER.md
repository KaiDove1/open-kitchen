# Docker: run the whole cafe with one command

Open Kitchen runs in Docker with demo data only. One command starts a local Postgres with the schema applied,
the web app and the worker. Nothing needs a model key, and nothing reads the repo `.env`.

## How to run

Needs Docker Desktop (or any Docker Engine with Compose v2). From the repo root:

```powershell
docker compose up -d --build
```

Then open http://127.0.0.1:3000/demo. Stop it with `docker compose down`; add `-v` to also delete the database volume.

Useful extras:

```powershell
docker compose ps
docker compose logs -f worker
docker compose --profile mcp run --rm -T mcp
```

The last line starts the MCP server on its own, speaking MCP over stdin and stdout, for poking at it with an MCP client.

Settings you may override in your shell (all optional, none secret):

| Variable | Default | Used for |
| --- | --- | --- |
| `POSTGRES_USER` | `kitchen` | local database login |
| `POSTGRES_PASSWORD` | `kitchen-demo` | local database password (the database only ever holds demo rows) |
| `POSTGRES_DB` | `open_kitchen` | database name |
| `POSTGRES_PORT` | `5433` | host port for Postgres, on 127.0.0.1 only |
| `WEB_PORT` | `3000` | host port for the web app, on 127.0.0.1 only |

## The services

| Service | Image | What it does |
| --- | --- | --- |
| `postgres` | `postgres:17-alpine` | The database. On first start it runs `db/docker-init.sh`, which applies `db/schema.sql` and then every `db/migrations/*.sql` in name order, if that folder exists. A healthcheck (`pg_isready`) holds the other services back until it accepts connections. Data lives in the `pgdata` volume. |
| `web` | `web/Dockerfile` | The Next.js app as a production server (`node server.js` from the standalone build). Serves `/demo` and the landing page. |
| `worker` | `Dockerfile` (repo root) | `python -m cafe_agents.worker --fake`: claims queued missions from Postgres and runs them with the scripted stand-in model, so a run costs $0. |
| `mcp` | `Dockerfile` (repo root) | `python -m cafe_agents.mcp_server`, the read-only business data server. Off by default (profile `mcp`), because the worker already starts its own copy in-process. |

The worker and the MCP server share one image: same code, same requirements, different command.

## Why these choices

- **Demo data only, fixed in the file.** `DEMO_MODE` is written as `"true"` in `compose.yaml` rather than read from
  the shell, because Compose reads the repo-root `.env` for variable values, and that file can hold real settings.
  The worker runs with `--fake`, so it never needs `ANTHROPIC_API_KEY` and never spends money. Real runs stay on
  Kai's PC as described in `docs/PLATFORM.md`.
- **No secrets in the images.** Both `.dockerignore` files leave out `.env` files, `data/`, `docs/private/`,
  `.venv`, `node_modules`, `.next` and data file types (CSV, Excel, SQLite, dumps). The root image also leaves out
  `web/` and `docs/`, which the worker does not need.
- **Ports on localhost only.** Every published port is bound to `127.0.0.1`, the same owner-only rule as
  `next dev -H 127.0.0.1` (`docs/PLATFORM.md` section 3), so other devices on the network cannot reach the app or the database.
- **Non-root containers.** The Python image runs as a `cafe` system user; the web image runs as the `node` user
  that ships with the Node image.
- **Python 3.13 slim.** The project needs 3.11 or newer, and every package in `agents/requirements.txt` has
  3.13 wheels. Slim keeps the image small; `psycopg[binary]` brings its own libpq, so no compiler is needed.
- **Next.js standalone output.** `output: "standalone"` in `web/next.config.ts` makes `next build` copy only the files
  the server needs into `.next/standalone`. The final stage holds that folder, the static assets and `public/`, with
  no `node_modules` from the build. It has no effect on `npm run dev`. Node 24 matches CI.
- **Postgres 17.** Matches the CI service, so the schema check there and the container agree.
- **An init script instead of mounting `db/` straight into `/docker-entrypoint-initdb.d`.** The Postgres image runs
  only top-level files there and skips subfolders, so a script gives a fixed order: schema first, then migrations.
  `.gitattributes` keeps `*.sh` files with LF line endings, because a Windows checkout with `core.autocrlf=true`
  would otherwise break the script inside the Linux container. The schema is applied only when the volume is empty;
  after a schema change run `docker compose down -v` (demo data only, nothing to lose).
- **The worker checks the schema before any mission.** If the volume was created before a migration was added, the
  worker exits with "run python agents/scripts/apply_schema.py first" (it needs `events.cache_read_tokens` and the
  `mcp_audit` table). Recreate the volume with `docker compose down -v`, then `docker compose up -d --build`.
- **Worker restarts only on failure.** The worker exits by design after 15 idle minutes. `restart: on-failure` keeps
  that behaviour; `docker compose up -d worker` starts it again.

## What does not work in the container, on purpose

- **The ops pages (`/ops`, `/crew`, the API under `/api/ops`) answer 404.** They are dev-only: they check
  `NODE_ENV` and refuse to run in production, because they show missions from the database. To use them against
  the container database, run the web app the normal way and point it at the published port:
  `DATABASE_URL=postgresql://kitchen:kitchen-demo@127.0.0.1:5433/open_kitchen` in `web/.env.local`, then `npm run dev`.
  Missions queued there are picked up by the worker container.
- **Real business data and real model calls.** Not in Docker. See `docs/PLATFORM.md`.
