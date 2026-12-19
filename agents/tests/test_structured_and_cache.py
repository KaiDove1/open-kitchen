from types import SimpleNamespace

import anthropic
import httpx
import pytest
from pydantic import BaseModel

from cafe_agents import cache_report, db, llm
from cafe_agents.analyst import AnalystWords


class Pick(BaseModel):
    names: list[str]


def reply(text, usage=None, stop_reason="end_turn"):
    return SimpleNamespace(stop_reason=stop_reason, usage=usage or {"input_tokens": 10, "output_tokens": 5},
                           content=[SimpleNamespace(type="text", text=text)])


class FakeClient:
    def __init__(self, *outcomes):
        self.sent, self.outcomes = [], list(outcomes)
        self.messages = SimpleNamespace(create=self.create)

    def create(self, **request):
        self.sent.append(request)
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome


def bad_request(message="output_config.format is not supported"):
    response = httpx.Response(400, request=httpx.Request("POST", "https://api.example.test/v1/messages"))
    return anthropic.BadRequestError(message, response=response, body=None)


def test_a_known_model_gets_the_schema_and_a_cached_system_prompt():
    client = FakeClient(reply('{"names": ["a"]}'))
    timed = llm.create_structured(client, "claude-haiku-5-5", Pick, "Pick names.", max_tokens=100,
                                  messages=[{"role": "user", "content": "go"}])
    req = client.sent[0]
    assert req["output_config"]["format"]["type"] == "json_schema"
    assert req["output_config"]["format"]["schema"]["required"] == ["names"]
    assert req["output_config"]["format"]["schema"]["additionalProperties"] is False
    assert req["system"] == [{"type": "text", "text": "Pick names.", "cache_control": {"type": "ephemeral"}}]
    assert timed.structured == "schema" and timed.latency()["structured"] == "schema"
    assert llm.structured_reply(timed.response, Pick).names == ["a"]


def test_effort_and_schema_share_output_config():
    client = FakeClient(reply('{"names": []}'))
    llm.create_structured(client, "claude-opus-5-5", Pick, "s", output_config={"effort": "low"}, max_tokens=50,
                          messages=[])
    assert client.sent[0]["output_config"]["effort"] == "low" and "format" in client.sent[0]["output_config"]


def test_a_rejected_schema_falls_back_to_the_prompt_and_still_parses():
    client = FakeClient(bad_request(), reply('```json\n{"names": ["b"]}\n```'))
    timed = llm.create_structured(client, "claude-haiku-5-5", Pick, "Pick names.", max_tokens=100, messages=[])
    fallback = client.sent[1]
    assert "output_config" not in fallback
    assert "JSON schema" in fallback["system"][0]["text"] and fallback["system"][0]["cache_control"]
    assert timed.structured == "prompt"
    assert timed.structured_fallback_reason == "output_config.format is not supported"
    assert timed.latency()["structured_fallback_reason"] == "output_config.format is not supported"
    assert llm.structured_reply(timed.response, Pick).names == ["b"]


def test_a_bad_request_about_something_else_is_raised_not_retried():
    client = FakeClient(bad_request("max_tokens: must be at most 64000"), reply('{"names": []}'))
    with pytest.raises(anthropic.BadRequestError):
        llm.create_structured(client, "claude-haiku-5-5", Pick, "s", max_tokens=10**6, messages=[])
    assert len(client.sent) == 1


def test_a_schema_call_that_works_records_no_fallback_reason():
    client = FakeClient(reply('{"names": []}'))
    timed = llm.create_structured(client, "claude-haiku-5-5", Pick, "s", max_tokens=10, messages=[])
    assert timed.structured_fallback_reason is None
    assert "structured_fallback_reason" not in timed.latency()


def test_an_unknown_model_or_old_sdk_uses_the_prompt_path(monkeypatch):
    client = FakeClient(reply('{"names": []}'))
    llm.create_structured(client, "some-other-model", Pick, "s", max_tokens=10, messages=[])
    assert "output_config" not in client.sent[0]
    monkeypatch.delattr(anthropic, "transform_schema")
    assert not llm.supports_structured_outputs("claude-haiku-5-5")


def test_a_fallback_reply_that_breaks_the_schema_is_refused():
    with pytest.raises(llm.NoStructuredReply):
        llm.structured_reply(reply('{"names": "not a list"}'), Pick)


