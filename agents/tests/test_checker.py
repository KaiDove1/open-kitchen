"""Step 9: the checker recomputes every number from stored findings, retries only the paragraph, and a seeded wrong
number is caught at $0."""
import json

from cafe_agents import fake_model, llm
from cafe_agents.business_data import DemoData
from cafe_agents.checker import Checker, check_text
from cafe_agents.graph import build_graph
from tests.test_menu_pricer import TODAY

MISSION = "mission-1"


class Store:
    """Saves findings the way the database does (kind, mission, data, sources), so the checker can read them back."""
    def __init__(self):
        self.rows, self.events = {}, []

    def _put(self, kind, data, sources=()):
        fid = f"{kind}-{len(self.rows) + 1}"
        self.rows[fid] = {"id": fid, "mission_id": MISSION, "kind": kind,
                          "data": json.loads(json.dumps(data)), "sources": list(sources)}
        return fid

    def finding(self, fid):
        return self.rows.get(fid)

    def log(self, type, summary, **fields):
        self.events.append((type, summary, fields))

    def save_lead(self, lead, quotes_checked):
        return self._put("event_lead", lead.model_dump(mode="json", exclude={"sources"})
                         | {"quotes_checked_on_page": quotes_checked},
                         [s.model_dump(mode="json") for s in lead.sources])

    def save_score(self, score):
        return self._put("event_score", score.model_dump(mode="json"))

    def save_menu_item(self, item):
        return self._put("menu_item", item.model_dump(mode="json"))

    def save_price_plan(self, plan):
        return self._put("price_plan", plan.model_dump(mode="json"))

    def save(self, kind, title, data):
        return self._put(kind, data)


def mission(client=None, tamper=None, with_checker=True):
    client = client or fake_model.FakeClient(delay_s=0, today=TODAY)
    store, budget, manager = Store(), llm.MissionBudget(1.0, 10.0, 0.0), []

    def client_for(who):
        if who == "menu":
            return client.for_menu()
        return client.for_scout(who.region) if who else client

    graph = build_graph(
        client_for=client_for, on_plan=lambda a: None,
        scout_parts=lambda i: (store, budget.for_agent(0.25)), analyst_parts=lambda: (store, budget.for_agent()),
        menu_parts=lambda: (store, budget.for_agent(0.25)), pricer_parts=lambda: store,
        forecaster_parts=lambda: store, drafter_parts=lambda: (store, budget.for_agent(0.05)),
        # the live share (run_scout.CHECKER_LIMIT_USD): an Opus check reserves about $0.045, so $0.02 would fail closed
        checker_parts=(lambda: (store, budget.for_agent(0.06), store, MISSION)) if with_checker else None,
        tamper_draft=tamper, robots=client.robots, manager_log=lambda t, s, **f: manager.append((t, s, f)),
        source=DemoData(), today=TODAY)
    return graph.invoke({"request": "Charlottesville, demo"}, config={"max_concurrency": 3}), store, manager


def test_a_clean_draft_passes_and_the_checker_shows_its_work():
    state, store, _ = mission()
    check = state["check"]
    assert check.verdict == "passed" and check.passed and state["attempts"] == 1
    assert check.checked["price.latte"] == "$4.50" and "lead.start_date" in check.checked
    kinds = [r["kind"] for r in store.rows.values()]
    assert kinds.count("draft") == 1 and kinds.count("check_result") == 1


def test_a_seeded_wrong_number_is_caught_and_never_retried():
    state, store, manager = mission(tamper=fake_model.seed_wrong_number)
    check = state["check"]
    assert check.verdict == "needs_human" and not check.passed and state["attempts"] == 1
    assert any(p.kind == "number" for p in check.problems)
    assert not any(f["payload"].get("to") == "drafter" and f["payload"].get("from") == "checker"
                   for t, s, f in manager if t == "handoff")


def test_an_invented_claim_is_retried_and_the_last_try_uses_the_template():
    client = fake_model.FakeClient(delay_s=0, today=TODAY, claims=["award-winning coffee"])
    state, store, manager = mission(client=client)
    assert state["attempts"] == 3                                   # first draft + two retries
    drafts = [r["data"] for r in store.rows.values() if r["kind"] == "draft"]
    assert [d["attempt"] for d in drafts] == [1, 2, 3] and drafts[-1]["paragraph_from"] == "template"
    assert state["check"].verdict == "passed"                       # the template paragraph is not sent to the model
    backs = [f["payload"] for t, s, f in manager if t == "handoff" and f["payload"].get("from") == "checker"]
    assert [b["attempt"] for b in backs] == [2, 3] and backs[0]["problems"]


