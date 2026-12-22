# Models and tools per agent

The single record of which model and which tools each agent gets, and why. Kept by the `agent-director` subagent.
Two groups:
- **Build crew**: the Claude Code subagents in `.claude/agents/` that build this project.
- **Cafe staff**: the product agents in `agents/` that run through the model API (manager, scouts, analyst and so on).

Status words used below:
- **set**: written in the agent's frontmatter and in use, but not yet measured.
- **proposed**: a plan only. Not built, not measured.
- **measured**: backed by an eval, a cost number or a real run, named in the row.
- **to confirm**: a fact (usually a price) taken from a third-party page and not yet checked on Anthropic's own page.

## Waiting on Kai

1. ~~Accept option B for the cafe staff~~ Done 2026-12-17: Kai accepted option B (open question 6 notes).
   `docs/ARCHITECTURE.md` section 1 "Model tier" column fixed (steps 6-8).
2. **Set the $100 spend cap in the Anthropic Console.** Kai set the monthly API budget to $100 (2026-12-17, open
   question 6). The Console cap is the real limit and only Kai can set it. Code still adds per-task caps (max
   tokens, max tool calls, max web searches per agent run). The public demo never holds an API key: it replays
   recorded missions only.
3. ~~Git permission rules~~ Done 2026-12-17: Kai approved; applied in `.claude/settings.json` (tool finding 3).
4. **Confirm D-035 (step 6 missions)**: Manager as plain code, 3 parallel scouts at 6 searches each, one $1.00
   budget per mission, 429 retry. Lowers cost per scout and adds no powers; recommended by `design-critic`.
5. **Confirm D-036 (step 7 menu agent and pricer)**: (a) which competitor cafes count (any cafe the search finds
   in the top lead's city, minus the blocked domains); (b) the robots policy (our own check for `Claude-User` and
   `*`, 404 = allowed, error = reject); (c) "regular size" as the one size compared; (d) the invented demo cost and
   target margin used for the cost floor. Adds about $0.04 to $0.10 per mission inside the existing $1.00 cap;
   the pricer goes from sonnet to no model. Recommended by `design-critic`.
6. **Confirm D-037 (step 8 forecaster and drafter)**: (a) should the staff count appear in the application text;
   (b) style C (code builds the whole application, the model writes one "why we fit" paragraph) versus B (model
   writes more of the text); (c) Haiku 5.5 versus Sonnet for the drafter; (d) quote mode and the fake inbox
   deferred (they involve customer email); (e) 30 cups per staff-hour, minimum 2 staff; (f) +15% prep buffer;
   (g) proposed for step 9: no automated send for applications, Kai pastes the approved text. Lowers cost and adds
   no powers; recommended by `design-critic`.
7. **Confirm D-038 (step 9 checker and approvals)**: (a) checker = plain code plus one Haiku 5.5 claim check
   (opus was planned); (b) retry policy: only paragraph problems retry (attempt 2 model with the checker's fixed
   problem sentences, attempt 3 template paragraph), number, source and private problems go straight to a human;
   (c) approval step after the graph, mission `waiting_approval` then `done` or `cancelled`; (d) a failed check
   makes no approval row and has no override; (e) approvals for the application only, no `change_price`; (f) a draft
   with no prices passes but shows "incomplete"; (g) web: existing guard, no shared secret, `decided_by` = 'owner';
   (h) scoreboard counts real missions only, shown as counts with totals. Lowers cost (about $0.0002 per check
   versus opus) and adds no send, spend or price power: approving records Kai's decision, Kai pastes the text
   himself. Recommended by `design-critic`.
8. ~~Approve the step 10 checker change: Haiku 5.5 to Opus 5.5 for the claim check~~ Done 2026-12-17: Kai approved
   in chat (D-043; see "Checker claim-check model"). The claim check goes from about $0.0001 to $0.0034 to $0.007 per
   mission and the checker share (`CHECKER_LIMIT_USD`) from $0.02 to $0.06. No new tools and no send, spend or price
   power; the model can still only fail a draft. `design-critic` was not run before the switch: Kai decided directly
   on the measured proposal. Based on one Opus run: the measurements listed there are still to do.
9. **x-poster: done (2026-12-18).** Kai asked for it and chose "lives in this repo, Kai posts the drafts by hand";
   `design-critic` ran first. Built with the frontmatter guard, the `/demo`-only recorder and the plain-code draft
   check; runs from a desktop scheduled task on Kai's Claude plan, so $0 from the project budget.

## Budget and hosting (Kai, 2026-12-17)

- Monthly API budget: **$100**, for the cafe staff model calls and web searches. Option B below is planned to stay
  well under it; real cost per mission is measured in step 3 and compared to this number.
- Database: **hosted** (open question 1). The free tier is the target, so no added monthly cost is planned; if a paid
  database tier is ever needed, it counts against the same "close to free" goal and needs Kai's yes.

## Build crew

The main Claude Code session is the lead and is not listed. "Read-only" means no Write, no Edit, and Bash (if any)
used only for read-only commands. Note: the Bash rule is enforced by each agent's instructions, not by a permission
rule (see "Tool findings").

