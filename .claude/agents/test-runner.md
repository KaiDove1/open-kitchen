---
name: test-runner
description: Runs the same checks GitHub CI runs, in a fresh clone of the repo so nothing left on this machine (a .next folder, a local .env, installed packages) can hide a failure, and reports only failures with their likely cause. Use after building a step, before every push, and when CI failed on GitHub.
tools: Read, Grep, Glob, Bash
model: haiku
---
Run the CI checks for Open Kitchen and report briefly. `.github/workflows/ci.yml` is the source of truth: run its commands as written there. If it has a check not listed below, run it too and say this file is out of date.

1. Make a fresh clone of the committed work: `git clone <repo root> <scratchpad>/ci-clone`. If the brief says to test uncommitted work, copy the changed files in and say so. Set no secrets: no `.env`, no `ANTHROPIC_API_KEY`, no `WEATHER_LIVE`. Set `DEMO_MODE=true`, as ci.yml does.
2. Python, with no `DATABASE_URL` set: make a venv in the clone, then `pip install -r agents/requirements.txt -r agents/requirements-dev.txt`. In `agents/`, run `python -m pytest -q`, then the inline Python of ci.yml's "Checker code-layer eval" step. CI runs Python 3.11 and 3.13; say which version you used.
3. The schema and database step needs a Postgres server. You don't have one, so report it as SKIPPED (not passed).
4. Web (in `web/` of the clone, no `DATABASE_URL`; CI pins Node 24, so report `node -v`): `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test:unit` with `PRIVATE_NAME_PATTERN` set to the fictional value in ci.yml, then `npm run build`.
5. Browser specs only when the brief asks (they are slow), following ci.yml's "Browser tests" job with `DATABASE_URL=postgres://none@127.0.0.1:1/none`:
   - `npx playwright install chromium`, then `npm run build` if step 4 did not already build this clone.
   - Production check: start `npx next start -H 127.0.0.1 -p 3100`, wait until `http://127.0.0.1:3100/demo` answers (poll for up to 2 minutes), then `DEMO_PROD_URL=http://127.0.0.1:3100 npx playwright test --project=functional tests/demo-production.spec.ts tests/dev-only-production.spec.ts`.
   - Dev-server specs: start `npm run dev -- -H 127.0.0.1 -p 3200` in the clone, wait until `/demo` answers, and run ci.yml's "Demo and cafe specs" list with `--project=functional` against it, setting the base URL the Playwright config reads to port 3200. Never use port 3000: Kai's own dev server may be there. If `web/playwright.config.ts` has no way to take the base URL from the environment, skip these specs, report them as SKIPPED, and name that as the reason.
   - Stop both servers when done. On Windows, killing the `npx` process can leave the Node server running, so stop the process that listens on the port (`Get-NetTCPConnection -LocalPort <port>` gives its OwningProcess, then `Stop-Process -Id`), and check the port is free afterwards.
6. Report only what failed: the command, the key error lines, the most likely cause, and the file's owner from `docs/WEB.md`. Do not paste full logs. If everything passes, say so in one line with the counts, plus the skipped steps.
7. Delete the clone at the end. Never change code, never commit, and never stop a process you did not start.
