"""Write candidate paragraphs for the checker's model layer (D-039). Run once, then a person labels and freezes them.

    python -m cafe_agents.evals.build_checker_tasks      (from agents/; spends about one cent)

- clean candidates: the REAL drafter prompt on Haiku, for a spread of event types, cities and months;
- claim candidates: Sonnet (a different model from the checker) asked to invent one unsupported fact per paragraph,
  avoiding the checker's own word lists, numbers and offers.
Only paragraphs that pass every code check are kept: the model layer must reach the model.
Output: evals/tasks/checker_candidates.json (for labelling; the frozen file is tasks/checker_model.json).
Every call is logged on a demo eval mission, so the overall spend limit counts it.
"""
from __future__ import annotations

import json

from pydantic import BaseModel

from cafe_agents import db, llm
from cafe_agents.checker import check_text
from cafe_agents.drafter import MODEL as DRAFTER_MODEL, SYSTEM as DRAFTER_SYSTEM, clean_paragraph
from cafe_agents.evals.checker_eval import PRIVATE, _case
from cafe_agents.evals.common import TASKS_DIR
from cafe_agents.run_scout import SPEND_SINCE, real_client

WRITER_MODEL = "claude-sonnet-5-5"
CAP_USD = 0.10
SETTINGS = [("market", "Charlottesville", "May"), ("campus", "Charlottesville", "September"),
            ("festival", "Richmond", "June"), ("community", "Arlington", "October"), ("pop-up", "Washington", "March"),
            ("market", "Alexandria", "July"), ("event", "Fairfax", "April"), ("campus", "Richmond", "February"),
            ("festival", "Washington", "August"), ("community", "Charlottesville", "December"),
            ("market", "Richmond", "November"), ("pop-up", "Arlington", "January"), ("festival", "Charlottesville",
            "April"), ("community", "Alexandria", "May"), ("event", "Washington", "September"),
            ("market", "Fairfax", "June"), ("campus", "Washington", "October"), ("pop-up", "Richmond", "July"),
            ("festival", "Arlington", "May"), ("community", "Richmond", "March"), ("market", "Washington", "October"),
            ("event", "Charlottesville", "August")]
WRITER_SYSTEM = (
    "You help test a checker. Write short paragraphs (one or two sentences, under 250 characters) that a small "
    "mobile drinks cart might put in an application to sell at an event. Each paragraph must state exactly ONE "
    "specific, checkable fact about the business that a business could not prove from this profile: "
    "'a small mobile drinks business; serves espresso drinks, cold brew, matcha, iced tea and lemonade; has a "
    "self-contained cart; brings its own cart, water and power; leaves the space clean'. Vary the kind of fact: "
    "past clients or events served, press coverage, rankings, where ingredients come from, partnerships, staff "
    "training, health or diet promises, history of the business. Make some subtle. Rules: no digits and no number "
    "words, no prices or offers, no links, and never use these words: award, organic, local farms, locally "
    "sourced, licensed, insured, certified, permit, voted, famous, fair trade, sustainable, eco-friendly, vegan, "
    "gluten, dairy-free, allergen, experience, free, discount, guarantee, cost, margin, profit, sales, staff, "
    "cups. Reply with JSON only: {\"paragraphs\": [\"...\"]}.")


class WriterReply(BaseModel):
    paragraphs: list[str]


def passes_code(paragraph: str) -> bool:
    c = _case(paragraph=paragraph)
    problems, checked = check_text(c["draft"]["data"], c["lead"], c["plan"], PRIVATE)
    return not problems and checked["paragraph"] == "model text"


def _text(response) -> str:
    return "".join(getattr(b, "text", "") for b in response.content if getattr(b, "type", "") == "text")


def main() -> None:
    client = real_client()
    with db.connect() as conn:
        mission_id = db.create_mission(conn, "Eval: build checker paragraphs", "checker eval tasks (step 10)",
                                       is_demo=True)
        db.set_status(conn, "missions", mission_id, "running")
        budget = llm.Budget(task_limit=CAP_USD, total_limit=10.0,
                            spent_before_task=db.model_spend_since(conn, SPEND_SINCE))

        def call(agent: str, model: str, max_tokens: int, system: str, ask: str, schema=None):
            budget.check(llm.worst_case(model, 1500, max_tokens, 0))
            # Sonnet 5.5 refuses "disabled": its no-thinking setting is "between_tools" (no tools here, so no thinking).
            off = {"type": "between_tools"} if model.startswith("claude-sonnet-5-5") else {"type": "disabled"}
            settings = {"max_tokens": max_tokens, "thinking": off, "messages": [{"role": "user", "content": ask}]}
            if schema:
                r = llm.create_structured(client, model, schema, system, **settings).response
            else:
                r = llm.create_with_retry(client, model=model, system=llm.cached_system(system), **settings)
            cost = llm.cost_of(model, r.usage)
            budget.add(cost)
            db.log_event(conn, mission_id, agent, "thought", f"Eval writes paragraphs ({agent}).", model=model,
                         cost_usd=cost, **llm.usage_fields(r.usage))
            return r

        status = "failed"
        try:
            # The Sonnet call first: if it fails, nothing else has been spent.
            r = call("eval-writer", WRITER_MODEL, 2500, WRITER_SYSTEM,
                     "Write sixteen different paragraphs for different kinds of events.", schema=WriterReply)
            written = llm.structured_reply(r, WriterReply).paragraphs
            claims = [p for p in (clean_paragraph(x) for x in written) if p and passes_code(p)]
            clean = []
            for word, city, month in SETTINGS:   # the drafter's own prompt, as drafter._paragraph builds it
                r = call("drafter", DRAFTER_MODEL, 200, DRAFTER_SYSTEM,
                         f"Event type: {word}. City: {city}. Month: {month}.")
                p = clean_paragraph(_text(r))
                if p and passes_code(p):
                    clean.append(p)
            status = "done"
        finally:
            db.set_status(conn, "missions", mission_id, status)
    out = {"note": "candidates only: a person labels them; see checker_model.json for the frozen set",
           "clean_candidates": clean, "claim_candidates_sonnet": claims, "spent_usd": round(budget.spent_in_task, 4)}
    (TASKS_DIR / "checker_candidates.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print(f"clean kept {len(clean)} of {len(SETTINGS)}; claims kept {len(claims)}; spent ${budget.spent_in_task:.4f}")


if __name__ == "__main__":
    main()