| Agent | Model | Tools | Why | How it is measured | Last changed |
| --- | --- | --- | --- | --- | --- |
| design-critic | opus | Read, Grep, Glob, WebSearch | Judgment where a mistake is expensive (technology, schema, architecture). Independent check on the lead's plans. Read-only. | set. Measure: count of critic points that later changed a decision (from `docs/DECISIONS.md`); cost per run. | 2026-12-17 |
| platform-architect | opus | Read, Grep, Glob, Write, Edit, WebSearch, WebFetch | Hosting, access and privacy decisions are expensive to get wrong. Writes `docs/PLATFORM.md`. No Bash: it plans, it never deploys or installs (the Vercel CLI is on this PC). | set. Measure: plan holds up when the main session acts on it (no rework of hosting choices). Try sonnet once `docs/PLATFORM.md` is stable. | 2026-12-17 |
| web-architect | opus | Read, Grep, Glob, Bash, Write, Edit, WebSearch, WebFetch | Sets contracts every other web crew member builds on; a wrong contract costs rework across the crew. Bash for `npm install` and `tsc`. | set. Measure: contract changes needed after web-data and web-ui start (fewer is better). Try sonnet for small steps. | 2026-12-17 |
| agent-director | opus | Read, Grep, Glob, Write, Edit, WebSearch, WebFetch | Decides models, tools and cost for every agent; a wrong tool grant is a safety problem. Writes only this file and frontmatter `model:`/`tools:` lines. WebFetch to check prices on official pages. | set. Measure: cost per mission and per eval run against the budget once the cafe staff run. Try sonnet if its decisions are routine. | 2026-12-17 |
| cafe-3d | sonnet | Read, Grep, Glob, Bash, Write, Edit, WebSearch, WebFetch | Building and research work for the 3D view. Bash for `gltf-transform` and `npx`. Web access for assets and licences; no private data. | set. Measure: web-qa results (performance budget in `docs/CAFE_VIEW.md` section 6). | 2026-12-17 |
| cafe-builder | sonnet | Read, Grep, Glob, Bash, Write, Edit | Builds the cafe room, layout data and props on top of cafe-3d's style. Normal building work, so sonnet. Bash for `npx tsc --noEmit` and `npm run lint` only. No web access: it needs no assets or research (cafe-3d has that). | set. Measure: web-qa results and the performance budget in `docs/CAFE_VIEW.md` section 6; count of `Request for cafe-3d:` lines that show the seam is wrong. | 2026-12-17 |
| deleter | sonnet | Read, Grep, Glob | Proposes deletions only; Kai approves each item and the main assistant deletes. Read-only, no Bash, so it cannot delete even by mistake. Sonnet, not haiku: a wrong "nothing uses this" is costly, and judging what later steps need takes reasoning. | set. Measure: share of proposed items Kai approves, and any approved deletion that later broke a build or test (must be zero). Seed 3 to 5 known-unused files plus 2 used-only-by-string files; it must flag the first and not the second. Try haiku only if it passes that. | 2026-12-17 |
| web-data | sonnet | Read, Grep, Glob, Bash, Write, Edit | Server-side code (queries, API routes, live feed). Normal building work. | set. Measure: web-qa pass rate; reviewer findings per diff. | 2026-12-17 |
| web-ui | sonnet | Read, Grep, Glob, Bash, Write, Edit | Ops view pages and shared components. Normal building work. | set. Measure: web-qa pass rate; reviewer findings per diff. | 2026-12-17 |
| web-qa | sonnet | Read, Grep, Glob, Bash, Write, Edit | Writes and runs Playwright tests (needs Write for `web/tests/`, Bash to run them). Writing good tests needs more than haiku. | set. Measure: bugs found by web-qa versus bugs found later by reviewer or Kai. | 2026-12-17 |
| reviewer | sonnet | Read, Grep, Glob, Bash | Independent code review. Sees only the diff, not the author's reasoning. Read-only (Bash for `git diff`). | set. Measure: seed 5 to 10 diffs with known bugs and count how many it catches. If it misses many, try opus. | 2026-12-17 |
| privacy-check | sonnet | Read, Grep, Glob, Bash | Last check before a commit; a miss leaks private numbers. Backed by the local git hook for the business name. Read-only (Bash for `git status`/`git diff`). | set. Measure: seeded diffs with a fake key, a CSV, a `docs/private/` file and a realistic-looking number; must catch all. Then try haiku only if it still catches all. | 2026-12-17 |
| tech-tutor | sonnet | Read, Grep, Glob, artifacts (guide, publish, edit, read, get, list) | Explaining code clearly to a learner needs a good writer. Read-only on the repo; publishes private lesson pages. | set. Measure: Kai can answer the check questions at the end of each lesson. | 2026-12-17 |
| documenter | sonnet | Read, Grep, Glob, Bash, Write, Edit, Drive (create_file, search_files, get_file_metadata) | Writing the build journal and decision log. Bash for `git log` only. Drive `create_file` for milestone snapshots (no share, move or trash tools). | set. Measure: journal entries match git history and files (spot check per phase). | 2026-12-17 |
| version-keeper | sonnet | Read, Grep, Glob, Bash, Write, Edit | Commits after every reviewed batch in topic commits, writes messages and `CHANGELOG.md`, proposes tags. Since 2026-12-17 (Kai's request) it also pushes the working branch when the brief says "push" (never `main`), reads the CI result from the public GitHub REST API (no token) and returns a PR link. Sonnet, not haiku: picking what belongs in a commit and spotting a private file takes judgment, a pushed commit is public, and turning failed-job annotations into "which step, which file, which owner" is reasoning. Bash covers git and the API calls; no WebFetch needed. Push is a send power: enforced by the `ask` rule on `Bash(git push:*)`, so every push still waits for Kai's yes in the permission prompt, and force-push is denied. | set (reviewed 2026-12-17, no change). Measure: commits in a batch that pass `reviewer` and `privacy-check` with no restaging; zero private files or `Co-Authored-By` lines in its commits (check `git log`); pushes only to the working branch (check the remote); its CI summary matches the Actions page on the first 3 pushes (job, step, error named correctly). Try haiku only if a seeded test (a stray CSV and a `docs/private/` file in the working tree) passes. | 2026-12-17 |
| test-runner | haiku (sonnet proposed, see "test-runner model") | Read, Grep, Glob, Bash | Rewritten 2026-12-17 to mirror `.github/workflows/ci.yml` in a fresh clone (pip, pytest, checker eval, npm ci, typecheck, lint, unit, build, optional browser specs on `next start`). No Write/Edit: it never changes code; Bash is needed to clone, install, run and start/stop its own server. Haiku kept until measured; sonnet proposed because the job is no longer only "run fixed commands". | set. Measure: the replay test under "test-runner model". Switch to sonnet only if haiku fails it and Kai says yes. | 2026-12-17 |
| agent-visualizer | haiku | Read, Grep, Glob, Write, artifacts (guide, publish, edit, read, get, list) | Mostly mechanical: read agent files, update one map. Writes only `docs/AGENT_MAP.md`. | set. Measure: map matches `.claude/agents/` after each update (crew count, tools). If pages come out wrong, try sonnet. | 2026-12-17 |
| x-poster | sonnet | Read, Grep, Glob, Bash, Write | Drafts one short daily X post (or short thread) about the build from public-safe inputs only (git log since the last draft, newest `CHANGELOG.md` and `docs/BUILD_JOURNAL.md` entries, its own last drafts), and runs the demo recording script. The text is public under Kai's name, so tone and "only claim what is built" need a writer: sonnet, not haiku. Not opus: a wrong draft is cheap, Kai reads every one before posting. Bash for `git log`/`git show --stat` and the recording script only. Write for `docs/private/x-posts/` only (the `tools:` line cannot scope a path, so this is enforced by the guards in "x-poster" below). No Edit (one new file a day), no PowerShell, no web, no MCP: it never posts, and with no network tool it cannot leak a draft. Kai posts by hand, which is the human gate for this send. | built 2026-12-18. Measure (see "x-poster"): share of the first 14 drafts Kai posts with no or small edits; zero business-name or real-number hits from the draft check; clip shows `/demo` only (spot check each clip); cost per run from the session. Try haiku on the same saved inputs after 14 drafts. | 2026-12-18 |

### Tool findings

1. **platform-architect: Bash removed (done, 2026-12-17).** Its rules forbid deploying, installing or changing
   cloud settings, and Bash would have let it run the Vercel CLI. Removes power; no approval needed.
2. **design-critic: add WebFetch.** Its rules say to check current prices and limits. With WebSearch only it saw
   third-party pages and could not confirm prices on Anthropic's own pricing page. WebFetch is read-only and cheap.
   (Read-only, small cost; Kai should still say yes since it widens what the critic reads.)
3. **Read-only Bash is a promise, not a rule.** reviewer, privacy-check, test-runner, documenter, web-data, web-ui,
   web-qa and web-architect all have Bash with "never commit" in their instructions only, and version-keeper's
   "never push" is also a prompt rule. Permission rules in `.claude/settings.json` apply to the whole session (main
   assistant and every subagent alike), so they cannot allow commits for version-keeper only, and a plain `deny` on
   `git push` would also block the main assistant's approved push. Applied 2026-12-17 after Kai's yes (same rules
   for the PowerShell tool, plus `--force-with-lease` and `commit -n`):
   - `permissions.ask`: `Bash(git push:*)`, so every push stops for Kai's yes in the permission prompt. This turns
     "Kai approves every push" from a prompt rule into an enforced one.
   - `permissions.deny`: `Bash(git push --force:*)`, `Bash(git push -f:*)`, `Bash(git rebase:*)`,
     `Bash(git reset --hard:*)`, `Bash(git filter-branch:*)`, `Bash(git commit --no-verify:*)`, `Bash(vercel:*)`.
     Kai can run any of these himself if ever needed.
   - `git commit` stays allowed (version-keeper needs it); the other Bash agents keep "never commit" as a prompt rule.
   The "Claude is never a co-author" rule is already enforced for Claude Code commits by `"attribution": {"commit": ""}`
   in `.claude/settings.json`. Optional extra: a `commit-msg` line in the local git hook that rejects `Co-Authored-By`.
4. **Independence of reviewer.** reviewer runs on the same model (sonnet) as web-data, web-ui and cafe-3d. Its
   independence today comes from seeing only the diff. Keep it, and measure with seeded bugs (row above) before
   paying for opus.
5. **deleter cannot check git status.** Its reply must say whether each item is tracked in git (recoverable) or
   untracked (gone for good), but it has no Bash, by design. The main assistant should run `git status` /
   `git ls-files` on the approved items before deleting and correct that column. Do not add Bash to the deleter.

### test-runner model (2026-12-17, proposed: haiku to sonnet)

- **Why haiku may no longer be enough.** The old job was "run fixed commands, report failures". The new one is a
  multi-step pipeline on Windows (clone, venv, two installs, six or more checks, a background server started and
  stopped by process id) and it must report a root cause. Today's failure is the kind it exists to catch: a Next.js
  generated type that existed only in the local `.next` folder. Naming that cause means reasoning about why a
  check passes here and fails in a fresh clone, which is where haiku is weakest. A wrong "all green" lets a broken
  push through, which costs more than the model.
- **Why not switch now.** Unmeasured, and it raises cost: a significant decision, so `design-critic` first and Kai's
  yes. Most of a run is waiting on npm and pip, so tokens per run are small on either model.
- **Replay test (do first).** Check out the commit that failed CI today (before the fix) and run test-runner on
  haiku, 2 times. Pass = both runs (a) fail `npm run typecheck` or `build`, (b) name the missing generated type and
  "only in local `.next`" as the cause, (c) name the owning crew member, (d) stop only the server they started and
  delete the clone. Also seed one failing pytest. If haiku passes, keep haiku and mark this row measured. If it
  fails any point, run the same test on sonnet and propose the switch to Kai with both results.
- **Wording issues: resolved (2026-12-17).** test-runner.md now copies ci.yml's install and test commands,
  reports the database step as SKIPPED, names the Python and Node versions it used, stops a server by the process
  that listens on its port, and covers the browser job.
- **Permissions gap: closed (Kai, 2026-12-18).** `.claude/settings.json` now asks on every `git push` in Bash
  and PowerShell, and denies `git merge`, pushes naming `main` (`origin main`, `HEAD:main`, `-u`/`--set-upstream
  origin main`), `+refspec`, `--mirror`, `--delete`/`-d`, `--all` and `--force-if-includes`, besides the force
  flags already denied. Deny rules match prefixes, so the push prompt stays the last gate for unusual spellings.

### x-poster (2026-12-18, built)

Asked for by Kai (2026-12-18): a daily X post about the build journey, with a short progress video. Kai posts by hand.

As built (the plan below, with these differences):
- The guard is `.claude/hooks/x-poster-guard.mjs`, run by a `PreToolUse` hook in `.claude/agents/x-poster.md`'s
  frontmatter. Reads are an allow-list (`CHANGELOG.md`, `docs/BUILD_JOURNAL.md`, `docs/private/x-posts/`), not a
  block-list; Grep and Glob must name one of those paths; Bash allows only `git log`, `git show --stat`, the recorder
  and the draft check, with no pipes, redirects or chaining; any other tool is refused.
- The draft check is the same file's `check` mode. It reads the private name pattern from `PRIVATE_NAME_PATTERN`
  (environment or the local `.env`, never committed) and fails closed if it is missing; it also blocks money and
  sales figures and a post over 280 characters by X's count (a link counts as 23). It never prints the name.
- It runs from a Claude desktop scheduled task ("Open Kitchen: daily X post draft", 8 PM daily) on Kai's Claude plan,
  not a headless `claude -p` with an API key, so it costs nothing from the project budget. Tools the run approves
  are stored on the task.
- The recorder is web-qa's `npm --prefix web run capture:progress` (`docs/WEB.md`), which saves
  `web/demo-capture/YYYY-MM-DD.mp4` (gitignored) and never overwrites one.
- A day with no new commits, or one already drafted, writes nothing.
- After a draft, the scheduled task (not x-poster, which has no send or artifact tools) runs
  `.claude/tools/x-post-preview.mjs YYYY-MM-DD`, which turns the draft and clip into a preview page in the gitignored
  `docs/private/x-posts/preview/`, and replaces Kai's private "Today's X post" artifact with it. The page shows the
  post, the clip (cropped to the cafe), the reply, the alt text, copy buttons, and a red banner if the check blocked
  the draft. The artifact stays private to Kai.

The plan as proposed:

- **Model: sonnet.** The draft is public writing under Kai's name and must only claim what is built (the same rule as
  the resume). Writing is sonnet's job in this crew; haiku is the cheaper option to test once there is a baseline.
  Opus is not needed: every draft is read by Kai before anything is posted, so a weak draft costs a re-write, not harm.
