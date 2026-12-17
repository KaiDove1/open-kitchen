# Prompts to use with Claude Code

## First message in a new session (kickoff)
> Read CLAUDE.md and every file it lists, in order. Then tell me in ten lines what we are building and which step is next.
> Ask me the unanswered questions in docs/private/OPEN_QUESTIONS.md that the next step needs, one at a time, and write my
> answers into that file. Do not write code yet.

## Finishing step 1
> Step 1 is committed and pushed. Walk me through creating the database, setting DATABASE_URL in .env, and running apply_schema.py and check_db.py.
> Fix anything that fails. Tick step 1 in PLAN.md when check_db.py prints OK.

## Any later step
> Read PLAN.md and docs/BUILD_STEPS.md. Plan step N and show me the plan before writing code. After I approve, build it
> and run its "done when" check. Then have the reviewer and privacy-check subagents check the diff, fix what they find,
> have the tech-tutor explain what was built, tick the step in PLAN.md, and commit.

## Using agents for independent work (from step 4)
> Steps X and Y do not touch the same files. Use worktrees for your agents and build them in parallel,
> then review each diff with the reviewer subagent before merging.

## End of every session
> Update PLAN.md and any doc that is now out of date. List what is done, what is half done, and the exact next action.

## Ten prompts to sharpen the project
1. Cut it to the core. "If I only had 3 weeks, what is the smallest version of Open Kitchen that still makes someone say wow? List what stays, what goes, and why."
2. Attack it like an interviewer. "Act as a skeptical senior engineer interviewing me about this project. Ask me the 10 hardest questions one at a time, wait for my answer, then tell me how to improve each answer."
3. Prove the multi-agent design. "For each agent in docs/ARCHITECTURE.md, tell me whether it truly needs to be a separate agent or could be a plain function. Be strict, and redraw the diagram with only the ones that survive."
4. Define the numbers. "For each agent, give me one number I can measure against real business records, the baseline to beat, how many test cases I need, and how to report it without showing private dollar amounts."
5. Design the data tools. "List every tool the business MCP server should expose: name, inputs, outputs and which agent uses it. Mark which are read-only and which need my approval."
6. Plan the failure cases. "List 15 ways these agents could fail or do something harmful, such as bad event data, a prompt hidden in a web page, or a wrong price. For each, give the guardrail and how the screen should show it."
7. Storyboard the demo. "Write a shot-by-shot script for a 90-second demo video, with what is on screen and what I say in each shot. Then give me a 20-second version for LinkedIn."
8. Design the two views. "Describe the cafe view and the ops view screen by screen. Include what each character does in each state, and draw a wireframe of both."
9. Build the week plan around my real hours. "I have [X] hours a week and 8 job applications a day. Give me a week-by-week plan with one thing I can show at the end of every week, and tell me what to drop first if I fall behind."
10. Tie it to the job search. "Write how this project appears on my resume, in a 2-minute interview answer, and in a short message to an engineer at a company I'm applying to. Use only facts that are true of what is built today."

Start with 3 and 4. They decide whether the project is solid before any time goes into visuals.
