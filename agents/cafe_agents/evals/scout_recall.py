from __future__ import annotations

import json
from datetime import date
from pathlib import Path
from types import SimpleNamespace

from cafe_agents import llm
from cafe_agents.analyst import same_city
from cafe_agents.evals.common import TASKS_DIR
from cafe_agents.manager import clean_name
from cafe_agents.scout import EventLead, Scout

FAKE_FIXTURE = TASKS_DIR / "scout_recall.json"
DEFAULT_CITY = "Charlottesville"


class _Memory:
    def __init__(self):
        self.events = []

    def log(self, type, summary, **fields):
        self.events.append((type, summary))

    def save_lead(self, lead, quotes_checked):
        return f"lead-{len(self.events)}"


def _zero_usage() -> dict:
    return {"input_tokens": 0, "output_tokens": 0, "server_tool_use": {"web_search_requests": 0}}


def _lead_input(save: dict, region: str) -> dict:
    return {"name": save["name"], "organizer": None, "city": save.get("city", DEFAULT_CITY),
            "region": save.get("region", region), "venue": None, "start_date": save.get("start_date"),
            "end_date": save.get("end_date"), "event_type": save["event_type"], "expected_attendance": None,
            "vendor_fee_usd": None, "application_url": None, "application_deadline": None, "audience_notes": None,
            "sources": [{"url": save["url"], "quote": save["quote"]}], "confidence": 0.6}


def recorded_turns(fixture: dict) -> list:
    replies, n = [], 0
    for turn in fixture["turns"]:
        content = []
        for search in turn["searches"]:
            n += 1
            content += [{"type": "server_tool_use", "id": f"s{n}", "name": "web_search",
                         "input": {"query": search["query"]}},
                        {"type": "web_search_tool_result", "tool_use_id": f"s{n}",
                         "content": [{"type": "web_search_result", **r} for r in search["results"]]}]
        for page in turn["fetches"]:
            n += 1
            content += [{"type": "server_tool_use", "id": f"f{n}", "name": "web_fetch", "input": {"url": page["url"]}},
                        {"type": "web_fetch_tool_result", "tool_use_id": f"f{n}", "content": {
                            "type": "web_fetch_result", "url": page["url"],
                            "content": {"type": "document", "source": {"type": "text", "data": page["text"]}}}}]
        for save in turn["saves"]:
            n += 1
            content.append({"type": "tool_use", "id": f"t{n}", "name": "save_lead",
                            "input": _lead_input(save, fixture["region"])})
        replies.append(SimpleNamespace(stop_reason="tool_use", content=content, usage=_zero_usage()))
    replies.append(SimpleNamespace(stop_reason="end_turn", content=[{"type": "text", "text": "Done."}],
                                   usage=_zero_usage()))
    return replies


class RecordedClient:
    def __init__(self, replies: list):
        self.replies = list(replies)
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **request):
        if "tools" not in request:
            raise RuntimeError("the recorded scout run only answers scout calls")
        return self.replies.pop(0)


def matches(lead: EventLead, known: dict) -> bool:
    return (bool(clean_name(lead.name)) and clean_name(lead.name) == clean_name(known["name"])
            and lead.start_date == date.fromisoformat(known["start_date"]) and same_city(lead.city, known["city"]))


def score(saved: list[EventLead], known: list[dict]) -> dict:
    found, false_positives = set(), []
    for lead in saved:
        hit = next((k["id"] for k in known if matches(lead, k)), None)
        if hit is None or hit in found:
            false_positives.append(lead.name)
        else:
            found.add(hit)
    proposed = len(saved)
    return {"known_events": len(known), "saved_leads": proposed, "known_found": len(found),
            "recall": f"{len(found)} of {len(known)}", "precision": f"{len(found)} of {proposed}",
            "missed": sorted(k["id"] for k in known if k["id"] not in found),
            "false_positives": false_positives}


def scout_recall(path: Path = FAKE_FIXTURE) -> dict:
    fixture = json.loads(path.read_text(encoding="utf-8"))
    rec = _Memory()
    budget = llm.Budget(task_limit=1.0, total_limit=1.0, spent_before_task=0.0)
    scout = Scout(RecordedClient(recorded_turns(fixture)), rec, budget, today=date.fromisoformat(fixture["today"]),
                  target_leads=0, region=fixture["region"])
    saved = scout.run("recorded run")
    proposed = sum(len(t["saves"]) for t in fixture["turns"])
    result = score(saved, fixture["known_events"])
    result.update({
        "fixture": path.name, "proposed_by_recorded_model": proposed,
        "rejected_by_scout_code": proposed - len(saved), "scout_failed": scout.failed,
        "spent_usd": budget.spent_in_task,
        "kind": ("harness check on an invented fixture: measures the scout's own code (url, quote, date, region "
                 "and duplicate guards) over recorded results, not search skill; no recall figure is reported "
                 "until the owner's known-events list exists"),
    })
    return result