- **Tools: Read, Grep, Glob, Bash, Write.** Read, Grep and Glob for the inputs and its last drafts. Bash for read-only
  git (`git log`, `git show --stat`) and for running the recording script. Write for the one new draft file. No Edit,
  no PowerShell, no WebSearch, WebFetch or MCP (no X tool, no Drive, no artifacts): it has no way to send anything.
- **Write and Bash cannot be scoped in `tools:`.** Claude Code's subagent `tools:` field takes tool names only;
  `Write(path)` or `Bash(git log *)` there is not a filter (checked on the official sub-agents page, 2026-12-18), and
  Bash can write files anyway. So "drafts folder only" needs real guards, not only a prompt rule:
  1. **A `PreToolUse` hook in the agent's own frontmatter** (subagent hooks are supported; the main assistant writes
     it with the agent file): allow Write only under `docs/private/x-posts/`; allow Bash only for `git log`,
     `git show --stat` and the one recording command; block Read, Grep and Glob on `docs/private/` except
     `docs/private/x-posts/`, and on `.env*`, `data/`, CSV and Excel files. `docs/private/OPEN_QUESTIONS.md` holds the
     business's real name, so without this block a draft could copy it.
  2. **The scheduled task runs headless with a fixed allow-list**, never `bypassPermissions`: for example
     `claude -p --agent x-poster --permission-mode dontAsk --allowedTools` with `Read`, `Grep`, `Glob`,
     `Edit(docs/private/x-posts/**)` (Edit rules also cover Write), `Bash(git log:*)`, `Bash(git show --stat:*)` and the
     recording command. Anything else is denied, not prompted. Confirm the exact flags on the first run.
- **The clip records `/demo` only.** `/demo` is the public page built from `DEMO_BUNDLE` with no `/api` call
  (`docs/WEB.md` section 4). `/ops/...` shows real missions and must never be recorded. The script should take the URL
  from a fixed allow-list (`/demo`, `/demo?view=cafe`), start its own server with `DEMO_MODE=true` and no
  `DATABASE_URL` (a production build answers 404 on `/ops` with no database), stop only the server it started, and
  write the clip next to the draft. Who writes the script: it uses Playwright, which `web-qa` owns in `web/tests/`;
  the main assistant picks the owner and folder with `docs/WEB.md`.
- **Independent check before Kai sees it.** The agent cannot check its own blind spots, and `privacy-check` only reads
  commit diffs (drafts are gitignored). Proposed: a small plain-code check run at the end of each draft (same name
  pattern as the local git hook, plus dollar amounts and numbers next to "cups", "sales", "revenue", "profit") that
  marks the draft "BLOCKED" at the top on any hit. Plain code shares no blind spot with the model and costs $0.
- **Cost (estimate, not measured).** About 20K to 40K input and 1K output tokens a run. If the scheduled task uses an
  API key: sonnet about $0.05 to $0.09 a run, about $1.50 to $2.70 a month; haiku about $0.003 a run, about $0.10 a
  month. That would count against the $100 budget; on Kai's Claude plan it uses plan limits instead. Record which one
  the scheduled task uses. ffmpeg and Playwright cost $0.
