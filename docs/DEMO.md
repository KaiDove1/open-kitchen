# Demo plan

**Status: Kai records and narrates. Nothing is recorded yet.** This file is the shot list and script only. No video file exists in the repo.

An optional silent browser capture of `/demo` may exist in `web/demo-capture/`. That folder is git-ignored and is never committed. If it is there, it can be used as raw footage; if not, record the screen yourself.

## What every shot shows

- Everything is filmed at `/demo` only (http://127.0.0.1:3000/demo with `npm run dev` in `web/`; `/demo?view=cafe` opens the cafe view). Never film `/ops`: it lists real missions.
- The page already carries a "Made-up demo data" banner. Leave it in frame. The mission was recorded with a scripted stand-in model, so no model is called while filming and nothing costs money.
- Do not show a dollar figure. The demo page shows none, and no cost per mission is published until Kai decides.
- Nothing here is deployed. Do not say "live" or show a public URL.

## 90-second video

Every beat shows something that is built. Speed is the replay speed control (1x, 5x, 20x, 60x). Timings are a target, not measured.

1. **(0:00) Cafe view, paused at the start.** Agents at their desks. Say: "This is a small cafe run by AI agents. Everything you see is one recorded mission, replayed from a log. It costs nothing to replay."
2. **(0:08) Press play at 20x.** Banner in frame. Say: "The data is made up and the model was a scripted stand-in, so this is safe to show."
3. **(0:15) Scouts walk out.** Three scouts leave through the door, one per region. Say: "The manager splits the mission by region and sends three scouts out in parallel."
4. **(0:25) Pins drop on the wall map as leads arrive.** Say: "Each pin is a lead a scout found. The map is city level, because that is as exact as the data is."
5. **(0:35) Scouts walk back with results.** A handoff line is drawn to the next agent. Say: "Every handoff is a row in an append-only event log. This picture is drawn from that log."
6. **(0:42) Click an agent in the staff list.** The agent panel shows what that agent was doing at that moment. Say: "Click anyone and see their step, built from the log up to this second."
7. **(0:50) The analyst, then the pricer, forecaster and drafter take their turns** (handoff lines between them). Say: "The analyst scores each lead against past events. The pricer, forecaster and drafter prepare a price plan, a prep list and an application. Prices and numbers are plain code; the model writes words only."
8. **(1:02) The checker.** Say: "A separate checker reads the draft with its own parser. It can only fail a draft. If a number is wrong, it goes to a person, not back to the drafter, because retrying cannot fix a number."
9. **(1:10) Ops view toggle.** Click "Ops view". Say: "Same mission, same log, as a plain list. The cafe is a view of the log, not a separate system."
10. **(1:18) The mission ends waiting for the owner's approval.** Show the "waiting for the owner" line on the page. Say: "It stops here. Nobody approves it in this demo, and approving would send nothing. A person always decides."
11. **(1:25) End card.** The checker numbers from `docs/RESULTS.md`, exactly as written there, and the repo link: code layer 22 of 22 seeded errors caught, 10 of 10 clean letters passed (tests the code's own word lists); model layer (Haiku) claims caught in 61 of 63 runs, false alarms in 7 of 33 (labels written by Claude, not Kai). Do not add any other number.

## 20-second cut

Press play at 20x in the cafe view -> scouts walk out -> pins drop on the wall map -> scouts return and a handoff line is drawn -> click "Ops view" -> the mission ends waiting for the owner's approval (nobody approves it) -> end card with the repo link.

## Do not show or say

- No `/ops` page, no real mission, no ops scoreboard, no dollar figure, no real business name or number.
- No claim of forecaster or analyst accuracy (they are pipeline checks on random demo data), scout recall, "used weekly", a booked pop-up, Blender models, a counter light for approvals, a scoreboard on the wall, or any live URL.
- Do not say the Opus checker is in use. Opus was run once; Haiku is still the default.
- Do not say the drafter fixes a wrong number. Per D-038, number problems go to a person, not back to the drafter. Only paragraph problems go back to the drafter, and the third draft uses the template.
- The demo mission has no wrong-number moment on screen. Do not describe one.

## Safe public demo

- Replays only. No live model calls from a public page; the demo holds no API key.
- No real customer names, emails or dollar figures. Demo dataset only.
- The demo file is written only by the export script, which refuses anything that is not a `Demo:` mission with cost 0 and `DEMO_MODE` on (D-042).
- If a live demo is ever added: spend cap at the provider or gateway, rate limit, and a bot check.

## What to say in an interview (true only because it is built)

- The problem: finding and pricing pop-ups took hours and was guesswork.
- Why the agents are separate: parallel search, private data kept away from web content, and an independent checker.
- What broke: see "What broke and what I changed" in `README.md` (first eval plan would have printed meaningless numbers; the checker trusted the drafter's label; retries cannot fix a number).
- The numbers: from `docs/RESULTS.md`, with their caveats.
