"""The pricer: proposes drink prices for the top lead, in plain code with no model (build step 7, D-036).

For each of the business's drinks:
  1. Start from today's price (MCP price_history), which cites the past events where it was charged.
  2. Competitor range: the 25th to 75th percentile of the regular-size prices the menu agent saved for that drink,
     taking one price per cafe (its median; a cafe is a website, not a typed name). Only used with at least 3 items
     from at least 2 different cafes; those items are cited by finding id.
  3. Inside the range: keep today's price. Outside it: move to the nearest edge. Round to $0.25.
  4. Never below the price floor (MCP drink_costs: the lowest price that meets the target margin), rounded up to
     $0.25. If that is above the competitor range, flag it "above market".
A price with no citation is refused (PricedItem cannot be built without one). The plan holds no cost figure,
only whether the price is above the floor. Nothing here changes a price: the plan is a proposal (approvals: step 9).
"""
from __future__ import annotations

import asyncio
import math
import statistics
from typing import Literal, Protocol

from mcp import Client
from pydantic import BaseModel, Field, model_validator

from cafe_agents.business_data import BusinessData, PriceFloor, PriceHistory
from cafe_agents.mcp_calls import ask_tool
from cafe_agents.mcp_security import AuditSink
from cafe_agents.mcp_server import build_server
from cafe_agents.menu import DRINKS, MenuItem
from cafe_agents.scout import _norm_text

WHO = "Pricer"
MIN_ITEMS, MIN_CAFES = 3, 2
REGULAR_OZ = (10, 16)
LARGE_WORDS = ("large", "lg", "venti", "xl", "big", "20 oz", "20oz", "24 oz", "24oz")


class Citations(BaseModel):
    past_event_ids: list[str] = Field(default_factory=list)
    menu_item_ids: list[str] = Field(default_factory=list)


class PricedItem(BaseModel):
    drink: str
    size: Literal["regular"] = "regular"
    current_price: float
    proposed_price: float
    change: float
    basis: Literal["past events", "competitor range", "both"]
    competitor_low: float | None = None
    competitor_high: float | None = None
    competitor_items: int = 0
    competitor_cafes: int = 0
    above_cost_floor: bool
    flags: list[str] = Field(default_factory=list)
    reason: str
    citations: Citations

    @model_validator(mode="after")
    def must_cite(self) -> "PricedItem":
        if not (self.citations.past_event_ids or self.citations.menu_item_ids):
            raise ValueError(f"{self.drink}: every price must cite past events or a competitor menu item")
        return self


class PricePlan(BaseModel):
    lead_id: str
    lead_name: str
    city: str
    items: list[PricedItem]
    skipped: list[str] = Field(default_factory=list, description="drinks with no evidence at all, not priced")


class Recorder(Protocol):
    def log(self, type: str, summary: str, **fields) -> None: ...


class Unlogged:
    def log(self, type: str, summary: str, **fields) -> None:
        pass


async def gather_prices(source: BusinessData, rec: Recorder,
                        audit: AuditSink | None = None) -> dict[str, tuple[PriceHistory, PriceFloor]]:
    facts = {}
    async with Client(build_server(source, role="pricer", audit=audit)) as client:
        for drink in DRINKS:
            history = await ask_tool(client, rec, "price_history", {"drink": drink}, WHO)
            floor = await ask_tool(client, rec, "drink_costs", {"drink": drink}, WHO)
            if history is None or floor is None:
                raise ValueError(f"{drink}: the business data server gave no price or floor")
            facts[drink] = (PriceHistory.model_validate(history), PriceFloor.model_validate(floor))
    return facts


def is_regular(item: MenuItem) -> bool:
    """10-16 oz, or no size given; never a size called large in the label or in the menu's own name."""
    words = f" {_norm_text(item.size_label or '')} {_norm_text(item.menu_name)} "
    if any(f" {_norm_text(w)} " in words for w in LARGE_WORDS):
        return False
    return item.size_oz is None or REGULAR_OZ[0] <= item.size_oz <= REGULAR_OZ[1]


