"""Scout tests with a fake model: no API calls, no money, no database."""
from datetime import date
from types import SimpleNamespace

import pytest

from cafe_agents import llm
from cafe_agents.scout import Scout

TODAY = date(2026, 12, 17)
PAGE = "https://example.org/spring-market"


class MemoryRecorder:
    def __init__(self):
        self.events, self.leads = [], []

    def log(self, type, summary, **fields):
        self.events.append((type, summary, fields))

    def save_lead(self, lead, quotes_checked):
        self.leads.append((lead, quotes_checked))
        return "lead-1"

    def types(self):
        return [t for t, _, _ in self.events]


class FakeClient:
    """Plays back scripted responses and records what was sent."""
    def __init__(self, responses):
        self.responses, self.sent = list(responses), []
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.sent.append(dict(kwargs, messages=list(kwargs["messages"])))  # snapshot: the list keeps growing
        return self.responses.pop(0)


def reply(stop, content, tokens_in=1000, tokens_out=200, searches=0):
    usage = {"input_tokens": tokens_in, "output_tokens": tokens_out,
             "server_tool_use": {"web_search_requests": searches}}
    return SimpleNamespace(stop_reason=stop, content=content, usage=usage)


SEARCH = [{"type": "server_tool_use", "id": "s1", "name": "web_search", "input": {"query": "markets March"}},
          {"type": "web_search_tool_result", "tool_use_id": "s1",
           "content": [{"type": "web_search_result", "url": PAGE, "title": "Spring Market"}]}]
FETCH = [{"type": "server_tool_use", "id": "f1", "name": "web_fetch", "input": {"url": PAGE}},
         {"type": "web_fetch_tool_result", "tool_use_id": "f1",
          "content": {"type": "web_fetch_result", "url": PAGE,
                      "content": {"type": "document",
                                  "source": {"type": "text", "data": "Vendors wanted for the  Spring Market."}}}}]


def lead(**kw):
    base = dict(name="Spring Market", organizer=None, city="Charlottesville", region="cville", venue=None,
                start_date="2027-03-06", end_date=None, event_type="farmers_market", expected_attendance=None,
                vendor_fee_usd=None, application_url=None, application_deadline=None,
                audience_notes="students", sources=[{"url": PAGE, "quote": "vendors wanted for the spring market"}],
                confidence=0.7)
    return base | kw


def save_call(id_, **kw):
    return {"type": "tool_use", "id": id_, "name": "save_lead", "input": lead(**kw)}


def make(responses, task_limit=0.5, total_limit=10.0, spent_before=0.0, **kw):
    rec = MemoryRecorder()
    budget = llm.Budget(task_limit=task_limit, total_limit=total_limit, spent_before_task=spent_before)
    kw.setdefault("target_leads", 0)  # most tests don't want the "find more" nudge
    return Scout(FakeClient(responses), rec, budget, today=TODAY, **kw), rec


def test_happy_path_saves_a_lead_and_logs_every_step():
    scout, rec = make([reply("tool_use", SEARCH + FETCH + [save_call("t1")], searches=1),
                       reply("end_turn", [{"type": "text", "text": "Done."}])])
    leads = scout.run("Charlottesville, March")
    assert [l.name for l in leads] == ["Spring Market"]
    types = rec.types()
    assert types[0] == "task_started" and types[-1] == "task_finished"
    for t in ("thought", "tool_call", "tool_result", "finding"):
        assert t in types
    # the search was billed: 1 search at $0.01 plus tokens
    assert scout.budget.spent_in_task == pytest.approx(
        2 * (1000 * 0.10 + 200 * 0.50) / 1e6 + 0.01)


def test_tool_results_go_back_in_one_user_message():
    client_responses = [reply("tool_use", SEARCH + FETCH + [save_call("t1"), save_call("t2", name="Fall Fair")]),
                        reply("end_turn", [])]
    scout, rec = make(client_responses)
    scout.run("x")
    last = scout.client.sent[1]["messages"][-1]
    assert last["role"] == "user" and [r["tool_use_id"] for r in last["content"]] == ["t1", "t2"]


def test_url_not_from_results_is_rejected():
    scout, _ = make([])
    scout.seen_urls.add("https://example.org/other")
    ok, msg = scout.save_lead(lead())
    assert not ok and "did not come from" in msg


def test_quote_must_be_on_the_fetched_page():
    scout, _ = make([])
    scout._read_server_tools(FETCH)
    ok, msg = scout.save_lead(lead(sources=[{"url": PAGE, "quote": "free entry for all"}]))
    assert not ok and "quote was not found" in msg


def test_quote_check_ignores_punctuation_and_case():
    scout, _ = make([])
    scout._read_server_tools(FETCH)
    ok, _ = scout.save_lead(lead(sources=[{"url": PAGE, "quote": "“Vendors wanted” — for the Spring\nMarket"}]))
    assert ok


def test_past_dates_and_duplicates_are_rejected():
    scout, _ = make([])
    scout._read_server_tools(FETCH)
    assert scout.save_lead(lead(start_date="2026-03-06"))[0] is False
    assert scout.save_lead(lead())[0] is True
    assert scout.save_lead(lead(name=" spring market "))[0] is False


def test_lead_without_sources_is_rejected():
    scout, _ = make([])
    ok, _ = scout.save_lead(lead(sources=[]))
    assert not ok


