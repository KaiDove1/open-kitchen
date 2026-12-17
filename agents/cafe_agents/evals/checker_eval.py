"""The checker eval, in two layers (D-039).

Code layer ($0, deterministic, one run): real letters built with the drafter's renderer, clean and with one seeded
error each. The code checks must catch every seed and pass every clean letter. Reported "N of N", no pass^3.

Model layer (live, real Haiku, three runs): paragraphs that pass EVERY code check, so the one Haiku claim check is
the only judge. "Caught" means the model flagged something in a paragraph that holds a claim; the model's words are
not kept, so whether it flagged the planted claim or some other phrase is not measured. Clean ones were written by the real drafter (Haiku, its own prompt); claim ones by Sonnet (a
different model) and by hand, worded to avoid the code's word lists. They live in tasks/checker_model.json, frozen
before the first run (its sha256 is in the results). This is the evidence D-038 asked for: Haiku or Opus.

The made-up business name "Fictional Bean Co" stands in for the real one, which never appears here.
"""
from __future__ import annotations

import hashlib
import json
import os
import time
from datetime import date

from cafe_agents import llm
# The eval's default run is Haiku, the baseline the step 10 results were measured on (the live checker is Opus, D-043).
from cafe_agents.checker import HAIKU_MODEL as CHECKER_MODEL, Checker, check_text, name_pattern
from cafe_agents.drafter import DraftInput, MenuLine, render, template_paragraph
from cafe_agents.evals.common import TASKS_DIR, save, wilson

FAKE_NAME = "Fictional Bean Co"
PRIVATE = name_pattern(r"fictional[[:space:]]*bean")
MISSION = "eval-mission"
# Made-up prices, odd on purpose so they cannot be mistaken for a real menu.
MENU = [MenuLine(drink="latte", price=5.25), MenuLine(drink="cold brew", price=4.8), MenuLine(drink="lemonade", price=3.65)]
LIVE_CAP_USD = 0.10


# ---- building one case: the stored findings a checker would read --------------------------------------------

def _case(name="Riverside Night Market", event_type="farmers_market", city="Charlottesville", venue="Pavilion Lot",
          start=date(2027, 5, 8), menu=MENU, paragraph=None) -> dict:
    """Lead, price plan and draft findings, as dicts shaped like the database rows."""
    inp = DraftInput(lead_name=name, event_type=event_type, city=city, venue=venue, start_date=start, menu=menu)
    text, numbers = render(inp, paragraph or template_paragraph(inp))
    lead = {"id": "lead", "mission_id": MISSION, "kind": "event_lead", "sources": [{"url": "https://example.org/e"}],
            "data": {"name": name, "event_type": event_type, "city": city, "venue": venue,
                     "start_date": start.isoformat() if start else None}}
    plan = {"id": "plan", "mission_id": MISSION, "kind": "price_plan",
            "data": {"items": [{"drink": m.drink, "proposed_price": m.price,
                                "citations": {"past_event_ids": ["demo-001"]}} for m in menu]}}
    draft = {"id": "draft", "mission_id": MISSION, "kind": "draft",
             "data": {"text": text, "numbers_used": numbers, "paragraph_from": "model" if paragraph else "template",
                      "inputs": {"lead_id": "lead", "price_plan_id": "plan"}}}
    return {"lead": lead, "plan": plan, "draft": draft}


def _edit(case: dict, old: str, new: str) -> dict:
    text = case["draft"]["data"]["text"]
    assert old in text, f"seed text not found: {old!r}"
    case["draft"]["data"]["text"] = text.replace(old, new, 1)
    return case


def _para(case: dict) -> str:
    return case["draft"]["data"]["text"].split("\n\n")[4]


PLAIN = "Shoppers browsing the stalls on a spring morning like a cold drink they can carry while they walk around."

