# Project brief: decisions, reasons and criticisms

## How we got here
1. Research on what impresses hiring managers for forward deployed and applied AI roles found: a real problem
   with a real owner, measured results, a deployed system, human approval controls, and a write-up of what broke.
   Generic chat-with-PDF and thin wrappers are saturated. Postings ask for APIs/integrations, AI agents,
   customer-facing work, and name MCP and tool calling.
2. A first ranking of 20 projects put an "inquiry-to-quote" agent for the business first, because Kai actually runs
   the business. A second ranking of 20 unrelated "wow" projects put a prompt-to-playable game studio first.
   Both reports are in `docs/private/research/`.
3. Kai chose to stay with the business and wanted something very visual where you can see agents work. From a third list
   of 20 ideas for the business (`docs/IDEAS_BACKLOG.md`), the reactions were:
   - Market Day Mission Control: "not a bad idea"
   - Receipt glass box: too small, not wow on its own
   - Inquiry-to-quote: fold it into the main project
   - Market day digital twin (simulated customers): does not like it at all
   - Pop-up scout map: likes it
   - Menu lab: likes it, with an agent that looks at other cafes
   - Price war room: likes it
4. Kai's own idea became the project: **a small simulated cafe, built with Blender, where the agents are characters.
   For example a pop-up scout sits in the cafe and you can send it out.** One cafe, many agents, instead of
   separate projects.

## Decisions already made
- One project: Open Kitchen. Manager, scout, analyst, menu agent, pricer, forecaster, drafter and checker are desks in one room.
- Two views of the same event log: cafe view (3D) and ops view (professional dashboard). Show the cafe to get
  attention, switch to ops view for proof.
- Agents first, cafe second. The 3D is a skin. Claude does most of the 3D work: simple low-poly room, characters with
  four states (idle, working, away, back with results).
- Multi-agent must be real: a dependency chain where each agent needs the previous one's output, parallel scouts,
  and a checker that never sees the doer's reasoning.
- Slow agents are fixed by: recording every run and replaying it fast, parallel scouts, streaming partial results
  (pins drop on a map as found), and a live ticker while a character is away.
- Real business numbers stay private. Kai is a co-founder and has asked the other co-founder. Public demos use
  demo mode with made-up numbers, and results are reported as percentages. (Kai should confirm this reading; see
  `docs/private/OPEN_QUESTIONS.md`.)
- Build with Claude Code on Kai's PC. Use subagents for exploring, for independent parallel work, and for review.

## The harsh critique (design against every one of these)
Pros
- One memorable sentence: "I built a virtual version of my company where AI agents do the real jobs."
- Real stakes: a real business with real revenue.
- Covers tool calling, MCP, multi-agent handoffs and human approval naturally.
- Sending a character out and seeing it return makes agent work visible to non-engineers.
- Each new agent is a new desk, so a partial version still looks complete.

Cons
- It can look like a toy. A cute 3D cafe can read as a game hiding weak agents.
- The 3D proves no skill that postings ask for. Hours in Blender are hours not spent on evals.
- "Multi-agent" may be fake: three scripts in a costume, if agents never need each other.
- Weak numbers: few past events to score the scout, menu ideas are opinions, prices may never have varied.
- Slow agents make dull video.
- Scope: room + many agents + map + approvals + evals is more than the available hours (roughly 120 to 160 hours
  over 8 weeks, alongside 8 job applications a day).
- Scraping other cafes' menus and event sites has terms-of-service limits.
- Nobody may actually use it. "My staff use it weekly" beats any animation.

Things to add (answers to the cons)
- A real dependency chain: scout -> analyst -> pricer -> forecaster -> drafter -> checker -> approval.
- A scoreboard on the cafe wall: each agent's hit rate, cost per mission, missions run.
- A replayable mission log with every tool call inspectable.
- An approval counter: a manager character (Kai) signs off before anything is sent or spent.
- Visible failures: an agent that returns and says "I found nothing I trust."
- One real outcome: a pop-up actually booked because the scout found it.

Things to cut or shrink
- Full 3D first. Start flat, add 3D once two agents work.
- Many agents at launch. Ship the scout plus one agent that depends on it, then grow.
- Live public demo. Use replays with made-up numbers.

## The one test
With the cafe view switched off, is the scout's output alone good enough that Kai would act on it?
If yes, the cafe makes it a wow. If no, the cafe is hiding the problem.
