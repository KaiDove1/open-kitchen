"""The business data the agents may read: sales per event, similar past events, the calendar, and (step 7)
each drink's current price and its price floor.

Read-only. Two sources share one interface:
- DemoData reads the fabricated files in agents/demo_data/ (DEMO_MODE=true, the default).
- RealData is a stub until Kai says where the real data lives (build step 2b).

Sales are looked up by date + city on purpose: real register exports usually know when and
where a sale happened, not which event it belonged to. `event_id` is an optional shortcut.
All hours are US Eastern local time.
"""
from __future__ import annotations

import json
import os
from datetime import date
from pathlib import Path
from typing import Literal, Protocol

from pydantic import BaseModel, Field

from cafe_agents.weather import DemoWeather, OpenMeteo, Weather

DEMO_DIR = Path(__file__).resolve().parents[1] / "demo_data"
MAX_CALENDAR_DAYS = 366  # a model asking for year 1 to 9999 must not get millions of rows

EventType = Literal["farmers_market", "university", "city_event", "brand_popup", "festival", "other"]
ProfitBand = Literal["low", "mid", "high"]


# ---- shapes the tools return -------------------------------------------------------------

class PastEvent(BaseModel):
    id: str
    name: str
    event_type: EventType
    city: str
    date: date
    attendance: int | None = None
    profit_band: ProfitBand


class DrinkCups(BaseModel):
    drink: str
    cups: int


class HourCups(BaseModel):
    hour: int = Field(description="Hour of the day, 0-23, US Eastern local time")
    cups: int


class EventSales(BaseModel):
    event: PastEvent
    total_cups: int
    by_drink: list[DrinkCups]
    by_hour: list[HourCups]


class SimilarEvent(BaseModel):
    event: PastEvent
    score: int
    reasons: list[str]


class Booking(BaseModel):
    date: date
    city: str
    event_name: str
    event_type: EventType


class Calendar(BaseModel):
    start: date
    end: date
    booked: list[Booking]
    free_days: list[date]


class PriceHistory(BaseModel):
    drink: str
    current_price: float
    since: date
    charged_at: list[str] = Field(description="ids of the most recent past events where it sold at this price")


class PriceFloor(BaseModel):
    """The lowest price that still meets the target margin. The cost per cup itself never leaves this module."""
    drink: str
    price_floor: float


# ---- the interface -----------------------------------------------------------------------

class BusinessData(Protocol):
    def sales_for_event(self, day: date | None, city: str | None, event_id: str | None) -> EventSales: ...
    def similar_past_events(self, event_type: EventType, city: str, month: int,
                            attendance: int | None, limit: int) -> list[SimilarEvent]: ...
    def calendar(self, start: date, end: date) -> Calendar: ...
    def price_history(self, drink: str) -> PriceHistory: ...
    def drink_costs(self, drink: str) -> PriceFloor: ...
    def weather_forecast(self, city: str, day: date) -> Weather: ...


def score_similarity(past: PastEvent, event_type: str, city: str, month: int,
                     attendance: int | None) -> tuple[int, list[str]]:
    """Plain points, so anyone can see why an event matched."""
    score, reasons = 0, []
    if past.event_type == event_type:
        score += 3
        reasons.append(f"same type ({event_type}) +3")
    if past.city.lower() == city.lower():
        score += 2
        reasons.append(f"same city ({past.city}) +2")
    gap = abs(past.date.month - month)
    if min(gap, 12 - gap) <= 1:  # December and January are one month apart
        score += 1
        reasons.append("within a month of the same time of year +1")
    if attendance is None or past.attendance is None:
        reasons.append("attendance unknown, not compared")
    elif abs(past.attendance - attendance) <= 0.5 * attendance:
        score += 1
        reasons.append("attendance within 50% +1")
    return score, reasons


