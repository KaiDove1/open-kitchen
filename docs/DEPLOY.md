# Deploying the public demo

How to put `/demo` on the internet on a free Vercel Hobby project, in about 10 minutes.
It needs no database, no model key and no secrets. Background and costs: `docs/PLATFORM.md` sections 4, 5 and 8.
Docs checked 2026-12-19. Nothing here has been deployed yet: Kai runs these steps by hand.

Terms used below:
- *Vercel Hobby* is Vercel's free plan for personal, non-commercial projects ([Hobby plan](https://vercel.com/docs/plans/hobby)).
- *Production deployment* is the build that answers on the project's main address (`<project>.vercel.app`).
  A *preview deployment* is any other build.
- *CSP* (Content Security Policy) is a response header that tells the browser which scripts, styles and frames it may load.
  `frame-ancestors 'none'` stops other sites from showing the page inside an iframe (a "clickjacking" guard).

## 1. What is public and what is not
The demo is the `web/` app built with `next build` and served with `NODE_ENV=production`.

Public (answers 200):
- `/` (landing page, links to `/cafe` and `/demo`)
- `/demo` and `/demo?view=cafe`: one recorded mission with made-up data, from `web/lib/demo/demoBundle.ts`, built into the page
- `/cafe` (the idle cafe day, made-up events) and `/cafe/prototype` (one agent, buttons only)
- `/_next/static/*` (the JavaScript, CSS and fonts), `/favicon.ico`, files in `web/public/`

Not public (answer 404 in production, checked first, before any database or file read):
- every page and API listed in `docs/WEB.md` section 5, including `/ops`, `/ops/[id]`, `/ops/[id]/replay`,
  `/ops/scoreboard`, `/crew`, `/cafe/line`, `/cafe/characters/*`, `/cafe/room/concepts`, `/api/ops/*`, `/api/crew`.
  The guard is `process.env.NODE_ENV === "production"` in each page and in `web/app/api/ops/guard.ts`.

Things to know:
- The client JavaScript for dev-only pages is still built into `/_next/static/`. It holds UI code and fixed texts, never data.
  So the existing rule matters here too: no real figures and never the business's name anywhere in `web/` source.
- The demo makes no request to `/api` and no request to any other site. Fonts are self-hosted by `next/font` at build time.
- Real missions live only in Neon and are read only by dev-only routes on Kai's PC. The demo project never gets `DATABASE_URL`.

## 2. Environment variables
**None.** Do not add any variable to the Vercel project.
- Not `DATABASE_URL`, not `DEMO_DATABASE_URL`, not `ANTHROPIC_API_KEY`, not Langfuse keys.
- Not `DEMO_MODE` either: the web app never reads it. Only the export script (`npm run demo:export`, run on the PC) does.
- Never connect the Neon store to this Vercel project, because that adds its URL as an environment variable.
- Never run `vercel env pull` or `vercel env add` for this project.

## 3. What is configured in the repo
- `web/next.config.ts`: in production only, every response gets a CSP (scripts, styles, images, fonts and fetches from
  the same site only; `object-src 'none'`; `frame-ancestors 'none'`), `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy` that
  turns off camera, microphone and location. `X-Powered-By` is off. Dev (`next dev`) gets none of these, so dev tools keep working.
  - The CSP allows `'unsafe-inline'` scripts and styles. Next.js inlines small bootstrap scripts, and the only stricter
    option, a per-request nonce, forces every page to render on each request and disables prerendering
    ([Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy)). The demo has no user input and
    no third-party scripts, so this trade is fine.
  - Headers live in `next.config.ts`, not in a `vercel.json`, so the same headers apply on Vercel and in the local
    `next start` check, and `tests/demo-production.spec.ts` can test them.