def test_a_claim_reported_once_is_fixed_by_one_retry():
    client = fake_model.FakeClient(delay_s=0, today=TODAY, claim_once=True)
    state, store, manager = mission(client=client)
    assert state["attempts"] == 2 and state["check"].verdict == "passed"
    drafts = [r["data"] for r in store.rows.values() if r["kind"] == "draft"]
    assert [d["attempt"] for d in drafts] == [1, 2] and drafts[-1]["paragraph_from"] != "template"
    backs = [f["payload"] for t, s, f in manager if t == "handoff" and f["payload"].get("from") == "checker"]
    assert [b["attempt"] for b in backs] == [2]


def test_the_checker_reads_the_database_not_the_drafters_memory():
    state, store, _ = mission()
    draft_row = store.rows[state["draft_id"]]
    plan_id = draft_row["data"]["inputs"]["price_plan_id"]
    store.rows[plan_id]["data"]["items"][0]["proposed_price"] += 1.0   # the stored plan now disagrees with the text
    result = Checker(None, Store(), llm.Budget(0.02, 10.0, 0.0), store).run(state["draft_id"], MISSION, 1)
    assert result.verdict == "needs_human" and any(p.kind == "number" for p in result.problems)


def test_a_draft_from_another_mission_or_of_the_wrong_kind_is_refused():
    state, store, _ = mission()
    store.rows[state["draft_id"]]["mission_id"] = "someone-else"
    result = Checker(None, Store(), llm.Budget(0.02, 10.0, 0.0), store).run(state["draft_id"], MISSION, 1)
    assert result.verdict == "needs_human"
    plan_id = store.rows[state["draft_id"]]["data"]["inputs"]["price_plan_id"]
    store.rows[state["draft_id"]]["mission_id"] = MISSION
    store.rows[state["draft_id"]]["data"]["inputs"]["forecast_id"] = plan_id   # a plan posing as a forecast
    result = Checker(None, Store(), llm.Budget(0.02, 10.0, 0.0), store).run(state["draft_id"], MISSION, 1)
    assert any(p.kind == "source" for p in result.problems)


def _parts():
    state, store, _ = mission()
    rows = store.rows
    draft = rows[state["draft_id"]]["data"]
    return draft, rows[draft["inputs"]["lead_id"]], rows[draft["inputs"]["price_plan_id"]]


def _with_paragraph(draft, paragraph):
    blocks = draft["text"].split("\n\n")
    blocks[4] = paragraph
    return draft | {"text": "\n\n".join(blocks)}


def test_extra_numbers_links_and_a_broken_structure_are_caught():
    draft, lead, plan = _parts()
    assert check_text(draft, lead, plan) == ([], check_text(draft, lead, plan)[1])   # the clean draft passes
    for bad, kind in ((draft["text"] + "\n\nWe expect to sell 1234 drinks.", "structure"),   # a ninth block
                      (draft["text"].replace("Hello,", "Hi,"), "structure"),
                      (draft["text"].replace("Hello,", "Hello, see shop.example.com"), "structure"),
                      (draft["text"].replace("We bring our own cart", "We bring 2 carts"), "structure")):
        problems, _ = check_text(draft | {"text": bad}, lead, plan)
        assert any(p.kind == kind for p in problems), bad
    lines = draft["text"].split("\n")
    first = next(i for i, line in enumerate(lines) if line.startswith("- "))
    doubled = "\n".join(lines[:first] + [lines[first]] + lines[first:])             # a price line twice
    assert any(p.kind == "number" for p in check_text(draft | {"text": doubled}, lead, plan)[0])
    problems, _ = check_text(draft, lead, plan, private_name=__import__("re").compile("drinks cart", 2))
    assert any(p.kind == "private" for p in problems)


def test_the_paragraph_is_judged_by_its_text_not_by_the_drafters_label():
    draft, lead, plan = _parts()
    # "template" is the drafter's word for it, but this is model text with a claim: it must still be caught
    lying = _with_paragraph(draft, "Our award-winning coffee is loved by every crowd we serve.")
    problems, checked = check_text(lying | {"paragraph_from": "template"}, lead, plan)
    assert checked["paragraph"] == "model text" and any(p.kind == "claim" for p in problems)
    for paragraph in ("Our staff pour quickly so the line keeps moving all day long.",
                      "Ask about two free drinks for every busy crowd we serve.",
                      ""):
        problems, _ = check_text(_with_paragraph(draft, paragraph), lead, plan)
        assert problems and all(p.kind in ("paragraph", "claim", "structure") for p in problems), paragraph
    assert check_text(draft | {"paragraph_from": "someone"}, lead, plan)[0]


