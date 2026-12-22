"""Prices and the spend guard. Every model call an agent makes is priced and checked here.

Limits, all in dollars:
- per task (TASK_LIMIT_USD, default 0.50): one scout run on its own (run_scout CLI tests) can never cost more;
- per mission (MISSION_LIMIT_USD, default 1.00): shared by all agents of a mission (MissionBudget, step 6);
- overall (SPEND_LIMIT_USD, default 10): the sum of every model call recorded in `events` since SPEND_SINCE.
Before each call the guard adds an estimated worst case for that call (the whole context re-sent as cache
writes plus 30K tokens of growth, max_tokens written, every search used) to what is already spent, and refuses
if that would cross a limit. It is an estimate: a single page fetch larger than expected could exceed it. The Anthropic Console limit is the hard stop behind it.
"""
from __future__ import annotations

import json
import os
import threading
import time
from dataclasses import dataclass, replace

import anthropic
from pydantic import BaseModel, ValidationError

from cafe_agents import tracing

# Dollars per million tokens (input, output). Haiku 5.5 costs 5x for prompts above 100K input tokens.
# Every model an agent may use must be listed here, or its spend would be counted at the wrong price.
PRICES = {"claude-haiku-5-5": (0.10, 0.50),
          "claude-sonnet-5-5": (2.00, 10.00),
          "claude-opus-5-5": (4.00, 20.00)}
LONG_PROMPT = 100_000
CACHE_WRITE_X, CACHE_READ_X = 1.25, 0.10   # cache write / read, as a multiple of the input price
CACHE_READ_X_BY_MODEL = {"claude-sonnet-5-5": 0.05, "claude-opus-5-5": 0.05}
EPHEMERAL = {"type": "ephemeral"}
SEARCH_USD = 0.01                           # $10 per 1,000 web searches; page fetches cost only tokens


class BudgetExceeded(Exception):
    pass


def usage_value(obj, name, default=0):
    value = obj.get(name, default) if isinstance(obj, dict) else getattr(obj, name, default)
    return default if value is None else value


def total_input(usage) -> int:
    """The whole prompt: uncached + written to cache + read from cache. The 100K price step uses this."""
    return (usage_value(usage, "input_tokens") + usage_value(usage, "cache_creation_input_tokens")
            + usage_value(usage, "cache_read_input_tokens"))


def usage_fields(usage) -> dict:
    return {"tokens_in": total_input(usage), "tokens_out": usage_value(usage, "output_tokens"),
            "cache_read_tokens": usage_value(usage, "cache_read_input_tokens"),
            "cache_write_tokens": usage_value(usage, "cache_creation_input_tokens")}


def cache_read_x(model: str) -> float:
    return CACHE_READ_X_BY_MODEL.get(model, CACHE_READ_X)


def cached_system(text: str) -> list[dict]:
    return [{"type": "text", "text": text, "cache_control": EPHEMERAL}]


def _prices(model: str) -> tuple[float, float]:
    # An unknown model is priced at the dearest known price: over-counting is safe, a crash here is not.
    return PRICES.get(model, max(PRICES.values()))


def cost_of(model: str, usage) -> float:
    """Dollars for one response, from its `usage` block."""
    price_in, price_out = _prices(model)
    tokens_in = usage_value(usage, "input_tokens")
    if total_input(usage) > LONG_PROMPT:
        price_in, price_out = price_in * 5, price_out * 5
    dollars = (tokens_in * price_in
               + usage_value(usage, "cache_creation_input_tokens") * price_in * CACHE_WRITE_X
               + usage_value(usage, "cache_read_input_tokens") * price_in * cache_read_x(model)
               + usage_value(usage, "output_tokens") * price_out) / 1_000_000
    searches = usage_value(usage_value(usage, "server_tool_use", {}), "web_search_requests")
    return dollars + searches * SEARCH_USD


def worst_case(model: str, input_estimate: int, max_tokens: int, max_searches: int) -> float:
    """Most one call could cost: the whole prompt written to cache, max_tokens written, every search used."""
    price_in, price_out = _prices(model)
    if input_estimate > LONG_PROMPT:
        price_in, price_out = price_in * 5, price_out * 5
    return ((input_estimate * price_in * CACHE_WRITE_X + max_tokens * price_out) / 1_000_000
            + max_searches * SEARCH_USD)


