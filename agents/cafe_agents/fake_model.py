"""A stand-in for the model API that costs nothing: it plays back a made-up scout run.

Used by `python -m cafe_agents.worker --fake` and the seed script, so the ops page (form, queue, worker,
live feed) can be tested end to end without spending money. Every name and link here is invented
(example.org); nothing is real business data.
"""
from __future__ import annotations

import time
from datetime import date, timedelta
from types import SimpleNamespace

FAKE_EVENTS = [
    ("Riverside Spring Market", "farmers_market", 45),
    ("Campus Green Food Fair", "university", 60),
    ("Old Town Music Night", "city_event", 75),
]


def _url(i: int) -> str:
    return f"https://example.org/demo-event-{i}"


def _usage() -> dict:
    # zero tokens and zero searches: a fake run records $0, so it never touches the spend limit
    return {"input_tokens": 0, "output_tokens": 0, "server_tool_use": {"web_search_requests": 0}}


def _lead(i: int, name: str, kind: str, days_ahead: int, today: date) -> dict:
    return {"name": name, "organizer": None, "city": "Charlottesville", "region": "cville", "venue": None,
            "start_date": str(today + timedelta(days=days_ahead)), "end_date": None, "event_type": kind,
            "expected_attendance": None, "vendor_fee_usd": None, "application_url": None,
            "application_deadline": None, "audience_notes": "demo data",
            "sources": [{"url": _url(i), "quote": f"vendors wanted for {name.lower()}"}], "confidence": 0.5}


def scripted_responses(today: date | None = None) -> list:
    today = today or date.today()
    results = [{"type": "web_search_result", "url": _url(i), "title": name}
               for i, (name, _, _) in enumerate(FAKE_EVENTS)]
    search = [{"type": "server_tool_use", "id": "s1", "name": "web_search", "input": {"query": "demo events"}},
              {"type": "web_search_tool_result", "tool_use_id": "s1", "content": results}]
    saves = [{"type": "tool_use", "id": f"t{i}", "name": "save_lead", "input": _lead(i, n, k, d, today)}
             for i, (n, k, d) in enumerate(FAKE_EVENTS)]
    reply = lambda stop, content: SimpleNamespace(stop_reason=stop, content=content, usage=_usage())
    return [reply("tool_use", search + saves[:1]),
            reply("tool_use", saves[1:]),
            reply("end_turn", [{"type": "text", "text": "Demo run: saved 3 made-up events."}])]


class FakeClient:
    """Same shape as anthropic.Anthropic() for the one call the scout makes: client.messages.create()."""
    def __init__(self, delay_s: float = 1.5, today: date | None = None):
        self.responses, self.delay_s = scripted_responses(today), delay_s
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        time.sleep(self.delay_s)   # slow enough to watch the live feed fill in
        if "tools" not in kwargs:   # the analyst's write-up call (it has no tools)
            text = '{"reasons": ["Demo: a made-up reason from the fake model."], "risks": []}'
            return SimpleNamespace(stop_reason="end_turn", usage=_usage(),
                                   content=[SimpleNamespace(type="text", text=text)])
        if self.responses:
            return self.responses.pop(0)
        # the scout may send it back for more: the demo has nothing more to find
        return SimpleNamespace(stop_reason="end_turn", usage=_usage(),
                               content=[{"type": "text", "text": "No more demo events to find."}])