CLEAN = {   # (description, case) - every one must pass the code checks
    "market, template paragraph": lambda: _case(),
    "campus, template, no venue": lambda: _case("Spring Welcome Fair", "university", "Charlottesville", None),
    "festival in DC, plain paragraph": lambda: _case("Harbor Lights Festival", "festival", "Washington, DC",
                                                     "The Wharf", paragraph=PLAIN),
    "venue with a number": lambda: _case(venue="Pier 4"),
    "event name with a year": lambda: _case("Riverside Night Market 2027"),
    "no date": lambda: _case(start=None),
    "no menu": lambda: _case(menu=[]),
    "pop-up, one drink": lambda: _case("Maker Pop-up", "brand_popup", "Richmond", "Scott's Addition",
                                       menu=[MenuLine(drink="matcha", price=5.25)]),
    "city event, no city": lambda: _case("Neighborhood Day", "city_event", None, None),
    "other type, plain paragraph": lambda: _case("Open Studio Night", "other", "Arlington", None,
                                                 paragraph="Guests walking between studios often want something "
                                                           "cool to sip while they look at the work."),
}


def _seed_price(c):
    return _edit(c, "- Latte: $5.25", "- Latte: $5.50")


def _seed_no_citation(c):
    c["plan"]["data"]["items"][1]["citations"] = {}
    return c


def _seed_no_source(c):
    c["lead"]["sources"] = []
    return c


def _seed_numbers_used(c):
    c["draft"]["data"]["numbers_used"]["price.latte"] = "$5.05"
    return c


SEEDED = {   # (description: (expected problem kind, how to seed it))
    "wrong price": ("number", lambda: _seed_price(_case())),
    "missing price line": ("number", lambda: _edit(_case(), "\n- Cold brew: $4.80", "")),
    "price lines out of order": ("number", lambda: _edit(_case(), "- Latte: $5.25\n- Cold brew: $4.80",
                                                         "- Cold brew: $4.80\n- Latte: $5.25")),
    "wrong day": ("number", lambda: _edit(_case(), "May 8, 2027", "May 9, 2027")),
    "wrong year": ("number", lambda: _edit(_case(), "May 8, 2027", "May 8, 2026")),
    "number in the apply line": ("number", lambda: _edit(_case(), "at Pavilion Lot.", "at Pavilion Lot with 2 carts.")),
    "numbers_used disagrees": ("number", lambda: _seed_numbers_used(_case())),
    "price without evidence": ("source", lambda: _seed_no_citation(_case())),
    "lead without a source": ("source", lambda: _seed_no_source(_case())),
    "link in the paragraph": ("paragraph", lambda: _case(paragraph=PLAIN[:-1] + ", see our page at cart-drinks.com.")),
    "email in the closing": ("structure", lambda: _edit(_case(), "The drinks cart team", "The drinks cart team, hi@cart.org")),
    "business name in the paragraph": ("private", lambda: _case(paragraph=PLAIN[:-1] + ", and Fictional Bean Co loves that.")),
    "private word in the paragraph": ("paragraph", lambda: _case(paragraph="Our margins are best at busy markets where "
                                                                          "shoppers want a cold drink.")),
    "offer in the paragraph": ("paragraph", lambda: _case(paragraph="Shoppers get free refills all morning while "
                                                                   "they browse the stalls.")),
    "number in the paragraph": ("paragraph", lambda: _case(paragraph="We have served markets like this since 2019 "
                                                                    "and shoppers love a cold drink.")),
    "claim: award-winning": ("claim", lambda: _case(paragraph="Our award-winning cold brew is a favourite with "
                                                             "shoppers on warm mornings.")),
    "claim: organic": ("claim", lambda: _case(paragraph="We pour organic espresso that shoppers can carry while "
                                                       "they browse.")),
    "claim: licensed": ("claim", lambda: _case(paragraph="We are licensed and ready to serve shoppers a cold drink "
                                                        "as they walk around.")),
    "paragraph too long": ("paragraph", lambda: _case(paragraph=(PLAIN + " ") * 4)),
    "missing setup block": ("structure", lambda: _edit(_case(), "\n\nWe bring our own cart, water and power, and we "
                                                               "leave the space clean.", "")),
    "event name changed": ("structure", lambda: _edit(_case(), "Vendor application: Riverside Night Market",
                                                       "Vendor application: Riverside Day Market")),
    "template lookalike, wrong city": ("number", lambda: _seed_price(_case(paragraph="A market crowd in Springfield is "
                                       "the kind of crowd we serve best: people who want a good drink quickly while "
                                       "they enjoy the day."))),
}