@dataclass
class Budget:
    task_limit: float
    total_limit: float
    spent_before_task: float      # read once from the events table when the task starts
    spent_in_task: float = 0.0

    @classmethod
    def from_env(cls, spent_before_task: float) -> "Budget":
        return cls(task_limit=float(os.environ.get("TASK_LIMIT_USD", "0.50")),
                   total_limit=float(os.environ.get("SPEND_LIMIT_USD", "10")),
                   spent_before_task=spent_before_task)

    def check(self, next_call_worst_case: float) -> None:
        if self.spent_in_task + next_call_worst_case > self.task_limit:
            raise BudgetExceeded(f"task limit ${self.task_limit:.2f} would be crossed "
                                 f"(spent ${self.spent_in_task:.4f}, next call up to ${next_call_worst_case:.4f})")
        total = self.spent_before_task + self.spent_in_task + next_call_worst_case
        if total > self.total_limit:
            raise BudgetExceeded(f"overall limit ${self.total_limit:.2f} would be crossed (up to ${total:.4f})")

    def add(self, dollars: float) -> None:
        self.spent_in_task += dollars

    def release(self) -> None:   # nothing is held ahead of a call here; same method as AgentBudget
        pass


# ---- one budget per mission, shared by agents that run at the same time (build step 6) ----------------

class MissionBudget:
    """The money for one mission, shared by its agents, safe when scouts run in parallel threads.

    Each agent gets a share (`for_agent`) with its own limit. Before a call the agent RESERVES the call's worst
    case under a lock; after the call it pays the real cost and the reservation is released. So three scouts
    cannot all see the same "money left" and overspend together. Overall spend is read once when the mission
    starts: the worker runs one mission at a time, so nothing else spends meanwhile (a run_scout CLI run started
    during a mission would not be seen; the Console limit is the backstop).
    """

    def __init__(self, mission_limit: float, total_limit: float, spent_before: float):
        self.mission_limit, self.total_limit, self.spent_before = mission_limit, total_limit, spent_before
        self.spent, self.reserved = 0.0, 0.0
        self._lock = threading.Lock()

    @classmethod
    def from_env(cls, spent_before: float) -> "MissionBudget":
        return cls(mission_limit=float(os.environ.get("MISSION_LIMIT_USD", "1.00")),
                   total_limit=float(os.environ.get("SPEND_LIMIT_USD", "10")), spent_before=spent_before)

    def for_agent(self, limit: float | None = None) -> "AgentBudget":
        return AgentBudget(self, self.mission_limit if limit is None else limit)


class AgentBudget:
    """One agent's share of a MissionBudget. Same check()/add()/spent_in_task as Budget, so agents don't change."""

    def __init__(self, mission: MissionBudget, limit: float):
        self.mission, self.task_limit = mission, limit
        self.spent_in_task, self.pending = 0.0, 0.0

    def check(self, next_call_worst_case: float) -> None:
        m = self.mission
        with m._lock:
            m.reserved -= self.pending   # a call that failed before add() leaves its reservation: drop it now
            self.pending = 0.0
            if self.spent_in_task + next_call_worst_case > self.task_limit:
                raise BudgetExceeded(f"agent limit ${self.task_limit:.2f} would be crossed "
                                     f"(spent ${self.spent_in_task:.4f}, next call up to ${next_call_worst_case:.4f})")
            if m.spent + m.reserved + next_call_worst_case > m.mission_limit:
                raise BudgetExceeded(f"mission limit ${m.mission_limit:.2f} would be crossed (spent "
                                     f"${m.spent:.4f}, ${m.reserved:.4f} held by agents running now)")
            total = m.spent_before + m.spent + m.reserved + next_call_worst_case
            if total > m.total_limit:
                raise BudgetExceeded(f"overall limit ${m.total_limit:.2f} would be crossed (up to ${total:.4f})")
            m.reserved += next_call_worst_case
            self.pending = next_call_worst_case

    def add(self, dollars: float) -> None:
        m = self.mission
        with m._lock:
            m.reserved -= self.pending
            self.pending = 0.0
            m.spent += dollars
            self.spent_in_task += dollars

    def release(self) -> None:
        """The agent is finished: give back any hold left by a call that failed before add()."""
        with self.mission._lock:
            self.mission.reserved -= self.pending
            self.pending = 0.0


class NoStructuredReply(Exception):
    def __init__(self, cause: str):
        super().__init__(cause)
        self.cause = cause


def json_format(model: type[BaseModel]) -> dict:
    return {"type": "json_schema", "schema": anthropic.transform_schema(model)}


def sdk_has_structured_outputs() -> bool:
    return hasattr(anthropic, "transform_schema")


def supports_structured_outputs(model: str) -> bool:
    return model in PRICES and sdk_has_structured_outputs()


