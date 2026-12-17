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

import os
import threading
import time
from dataclasses import dataclass

import anthropic

# Dollars per million tokens (input, output). Haiku 5.5 costs 5x for prompts above 100K input tokens.
# Every model an agent may use must be listed here, or its spend would be counted at the wrong price.
PRICES = {"claude-haiku-5-5": (0.10, 0.50),
          "claude-sonnet-5-5": (2.00, 10.00),
          "claude-opus-5-5": (4.00, 20.00)}
LONG_PROMPT = 100_000
CACHE_WRITE_X, CACHE_READ_X = 1.25, 0.10   # cache write / read, as a multiple of the input price
SEARCH_USD = 0.01                           # $10 per 1,000 web searches; page fetches cost only tokens


class BudgetExceeded(Exception):
    pass


def _get(obj, name, default=0):
    value = obj.get(name, default) if isinstance(obj, dict) else getattr(obj, name, default)
    return default if value is None else value


def total_input(usage) -> int:
    """The whole prompt: uncached + written to cache + read from cache. The 100K price step uses this."""
    return (_get(usage, "input_tokens") + _get(usage, "cache_creation_input_tokens")
            + _get(usage, "cache_read_input_tokens"))


def _prices(model: str) -> tuple[float, float]:
    # An unknown model is priced at the dearest known price: over-counting is safe, a crash here is not.
    return PRICES.get(model, max(PRICES.values()))


def cost_of(model: str, usage) -> float:
    """Dollars for one response, from its `usage` block."""
    price_in, price_out = _prices(model)
    tokens_in = _get(usage, "input_tokens")
    if total_input(usage) > LONG_PROMPT:
        price_in, price_out = price_in * 5, price_out * 5
    dollars = (tokens_in * price_in
               + _get(usage, "cache_creation_input_tokens") * price_in * CACHE_WRITE_X
               + _get(usage, "cache_read_input_tokens") * price_in * CACHE_READ_X
               + _get(usage, "output_tokens") * price_out) / 1_000_000
    searches = _get(_get(usage, "server_tool_use", {}), "web_search_requests")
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


def create_with_retry(client, waits=(2, 5), **request):
    """client.messages.create, retried only on HTTP 429 (rate limited: not billed). Other errors are not retried,
    because a failed call may still have been billed without being recorded."""
    for wait in (*waits, None):
        try:
            return client.messages.create(**request)
        except anthropic.RateLimitError:
            if wait is None:
                raise
            time.sleep(wait)
