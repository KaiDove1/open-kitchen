# How each agent is scored

Principles (from Anthropic's agent eval guidance and practitioners such as Hamel Husain and Eugene Yan):
- Start with 20 to 50 fixed tasks drawn from real cases. Prefer graders written in code over model judges.
- Grade outcomes, not the path taken. Run every task three times and report how often all three pass.
- Report cost and time per task beside every score. Read the transcripts and write up what failed.
- With 50 tasks, an 80% score is only accurate to about 11 points either way. Do not claim small gains.

| Agent | Test set | Grader | Baseline to beat |
| --- | --- | --- | --- |
| Scout | 10 missions (region + month) with events Kai already knows about | Recall of known events; share of leads with a working source; top-10 precision judged by the owners | A plain web search by hand in 15 minutes |
| Analyst | 30+ past event days, hidden from the agent one at a time | Did it rank events that really did well above ones that did not | Rank by attendance alone |
| Forecaster | The same 30+ event days | Error in cups per drink | "Same event last time" |
| Pricer | Past events where prices are known | Share of prices with cited evidence; owner agreement | Current price list |
| Checker | 30 drafts, half with a seeded error (wrong price, missing source, wrong date, a private number, an invented claim such as "award-winning", "organic" or "licensed"); the claim cases decide Haiku vs Opus (D-038) | Seeded errors caught; false alarms on clean drafts | No checker |
| Whole mission | 10 end-to-end missions | Share that reach approval with no human edits; cost per mission; minutes per mission | - |

Built in step 10 (D-039): `agents/cafe_agents/evals/`, results in `docs/RESULTS.md`. The checker is tested in
two layers: a code layer (seeded errors the code must catch, $0) and a model layer (paragraphs that pass every code
check, so only the model can catch a claim; task file frozen before the first run). Demo data is random, so the
forecaster and analyst rows are pipeline checks (no leak, sensible output), not accuracy, until real history exists.
The forecaster's weather adjustment (D-048) is a separate field beside the median and is not part of the backtest:
the backtest calls `make_forecast` with no weather, so its row stays comparable with earlier runs. The weather rule
is a fixed assumption, not learned from sales, and has no eval until there is real history with weather.

Latency (D-047): `python -m cafe_agents.evals.latency` reads `duration_ms` from the events of real missions
(`missions.is_demo = false`; demo missions run on the fake model) and prints n, median and max per agent and
model or tool, p95 only from 20 calls, and per-mission totals. Not reported in `docs/RESULTS.md` until new real
runs exist.

Public reporting uses counts with their totals, never dollar amounts from the business. Model API spend per
mission is the project's own cost, not the business's.
If the real history is too thin for a test (for example fewer than 30 event days with sales by drink), say so in
the results and use a smaller, clearly labelled set.