def schema_instruction(schema: type[BaseModel]) -> str:
    return ("Reply with one JSON object only, no other text, matching this JSON schema: "
            + json.dumps(schema.model_json_schema(), separators=(",", ":")))


def structured_request(schema: type[BaseModel], system: str, output_config: dict | None = None,
                       enforced: bool = True) -> dict:
    if enforced:
        return {"system": cached_system(system),
                "output_config": {**(output_config or {}), "format": json_format(schema)}}
    request = {"system": cached_system(f"{system}\n\n{schema_instruction(schema)}")}
    return request | ({"output_config": output_config} if output_config else {})


SCHEMA_REJECTION_MARKERS = ("output_config", "output_format", "json_schema", "schema")
FALLBACK_REASON_CHARS = 200


def schema_rejection_reason(exc: anthropic.BadRequestError) -> str | None:
    message = str(getattr(exc, "message", "") or exc)
    text = f"{message} {getattr(exc, 'body', '') or ''}".lower()
    if any(marker in text for marker in SCHEMA_REJECTION_MARKERS):
        return message[:FALLBACK_REASON_CHARS]
    return None


def create_structured(client, model: str, schema: type[BaseModel], system: str, output_config: dict | None = None,
                      waits=(2, 5), **request) -> "Timed":
    fallback_reason = None
    if supports_structured_outputs(model):
        try:
            timed = create_timed(client, waits, model=model,
                                 **structured_request(schema, system, output_config), **request)
            return replace(timed, structured="schema")
        except anthropic.BadRequestError as exc:
            fallback_reason = schema_rejection_reason(exc)
            if fallback_reason is None:
                raise
    timed = create_timed(client, waits, model=model,
                         **structured_request(schema, system, output_config, enforced=False), **request)
    return replace(timed, structured="prompt", structured_fallback_reason=fallback_reason)


def reply_text(response) -> str:
    return "".join(getattr(b, "text", "") for b in response.content if getattr(b, "type", "") == "text")


def json_part(text: str) -> str:
    stripped = text.strip()
    if stripped.startswith("```"):
        stripped = stripped.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    return stripped


def structured_reply(response, model: type[BaseModel]):
    if response.stop_reason in ("max_tokens", "refusal"):
        raise NoStructuredReply(response.stop_reason)
    if response.stop_reason != "end_turn":
        raise NoStructuredReply(f"stop_reason {response.stop_reason}")
    try:
        return model.model_validate_json(json_part(reply_text(response)))
    except ValidationError as exc:
        raise NoStructuredReply("reply did not match the schema") from exc


def cause_of(exc: Exception) -> str:
    if isinstance(exc, NoStructuredReply):
        return exc.cause
    if isinstance(exc, BudgetExceeded):
        return "spend guard said no"
    if isinstance(exc, anthropic.APIError):
        return f"API error ({type(exc).__name__})"
    return type(exc).__name__


@dataclass(frozen=True)
class Timed:
    response: object
    duration_ms: int
    retries: int
    structured: str | None = None
    structured_fallback_reason: str | None = None

    def latency(self, **extra) -> dict:
        found = {"structured": self.structured} if self.structured else {}
        if self.structured_fallback_reason:
            found["structured_fallback_reason"] = self.structured_fallback_reason
        return {"duration_ms": self.duration_ms, "retries": self.retries, **found, **extra}


def create_timed(client, waits=(2, 5), **request) -> Timed:
    model = request.get("model", "unknown")
    with tracing.model_call(model) as span:
        timed = _create_timed(client, waits, **request)
        usage = getattr(timed.response, "usage", None)
        tokens_in = total_input(usage) if usage is not None else 0
        tokens_out = usage_value(usage, "output_tokens") if usage is not None else 0
        cost = cost_of(model, usage) if usage is not None else 0.0
        tracing.record_model_usage(span, model, tokens_in, tokens_out, cost, timed.duration_ms, timed.retries,
                                   getattr(timed.response, "stop_reason", None))
        return timed


def _create_timed(client, waits=(2, 5), **request) -> Timed:
    for retries, wait in enumerate((*waits, None)):
        started = time.perf_counter()
        try:
            response = client.messages.create(**request)
        except anthropic.RateLimitError:
            if wait is None:
                raise
            time.sleep(wait)
            continue
        return Timed(response, elapsed_ms(started), retries)


def elapsed_ms(started: float) -> int:
    return round((time.perf_counter() - started) * 1000)


def create_with_retry(client, waits=(2, 5), **request):
    """client.messages.create, retried only on HTTP 429 (rate limited: not billed). Other errors are not retried,
    because a failed call may still have been billed without being recorded."""
    return create_timed(client, waits, **request).response