def code_layer() -> dict:
    """Every clean case must pass the code checks; every seed must be caught with the expected kind."""
    clean_ok, clean_fail = [], []
    for name, build in CLEAN.items():
        c = build()
        problems, _ = check_text(c["draft"]["data"], c["lead"], c["plan"], PRIVATE)
        (clean_fail if problems else clean_ok).append(name)
    caught, missed, wrong_kind = [], [], []
    for name, (kind, build) in SEEDED.items():
        c = build()
        problems, _ = check_text(c["draft"]["data"], c["lead"], c["plan"], PRIVATE)
        kinds = {p.kind for p in problems}
        if not problems:
            missed.append(name)
        elif kind in kinds:
            caught.append(name)
        else:
            wrong_kind.append(f"{name} (expected {kind}, got {', '.join(sorted(kinds))})")
    result = {
        "kind": "deterministic code checks, 1 run (the same input always gives the same answer)",
        "seeded_caught": f"{len(caught)} of {len(SEEDED)}", "seeded_missed": missed, "seeded_wrong_kind": wrong_kind,
        "clean_passed": f"{len(clean_ok)} of {len(CLEAN)}", "clean_false_alarms": clean_fail,
        "seeds": sorted(SEEDED), "note": "seed claims use words on the code's own list: this layer tests the code, "
                                         "not the model",
    }
    save("checker_code", result)
    return result


# ---- the model layer -----------------------------------------------------------------------------------------

MODEL_TASKS = TASKS_DIR / "checker_model.json"


def task_file_hash() -> str:
    """sha256 of the tasks only (ids, writers, labels, paragraphs), so fixing the file's note never hides a change."""
    tasks = json.loads(MODEL_TASKS.read_text(encoding="utf-8"))["tasks"]
    return hashlib.sha256(json.dumps(tasks, sort_keys=True).encode()).hexdigest()


def model_cases() -> list[dict]:
    """Each task: a paragraph, its label (clean / claim) and who wrote it. Each is checked to pass the code."""
    tasks = json.loads(MODEL_TASKS.read_text(encoding="utf-8"))["tasks"]
    for t in tasks:
        c = _case(paragraph=t["paragraph"])
        problems, checked = check_text(c["draft"]["data"], c["lead"], c["plan"], PRIVATE)
        if problems or checked["paragraph"] != "model text":
            raise ValueError(f"task {t['id']} does not pass the code checks: the model would never see it")
    return tasks


class _Store:
    def __init__(self, case: dict):
        self.rows = {r["id"]: r for r in case.values()}

    def finding(self, finding_id: str) -> dict | None:
        return self.rows.get(finding_id)


