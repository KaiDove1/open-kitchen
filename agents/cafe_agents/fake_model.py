"""A stand-in for the model API that costs nothing: it plays back a made-up scout run.

Used by `python -m cafe_agents.worker --fake` and the seed script, so the ops page (form, queue, worker,
live feed) can be tested end to end without spending money. Every name and link here is invented
(example.org); nothing is real business data.
"""
from __future__ import annotations

import json
import re
import time
from datetime import date, timedelta
from types import SimpleNamespace

FAKE_EVENTS = [
    ("Riverside Spring Market", "farmers_market", 45),
    ("Campus Green Food Fair", "university", 60),
    ("Old Town Music Night", "city_event", 75),
]
# Made-up events per region (step 6: one fake scout per region). Cities are generic on purpose.
FAKE_BY_REGION = {
    "cville": ("Charlottesville", FAKE_EVENTS),
    "richmond": ("Richmond", [("River Lights Night Market", "city_event", 50),
                              ("Canal Walk Spring Fair", "festival", 68)]),
    "dc_nova": ("Arlington", [("Potomac Food Truck Rally", "festival", 55),
                              ("Campus Quad Spring Day", "university", 80)]),
}


def _url(i: int, region: str = "cville") -> str:
    return f"https://example.org/demo-event-{i}" if region == "cville" else f"https://example.org/demo-{region}-{i}"


def _usage() -> dict:
    # zero tokens and zero searches: a fake run records $0, so it never touches the spend limit
    return {"input_tokens": 0, "output_tokens": 0, "server_tool_use": {"web_search_requests": 0}}


def _lead(i: int, name: str, kind: str, days_ahead: int, today: date, region: str = "cville") -> dict:
    return {"name": name, "organizer": None, "city": FAKE_BY_REGION[region][0], "region": region, "venue": None,
            "start_date": str(today + timedelta(days=days_ahead)), "end_date": None, "event_type": kind,
            "expected_attendance": None, "vendor_fee_usd": None, "application_url": None,
            "application_deadline": None, "audience_notes": "demo data",
            "sources": [{"url": _url(i, region), "quote": f"vendors wanted for {name.lower()}"}], "confidence": 0.5}


def scripted_responses(today: date | None = None, region: str = "cville") -> list:
    today = today or date.today()
    events = FAKE_BY_REGION[region][1]
    results = [{"type": "web_search_result", "url": _url(i, region), "title": name}
               for i, (name, _, _) in enumerate(events)]
    search = [{"type": "server_tool_use", "id": "s1", "name": "web_search", "input": {"query": "demo events"}},
              {"type": "web_search_tool_result", "tool_use_id": "s1", "content": results}]
    saves = [{"type": "tool_use", "id": f"t{i}", "name": "save_lead", "input": _lead(i, n, k, d, today, region)}
             for i, (n, k, d) in enumerate(events)]
    reply = lambda stop, content: SimpleNamespace(stop_reason=stop, content=content, usage=_usage())
    return [reply("tool_use", search + saves[:1]),
            reply("tool_use", saves[1:]),
            reply("end_turn", [{"type": "text", "text": f"Demo run: saved {len(events)} made-up events."}])]


# Made-up cafe menus for the fake menu agent (step 7). The third site's robots.txt "disallows" us (see robots()).
FAKE_MENUS = {
    "https://demo-cafe-a.example.org/menu": ("Demo Cafe A", "Latte 12 oz $4.25. Cold Brew 12 oz $5.25. "
                                             "Iced Tea $3.25. Lemonade $4.00."),
    "https://demo-cafe-b.example.org/menu": ("Demo Cafe B", "Latte $4.75 | Latte (large) $5.50 | Cold Brew $5.50 | "
                                             "Matcha Latte $5.75 | Chai Latte $5.00"),
    "https://demo-cafe-c.example.org/menu": ("Demo Cafe C", "Latte $5.00. Cold Brew $5.75. Hot Chocolate $4.25."),
    "https://demo-cafe-d.example.org/menu": ("Demo Cafe D", "Latte $3.00"),
}
BLOCKED_DEMO_SITE = "https://demo-cafe-d.example.org/"


def _item(url: str, drink: str, menu_name: str, price: float, quote: str, size_label=None) -> dict:
    return {"cafe_name": FAKE_MENUS[url][0], "city": "Charlottesville", "drink": drink, "menu_name": menu_name,
            "size_oz": None, "size_label": size_label, "price_usd": price, "source": {"url": url, "quote": quote}}


