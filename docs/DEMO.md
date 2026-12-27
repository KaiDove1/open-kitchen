# Demo plan

**Status: Kai records and narrates. Nothing is recorded yet.** This file is the shot list and script only. No video file exists in the repo.

An optional silent browser capture of `/demo` may exist in `web/demo-capture/`. That folder is git-ignored and is never committed. If it is there, it can be used as raw footage; if not, record the screen yourself.

## What every shot shows

- Everything is filmed at `/demo` only (http://127.0.0.1:3000/demo with `npm run dev` in `web/`; `/demo?view=cafe` opens the cafe view). Never film `/ops`: it lists real missions.
- The page already carries a "Made-up demo data" banner. Leave it in frame. The mission was recorded with a scripted stand-in model, so no model is called while filming and nothing costs money.
- Dollar figures: only the cost line the page itself shows (this mission $0, and the measured cost of real missions). Kai decided to show it (2026-12-17).
- Nothing here is deployed. Do not say "live" or show a public URL.

## A line viewers may ask about

The recording shows "Checker flags the lead: its quotes were never found on a fetched page." on both checks, also on
the one that passes. It is a warning for the person who approves, not a failed check. It appears because the scripted
demo scout never fetches a real page, so there is no page to find the quotes on.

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
10. **(1:18) The owner approves.** Show the approval line and the cost line on the page. Say: "Nothing goes out until the owner approves, and approving sends nothing by itself. This recording cost nothing; a real mission costs about ten cents."
11. **(1:25) End card.** The checker numbers from `docs/RESULTS.md`, exactly as written there, and the repo link: code layer 22 of 22 seeded errors caught, 10 of 10 clean letters passed (tests the code's own word lists); model layer (Haiku, the baseline; the live checker is now Opus, run once on the eval) claims caught in 61 of 63 runs, false alarms in 7 of 33 (labels written by Claude, not Kai). Do not add any other number.

**The recording changed on 2026-12-24 (D-057).** The demo now holds two more things to show. In beat 8, the checker
sends draft 1 back and passes draft 2: say "The checker sent the first draft back. In this recording the scripted model
planted that problem, so the retry can be seen." Between beats 9 and 10, in the cafe view, the manager walks to the
phone booth: say "When a real mission ends, the manager texts me. This is a demo, so nothing is sent."

## 20-second cut

Press play at 20x in the cafe view -> scouts walk out -> pins drop on the wall map -> scouts return and a handoff line is drawn -> click "Ops view" -> the owner approves (approving sends nothing) -> end card with the repo link.

## 90-second video: recorded cut (shot list and voice-over)

A silent, captioned cut recorded by a script from `/demo` (demo data only, a production build on a spare port, never `/ops`). Kai can narrate over it with the lines below. Every line describes something on screen that is built. Timings are those of the recorded file.

This table describes the cut recorded on 2026-12-27 from the current demo bundle (214 events). Shot times were read from frames taken every 2 s; the videos were not watched in motion.

| Time | Shot (what is recorded) | On-screen text | Voice-over |
|---|---|---|---|
| 0:00-0:03.5 | Title card | "Open Kitchen. AI agents that find pop-up events, price the menu and draft the application for a small matcha business. A replay of one recorded mission. Made-up demo data." | "This is Open Kitchen: a team of AI agents that does the back-office work for a small matcha business." |
| 0:03.5-0:10 | **Hook.** Cafe view, pixel art, night, replay at 1x: the scouts are out and the first leads are saved. | "Every robot is an agent. Every move is drawn from one event log." | "Every robot here is an agent, and everything they do is drawn from one append-only event log." |
| 0:10-0:12.5 | Card "1 The mission request" | | |
| 0:12.5-0:20.5 | **The mission request.** Ops view, top of the replay: the title "Demo: spring events in Virginia", then the feed starts with "Mission received" and the manager sending 3 scouts (Charlottesville, Richmond, DC and Northern Virginia). | "The owner asks for spring events in Virginia. The manager sends 3 scouts." | "The owner asks for spring events in Virginia. The manager splits the request by region and sends three scouts out in parallel." |
| 0:20.5-0:23 | Card "2 Robots walk to the tool buildings and plug in" | | |
| 0:23-0:32 | **Walking to the tools.** Cafe view, line art, day, 1x from the start: the scouts walk out to the Web building, speech bubbles show each saved lead, the wall map shows the pins and the mission board lights its first lamp. | "Scouts walk out to the Web building to search. Line art, day." | "When an agent calls a tool, it walks to that tool's building: web search is the Web building." |
| 0:32-0:41.5 | **Plugging in.** Cafe view, pixel art, night, from about 19.5 s of the replay: the menu agent goes to the Web building, then the pricer, forecaster and drafter take their turns while agents dock at the buildings they call. The mission board lamps advance, then step back from five to four when the checker returns the draft. | "Each agent plugs into the building of the tool it calls. Pixel art, night." | "At the building it plugs in, and the building lights up while the call runs. The pricer, forecaster and drafter take their turns after it." |
| 0:41.5-0:44 | Card "3 The ops feed" | | |
| 0:44-0:51 | **The ops feed.** Ops view, 1x from 1.5 s: pins drop on the Virginia map, the feed fills with tool calls, findings and handoffs. | "The same log as a plain list: tool calls, findings, handoffs. Pins are city level." | "The same mission as a plain list. It is the same log, so the cafe is just a view of it. The pins are city level, because that is as exact as the data is." |
| 0:51-0:53.5 | Card "4 The checker and the approval gate" | | |
| 0:53.5-1:04.5 | **Checker and approval gate.** Ops view from 24.5 s: the drafter hands draft attempt 1 to the checker, the check of attempt 1 sends it back, attempt 2 passes, "The checked application waits for Kai's approval", then the owner's decision and the line "The owner approved this application. Approving sends nothing by itself". | "A separate checker reads the draft. Only the owner approves, and that sends nothing." | "A separate checker reads the draft before anyone sees it, and here it sends the first one back. Then the second waits: only the owner can approve, and approving sends nothing by itself. The owner pastes it into the organiser's form by hand." |
| 1:04.5-1:12 | **The phone call.** Cafe view, pixel art: the manager walks to the phone booth and back; six lamps are green and the Approval lamp is yellow. | "The manager walks to the phone booth to text the owner. In the demo, no text is sent." | "When the mission ends the manager goes to the phone booth to text the owner. This is a demo, so no text is sent." |
| 1:12-1:14.5 | Card "5 The replay" | | |
| 1:14.5-1:24.4 | **The replay.** Cafe view, pixel art, day: the scrubber is dragged forward and back, play resumes, the light switch goes to night, then the art toggle to line. | "Scrub to any second. Line or pixel, day or night. No model is called." | "The replay reads the stored log only. You can scrub to any second, and no model is called, so it costs nothing." |
| 1:24.4-1:29.9 | Close card | "Open Kitchen. github.com/KaiDove1/open-kitchen. Made-up demo data. Replayed from the event log; nothing is spent." | "The code is on GitHub." |

**15-second vertical cut (X).** 1080x1920: title card (2.5 s), line art by day "Robots walk to the tools" (5 s), pixel art by night "...and plug in" (5 s), end card "Every move is one row in an append-only event log" with the repo link (2.5 s).

**How to remake it.** In `web/`, with a production build running on a spare port (`DEMO_MODE=true`, for example `npx next start -H 127.0.0.1 -p 3317`): `npx playwright test -c tests/capture/video.config.ts` records one shot per test into `demo-capture/.raw/video-shots/` (a webm and its start, length and crop), then `node tests/capture/stitchVideo.mjs` writes `demo-capture/open-kitchen-90s.mp4` (1280x720, 30 fps) and `demo-capture/open-kitchen-15s-vertical.mp4`. Title cards use ffmpeg `drawtext` with Windows' Segoe UI. No music, no audio. `demo-capture/` is git-ignored; no video is committed. The shots block every `/api` and `/ops` request and fail if one is attempted.

## Do not show or say

- No `/ops` page, no real mission, no ops scoreboard, no dollar figure other than the page's cost line, no real business name or number.
- No claim of forecaster or analyst accuracy (they are pipeline checks on random demo data), scout recall, "used weekly", a booked pop-up, Blender models, a counter light for approvals, a scoreboard on the wall, or any live URL.
- The checker's claim check uses Opus since 2026-12-17 (D-043), but this demo was recorded with the scripted model, so no Opus call is in it. Opus has been run once on the eval; do not claim more than that.
- Do not say the model caught a mistake in the demo. The claim behind the retry is planted by the fake model (D-057).
- Do not say the drafter fixes a wrong number. Per D-038, number problems go to a person, not back to the drafter. Only paragraph problems go back to the drafter, and the third draft uses the template.
- The demo mission has no wrong-number moment on screen. Do not describe one.

## Safe public demo

- Replays only. No live model calls from a public page; the demo holds no API key.
- No real customer names, emails or business figures. Demo dataset only; the only dollar figures are model API cost.
- The demo file is written only by the export script, which refuses anything that is not a `Demo:` mission with cost 0 and `DEMO_MODE` on (D-042).
- If a live demo is ever added: spend cap at the provider or gateway, rate limit, and a bot check.

## What to say in an interview (true only because it is built)

- The problem: finding and pricing pop-ups took hours and was guesswork.
- Why the agents are separate: parallel search, private data kept away from web content, and an independent checker.
- What broke: see "What broke and what I changed" in `README.md` (first eval plan would have printed meaningless numbers; the checker trusted the drafter's label; retries cannot fix a number).
- The numbers: from `docs/RESULTS.md`, with their caveats.
