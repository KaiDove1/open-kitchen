# Notes for Claude Code

This repo (Open Kitchen) was planned in a long Claude chat that no longer exists. Everything decided there is in these files.
Read them in this order before doing anything:

1. `PLAN.md` — what we are building and the build order
2. `docs/PROJECT_BRIEF.md` — why, the decisions already made, and the criticisms to design against
3. `docs/ARCHITECTURE.md` — agents, data contracts, tools, diagrams
4. `docs/BUILD_STEPS.md` — each step with its "done when" check
5. `docs/private/OPEN_QUESTIONS.md` — ask Kai any that are still unanswered before the step that needs them
6. `docs/EVALS.md`, `docs/DEMO.md`, `docs/PROMPTS.md`, `docs/IDEAS_BACKLOG.md` — when relevant

## Working rules
- Owner: Kai Dove, who must be able to explain every piece in a job interview. Prefer small, readable code.
- No comments in code (Kai's rule, 2026-12-17). New and changed code carries no comments: names say what it does,
  and the why goes in `docs/` (decisions, CAFE_VIEW, WEB, MODELS). Tell every subagent that writes code.
  After each step, explain what you built in plain words (use the `tech-tutor` subagent), then update the
  agent map (use the `agent-visualizer` subagent; link and Mermaid copy in `docs/AGENT_MAP.md`), and add the step
  to the build journal (use the `documenter` subagent: `docs/BUILD_JOURNAL.md`, `docs/DECISIONS.md`, Google Doc
  snapshot at each phase end).
- Before a significant decision (a technology, a schema change, a new step), run the `design-critic` subagent.
- Which model and tools an agent gets (build crew and cafe staff) is decided by the `agent-director` subagent and
  recorded in `docs/MODELS.md`. Run it whenever an agent is added or changed.
- Cleanups go through the `deleter` subagent, which only proposes. Show Kai what it wants to delete, why and how
  much, and delete nothing until Kai approves those items in chat.
- Work in `web/` goes through the web crew (`web-architect`, `web-data`, `web-ui`, `cafe-3d`, `cafe-builder`, `web-qa`), in the order
  and with the file ownership in `docs/WEB.md`. Never run two crew members that own the same files at the same time;
  pass each one's hand-off note to the next.
- One step from `docs/BUILD_STEPS.md` at a time. Show a plan before writing code. Tick the step in `PLAN.md` when it is done and tested.
- Platform: Windows, PowerShell, Python 3.11+, `.venv` in the repo root. Node for `web/`.
- Never write the business's real name in anything committed or public (code, docs, commits, file names, pages).
  Call it "the business" or "the cafe". A local git hook rejects commits that contain it.
- Privacy: real business numbers are private. Never commit `.env`, `data/`, CSV/Excel, or `docs/private/`.
  Never put real figures in code, tests, comments, commit messages or public docs. Use `DEMO_MODE=true` data for anything shown.
- Every agent action goes through `cafe_agents.db.log_event`. The `events` table is append-only.
- Tools are read-only unless a human approves. Anything that sends, spends or changes a price waits in `approvals`.
- Before each commit run the `reviewer` and `privacy-check` subagents on the diff.
- Claude is never a co-author: no `Co-Authored-By` line or other Claude attribution in commit messages or PR
  descriptions (Kai's rule; also set in `.claude/settings.json` under `attribution`).
- Build each agent so its output is useful with the visuals switched off. The 3D cafe view comes last.
- Do not add a claim to Kai's resume or public write-up for anything that is not built and measured.
- When something in these docs is wrong or out of date, fix the doc in the same commit.
