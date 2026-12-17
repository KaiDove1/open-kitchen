"""The forecaster: cups per drink, peak hour, staff and prep for the top lead, in plain code (build step 8, D-037).

How it works:
1. Past events: the analyst already picked up to 3 past events most like this lead (EventScore.similar_past_events).
   The forecaster asks the business data MCP server for each one's sales (sales_for_event), as real MCP calls.
2. Forecast per drink = the median cups across those events. No scaling by attendance: cups are limited by how
   fast the staff can make drinks, and the demo cups do not depend on attendance at all.
3. Baseline beside it: "same event last time" only when a past event has the same city and the same cleaned name
   (the manager's name cleaner). Otherwise a clearly labelled "nearest past event" (the analyst's top match).
4. Staff and prep from fixed rules, each marked as a demo assumption to confirm with Kai.
Cups are private sales volume: the forecast is a finding for the business, never written into a draft.
"""
from __future__ import annotations

import asyncio
import math
import statistics
from typing import Protocol

from mcp import Client
from pydantic import BaseModel, Field

from cafe_agents.analyst import _ask, same_city
from cafe_agents.business_data import BusinessData
from cafe_agents.manager import clean_name
from cafe_agents.mcp_server import build_server
from cafe_agents.scout import EventLead

WHO = "Forecaster"
CUPS_PER_STAFF_HOUR, MIN_STAFF, PREP_BUFFER = 30, 2, 0.15
ASSUMPTIONS = [f"one person makes about {CUPS_PER_STAFF_HOUR} drinks an hour (demo assumption)",
               f"at least {MIN_STAFF} staff (demo assumption)",
               f"prep {int(PREP_BUFFER * 100)}% more than the forecast (demo assumption)",
               "no scaling by attendance"]


class Baseline(BaseModel):
    kind: str                       # 'same event last time' | 'nearest past event'
    event_id: str
    event_name: str
    date: str
    cups_by_drink: dict[str, int]


class Forecast(BaseModel):
    lead_id: str
    lead_name: str
    based_on: list[str] = Field(description="past event ids the forecast is the median of")
    cups_by_drink: dict[str, int]
    total_cups: int
    peak_hour_cups: int
    staff_needed: int
    prep_list: list[str]
    baseline_same_event_last_time: Baseline | None
    baseline_nearest_past_event: Baseline | None
    notes: list[str]
    assumptions: list[str] = Field(default_factory=lambda: list(ASSUMPTIONS))


class Recorder(Protocol):
    def log(self, type: str, summary: str, **fields) -> None: ...


async def gather_sales(source: BusinessData, lead: EventLead, similar_ids: list[str], rec: Recorder,
                       month: int) -> tuple[dict[str, dict], dict | None]:
    """Sales for each similar event, plus a same-name past event in the same city if there is one."""
    sales: dict[str, dict] = {}
    async with Client(build_server(source)) as client:
        for event_id in similar_ids:
            result = await _ask(client, rec, "sales_for_event", {"event_id": event_id}, WHO)
            if result:
                sales[event_id] = result
        same = None
        candidates = await _ask(client, rec, "similar_past_events",
                                {"event_type": lead.event_type, "city": lead.city, "month": month, "limit": 20}, WHO)
        key = clean_name(lead.name)   # a name that cleans to nothing ("The 2027 Annual") never matches
        matches = [c["event"] for c in (candidates or {}).get("result", [])
                   if key and same_city(c["event"]["city"], lead.city) and clean_name(c["event"]["name"]) == key]
        if matches:
            latest = max(matches, key=lambda e: e["date"])
            same = await _ask(client, rec, "sales_for_event", {"event_id": latest["id"]}, WHO)
    return sales, same


def _cups(sale: dict) -> dict[str, int]:
    return {d["drink"]: d["cups"] for d in sale["by_drink"]}


def _baseline(kind: str, sale: dict) -> Baseline:
    e = sale["event"]
    return Baseline(kind=kind, event_id=e["id"], event_name=e["name"], date=str(e["date"]), cups_by_drink=_cups(sale))


def make_forecast(lead: EventLead, lead_id: str, sales: dict[str, dict], same: dict | None) -> Forecast:
    notes: list[str] = []
    based_on = list(sales)
    drinks = sorted({d for s in sales.values() for d in _cups(s)})
    cups = {d: int(statistics.median(_cups(s).get(d, 0) for s in sales.values()) + 0.5) for d in drinks}
    peaks = [max((h["cups"] for h in s["by_hour"]), default=0) for s in sales.values()]
    peak = int(statistics.median(peaks) + 0.5) if peaks else 0
    total = sum(cups.values())
    staff = max(MIN_STAFF, math.ceil(peak / CUPS_PER_STAFF_HOUR))
    prep = [f"{d}: {math.ceil(c * (1 + PREP_BUFFER))} cups" for d, c in cups.items() if c]
    if total:
        prep.append(f"cups and lids: {math.ceil(total * (1 + PREP_BUFFER))}")
    if not sales:
        notes.append("no similar past events with sales: nothing to forecast from")
    elif len(sales) < 3:
        notes.append(f"based on only {len(sales)} past event(s)")
    if lead.start_date and lead.end_date and lead.end_date > lead.start_date:
        notes.append("multi-day event: the forecast is not multiplied by the number of days")
    if lead.expected_attendance:
        notes.append("attendance is known but not used: past sales did not grow with attendance")
    nearest = _baseline("nearest past event", sales[based_on[0]]) if based_on else None
    same_line = _baseline("same event last time", same) if same else None
    if not same_line:
        notes.append("no past event with the same name in the same city: the baseline is the nearest past event")
    return Forecast(lead_id=lead_id, lead_name=lead.name, based_on=based_on, cups_by_drink=cups, total_cups=total,
                    peak_hour_cups=peak, staff_needed=staff, prep_list=prep,
                    baseline_same_event_last_time=same_line,
                    baseline_nearest_past_event=None if same_line else nearest, notes=notes)


def run_forecaster(source: BusinessData, lead: EventLead, lead_id: str, similar_ids: list[str], rec: Recorder,
                   month: int) -> Forecast:
    # Sync only, like the analyst: asyncio.run must not be called from inside a running event loop.
    sales, same = asyncio.run(gather_sales(source, lead, similar_ids[:3], rec, month))
    return make_forecast(lead, lead_id, sales, same)
