"""Makes the demo data for the business data tools. Everything here is FABRICATED.

No number, event name or drink name comes from the real business. The numbers come from a
random generator with a fixed seed, so running this again gives the same files.

Run from the repo root:   python agents/demo_data/make_demo.py
Writes: agents/demo_data/events.json, sales.json, calendar.json, prices.json
"""
import json
import random
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
SEED = 2026

CITIES = ["Charlottesville", "Richmond", "Arlington", "Washington DC", "Harrisonburg"]
EVENT_TYPES = ["farmers_market", "university", "city_event", "brand_popup", "festival", "other"]
# Made-up name parts, so no demo event can be mistaken for a real one.
NAME_FIRST = ["Lantern", "Willow", "Copperleaf", "Juniper", "Fernbrook", "Tinbox", "Marigold", "Driftwood"]
NAME_LAST = {
    "farmers_market": "Market", "university": "Campus Day", "city_event": "Street Fair",
    "brand_popup": "Pop-up", "festival": "Festival", "other": "Gathering",
}
DRINKS = ["latte", "cold brew", "matcha latte", "iced tea", "hot chocolate", "lemonade"]
# Invented menu prices and costs per cup (build step 7). Fixed values, not drawn from the random generator, so
# adding them did not change events.json, sales.json or calendar.json. Matcha's cost is set high on purpose: its
# demo price sits below the cost floor, so the pricer has one case to raise.
PRICES = {   # drink: (current price, cost per cup)
    "latte": (4.50, 1.10), "cold brew": (4.75, 1.00), "matcha latte": (5.25, 1.70),
    "iced tea": (3.50, 0.60), "hot chocolate": (4.00, 0.90), "lemonade": (4.00, 0.80),
}
TARGET_MARGIN = 0.70   # invented: price must be at least cost / (1 - margin)
HOURS = list(range(8, 18))  # 8:00 to 17:00, US Eastern local time


def make_events(rng: random.Random) -> list[dict]:
    events = []
    day = date(2025, 3, 1)
    for i in range(30):
        day += timedelta(days=rng.randint(10, 25))
        kind = rng.choice(EVENT_TYPES)
        events.append({
            "id": f"demo-{i + 1:03d}",
            "name": f"{rng.choice(NAME_FIRST)} {NAME_LAST[kind]}",
            "event_type": kind,
            "city": rng.choice(CITIES),
            "date": day.isoformat(),
            "attendance": None if rng.random() < 0.1 else rng.randrange(300, 6000, 50),
            "profit_band": rng.choice(["low", "mid", "mid", "high"]),
        })
    return events


def make_sales(rng: random.Random, events: list[dict]) -> list[dict]:
    rows = []
    for e in events:
        for hour in HOURS:
            for drink in DRINKS:
                cups = rng.randint(0, 12)
                if cups:
                    rows.append({"event_id": e["id"], "hour": hour, "drink": drink, "cups": cups})
    return rows


def make_calendar(rng: random.Random) -> list[dict]:
    bookings = []
    day = date(2027, 1, 2)
    while day < date(2027, 4, 1):
        kind = rng.choice(EVENT_TYPES)
        bookings.append({
            "date": day.isoformat(),
            "city": rng.choice(CITIES),
            "event_name": f"{rng.choice(NAME_FIRST)} {NAME_LAST[kind]}",
            "event_type": kind,
        })
        day += timedelta(days=rng.randint(4, 12))
    return bookings


def main() -> None:
    rng = random.Random(SEED)
    events = make_events(rng)
    files = {
        "events.json": events,
        "sales.json": make_sales(rng, events),
        "calendar.json": make_calendar(rng),
        "prices.json": [{"drink": d, "current_price": p, "cost_per_cup": c, "target_margin": TARGET_MARGIN,
                         "since": "2025-03-01"} for d, (p, c) in PRICES.items()],
    }
    for name, rows in files.items():
        payload = {"_note": "FABRICATED demo data from make_demo.py (seed 2026). Not real business data.",
                   "rows": rows}
        (HERE / name).write_text(json.dumps(payload, indent=1) + "\n", encoding="utf-8")
        print(f"{name}: {len(rows)} rows")


if __name__ == "__main__":
    main()