class DemoData:
    """Fabricated data from agents/demo_data/*.json."""

    def __init__(self, folder: Path = DEMO_DIR, weather: DemoWeather | OpenMeteo | None = None) -> None:
        self.weather = weather or DemoWeather()

        def rows(name: str) -> list[dict]:
            return json.loads((folder / name).read_text(encoding="utf-8"))["rows"]

        self.events = [PastEvent(**r) for r in rows("events.json")]
        self.sales = rows("sales.json")
        self.bookings = [Booking(**r) for r in rows("calendar.json")]
        self.prices = {r["drink"]: r for r in rows("prices.json")}

    def sales_for_event(self, day: date | None = None, city: str | None = None,
                        event_id: str | None = None) -> EventSales:
        if event_id:  # event_id wins; day and city are then only a cross-check
            matches = [e for e in self.events if e.id == event_id]
            if matches and ((day and matches[0].date != day) or
                            (city and matches[0].city.lower() != city.strip().lower())):
                raise ValueError("event_id does not match the given day or city.")
        elif day and city:
            matches = [e for e in self.events if e.date == day and e.city.lower() == city.strip().lower()]
        else:
            raise ValueError("Give event_id, or both day and city.")
        if not matches:
            raise ValueError("No past event found for that day and city.")
        if len(matches) > 1:
            raise ValueError(f"{len(matches)} events match that day and city; give event_id.")
        event = matches[0]
        rows = [s for s in self.sales if s["event_id"] == event.id]
        by_drink: dict[str, int] = {}
        by_hour: dict[int, int] = {}
        for s in rows:
            by_drink[s["drink"]] = by_drink.get(s["drink"], 0) + s["cups"]
            by_hour[s["hour"]] = by_hour.get(s["hour"], 0) + s["cups"]
        return EventSales(
            event=event,
            total_cups=sum(by_drink.values()),
            by_drink=[DrinkCups(drink=d, cups=c) for d, c in sorted(by_drink.items(), key=lambda x: -x[1])],
            by_hour=[HourCups(hour=h, cups=c) for h, c in sorted(by_hour.items())],
        )

    def similar_past_events(self, event_type: EventType, city: str, month: int,
                            attendance: int | None = None, limit: int = 5) -> list[SimilarEvent]:
        scored = []
        for past in self.events:
            score, reasons = score_similarity(past, event_type, city, month, attendance)
            if score > 0:
                scored.append(SimilarEvent(event=past, score=score, reasons=reasons))
        # Highest score first; ties: most recent first, then id, so the order never changes.
        scored.sort(key=lambda s: (-s.score, -s.event.date.toordinal(), s.event.id))
        return scored[:limit]

    def calendar(self, start: date, end: date) -> Calendar:
        if end < start:
            raise ValueError("end must not be before start.")
        if (end - start).days > MAX_CALENDAR_DAYS:
            raise ValueError(f"Ask for at most {MAX_CALENDAR_DAYS} days at a time.")
        booked = [b for b in self.bookings if start <= b.date <= end]
        busy = {b.date for b in booked}
        days = [date.fromordinal(n) for n in range(start.toordinal(), end.toordinal() + 1)]
        return Calendar(start=start, end=end, booked=booked, free_days=[d for d in days if d not in busy])

    def _price_row(self, drink: str) -> dict:
        row = self.prices.get(drink.strip().lower())
        if not row:
            raise ValueError(f"Unknown drink. Known: {', '.join(sorted(self.prices))}.")
        return row

    def price_history(self, drink: str) -> PriceHistory:
        row = self._price_row(drink)
        since = date.fromisoformat(row["since"])
        sold = {s["event_id"] for s in self.sales if s["drink"] == row["drink"]}
        past = sorted((e for e in self.events if e.id in sold and e.date >= since), key=lambda e: e.date)
        return PriceHistory(drink=row["drink"], current_price=row["current_price"], since=since,
                            charged_at=[e.id for e in past[-5:]])

    def drink_costs(self, drink: str) -> PriceFloor:
        row = self._price_row(drink)
        floor = row["cost_per_cup"] / (1 - row["target_margin"])
        return PriceFloor(drink=row["drink"], price_floor=round(floor, 2))

    def weather_forecast(self, city: str, day: date) -> Weather:
        return self.weather.weather_forecast(city, day)


class RealData:
    """Placeholder until the real data source is known (build step 2b)."""

    weather = OpenMeteo()

    def __init__(self) -> None:
        raise NotImplementedError("Real data source not connected yet. Run with DEMO_MODE=true.")

    def weather_forecast(self, city: str, day: date) -> Weather:
        return self.weather.weather_forecast(city, day)


def weather_live() -> bool:
    return os.environ.get("WEATHER_LIVE", "false").strip().lower() == "true"


def load_source() -> BusinessData:
    demo = os.environ.get("DEMO_MODE", "true").strip().lower() != "false"
    if not demo:
        return RealData()
    return DemoData(weather=OpenMeteo() if weather_live() else DemoWeather())