- Cache headers: none added. Next.js already sends `Cache-Control: public, max-age=31536000, immutable` for hashed
  files in `/_next/static/` and does not let config override it
  ([Next.js headers, Cache-Control](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers#cache-control)).
  Vercel caches the prerendered pages at its edge by default.
- HSTS (forces HTTPS): Vercel adds it on `*.vercel.app`, so it is not set in the app.
- `web/.vercelignore`: an allow-list. The Vercel CLI uploads every file in the folder unless told otherwise
  ([.vercelignore](https://vercel.com/docs/project-configuration/vercelignore)), and that would include
  `web/.env.local` with the database password. The allow-list uploads only `app/`, `components/`, `lib/`, `public/`,
  `next.config.ts`, `package.json`, `package-lock.json` and `tsconfig.json`. If a new top-level folder is added to `web/`
  and the app imports it, add it there; the Vercel build fails loudly until you do, which is the safe direction.

## 4. Pre-deploy checklist
Run from `web/` in PowerShell, on a clean checkout of the commit you will deploy (`git status` shows nothing).

1. **CI is green** on that commit (GitHub Actions: Python, Web, Browser). The Browser job runs the same production check as step 5.
2. **Install and unit tests** (the demo-bundle test is the privacy and name check on the demo data; it reads
   `PRIVATE_NAME_PATTERN` from the repo-root `.env`):
   ```powershell
   npm ci
   npm run typecheck
   npm run test:unit
   ```
3. **Build as Vercel will, with no database.** A shell variable overrides `web/.env.local`, so this proves nothing needs it:
   ```powershell
   $env:DATABASE_URL = "postgres://none@127.0.0.1:1/none"
   npm run build
   ```
4. **Name scan of what ships.** Searches the built browser files for the business name without printing it
   (`-l` lists file names only; no output and exit code 1 means clean):
   ```powershell
   $p = ((Get-Content ..\.env | Where-Object { $_ -match '^PRIVATE_NAME_PATTERN=' }) -replace '^PRIVATE_NAME_PATTERN=', '').Trim('"')
   git grep --no-index --no-exclude-standard -i -E -l -e $p -- .next/static .next/server/app
   git grep -i -E -l -e $p -- .
   ```
5. **Production check on a free port.** Start a production server, run the two production specs, stop only that server:
   ```powershell
   if (Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue) { throw "port 3100 is busy, pick another" }
   $server = Start-Process node -ArgumentList "node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","3100" -PassThru -WindowStyle Hidden
   Start-Sleep 8
   $env:DEMO_PROD_URL = "http://127.0.0.1:3100"
   npx playwright test --project=functional tests/demo-production.spec.ts tests/dev-only-production.spec.ts
   taskkill /PID $server.Id /T /F
   Remove-Item Env:DEMO_PROD_URL, Env:DATABASE_URL
   ```
   This checks: `/demo` (both views) answers 200, plays all events with no console error (a CSP block would show as one)
   and no `/api` call; the security headers are present and `X-Powered-By` is absent; `/ops`, the replay page and API,
   `/cafe/line` and the character pages answer 404.
6. **Reviewer and privacy-check subagents** on the diff since the last deploy (CLAUDE.md rule).

## 5. Deploy steps (Vercel CLI, about 10 minutes)
The Vercel CLI is already installed. Use the neutral project name **`open-kitchen-demo`**. Never the business's name,
never its domain.

1. From `web/` (not the repo root), log in if needed: `vercel login`.
2. Create and link the project: `vercel link`. Answer: set up and link, your personal scope, **new** project,
   name `open-kitchen-demo`, code in `./`. Vercel detects Next.js; keep its default build settings.
   This writes `web/.vercel/`, which `web/.gitignore` already ignores.
3. Optional dry run, to list what would be uploaded: `vercel deploy --dry`
   ([dry-run deployments](https://vercel.com/changelog/dry-run-deployments-with-vercel-cli)). The list must not contain
   `.env.local`, `tests/`, `scripts/` or `.next/`.
4. Deploy a preview first: `vercel deploy`. Preview URLs are behind Vercel login by default (Standard Protection), so
   only you can open it ([Deployment Protection](https://vercel.com/docs/deployment-protection)). Click through `/demo`.
5. Go live: `vercel deploy --prod`. The demo is then at `https://open-kitchen-demo.vercel.app/demo` (if the name is taken,
   Vercel adds a suffix; the CLI prints the real URL).
6. In the dashboard, Settings: set **Node.js Version** to 24.x to match CI and the PC. Leave **Deployment Protection**
   on Standard Protection: preview builds stay private, the production address is public.
7. Check from a private browser window and a terminal:
   - `/demo` and `/demo?view=cafe` play to the end; the "made-up demo data" banner shows.
   - `/ops`, `/ops/scoreboard`, `/crew`, `/api/ops/missions` and `/cafe/line` answer 404.
   - `curl.exe -sI https://open-kitchen-demo.vercel.app/demo` shows `content-security-policy` with `frame-ancestors 'none'`.
8. Link `https://open-kitchen-demo.vercel.app/demo` from the portfolio site (Kai, in that project).

Later redeploys: run the checklist, then `vercel deploy --prod` from `web/`.
Connecting the GitHub repo instead (Settings, Git, Root Directory `web`) would deploy every push automatically.
Not chosen now: it builds every branch, and a deploy should stay a deliberate step after the checklist.

## 6. Rollback
- **Bad build, still safe to show:** dashboard, project, Production Deployment, **Instant Rollback**, or `vercel rollback`
  from `web/`. On Hobby you can go back to the previous production deployment only
  ([Instant Rollback](https://vercel.com/docs/instant-rollback)). After a rollback, new deploys do not go live until you
  promote one: `vercel promote <deployment-url>` or the **Manage** button on the production tile.
- **Anything private appeared (a real number, the business's name):** take the site down first, then fix.
  1. Settings, Deployment Protection, choose **All Deployments** with Vercel Authentication (free on Hobby): the public
     address then needs your Vercel login. Takes effect at once.
  2. Delete the bad deployment (`vercel remove <deployment-url>` or the dashboard), because older deployment URLs stay
     reachable otherwise. If unsure, delete the whole project (Settings, Advanced, Delete Project) and recreate it later.
  3. Fix the source, add a test that would have caught it, rerun the checklist, deploy again, then set protection back
     to Standard.

## 7. Cost
$0/month: Hobby plan, static pages, no functions called by visitors except the 404 answers.
Hobby limits are 1M function invocations and 100 GB transfer a month ([Hobby plan](https://vercel.com/docs/plans/hobby)).
No model calls, so no model spend.

## 8. What would change this plan
- **Embedding the demo in an iframe** (for example on the portfolio page): change `frame-ancestors 'none'` to that
  site's origin and drop `X-Frame-Options`. Linking to it needs no change.
- **A live demo** (real model calls for visitors): out of scope here; see `docs/PLATFORM.md` section 5.
- **Third-party scripts** (analytics, fonts from a CDN): each needs its origin added to the CSP, and a privacy review.
- **A custom domain**: only a personal domain Kai already owns, never the business's.

## 9. The worker and the database (not part of the Vercel demo)
The demo needs no database, but the worker (`python -m cafe_agents.worker`) and real runs
(`python -m cafe_agents.run_scout`) do, and they need the migrations in `db/migrations/` first:
`003_event_cache_tokens.sql` adds the `events.cache_read_tokens` and `cache_write_tokens` columns that every logged
event writes, and `002_mcp_audit.sql` adds the `mcp_audit` table the agents' tool calls write to.

1. Migrate first, from the repo root: `python agents/scripts/apply_schema.py` (safe to run again).
2. Then start the worker or a run.

Both check the schema on start (`db.require_schema`) before claiming or creating any mission. On a database that was
not migrated they exit at once with "run python agents/scripts/apply_schema.py first" instead of failing every mission.
Migrations reach the hosted database only when Kai runs that script against it (see D-054).