def quarter(x: float) -> float:
    return math.floor(x * 4 + 0.5) / 4   # half up, so the same input always gives the same price


def quarter_up(x: float) -> float:
    return math.ceil(round(x * 4, 6)) / 4


def price_drink(drink: str, history: PriceHistory, price_floor: PriceFloor,
                menu: list[tuple[str, MenuItem]]) -> PricedItem | None:
    floor = price_floor.price_floor
    current = history.current_price
    comps = [(i, m) for i, m in menu if m.drink == drink and is_regular(m)]
    # A cafe is a website (host), not the name the model typed. Each cafe counts once: its median price, so one
    # cafe with many items cannot pull the range its way.
    by_cafe: dict[str, list[float]] = {}
    for _, m in comps:
        by_cafe.setdefault(m.host, []).append(m.price_usd)
    cafes = set(by_cafe)
    low = high = None
    if len(comps) >= MIN_ITEMS and len(cafes) >= MIN_CAFES:
        per_cafe = [statistics.median(prices) for prices in by_cafe.values()]
        q1, _, q3 = statistics.quantiles(per_cafe, n=4, method="inclusive")
        low, high = quarter(q1), quarter(q3)
    if not history.charged_at and low is None:
        return None

    flags: list[str] = []
    if low is None:
        proposed = current
        why = (f"Kept at ${current:.2f}: too few competitor prices ({len(comps)} items, {len(cafes)} cafes; "
               f"need {MIN_ITEMS} from {MIN_CAFES}).")
    elif current < low:
        proposed, why = low, f"Raised to ${low:.2f}, the low end of the competitor range ${low:.2f}-${high:.2f}."
    elif current > high:
        proposed, why = high, f"Lowered to ${high:.2f}, the high end of the competitor range ${low:.2f}-${high:.2f}."
    else:
        proposed, why = current, f"Kept at ${current:.2f}: inside the competitor range ${low:.2f}-${high:.2f}."
    if quarter(proposed) != proposed:   # round first, so the floor check below sees the final price
        proposed = quarter(proposed)
        why += f" Rounded to ${proposed:.2f}."
    if proposed < floor:
        proposed = quarter_up(floor)
        flags.append("raised to meet the target margin")
        why = f"Raised to ${proposed:.2f} to meet the target margin." + (
            " This is above the competitor range." if high is not None and proposed > high else "")
        if high is not None and proposed > high:
            flags.append("above market")

    basis = "both" if (low is not None and history.charged_at) else "competitor range" if low is not None \
        else "past events"
    return PricedItem(
        drink=drink, current_price=current, proposed_price=proposed, change=round(proposed - current, 2),
        basis=basis, competitor_low=low, competitor_high=high, competitor_items=len(comps),
        competitor_cafes=len(cafes), above_cost_floor=proposed >= floor, flags=flags, reason=why,
        citations=Citations(past_event_ids=list(history.charged_at),
                            menu_item_ids=[i for i, _ in comps] if low is not None else []))


def plan_from(lead_id: str, lead_name: str, city: str, facts: dict[str, tuple[PriceHistory, PriceFloor]],
              menu: list[tuple[str, MenuItem]]) -> PricePlan:
    items, skipped = [], []
    for drink in DRINKS:
        priced = price_drink(drink, *facts[drink], menu)
        if priced is None:
            skipped.append(drink)
        else:
            items.append(priced)
    return PricePlan(lead_id=lead_id, lead_name=lead_name, city=city, items=items, skipped=skipped)


def make_plan(lead_id: str, lead_name: str, city: str, source: BusinessData,
              menu: list[tuple[str, MenuItem]], rec: Recorder | None = None,
              audit: AuditSink | None = None) -> PricePlan:
    facts = asyncio.run(gather_prices(source, rec or Unlogged(), audit))
    return plan_from(lead_id, lead_name, city, facts, menu)