- **Measure next.**
  1. First 14 drafts: for each, posted as is, posted with small edits, rewritten, or skipped (Kai notes it in the draft
     file). Target: at least 10 of 14 posted with no or small edits.
  2. Draft check hits (must be 0 real ones; any real hit means the read guards are wrong, fix them before the next run).
  3. Each clip: `/demo` only, made-up demo banner visible, under the target length; ffmpeg and server exit cleanly.
  4. Then run haiku on the same 14 saved inputs and let Kai pick blind between the two drafts. Switch to haiku if Kai
     prefers or ties on at least 10 of 14.

## Cafe staff (option B, accepted by Kai 2026-12-17)

Recommended by `design-critic` as "option B". Rows not yet measured stay "proposed".
Fable is not used by any cafe staff agent.

| Agent | Model | Tools | Why | How it is measured | Last changed |
| --- | --- | --- | --- | --- | --- |
| Manager | none (plain code, D-035) | No model tools. Code creates up to 3 tasks and logs the split with `log_event`. D-056: one send-only code tool, `phone` (`cafe_agents/phone.py`, Telegram `sendMessage`), not an MCP tool (see "Manager phone") | Splitting by keyword is fixed logic, so a model adds cost and randomness for nothing. Regions cville, richmond, dc_nova; none named gives all 3; one named gives 3 source angles in that region (markets, university, festivals/city). The phone text is a fixed template, so it needs no model either. | proposed. Unit tests on the keyword split; step 6 real runs: tasks match the mission. Phone: tests with a fake HTTP client (template has no mission data; demo never sends; rate cap; missing env = off; failed send leaves the mission status unchanged). Cost $0. | 2026-12-21 |
| Scout (x3, parallel) | haiku | web search, fetch page, write finding (unchanged) | High volume, narrow job: turn web pages into `EventLead` fields. Code guardrails carry the quality (below). No private data, cannot send. Step 6: max 6 searches (was 12), target 3 leads (was 5), $0.25 cap each. Agent name stays `scout`; told apart by task id and region. | measured for cost (step 3: $0.04 to $0.10 per run at up to 12 searches). Quality proposed: `docs/EVALS.md` scout row (recall of known events, share of leads with a working source); check that 3 scouts at 6 searches find at least as many good leads as 1 scout at 12. | 2026-12-17 |
| Menu agent | haiku (Haiku 5.5, D-036) | web search (max ~4), web fetch (max ~4), both with fixed `blocked_domains`; one client tool `save_menu_item` | Same shape as a scout: extract menu items and prices into fixed fields. One run per mission, for the top lead's city. Saves only from pages it fetched; code checks the rest (see "Menu agent and pricer"). No private data, cannot send. | proposed. Cost per mission from `events.cost_usd` (expect $0.04 to $0.10, cap $0.25; first real run $0.043). Count of saves rejected by code, by reason; owner spot check of saved prices. | 2026-12-17 |
| Analyst | haiku (`claude-haiku-5-5`), text only, thinking off, max_tokens unchanged; structured output (D-046); the score is plain code | Model: none (no tools at all). Code, not the model, calls MCP: similar_past_events, calendar | Step 5 decision (below): the score, band and similar-event ids are computed in Python, so the model only writes a short plain-language reason from fixed fields. That is narrow writing, so haiku, not sonnet. No tools means lead text (web, untrusted) cannot make it call anything. D-046: the reply is constrained by `output_config.format` (JSON schema from `AnalystWords`) and re-validated with Pydantic; `max_tokens` and `refusal` are explicit failures that fall back to the code's reasons. This makes the reply shape a guarantee, not a hope, so it supports keeping haiku; it is not a reason to change model. | proposed. Cost per lead and per mission from `events.cost_usd` (target under $0.01 per mission). Latency from `duration_ms`/`retries` in the payload (D-047, `python -m cafe_agents.evals.latency`). `docs/EVALS.md` analyst row measures the code score (baseline: rank by attendance). Reason text: spot check 2 to 3 missions against the same inputs on sonnet; switch only if haiku's reasons are wrong or misleading. Next: one real Haiku call to confirm the API accepts the schema (D-046 not verified yet); count fallbacks by cause. | 2026-12-17 |
| Pricer | none (plain code, D-036; was sonnet) | none for a model. Code calls MCP `price_history` and `drink_costs` through the in-process client, each read a logged `tool_call`/`tool_result` (D-049; was direct reads) | Pricing is a fixed rule (below), so a model adds cost and randomness and would put private costs in a prompt. It only proposes a `PricePlan`; it never changes a price. D-049 changes only the read path (logged, shown in the cafe view); the rule and the prices are unchanged. Same two read-only tools, so no new power. A Haiku sentence per drink may come later (needs its own row). | proposed. Unit tests on the rule (range, floor, rounding, refusal), plus a test that plans from direct reads and through MCP are equal (D-049). `docs/EVALS.md` pricer row: share of priced items with cited ids (must be 100%), owner agreement. Cost $0. | 2026-12-17 |
| Forecaster | none (plain code, D-037; was haiku) | none for a model. Code calls MCP `sales_for_event` and `weather_forecast` (D-048) through the in-process client (each call logged) | The forecast is a fixed rule (below), so a model adds cost and randomness only. Writes a `Forecast` finding; the drafter uses its numbers as given. `weather_forecast` is read-only: Open-Meteo, free, no key, sends only a city name and a date (no business data); in `DEMO_MODE` it returns made-up weather with no network call. A fixed code rule (rain 60%+: cups -15%; 27 C+: cold drinks +10%) fills `Forecast.weather.adjusted_total_cups` next to the unchanged median. A tool error or a day past the 16-day horizon means no weather, not a failure. Still no model: the weather rule is fixed logic too. | proposed. Unit tests on the rule (median, staff, buffer, baseline choice, weather rule). `docs/EVALS.md` forecaster row: error in cups per drink against the baseline; once real history with weather exists, compare the median and `adjusted_total_cups` against actual cups to keep or replace the weather numbers. Tool latency from `duration_ms` (5 s timeout). Cost $0 (Open-Meteo free tier is non-commercial only, D-048). | 2026-12-17 |
| Drafter | haiku (Haiku 5.5, D-037; was sonnet) | none. No tools, thinking off | Code builds the whole application from a whitelist `DraftInput`; the model writes only one short "why we fit this event" paragraph from event type, city and month. Narrow writing with code filters, so haiku. Nothing is sent (step 9 adds checker and approvals). | proposed. Expect about $0.0003 per draft from `events.cost_usd`. Count of paragraphs rejected by the filter (template used instead). Whole-mission row: share of drafts approved with no human edits. If many are edited for tone, try sonnet on the same saved inputs. | 2026-12-17 |
| Checker | plain code + one Opus 5.5 claim check (`claude-opus-5-5`, effort low, adaptive thinking, max_tokens 2000; D-043, approved by Kai 2026-12-17, was Haiku 5.5 under D-038). Budget share (`CHECKER_LIMIT_USD`) $0.06. Haiku 5.5 (thinking off, max_tokens 200) stays the eval baseline (`HAIKU_MODEL`) | Model: none (no tools). Code reads the draft, lead, price plan and forecast from the database by the ids in `draft.inputs` | Code does every numeric, date, source and privacy check by recomputing from stored findings (see "Checker"). The model answers one narrow JSON question: does the one model-written paragraph claim something not in the fixed business profile. It can only fail a draft, never pass one. Why Opus: in the step 10 eval both caught the invented claims, but Haiku flagged clean paragraphs (facts about the event itself) and cut off long replies; Opus, with more room to answer, did neither. Opus is also a different, stronger model than the drafter (Haiku), so it does not share the drafter's blind spots. D-046: the JSON answer is now a structured output (`output_config.format` from `ClaimReply`, merged with `effort: low`; Haiku baseline the same with thinking off); model and max_tokens unchanged. A cut-off, refused or invalid reply is logged as a `thought` with `claim_check = "unavailable"` and its cause, and still means "needs a human", never a pass. This removes bad-JSON errors from the comparison but not Haiku's false alarms, so it does not change the Opus choice. | measured once (step 10, `docs/RESULTS.md`): Opus claims 21 of 21, false alarms 0 of 11, errors 0 of 32, 1 run, $0.0034 per check. Haiku on the same set, 3 runs (re-run on the final eval code): claims 61 of 63, false alarms 7 of 33, errors 5 of 96, $0.00007 per check. Next: 2 more Opus runs and a fresh held-out set (see "Checker"). Per mission: checks, `stop_reason` = max_tokens count, "needs a human" count, cost from `events.cost_usd`. D-046: one real Opus call to confirm the API accepts the schema with `effort: low`; count `claim_check = "unavailable"` events by cause; latency from `duration_ms`/`retries` (D-047). If the Haiku re-run on the fresh held-out set shows structured output also fixed its false alarms, revisit Haiku. | 2026-12-17 |