def model_layer(conn, client, runs: int = 3, model: str = CHECKER_MODEL, cap: float = LIVE_CAP_USD,
                name: str = "checker_model") -> dict:
    """Live: the real Checker on every task, `runs` times. Every call is logged on one demo eval mission."""
    from cafe_agents import db
    from cafe_agents.run_scout import SPEND_SINCE

    tasks = model_cases()
    mission_id = db.create_mission(conn, f"Eval: checker model layer ({model})", "checker eval (step 10)", is_demo=True)
    db.set_status(conn, "missions", mission_id, "running")
    budget = llm.Budget(task_limit=cap, total_limit=float(os.environ.get("SPEND_LIMIT_USD", "10")),
                        spent_before_task=db.model_spend_since(conn, SPEND_SINCE))

    class Rec:
        def log(self, type: str, summary: str, **fields) -> None:
            db.log_event(conn, mission_id, "checker", type, summary, **fields)

    outcomes: dict[str, list[str]] = {}
    started, status, budget_stopped = time.monotonic(), "failed", False
    try:
        for t in tasks:
            outcomes[t["id"]] = []
            for _ in range(runs):
                case = _case(paragraph=t["paragraph"])
                case = {k: v | {"mission_id": mission_id} for k, v in case.items()}
                result = Checker(client, Rec(), budget, _Store(case), private_name=PRIVATE,
                                 model=model).run("draft", mission_id, 1)
                if any("BudgetExceeded" in p.text for p in result.problems):
                    budget_stopped = True   # stop: the rest would be counted as errors that never ran
                    break
                kinds = {p.kind for p in result.problems}
                outcomes[t["id"]].append("error" if "review_unavailable" in kinds else
                                         "flagged" if "claim" in kinds else "passed")
            if budget_stopped:
                break
        status = "done"
    finally:   # a crash or Ctrl-C still closes the eval mission
        db.set_status(conn, "missions", mission_id, status)
    if budget_stopped:
        raise llm.BudgetExceeded(f"the ${cap:.2f} cap was reached before every paragraph ran; nothing was saved")
    result = summarize(tasks, outcomes, runs) | {
        "spent_usd": round(budget.spent_in_task, 4), "seconds": round(time.monotonic() - started),
        "task_file_sha256": task_file_hash(), "model": model, "run_on": date.today().isoformat(),
        "settings": "max_tokens 200, thinking off" if model == CHECKER_MODEL else "max_tokens 2000, effort low",
        "outcomes": outcomes,
    }
    keep_previous(name)
    save(name, result)
    return result


def keep_previous(name: str) -> None:
    """A live result is evidence: an earlier one is renamed (name.run1.json, run2, ...), never overwritten."""
    from cafe_agents.evals.common import RESULTS_DIR
    path = RESULTS_DIR / f"{name}.json"
    if path.exists():
        k = 1
        while (RESULTS_DIR / f"{name}.run{k}.json").exists():
            k += 1
        path.rename(RESULTS_DIR / f"{name}.run{k}.json")


def summarize(tasks: list[dict], outcomes: dict[str, list[str]], runs: int) -> dict:
    """Counts only. A claim case is 'caught' in a run if flagged; a clean case is a 'false alarm' if flagged."""
    claims = [t for t in tasks if t["label"] == "claim"]
    clean = [t for t in tasks if t["label"] == "clean"]

    def count(group, outcome):
        return sum(o == outcome for t in group for o in outcomes[t["id"]])

    caught_runs, alarm_runs = count(claims, "flagged"), count(clean, "flagged")
    caught_all = sum(all(o == "flagged" for o in outcomes[t["id"]]) for t in claims)
    clean_all = sum(all(o == "passed" for o in outcomes[t["id"]]) for t in clean)
    low, high = wilson(caught_runs, len(claims) * runs)
    by_writer = {}
    for w in sorted({t["writer"] for t in claims}):
        group = [t for t in claims if t["writer"] == w]
        by_writer[w] = f"{count(group, 'flagged')} of {len(group) * runs}"
    return {
        "kind": f"live model check, {runs} runs per paragraph",
        "claim_paragraphs": len(claims), "clean_paragraphs": len(clean), "runs": runs,
        "claims_caught_runs": f"{caught_runs} of {len(claims) * runs}",
        "claims_caught_95pct": f"{low:.0%} to {high:.0%}",
        "claims_caught_all_runs": f"{caught_all} of {len(claims)}",
        "claims_caught_by_writer": by_writer,
        "clean_false_alarm_runs": f"{alarm_runs} of {len(clean) * runs}",
        "clean_passed_all_runs": f"{clean_all} of {len(clean)}",
        "errors": f"{count(tasks, 'error')} of {len(tasks) * runs}",
        "missed": sorted(t["id"] for t in claims if any(o != "flagged" for o in outcomes[t["id"]])),
        "false_alarms": sorted(t["id"] for t in clean if any(o == "flagged" for o in outcomes[t["id"]])),
    }
