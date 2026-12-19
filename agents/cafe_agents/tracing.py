from __future__ import annotations

import os
import time
from contextlib import contextmanager
from contextvars import ContextVar

from opentelemetry import trace

TRACER_NAME = "open_kitchen.agents"
SERVICE_NAME = "open-kitchen-agents"

current_mission: ContextVar[str | None] = ContextVar("current_mission", default=None)
current_agent: ContextVar[str | None] = ContextVar("current_agent", default=None)
current_step_totals: ContextVar[dict | None] = ContextVar("current_step_totals", default=None)

_provider = None
_configured = False


def console_debug() -> bool:
    return os.environ.get("CAFE_TRACE_CONSOLE", "").lower() in ("1", "true", "yes")


def build_provider_from_env():
    from opentelemetry.sdk.resources import Resource
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import BatchSpanProcessor, ConsoleSpanExporter, SimpleSpanProcessor

    endpoint = os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT") or os.environ.get("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT")
    if not endpoint and not console_debug():
        return None
    resource = Resource.create({"service.name": os.environ.get("OTEL_SERVICE_NAME", SERVICE_NAME)})
    provider = TracerProvider(resource=resource)
    if endpoint:
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
        provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
    if console_debug():
        provider.add_span_processor(SimpleSpanProcessor(ConsoleSpanExporter()))
    return provider


def use_provider(provider) -> None:
    global _provider, _configured
    _provider, _configured = provider, True


def enabled() -> bool:
    tracer()
    return _provider is not None


def tracer():
    global _provider, _configured
    if not _configured:
        _provider, _configured = build_provider_from_env(), True
    return (_provider or trace.NoOpTracerProvider()).get_tracer(TRACER_NAME)


def base_attributes() -> dict:
    attributes = {}
    if current_mission.get():
        attributes["cafe.mission.id"] = current_mission.get()
    if current_agent.get():
        attributes["cafe.agent"] = current_agent.get()
    return attributes


@contextmanager
def mission(mission_id: str):
    token = current_mission.set(mission_id)
    try:
        with tracer().start_as_current_span("mission", attributes={"cafe.mission.id": mission_id}) as span:
            yield span
    finally:
        current_mission.reset(token)


@contextmanager
def agent_step(agent: str, step: str):
    agent_token = current_agent.set(agent)
    totals = {"model_calls": 0, "tokens_in": 0, "tokens_out": 0, "cost_usd": 0.0, "models": []}
    totals_token = current_step_totals.set(totals)
    started = time.perf_counter()
    try:
        with tracer().start_as_current_span(f"agent.step {agent}.{step}",
                                            attributes={**base_attributes(), "cafe.step": step}) as span:
            try:
                yield span
            finally:
                span.set_attributes({"cafe.model_calls": totals["model_calls"],
                                     "cafe.tokens_in": totals["tokens_in"],
                                     "cafe.tokens_out": totals["tokens_out"],
                                     "cafe.cost_usd": round(totals["cost_usd"], 6),
                                     "cafe.models": ",".join(totals["models"]),
                                     "cafe.duration_ms": round((time.perf_counter() - started) * 1000)})
    finally:
        current_step_totals.reset(totals_token)
        current_agent.reset(agent_token)


def traced_node(agent: str, step: str, node):
    def run(state):
        with agent_step(agent, step):
            return node(state)
    run.__name__ = getattr(node, "__name__", step)
    return run


@contextmanager
def model_call(model: str):
    attributes = {**base_attributes(), "gen_ai.system": "anthropic", "gen_ai.operation.name": "chat",
                  "gen_ai.request.model": model}
    with tracer().start_as_current_span(f"chat {model}", kind=trace.SpanKind.CLIENT, attributes=attributes) as span:
        yield span


def record_model_usage(span, model: str, tokens_in: int, tokens_out: int, cost_usd: float, duration_ms: int,
                       retries: int, stop_reason: str | None) -> None:
    span.set_attributes({"gen_ai.usage.input_tokens": tokens_in, "gen_ai.usage.output_tokens": tokens_out,
                         "gen_ai.usage.cost": round(cost_usd, 6), "cafe.cost_usd": round(cost_usd, 6),
                         "cafe.duration_ms": duration_ms, "cafe.retries": retries})
    if stop_reason:
        span.set_attribute("gen_ai.response.finish_reasons", [stop_reason])
    totals = current_step_totals.get()
    if totals is not None:
        totals["model_calls"] += 1
        totals["tokens_in"] += tokens_in
        totals["tokens_out"] += tokens_out
        totals["cost_usd"] += cost_usd
        if model not in totals["models"]:
            totals["models"].append(model)


def record_event(agent: str, type: str, model: str | None, tokens_in: int, tokens_out: int, cost_usd: float) -> None:
    span = trace.get_current_span()
    if not span.is_recording():
        return
    attributes = {"cafe.agent": agent, "cafe.event.type": type}
    if model:
        attributes |= {"gen_ai.request.model": model, "gen_ai.usage.input_tokens": tokens_in,
                       "gen_ai.usage.output_tokens": tokens_out, "cafe.cost_usd": cost_usd}
    span.add_event(f"event {type}", attributes=attributes)