### Analyst (build step 5)

Decided 2026-12-17 by `agent-director`. Changes option B's analyst from sonnet to haiku, because the job changed:
the ranking moves into code. Lower cost and fewer powers, so no new approval is needed, but "the score is plain
code" is a design choice: run `design-critic` on the step 5 plan as usual.

- **Numbers in code, not the model.** For each lead, Python calls `similar_past_events` (type, city, month,
  attendance from the lead) and `calendar` (lead dates), then computes `score`, `predicted_profit_band` and
  `similar_past_events` (ids) with a fixed formula from the past events' profit bands and similarity scores. Fixed
  risks also come from code (attendance unknown, fee unknown, deadline passed or missing, day already booked).
  Same inputs give the same rank every time, the eval can test it without model calls, and lead text cannot move it.
- **The model writes words only.** One call per lead, no tools, no web search, no extended thinking, low effort if
  the API offers it, `max_tokens` about 400. Input: the lead's fields as a JSON data block (marked as untrusted web
  text, never instructions), the similar events (id, name, type, city, date, band, similarity reasons) and the code's
  score. Output: at most 2 short reasons and 2 risks, appended to the code's lists. Code overwrites any score, band or
  id the model returns, caps each string's length, and drops lines with links or with numbers not in the input.
- **Fallback.** If the call fails, is refused by the spend guard, or fails validation, the `EventScore` is still
  written with the code's reasons only. The analyst is useful with the model switched off.
- **What it never sees.** The tools return past events, cups and bookings only: no customer emails, no card data,
  no dollar figures in demo mode. Raw web pages never reach it, only the scout's validated `EventLead` fields.
  It has no web search, no fetch and no send tool. This keeps it to two of the three risks (private data, untrusted
  text) and never the third (a way to send).
- **Prompt caching: not needed.** The fixed prompt is about 1K tokens, likely under the minimum cacheable length,
  so a cache marker would do nothing. Turn it on only if the system prompt grows past that minimum.
- **Expected cost (estimate, not measured).** About 1.5K input and 300 output tokens per lead on haiku is about
  $0.0003 per lead, $0.0015 per 5-lead mission; worst case per call (3K input written to cache, 400 output) about
  $0.0006, far under the $0.50 task cap. For comparison, sonnet would be about $0.006 per lead, $0.03 per mission.
  Measured 2026-12-17 on the first real step 5 mission (7 leads): $0.0008 for all 7 write-ups, about $0.0001 per
  lead, below the estimate. The model's lines passed the filter on every lead; no fallback was needed.

### Missions (build step 6, D-035, to confirm with Kai)

- **Flow.** Plain-code Manager splits the mission into up to 3 tasks; scouts run in parallel (LangGraph `Send()`,
  `max_concurrency=3`); the analyst runs on all leads after the scouts finish.
- **One budget per mission.** A shared, lock-protected `MissionBudget` with a $1.00 cap: 3 scouts at $0.25 each,
  and the analyst uses what is left. It sits inside the $10 overall code limit and replaces the $0.50 per-task cap
  for missions. The lock must cover check-and-reserve together, or 3 scouts can each pass the check and overshoot;
  test this with 3 threads against a nearly spent budget.
- **Expected cost (estimate).** Step 3 measured $0.04 to $0.10 per scout run at up to 12 searches, mostly searches.
  At 6 searches a scout should land at or below that, so about $0.12 to $0.30 per 3-scout mission; the analyst adds
  about $0.001. Hard ceiling $1.00. At $0.30 a mission, $100 a month covers about 300 missions.
  Measured 2026-12-17 on the first 2 real missions: $0.114 (3 regions, 11 leads) and $0.102 (one region, 3 kinds of
  event, 12 found, 10 after the merge): about $0.037 per scout and $0.001 for the analyst, at the low end of the
  estimate. No 429s.
- **Measure next.** `events.cost_usd` summed per mission over the first 3 real missions (compare to $0.12 to
  $0.30); count of 429 retries per mission (if often more than 0, lower concurrency to 2); leads per mission and
  duplicates across scouts.

### Menu agent and pricer (build step 7, D-036, to confirm with Kai)

- **Menu agent.** Scout-like loop on Haiku 5.5. `save_menu_item` is checked in code: the page must be one this
  run fetched; the price digits must sit inside the exact quote found on that page; price $1 to $15; the drink is
  mapped to the business's fixed drink list at save time (anything else is saved as "other" and never priced).
  Before keeping data from a host, code checks that host's robots.txt itself (see guardrails).
- **Budget.** Takes up to $0.25 of the $1.00 `MissionBudget` (MENU_LIMIT_USD; it runs after the analyst, so it gets
  at most what the scouts and analyst left). Raised from $0.15 after the first real run: read pages pushed the
  context past 100K tokens, where the worst-case check prices the next call at 5x, so it stopped after spending
  $0.043 with 4 prices saved. Measured whole mission (3 scouts, analyst, menu agent, pricer): $0.155. Pricer $0.
- **Pricer rule (code).** Competitor range = 25th to 75th percentile of at least 3 menu items from at least 2 cafes
  for that drink at regular size. Keep the current price if it is in range and above the cost floor, else move to
  the nearest edge; never below the floor; round to $0.25. Every priced item cites past event ids and/or
  `menu_item` finding ids, or it is refused.
- **Measure next.** Menu agent cost per mission over the first 3 runs (compare to $0.04 to $0.10); saves rejected
  by reason (quote, price range, robots, other drink); drinks per mission that reach the 3-items-2-cafes bar. If
  few do, the fix is more fetches or a wider city, not a bigger model.

### Forecaster and drafter (build step 8, D-037, to confirm with Kai)

- **Forecaster rule (code, $0).** For the top lead, read `sales_for_event` for the analyst's similar past events
  (up to 3). Cups per drink = median across them; no attendance scaling (demo cups do not track attendance).
  Staff = ceil(peak-hour cups / 30), minimum 2. Prep = cups + 15% buffer. Baseline "same event last time" only when
  a past event has the same city and the same cleaned name; otherwise a clearly labelled nearest-past-event
  baseline. All of these are marked as demo assumptions in the output.
- **Drafter (Haiku 5.5).** Kind `application` only; quote mode and the fake inbox are deferred (customer email).
  Code fills a template from `DraftInput`: lead name, date, venue, city; per drink only name and proposed price; a
  fixed, made-up demo business profile. The model gets only event type, city and month (no lead free text) and
  returns one paragraph. Code rejects it if it has any digit, link, domain, email or phone, or is 300 characters or
  more; then the template paragraph is used. `numbers_used` and the input finding ids (lead, price plan, forecast)
  are set by code. `max_tokens` small; no prompt caching (prompt is far under the minimum).