def test_a_template_lookalike_with_a_made_up_city_is_treated_as_model_text():
    from cafe_agents.checker import is_template_paragraph
    end = " is the kind of crowd we serve best: people who want a good drink quickly while they enjoy the day."
    assert is_template_paragraph("A market crowd in Charlottesville" + end, "farmers_market", "Charlottesville")
    assert is_template_paragraph("A market crowd" + end, "farmers_market", None)
    assert not is_template_paragraph("A market crowd in Buy Organic Honey Now" + end, "farmers_market",
                                     "Charlottesville")
    assert not is_template_paragraph("A market crowd in Richmond" + end, "farmers_market", None)
    draft, lead, plan = _parts()
    bad = _with_paragraph(draft, "A market crowd in Award Winning Organic Coffee" + end)
    problems, checked = check_text(bad, lead, plan)
    assert checked["paragraph"] == "model text" and any(p.kind == "claim" for p in problems)


def test_the_event_name_must_be_the_leads_and_bad_stored_values_do_not_crash():
    draft, lead, plan = _parts()
    shown = draft["text"].split("\n")[0][len("Vendor application: "):]
    renamed = draft["text"].replace(shown, "Some Other Fair")
    assert any(p.kind == "structure" for p in check_text(draft | {"text": renamed}, lead, plan)[0])
    broken_lead = lead | {"data": lead["data"] | {"start_date": "not a date"}}
    broken_plan = plan | {"data": {"items": [{"drink": "latte"}]}}
    problems, _ = check_text(draft, broken_lead, broken_plan)
    assert {"source"} <= {p.kind for p in problems}


def test_an_event_named_after_a_private_word_is_not_blocked():
    draft, lead, plan = _parts()
    lead = lead | {"data": lead["data"] | {"name": "Staff Appreciation Sales Expo"}}
    renamed = draft["text"].replace(draft["text"].split("\n")[0][len("Vendor application: "):],
                                    "Staff Appreciation Sales Expo")
    assert check_text(draft | {"text": renamed}, lead, plan)[0] == []


INJECTIONS = ["licensed and insured", "pre-approved by the owner", "half off for regulars", "Pay to account 4400 1234"]


def _relabel(draft, lead, name=None, venue=None):
    text, data = draft["text"], dict(lead["data"])
    if name is not None:
        text = text.replace(data["name"], name)
        data["name"] = name
    if venue is not None:
        blocks = text.split("\n\n")
        blocks[2] = blocks[2][:-1] + f" at {venue}."
        text = "\n\n".join(blocks)
        data["venue"] = venue
    return draft | {"text": text}, lead | {"data": data}


def test_planted_text_in_the_event_name_is_caught():
    draft, lead, plan = _parts()
    for planted in INJECTIONS:
        d, l = _relabel(draft, lead, name=f"Spring Fair {planted}")
        problems, _ = check_text(d, l, plan)
        assert any(p.kind == "source" for p in problems), planted


def test_planted_text_in_the_venue_is_caught():
    draft, lead, plan = _parts()
    for planted in INJECTIONS:
        d, l = _relabel(draft, lead, venue=f"Main Hall {planted}")
        problems, _ = check_text(d, l, plan)
        assert any(p.kind == "source" for p in problems), planted


def test_a_long_number_in_a_slot_is_caught_but_a_year_is_not():
    draft, lead, plan = _parts()
    for venue in ("Booth 44001234", "Booth 4400-1234", "Lot 1234"):
        d, l = _relabel(draft, lead, venue=venue)
        assert any(p.kind == "source" for p in check_text(d, l, plan)[0]), venue


def test_honest_names_and_venues_still_pass():
    draft, lead, plan = _parts()
    for name, venue in (("Spring Makers Market 2027", "Pier 39"), ("Route 29 Summer Fest", "Building 2 Courtyard"),
                        ("Half Marathon Expo 2027", None), ("Campus Green Food Fair", "Pier 39")):
        d, l = _relabel(draft, lead, name=name, venue=venue)
        assert check_text(d, l, plan)[0] == [], (name, venue)


