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

Public reporting uses percentages and counts only, never dollar amounts from the business.
If the real history is too thin for a test (for example fewer than 30 event days with sales by drink), say so in
the results and use a smaller, clearly labelled set.