- **Expected cost (estimate).** About $0.0003 per draft on haiku; sonnet would be about 20x that. Measure on the
  first 3 real missions with `events.cost_usd`.
- **Measure next.** Forecaster: error against the baseline once real past events are in the eval set. Drafter: filter
  rejections per run, fallbacks used, and how much Kai edits before approving (step 9).

### Checker (build step 9, D-038, to confirm with Kai)

- **Code (`agents/cafe_agents/checker.py`).** Loads the draft, lead, price plan and forecast from the database by
  the ids in `draft.inputs`: never from graph state, and never by calling the drafter's own render or number
  functions. Checks each finding belongs to the mission and has the right kind, then recomputes: every price line =
  `proposed_price` in the stored plan; the date = lead `start_date`; every number token maps to a recomputed value;
  `numbers_used` matches; the lead has an http(s) source and each priced item has citations; no private values
  (cups, staff, prep, cost floors) or private words; template structure.
- **Haiku claim check.** One call, no tools, thinking off, small `max_tokens`, JSON answer. Input: the paragraph and
  the fixed demo business profile only. It can only add a failure. A model error, bad JSON or a spend-guard refusal
  = "needs a human", never a pass.
- **Retries.** Paragraph problems only: attempt 2 asks the drafter's model again with the checker's fixed problem
  sentences (no free text), attempt 3 uses the template paragraph. Number, source and private problems go straight
  to a human. Worst case per draft: 2 drafter calls and 3 claim checks, under $0.002.
- **Cost.** About $0.0002 per check (about 1K input, 100 output on Haiku 5.5); budget share $0.02 inside the $1.00
  `MissionBudget`. Opus would be about 40x that per check, still small, so it stays the upgrade path if the eval
  asks for it.
- **Measure next.** Step 10 checker eval with seeded invented claims (Haiku catch rate, false alarms); per mission:
  checks run, retries used, "needs a human" count, and cost from `events.cost_usd`.
  Done in step 10; the decision is below.

### Checker claim-check model (build step 10, approved by Kai 2026-12-17, D-043)

Decided 2026-12-17 by `agent-director` from the step 10 eval (`docs/RESULTS.md`, D-039). Task file frozen before
the runs: 21 paragraphs with an invented claim, 11 clean paragraphs from the real drafter, all passing every code
check, so only the model judges.

| Model | Runs | Claims caught | False alarms on clean | Errors | Cost per check |
| --- | --- | --- | --- | --- | --- |
| Haiku 5.5 (thinking off, max_tokens 200), first run | 3 | 62 of 63 (20 of 21 in all runs) | 6 of 33 (6 of 11 clean passed all runs) | 5 of 96 | $0.00007 |
| Haiku 5.5, re-run on the final eval code | 3 | 61 of 63 (20 of 21 in all runs) | 7 of 33 (5 of 11 clean passed all runs) | 5 of 96 | $0.00007 |
| Opus 5.5 (effort low, adaptive thinking, max_tokens 2000) | 1 | 21 of 21 | 0 of 11 | 0 of 32 | $0.0034 |

- **Decision (made 2026-12-17, D-043): the claim check runs on Opus 5.5.** Kai approved in chat; this is now the
  live setting. `checker.py` `MODEL` = `claude-opus-5-5`; `max_tokens` 2000; `output_config` effort `low`; no thinking
  setting sent (adaptive, as in the eval run). `run_scout.py` `CHECKER_LIMIT_USD` default 0.06 (was 0.02). Haiku 5.5
  stays in `checker.py` as `HAIKU_MODEL` (thinking off, `max_tokens` 200) and is the default model of the checker eval,
  so the baseline can be re-run. `design-critic` was not run before the switch: Kai decided directly on the measured
  proposal below, which adds no tools or powers.
- **Why.** Both models catch invented claims; Haiku's problem is false alarms. It listed facts about the event itself
  (city, month, weather) as claims although the prompt says those are fine, and its longest over-flagging replies
  were cut off at 200 tokens and became errors. A false alarm throws away a good paragraph (one more drafter call
  and check, or the template sentence); an error sends the letter to a person. Opus passed all 4 clean paragraphs
  Haiku flagged. Opus is also independent of the drafter (Haiku), which D-038 gave up to save money.
- **Honest about small n.** The catch rates cannot be told apart (Opus 21 of 21 has a 95% interval of 85% to 100%).
  The false-alarm gap (7 of 33 in the final Haiku run, 6 of 33 in the first, versus 0 of 11) is not statistically
  significant on its own either (a small one-run Opus sample); the case rests on that plus the paired result on the
  same paragraphs and the reason found in Haiku's raw replies. The first Haiku run and the Opus run recorded a
  whole-file hash; the hash was then changed to cover the tasks only (the file's note was corrected, the tasks were
  checked unchanged), so their recorded hashes differ from the final run's. Opus ran once, so its consistency is not measured, and Opus was chosen after reading these
  paragraphs, so a fresh set must confirm it.
- **Why not Sonnet first.** Sonnet 5.5 ($2/$10) would save at most about $0.0017 per check, about $0.17 per
  100 missions, less than a proper eval of it costs. And Sonnet wrote 14 of the 21 claim paragraphs, so on this set it
  would partly judge its own writing: a blind spot, not a fair test. Revisit only if checks grow enough that the Opus
  share passes about $5 a month, with a claim set not written by Sonnet.
- **Budget share.** `llm.worst_case("claude-opus-5-5", 1000, 2000, 0)` is about $0.045, above the old $0.02 share,
  so every Opus check would fail closed. The model is asked only for a model-written paragraph (attempts 1 and 2; the
  third attempt is the template sentence), so at most 2 Opus checks per mission. $0.06 covers the second check's
  $0.045 reservation after a typical first check ($0.0034). If a first check ever thinks long and the second is
  refused, the letter goes to a person (safe). The $1.00 mission cap is unchanged.
- **Cost (measured once).** About $0.0034 per check, $0.0034 to $0.007 per mission, about 3% to 7% on the median
  mission ($0.102, n = 15); about $0.35 to $0.70 per 100 missions. Haiku was about $0.0001 per mission. Small
  against $100 a month, but it is a cost increase: Kai approved it 2026-12-17 (D-043) without a `design-critic` run.
- **Measure next.**
  1. Two more Opus runs on the frozen task file (about $0.11 each; `run_all --live-opus` has its own $0.30 cap), so Opus
     reports "in all 3 runs" counts like Haiku.
  2. A fresh held-out set frozen before any run: at least 20 new clean drafter paragraphs (other event types, cities
     and months) and at least 10 new claim paragraphs written by hand. Run Opus 3 times and Haiku 3 times. Keep Opus
     if its false alarms stay below Haiku's and it misses no more claims than Haiku.
  3. Real missions: checks run, `stop_reason` = max_tokens count (should be 0; if not, raise `max_tokens`, not the
     model), "needs a human" count, retries caused by the claim check, claim-check cost per mission (target under
     $0.01 median over the first 10 missions).
  4. Go back to Haiku if the held-out set shows no false-alarm gap; try a Haiku prompt fix only as a new, re-frozen
     eval (prompt wording is the main assistant's, not this file's).

### Manager phone (D-056, 2026-12-21)

The first cafe staff tool that sends anything. It is code the manager runs, not a tool any model can call.
- **What it does.** After the worker ends a mission (status done, waiting_approval or failed), `cafe_agents/phone.py`
  sends Kai one Telegram message through the Bot API `sendMessage` over HTTPS, 5 s timeout.
- **What it can send.** One fixed template only: no mission title, prompt, figures or names, so no private data or
  untrusted web text can reach it. It approves, spends and prices nothing; approvals still happen in the app.