def test_usage_fields_split_cache_reads_and_writes():
    usage = SimpleNamespace(input_tokens=100, output_tokens=20, cache_read_input_tokens=900,
                            cache_creation_input_tokens=300)
    assert llm.usage_fields(usage) == {"tokens_in": 1300, "tokens_out": 20, "cache_read_tokens": 900,
                                       "cache_write_tokens": 300}
    assert llm.usage_fields({"input_tokens": 5, "output_tokens": 1, "cache_read_input_tokens": None}) == {
        "tokens_in": 5, "tokens_out": 1, "cache_read_tokens": 0, "cache_write_tokens": 0}


@pytest.mark.parametrize("model, read_x", [("claude-haiku-5-5", 0.10), ("claude-sonnet-5-5", 0.05),
                                           ("claude-opus-5-5", 0.05)])
def test_cached_tokens_are_priced_at_their_own_rate(model, read_x):
    price_in, price_out = llm.PRICES[model]
    usage = {"input_tokens": 1000, "output_tokens": 100, "cache_read_input_tokens": 8000,
             "cache_creation_input_tokens": 2000}
    expected = (1000 * price_in + 2000 * price_in * 1.25 + 8000 * price_in * read_x + 100 * price_out) / 1_000_000
    assert llm.cost_of(model, usage) == pytest.approx(expected)
    uncached = {"input_tokens": 11_000, "output_tokens": 100}
    assert llm.cost_of(model, usage) < llm.cost_of(model, uncached)


class FakeConn:
    def __init__(self, rows=None):
        self.calls, self.rows = [], rows or []

    def execute(self, sql, params=None):
        self.calls.append((sql, params))
        return SimpleNamespace(fetchone=lambda: (7,), fetchall=lambda: self.rows)


def test_log_event_writes_the_cache_columns():
    conn = FakeConn()
    db.log_event(conn, "m1", "analyst", "thought", "x", model="claude-haiku-5-5", cost_usd=0.001,
                 **llm.usage_fields({"input_tokens": 10, "output_tokens": 2, "cache_read_input_tokens": 600,
                                     "cache_creation_input_tokens": 40}))
    sql, params = conn.calls[0]
    assert "cache_read_tokens, cache_write_tokens" in sql
    assert params[-5:] == (650, 2, 0.001, 600, 40)


def test_analyst_log_carries_cache_tokens_through_its_recorder():
    from tests.test_analyst import Memory, TODAY, budget, lead
    from cafe_agents.business_data import DemoData
    from cafe_agents.analyst import Analyst
    usage = {"input_tokens": 50, "output_tokens": 5, "cache_read_input_tokens": 700, "cache_creation_input_tokens": 0}
    client = FakeClient(reply('{"reasons": ["Busy."], "risks": []}', usage))
    rec = Memory()
    Analyst(client, rec, budget(), DemoData(), today=TODAY).run([lead()], ["L1"])
    assert client.sent[0]["output_config"]["format"]["schema"] == llm.json_format(AnalystWords)["schema"]
    paid = [f for t, _, f in rec.events if t == "thought" and f.get("model")]
    assert paid[0]["cache_read_tokens"] == 700 and paid[0]["tokens_in"] == 750
    assert paid[0]["payload"]["structured"] == "schema"


def test_analyst_event_payload_shows_why_the_schema_was_dropped():
    from tests.test_analyst import Memory, TODAY, budget, lead
    from cafe_agents.business_data import DemoData
    from cafe_agents.analyst import Analyst
    client = FakeClient(bad_request(), reply('{"reasons": ["Busy."], "risks": []}'))
    rec = Memory()
    Analyst(client, rec, budget(), DemoData(), today=TODAY).run([lead()], ["L1"])
    paid = [f for t, _, f in rec.events if t == "thought" and f.get("model")]
    assert paid[0]["payload"]["structured"] == "prompt"
    assert paid[0]["payload"]["structured_fallback_reason"] == "output_config.format is not supported"


def test_cache_report_shows_the_read_share_per_mission():
    conn = FakeConn([("m-a", 3, 1000, 600, 200), ("m-b", 1, 500, 0, 0)])
    rows = cache_report.mission_cache(conn)
    assert "cache_read_tokens" in conn.calls[0][0] and "GROUP BY mission_id" in conn.calls[0][0]
    assert rows[0].read_share == pytest.approx(0.6) and rows[1].read_share == 0.0
    text = cache_report.format_report(rows)
    assert "60.0%" in text and "all missions" in text and "40.0%" in text
    assert cache_report.format_report([]) == "No model calls recorded yet."