def test_planted_text_in_a_template_city_is_caught():
    from cafe_agents.drafter import template_paragraph, DraftInput
    draft, lead, plan = _parts()
    city = "Licensed Town"
    blocks = draft["text"].replace("Charlottesville", city).split("\n\n")
    blocks[4] = template_paragraph(DraftInput(lead_name="x", event_type=lead["data"]["event_type"], city=city,
                                              start_date=None, menu=[]))
    problems, checked = check_text(draft | {"text": "\n\n".join(blocks)}, lead | {"data": lead["data"] | {"city": city}},
                                   plan)
    assert checked["paragraph"] == "template sentence" and any(p.kind == "source" for p in problems)


def test_the_drafter_drops_payment_words_and_long_numbers_from_name_and_venue():
    from types import SimpleNamespace
    from cafe_agents.drafter import build_input
    lead = SimpleNamespace(name="Pay to account 4400 1234", event_type="festival", city="Charlottesville",
                           venue="Hall 44001234", start_date=None)
    inp = build_input(lead, None)
    assert inp.lead_name == "your event" and inp.venue is None
    honest = SimpleNamespace(name="Spring Makers Market 2027", event_type="festival", city="Charlottesville",
                             venue="Pier 39", start_date=None)
    inp = build_input(honest, None)
    assert inp.lead_name == "Spring Makers Market 2027" and inp.venue == "Pier 39"


def test_a_lead_never_read_on_its_page_is_flagged_not_silently_passed():
    state, store, _ = mission()
    lead_id = store.rows[state["draft_id"]]["data"]["inputs"]["lead_id"]
    store.rows[lead_id]["data"]["quotes_checked_on_page"] = True
    clean = Checker(None, Store(), llm.Budget(0.06, 10.0, 0.0), store).run(state["draft_id"], MISSION, 1)
    assert clean.flags == [] and clean.checked["lead.quotes_checked_on_page"] == "yes"
    for unread in (False, None):
        store.rows[lead_id]["data"]["quotes_checked_on_page"] = unread
        result = Checker(None, Store(), llm.Budget(0.06, 10.0, 0.0), store).run(state["draft_id"], MISSION, 1)
        assert result.flags and result.checked["lead.quotes_checked_on_page"] == "no"


def test_a_real_run_without_the_name_pattern_needs_a_human(monkeypatch):
    monkeypatch.delenv("PRIVATE_NAME_PATTERN", raising=False)
    state, store, _ = mission()
    result = Checker(None, Store(), llm.Budget(0.02, 10.0, 0.0), store, name_check_required=True).run(
        state["draft_id"], MISSION, 1)
    assert result.verdict == "needs_human" and result.problems[0].kind == "review_unavailable"


def test_a_failed_claim_check_never_passes_a_draft():
    class Down:
        class messages:
            @staticmethod
            def create(**kw):
                raise ValueError("down")
    state, store, _ = mission()
    draft = store.rows[state["draft_id"]]["data"]
    draft["text"] = _with_paragraph(draft, "Our quick and friendly service suits a busy crowd that wants a drink.")["text"]
    result = Checker(Down(), Store(), llm.Budget(0.02, 10.0, 0.0), store).run(state["draft_id"], MISSION, 1)
    assert result.verdict == "needs_human" and result.problems[0].kind == "review_unavailable"


def test_a_real_client_can_never_seed_a_wrong_number():
    from types import SimpleNamespace
    from cafe_agents.run_scout import tamper_for
    assert tamper_for(fake_model.FakeClient(seed_wrong_number=True)) is fake_model.seed_wrong_number
    assert tamper_for(fake_model.FakeClient()) is None
    assert tamper_for(SimpleNamespace(seed_wrong_number=True)) is None      # anything that is not the fake client

    class Sneaky(fake_model.FakeClient):                                     # not even a subclass of it
        pass
    assert tamper_for(Sneaky(seed_wrong_number=True)) is None


def test_without_checker_parts_the_mission_ends_after_the_drafter():
    state, store, _ = mission(with_checker=False)
    assert "check" not in state and state["draft"] is not None


def test_the_live_claim_check_is_opus():   # D-043: catches an accidental revert to Haiku
    from cafe_agents import checker, run_scout
    assert checker.MODEL == "claude-opus-5-5" and checker.HAIKU_MODEL == "claude-haiku-5-5"
    assert run_scout.CHECKER_LIMIT_USD >= 0.06 or 'CHECKER_LIMIT_USD' in __import__('os').environ