- **Limits in code.** Real (non-demo) missions only; demo missions log the booth visit and never send. Max 6 texts an
  hour. Off when `TELEGRAM_BOT_TOKEN` or `TELEGRAM_CHAT_ID` is missing in `.env`. A failed send is logged and never
  fails the mission. Not on the MCP server, which stays read-only. No inbound replies (approve by text) in v1.
- **Logged.** `tool_call` and `tool_result` events with `payload.tool = "telegram"`, so the cafe view shows the
  manager at the phone booth.
- **Cost.** No model, no tokens; the Telegram Bot API is free. $0.
- **Approval.** A new send power, so it is a significant decision: `design-critic` first and Kai's yes (D-056).
  Inbound approve-by-text would be a new power with its own decision and row.

### Guardrails in code (part of option B)

These are what make haiku good enough for the scouts and menu agent. Each is checked by a test.
- Reject a lead whose `Source.quote` is not found word for word in the fetched page.
- Validate every output with the Pydantic models in `docs/ARCHITECTURE.md` section 2; reject and log on failure.
- Cut fetched pages to plain text with a length cap before they reach the model (haiku reportedly costs 5x more for
  prompts over 100K tokens).
- Prompt caching for the fixed system prompt and tool list.
- Count tokens before each call; refuse a call over the per-task cap.
- A fixed cap on how many scouts call the API at once (step 6: `max_concurrency=3`), with retry on HTTP 429
  (rate limited): wait 2 s, then 5 s, at most 2 retries. A 429 is not billed. Other errors are not retried.
- Per-task caps on tool calls and web searches (web search is likely the biggest cost per scout, see below).
- Robots policy (step 7): before keeping any data from a host, code reads that host's robots.txt and applies the
  rules for `Claude-User` and `*`. 404 = allowed; any other error or timeout = reject the host.
- Fixed `blocked_domains` (delivery apps and review sites) on the menu agent's web search and web fetch. The list
  lives in code, not in the prompt, so page text cannot change it.
- Costs never leave the tool caller: the pricer code uses the `drink_costs` cost only to compute the floor. A
  `PricePlan` stores `above_cost_floor` (true/false), never the cost or margin, and no cost reaches any model.
- `DraftInput` whitelist (step 8): the drafter's input type has no field for reasons, flags, current price, price
  change, cups, cost floor or cost, so D-008 holds by construction, not by prompt. The model sees only event type,
  city and month; its paragraph is filtered by code (no digits, links, domains, emails, phones; under 300 chars).
- Checker (step 9): reads inputs only from the database by id, recomputes every number in its own code, and the
  claim-check model can only fail a draft. A failed check writes no approval row and has no override. Approvals
  cover the application only (no `change_price`); approving sends nothing, Kai pastes the text.

### Model config (planned)

One config file in `agents/` (name set in step 3) maps each agent to an exact, pinned model ID and its price per
million input and output tokens. The code reads it, so models change without code changes. Each call computes
`cost_usd` from the token counts and those prices, and writes the model ID to `events.model`.
Evals (step 10) use the Batch API and saved inputs, so a re-run does not repeat web searches and costs less.

### Prices (confirmed 2026-12-17)

First found by `design-critic` on third-party pages; checked by `agent-director` on Anthropic's own pricing page
(platform.claude.com/docs/en/about-claude/pricing) on 2026-12-17. The design-critic's caution that Sonnet's $2/$10
"may be introductory": the official page marks that only for Sonnet 5 (introductory through 2026-08-31, now the
standard price, no rise planned). Sonnet 5.5 is listed at $2/$10 with no such note. Re-check before choosing Sonnet.

| Item | Input per million tokens | Output per million tokens | Note |
| --- | --- | --- | --- |
| Haiku 5.5 | $0.10 | $0.50 | $0.50 / $2.50 for prompts over 100K tokens (confirmed) |
| Sonnet 5.5 | $2 | $10 | cache hits 0.05x input |
| Opus 5.5 | $4 | $20 | cache hits 0.05x input |
| Web search tool | $10 per 1,000 searches | | billed per search, on top of tokens; failed searches not billed |

Exact model IDs: to confirm when the config file is written (only the opus ID, `claude-opus-5-5`, is known here).

What this means (illustrative, made-up token counts, not measured): if each scout uses about 20K input and 2K output
tokens and 5 web searches, the scout's model cost is well under one cent, while its 5 searches cost 5 cents. So the
search cap per task matters more for cost than the scout's model choice.

Measured in step 3 (2026-12-17, Haiku 5.5, six real runs, $0.69 total): with prompt caching a scout run costs
$0.04 to $0.10, mostly web searches ($0.01 each, 3 to 12 per run). One run before caching cost $0.32, because
search results are re-sent every turn and the prompt passed 100K tokens, where Haiku costs 5x. Caching is required
for every agent that searches. Search caps per task, not the model price, decide the cost.

### Structured outputs and prompt-cache accounting (2026-12-19)

Already there before this change:
- The analyst (`AnalystWords`) and the checker's claim check (`ClaimReply`) asked for schema-enforced JSON through
  `output_config.format` (`llm.json_format`, built with `anthropic.transform_schema`, SDK 2.22.0), and
  `llm.structured_reply` validated the reply with Pydantic.
- The scout loop set top-level `cache_control` (automatic caching of tools, system prompt and messages), and
  `llm.cost_of` priced cache writes at 1.25x and cache reads at 0.10x of the input price for every model.

New:
- `llm.create_structured` is the one way to ask for JSON. A model listed in `llm.PRICES` on an SDK that has
  `transform_schema` gets `output_config.format`; if the API rejects that request (HTTP 400, not billed), or the model
  or SDK cannot do it, the call is sent again with the schema written into the system prompt, and the same Pydantic
  check still decides. The event payload says which path ran (`"structured": "schema"` or `"prompt"`).
  `json_part` strips a code fence that the prompt path may add.
- The eval writer in `evals/build_checker_tasks.py` was the last call that parsed free JSON
  (`json.loads` on stripped text); it now uses `create_structured` with a `WriterReply` schema.
- The analyst, checker, drafter and eval system prompts are sent as a text block with `cache_control`
  (`llm.cached_system`). Prompts shorter than the model's cache minimum (512 tokens on the 5.5 models) are not cached:
  the API ignores the marker without an error, and the usage fields show zero.
- Cache reads are now priced per model: 0.05x of the input price on Sonnet 5.5 and Opus 5.5 (the Claude API
  skill's pricing notes, matching the Prices table above), 0.10x otherwise. Before this, Sonnet and Opus cache reads
  were over-counted 2x, which was safe for the spend guard but wrong for the record.
- `events` has two new columns, `cache_read_tokens` and `cache_write_tokens`, added by
  `db/migrations/003_event_cache_tokens.sql` (`apply_schema.py` runs `db/migrations/*.sql` in name order after
  `schema.sql`). Every model call logs them through `log_event` via `llm.usage_fields`. `tokens_in` keeps its old
  meaning: the whole prompt, cached or not.
- `python -m cafe_agents.cache_report` (from `agents/`) prints, per mission, model calls, input tokens, tokens read
  from and written to the cache, and the share of input read from cache. Rows logged before the migration count 0.
- Tests: `agents/tests/test_structured_and_cache.py`, fake clients only, no live calls.

Nothing here has been measured live: no claim about cache hit rates or savings until `cache_report` shows real runs.

## Docs to fix (reported, not edited)

- `docs/ARCHITECTURE.md` section 1: the Checker row ("mid or strong") should now say plain code plus one Haiku 5.5
  claim check that can only fail (D-038). Main assistant to fix with the step 9 commit.
- `docs/EVALS.md` checker row: add seeded invented claims (e.g. "award-winning", "organic", "licensed") to the
  seeded errors, since that is what decides Haiku versus opus.
- "Waiting on Kai" item 8 (approved 2026-12-17, D-043). Code part done by the main assistant: the live model is the
  `MODEL` constant in `checker.py` (`claude-opus-5-5`), not the suggested `CHECKER_MODEL` env setting, and
  `CHECKER_LIMIT_USD` defaults to 0.06 in `run_scout.py`. Still for the main assistant: `docs/ARCHITECTURE.md`
  section 1 Checker row says Opus 5.5; the D-043 entry in `docs/DECISIONS.md` replaces D-038 (a) for the model.

## Change log

- 2026-12-17: First version. Build crew table recorded from the current frontmatter (no changes made). Cafe staff
  table written as option B from `design-critic`, all proposed. Tool findings and docs to fix listed for the main
  assistant.
- 2026-12-17: Added cafe-builder (sonnet; Read, Grep, Glob, Bash, Write, Edit) and deleter (sonnet; Read, Grep, Glob)
  to the build crew, frontmatter kept as written. Recorded platform-architect's Bash removal (tool finding 1, applied
  by the main assistant). No cost increase and no new send, spend or price power, so no design-critic run needed.