def test_early_stop_is_sent_back_at_most_twice():
    scout, rec = make([reply("end_turn", []), reply("end_turn", []), reply("end_turn", [])], target_leads=5)
    scout.run("x")
    assert len(scout.client.sent) == 3
    assert "You have saved 0 events" in scout.client.sent[1]["messages"][-1]["content"]


def test_pause_turn_is_resumed():
    scout, _ = make([reply("pause_turn", SEARCH), reply("end_turn", [])])
    scout.run("x")
    assert len(scout.client.sent) == 2


@pytest.mark.parametrize("stop", ["max_tokens", "refusal"])
def test_other_stop_reasons_end_with_an_error_event(stop):
    scout, rec = make([reply(stop, [])])
    scout.run("x")
    assert "error" in rec.types() and rec.types()[-1] == "task_finished"


def test_step_limit():
    scout, rec = make([reply("pause_turn", []) for _ in range(3)], max_steps=3)
    scout.run("x")
    assert len(scout.client.sent) == 3 and "error" in rec.types()


def test_task_limit_stops_before_the_call():
    scout, rec = make([reply("end_turn", [])], task_limit=0.01)
    scout.run("x")
    assert scout.client.sent == [] and "error" in rec.types()


def test_overall_limit_counts_earlier_spend():
    scout, rec = make([reply("end_turn", [])], total_limit=10.0, spent_before=9.99)
    scout.run("x")
    assert scout.client.sent == [] and any("overall limit" in s for _, s, _ in rec.events)


def test_tool_list_never_changes_within_a_task():
    # the model's thinking is bound to the tool list; changing it mid-task is rejected by the API
    scout, _ = make([reply("tool_use", SEARCH + [save_call("t1")], searches=1), reply("end_turn", [])],
                    max_searches=1)
    scout.run("x")
    assert scout.client.sent[0]["tools"] == scout.client.sent[1]["tools"]


def test_search_cap_sends_a_note_then_stops():
    scout, rec = make([reply("tool_use", SEARCH + [save_call("t1")], searches=1),
                       reply("tool_use", SEARCH + [save_call("t2", name="Fall Fair")], searches=1),
                       reply("tool_use", SEARCH + [save_call("t3", name="Winter Fair")], searches=1),
                       reply("end_turn", [])], max_searches=1)
    scout.run("x")
    note = scout.client.sent[1]["messages"][-1]
    assert note["role"] == "user" and note["content"][-1]["type"] == "text"
    assert "limit reached" in note["content"][-1]["text"]
    # two more turns to wrap up after the note, then a hard stop
    assert len(scout.client.sent) == 3 and any("cap reached" in s for _, s, _ in rec.events)


def test_a_crash_inside_the_loop_still_ends_the_trail():
    class Broken(MemoryRecorder):
        def save_lead(self, lead, quotes_checked):
            raise ConnectionError("database went away")
    scout, _ = make([reply("tool_use", SEARCH + [save_call("t1")])])
    scout.rec = rec = Broken()
    scout.run("x")
    assert rec.types()[-2:] == ["error", "task_finished"]


def test_spend_is_recorded_before_anything_else_can_fail():
    scout, rec = make([reply("tool_use", SEARCH + [{"type": "tool_use", "id": "t1", "name": "nope", "input": {}}],
                             searches=1)])
    scout.run("x")
    thought = next(f for t, _, f in rec.events if t == "thought")
    assert thought["cost_usd"] > 0 and thought["model"] == "claude-haiku-5-5"


def test_application_url_not_in_results_is_dropped():
    scout, rec = make([])
    scout._read_server_tools(FETCH)
    ok, msg = scout.save_lead(lead(application_url="https://evil.example/apply"))
    assert ok and "dropped" in msg and rec.leads[0][0].application_url is None


def test_non_http_links_and_long_text_are_rejected():
    scout, _ = make([])
    scout._read_server_tools(FETCH)
    assert scout.save_lead(lead(sources=[{"url": "javascript:alert(1)", "quote": "vendors wanted"}]))[0] is False
    assert scout.save_lead(lead(audience_notes="x" * 301))[0] is False


def test_lead_saved_from_search_only_is_marked_unchecked():
    scout, rec = make([])
    scout._read_server_tools(SEARCH)
    assert scout.save_lead(lead())[0] is True
    assert rec.leads[0][1] is False


def test_cost_of_counts_cache_and_long_prompts():
    short = llm.cost_of("claude-haiku-5-5", {"input_tokens": 1000, "output_tokens": 0,
                                             "cache_read_input_tokens": 10_000})
    assert short == pytest.approx((1000 * 0.10 + 10_000 * 0.01) / 1e6)
    long = llm.cost_of("claude-haiku-5-5", {"input_tokens": 200_000, "output_tokens": 0})
    assert long == pytest.approx(200_000 * 0.50 / 1e6)
    # the 100K step counts cached tokens too
    cached = llm.cost_of("claude-haiku-5-5", {"input_tokens": 1000, "output_tokens": 0,
                                              "cache_read_input_tokens": 150_000})
    assert cached == pytest.approx((1000 * 0.50 + 150_000 * 0.05) / 1e6)
    # an unknown model is priced at the dearest known price instead of crashing
    assert llm.cost_of("some-new-model", {"input_tokens": 1000, "output_tokens": 0}) > 0