def menu_responses() -> list:
    a, b, c, d = FAKE_MENUS
    fetches = []
    for n, url in enumerate(FAKE_MENUS):
        fetches += [{"type": "server_tool_use", "id": f"f{n}", "name": "web_fetch", "input": {"url": url}},
                    {"type": "web_fetch_tool_result", "tool_use_id": f"f{n}", "content": {
                        "type": "web_fetch_result", "url": url,
                        "content": {"type": "document", "source": {"type": "text", "data": FAKE_MENUS[url][1]}}}}]
    saves = [
        _item(a, "latte", "Latte", 4.25, "Latte 12 oz $4.25"),
        _item(a, "cold brew", "Cold Brew", 5.25, "Cold Brew 12 oz $5.25"),
        _item(b, "latte", "Latte", 4.75, "Latte $4.75"),
        _item(b, "latte", "Latte (large)", 5.50, "Latte (large) $5.50", size_label="large"),   # not regular size
        _item(b, "cold brew", "Cold Brew", 5.50, "Cold Brew $5.50"),
        _item(b, "latte", "Chai Latte", 5.00, "Chai Latte $5.00"),          # code re-files it as 'other'
        _item(b, "matcha latte", "Matcha Latte", 5.75, "Matcha Latte $5.75"),
        _item(a, "iced tea", "Iced Tea", 3.50, "Iced Tea $3.25"),           # rejected: price not in the quote
        _item(c, "latte", "Latte", 5.00, "Latte $5.00"),
        _item(c, "cold brew", "Cold Brew", 5.75, "Cold Brew $5.75"),
        _item(c, "hot chocolate", "Hot Chocolate", 4.25, "Hot Chocolate $4.25"),
        _item(d, "latte", "Latte", 3.00, "Latte $3.00"),                    # rejected: robots.txt says no
    ]
    uses = [{"type": "tool_use", "id": f"m{i}", "name": "save_menu_item", "input": s} for i, s in enumerate(saves)]
    reply = lambda stop, content: SimpleNamespace(stop_reason=stop, content=content, usage=_usage())
    return [reply("tool_use", fetches + uses),
            reply("end_turn", [{"type": "text", "text": "Demo run: saved made-up menu prices."}])]


def structured_fields(request: dict) -> set[str]:
    schema = ((request.get("output_config") or {}).get("format") or {}).get("schema") or {}
    return set(schema.get("properties") or {})


def system_text(request: dict) -> str:
    system = request.get("system", "")
    return system if isinstance(system, str) else " ".join(b.get("text", "") for b in system)


def text_reply(text: str) -> SimpleNamespace:
    return SimpleNamespace(stop_reason="end_turn", usage=_usage(), content=[SimpleNamespace(type="text", text=text)])


ONE_DEMO_CLAIM = "a made-up claim the fake model reports once"


class FakeClient:
    """Same shape as anthropic.Anthropic() for the one call the scout makes: client.messages.create().

    It plays back a script, so parallel scouts must not share one: for_scout() gives each scout its own copy.
    """
    def __init__(self, delay_s: float = 1.5, today: date | None = None, region: str = "cville",
                 seed_wrong_number: bool = False, claims: list[str] | None = None, claim_once: bool = False):
        self.today, self.delay_s = today, delay_s
        self.responses = scripted_responses(today, region)
        self.messages = SimpleNamespace(create=self._create)
        # Step 9 demos: change one price in the draft (the checker must catch it), or have the claim check
        # report made-up claims. Only a FakeClient has these, so a real run can never use them.
        self.seed_wrong_number, self.claims = seed_wrong_number, claims or []
        self.claim_once = claim_once

    def for_scout(self, region: str) -> "FakeClient":
        return FakeClient(self.delay_s, self.today, region)

    def for_menu(self) -> "FakeClient":
        fake = FakeClient(self.delay_s, self.today)
        fake.responses = menu_responses()
        return fake

    @staticmethod
    def robots(url: str) -> bool:   # the fake run never reads a real robots.txt; one made-up site says no
        return not url.startswith(BLOCKED_DEMO_SITE)

    def _create(self, **kwargs):
        time.sleep(self.delay_s)
        asked_for = structured_fields(kwargs)
        if "unsupported_claims" in asked_for:
            claims = self.claims
            if self.claim_once:
                self.claim_once, claims = False, [ONE_DEMO_CLAIM]
            return text_reply(json.dumps({"unsupported_claims": claims}))
        if "reasons" in asked_for:
            return text_reply(json.dumps({"reasons": ["Demo: a made-up reason from the fake model."], "risks": []}))
        if "tools" not in kwargs and "one short paragraph" in system_text(kwargs):
            return text_reply("Our quick, friendly drinks service suits a busy crowd that wants something good to sip.")
        if self.responses:
            return self.responses.pop(0)
        # the scout may send it back for more: the demo has nothing more to find
        return SimpleNamespace(stop_reason="end_turn", usage=_usage(),
                               content=[{"type": "text", "text": "No more demo events to find."}])


def seed_wrong_number(draft):
    """Step 9 demo: raise the first price in the letter by $0.25, as a drafting bug would. The checker must catch
    it. Used only with a FakeClient made with seed_wrong_number=True (a $0 demo mission)."""
    match = re.search(r"\$(\d+\.\d\d)", draft.text)
    if not match:
        return draft
    wrong = f"${float(match.group(1)) + 0.25:.2f}"
    return draft.model_copy(update={"text": draft.text[:match.start()] + wrong + draft.text[match.end():]})