- 2026-12-17: Added version-keeper (sonnet; Read, Grep, Glob, Bash, Write, Edit), frontmatter kept as written. It is
  the first crew member allowed to commit, so tool finding 3 was rewritten with proposed git permission rules (ask on
  push, deny on force-push and history rewrites). Recorded Kai's $100 monthly budget and the hosted database; "Waiting
  on Kai" now asks for the Console cap and the permission rules.
- 2026-12-17: Analyst (step 5) set to haiku `claude-haiku-5-5` for written reasons only, with no model tools; score,
  band and ids computed in code from `similar_past_events` and `calendar`. Down from sonnet in option B: lower cost,
  fewer powers. Main assistant reports Kai accepted option B; to confirm in "Waiting on Kai" item 1.
  Found: `llm._prices` prices an unknown model at the dearest known price, which today is haiku, so a sonnet or opus
  call would be under-counted 20x to 40x. Add every model used to `llm.PRICES` before calling it.
- 2026-12-17: Step 6 (D-035, to confirm with Kai). Manager is plain code, no model. Scouts: 3 in parallel, haiku,
  same tools, 6 searches and 3 leads each, $0.25 cap each, under one $1.00 `MissionBudget` per mission. 429 retry
  (2 s, 5 s, max 2). Lower cost per scout, no new powers, so no extra approval beyond D-035. Option B marked accepted.
- 2026-12-17: Step 7 (D-036, to confirm with Kai). Menu agent: Haiku 5.5, max ~4 searches and ~4 fetches, one
  client tool `save_menu_item` (writes a finding only; no send, spend or price power), $0.15 of the mission budget
  (raised to $0.25 after the first real run; see "Menu agent and pricer").
  Pricer: sonnet to plain code, no model, $0. Added robots policy, blocked domains and "cost never in plans" to the
  guardrails; "Waiting on Kai" item 5.
- 2026-12-17: Step 8 (D-037, to confirm with Kai). Forecaster: haiku to plain code, no model, $0. Drafter: sonnet
  to Haiku 5.5, no tools, thinking off, one filtered paragraph; code builds the rest from a whitelist `DraftInput`
  (about $0.0003 per draft). Lower cost, no new send, spend or price power. Checker stays opus, now a stronger model
  than the drafter. Added the `DraftInput` guardrail and "Waiting on Kai" item 6.
- 2026-12-17: Step 9 (D-038, to confirm with Kai). Checker: opus to plain code plus one Haiku 5.5 claim check (no
  tools, thinking off, can only fail; error = needs a human), about $0.0002 per check, $0.02 budget share. Opus is
  the upgrade path if the step 10 eval shows Haiku misses seeded claims. Lower cost, no new send, spend or price
  power. Added the checker guardrail, "Waiting on Kai" item 7, and confirmed all prices on Anthropic's own page.
- 2026-12-17: Step 10 (D-039 eval). PROPOSED, not made: checker claim check Haiku 5.5 to Opus 5.5 (effort low,
  adaptive thinking, max_tokens 2000), `CHECKER_LIMIT_USD` $0.02 to $0.06. Same catch rate on 21 claim paragraphs;
  Haiku false alarms 7 of 33 and errors 5 of 96 (final run) versus Opus 0 of 11 and 0 of 32 (Opus 1 run only). Sonnet not tested: small saving, and
  it wrote most of the claim set. Cost increase (about $0.0034 per check), no new powers: needs `design-critic` and
  Kai's yes ("Waiting on Kai" item 8). Next: 2 more Opus runs, a fresh held-out set, per-mission counts.
- 2026-12-17: D-043, approved by Kai in chat. Checker claim check switched from Haiku 5.5 to Opus 5.5 (`checker.py`
  `MODEL`; Haiku kept as `HAIKU_MODEL`, the eval baseline), `CHECKER_LIMIT_USD` default $0.02 to $0.06. Cost increase
  of about $0.0034 to $0.007 per mission; no new tools or powers. `design-critic` was not run first: Kai decided on
  the measured proposal directly. "Waiting on Kai" item 8 closed; "Measure next" under "Checker claim-check model"
  is still to do.
- 2026-12-17: D-046 to D-049, approved by Kai. No model, max_tokens or budget change. Forecaster gets a sixth MCP
  tool, `weather_forecast` (read-only, Open-Meteo, free, no key, sends only city and date; made-up weather in
  `DEMO_MODE`), and a fixed weather rule as a separate field beside the median; still no model. Pricer reads
  `price_history` and `drink_costs` through the logged MCP path; still no model, same prices. Analyst (Haiku 5.5) and
  the checker's claim check (Opus 5.5) use structured outputs; failures are explicit and still fail closed. Every
  model call records `duration_ms` and `retries` in the payload (D-047). No new send, spend or price power and no
  cost increase, so no `design-critic` run is needed for this record. Next: one real Haiku and one real Opus call to
  confirm the schema is accepted; first latency report once real runs exist.
- 2026-12-17: Reviewed version-keeper and test-runner after Kai's rewrite. No frontmatter changes. version-keeper
  stays sonnet with the same tools: pushing the working branch is a send power, already gated by the `ask` rule on
  `Bash(git push:*)` (Kai approves each push) and the force-push denies; the GitHub API reads need no new tool.
  test-runner stays haiku with the same tools for now; sonnet is proposed (cost increase: `design-critic` and Kai's
  yes) if haiku fails the replay test on today's CI failure. Reported five wording issues in test-runner and a
  missing `PowerShell(git push:*)` ask rule.
- 2026-12-18: Proposed x-poster (sonnet; Read, Grep, Glob, Bash, Write), a daily X post draft plus a `/demo` clip,
  written to the gitignored `docs/private/x-posts/`. No Edit, PowerShell, web or MCP tools; it cannot post. Because
  `tools:` cannot scope Write or Bash, proposed a frontmatter `PreToolUse` hook, a headless `dontAsk` allow-list for the
  scheduled task, a `/demo`-only recording script and a plain-code draft check. New agent, small cost increase and a
  Write power: `design-critic` first and Kai's yes ("Waiting on Kai" item 9). Built the same day: see "x-poster
  (2026-12-18, built)" for how the guards ended up.
- 2026-12-21: D-056. Manager (still plain code, no model) gets a send-only `phone` code tool: one fixed-template
  Telegram text to Kai per finished real mission, max 6 an hour, off without the two `.env` keys, never fails a
  mission, not on the MCP server, no inbound replies. $0. New send power: `design-critic` and Kai's yes. See
  "Manager phone".
