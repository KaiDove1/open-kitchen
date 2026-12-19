from types import SimpleNamespace

import pytest
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

from cafe_agents import llm, tracing
from tests.test_checker import mission as demo_mission


@pytest.fixture
def spans():
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    tracing.use_provider(provider)
    yield exporter
    tracing.use_provider(None)


class OneReply:
    def __init__(self, usage):
        self.messages = SimpleNamespace(create=lambda **request: SimpleNamespace(
            stop_reason="end_turn", content=[], usage=usage))


def test_a_model_call_span_carries_agent_mission_model_tokens_cost_and_duration(spans):
    usage = {"input_tokens": 1000, "output_tokens": 200}
    with tracing.mission("mission-7"), tracing.agent_step("analyst", "analyst"):
        timed = llm.create_timed(OneReply(usage), model="claude-haiku-5-5", max_tokens=100, messages=[])
    call = next(s for s in spans.get_finished_spans() if s.name == "chat claude-haiku-5-5")
    a = call.attributes
    assert a["cafe.agent"] == "analyst" and a["cafe.mission.id"] == "mission-7"
    assert a["gen_ai.request.model"] == "claude-haiku-5-5" and a["gen_ai.system"] == "anthropic"
    assert a["gen_ai.usage.input_tokens"] == 1000 and a["gen_ai.usage.output_tokens"] == 200
    assert a["cafe.cost_usd"] == pytest.approx(llm.cost_of("claude-haiku-5-5", usage))
    assert a["cafe.duration_ms"] == timed.duration_ms and a["cafe.retries"] == 0
    assert a["gen_ai.response.finish_reasons"] == ("end_turn",)
    assert call.end_time >= call.start_time


def test_the_step_span_sums_its_model_calls_and_nests_under_the_mission(spans):
    usage = {"input_tokens": 500, "output_tokens": 50}
    with tracing.mission("mission-8"), tracing.agent_step("drafter", "drafter"):
        for _ in range(2):
            llm.create_timed(OneReply(usage), model="claude-haiku-5-5", max_tokens=100, messages=[])
    finished = {s.name: s for s in spans.get_finished_spans()}
    step, root = finished["agent.step drafter.drafter"], finished["mission"]
    assert step.parent.span_id == root.context.span_id
    assert step.attributes["cafe.model_calls"] == 2 and step.attributes["cafe.tokens_in"] == 1000
    assert step.attributes["cafe.tokens_out"] == 100 and step.attributes["cafe.models"] == "claude-haiku-5-5"
    assert step.attributes["cafe.cost_usd"] == pytest.approx(2 * llm.cost_of("claude-haiku-5-5", usage), abs=1e-6)
    assert step.attributes["cafe.duration_ms"] >= 0 and root.attributes["cafe.mission.id"] == "mission-8"


def test_a_failed_call_is_an_error_span(spans):
    class Broken:
        messages = SimpleNamespace(create=lambda **request: (_ for _ in ()).throw(ValueError("boom")))
    with pytest.raises(ValueError):
        llm.create_timed(Broken(), model="claude-opus-5-5", max_tokens=10, messages=[])
    (call,) = spans.get_finished_spans()
    assert call.status.status_code.name == "ERROR" and call.events[0].name == "exception"


def test_a_whole_demo_mission_gives_one_span_per_agent_step_and_per_model_call(spans):
    with tracing.mission("demo-mission"):
        demo_mission()
    finished = spans.get_finished_spans()
    steps = [s for s in finished if s.name.startswith("agent.step ")]
    calls = [s for s in finished if s.name.startswith("chat ")]
    agents = {s.attributes["cafe.agent"] for s in steps}
    assert {"manager", "scout", "analyst", "menu", "pricer", "forecaster", "drafter", "checker"} <= agents
    assert len([s for s in steps if s.attributes["cafe.agent"] == "scout"]) == 3
    assert calls and all(c.attributes["cafe.mission.id"] == "demo-mission" for c in calls + steps)
    by_id = {s.context.span_id: s for s in finished}
    for call in calls:
        parent = by_id[call.parent.span_id]
        assert parent.name.startswith("agent.step ") and parent.attributes["cafe.agent"] == call.attributes["cafe.agent"]
    assert sum(s.attributes["cafe.model_calls"] for s in steps) == len(calls)


def test_tracing_is_off_without_an_endpoint(monkeypatch):
    monkeypatch.delenv("OTEL_EXPORTER_OTLP_ENDPOINT", raising=False)
    monkeypatch.delenv("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", raising=False)
    monkeypatch.delenv("CAFE_TRACE_CONSOLE", raising=False)
    assert tracing.build_provider_from_env() is None
    tracing.use_provider(None)
    with tracing.mission("m"), tracing.agent_step("scout", "scout") as span:
        assert not span.is_recording()


def test_an_endpoint_or_the_console_flag_turns_it_on(monkeypatch):
    monkeypatch.delenv("CAFE_TRACE_CONSOLE", raising=False)
    monkeypatch.setenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://localhost:4318")
    provider = tracing.build_provider_from_env()
    assert provider is not None and provider.resource.attributes["service.name"] == "open-kitchen-agents"
    provider.shutdown()
    monkeypatch.delenv("OTEL_EXPORTER_OTLP_ENDPOINT")
    monkeypatch.setenv("CAFE_TRACE_CONSOLE", "true")
    provider = tracing.build_provider_from_env()
    assert provider is not None
    provider.shutdown()
