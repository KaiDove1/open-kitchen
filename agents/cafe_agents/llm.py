"""Prices and the spend guard. Every model call an agent makes is priced and checked here.

Two limits, both in dollars:
- per task (TASK_LIMIT_USD, default 0.50): one scout run can never cost more than this;
- overall (SPEND_LIMIT_USD, default 10): the sum of every model call recorded in `events` since SPEND_SINCE.
Before each call the guard adds an estimated worst case for that call (the whole context re-sent as cache
writes plus 30K tokens of growth, max_tokens written, every search used) to what is already spent, and refuses
if that would cross a limit. It is an estimate: a single page fetch larger than expected could exceed it. The Anthropic Console limit is the hard stop behind it.
"""
from __future__ import annotations

import os
from dataclasses import dataclass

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
