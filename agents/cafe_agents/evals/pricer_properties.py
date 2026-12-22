from __future__ import annotations

import random
from datetime import date

from cafe_agents.business_data import DemoData, PriceFloor, PriceHistory
from cafe_agents.menu import DRINKS, MenuItem
from cafe_agents.pricer import PricedItem, is_regular, plan_from, quarter, quarter_up

CASES, SEED = 500, 2027
SIZES = [(None, None), (12, None), (16, "regular"), (20, None), (None, "large"), (8, "small"), (24, "venti")]


def random_facts(rng: random.Random, event_ids: list[str]) -> dict[str, tuple[PriceHistory, PriceFloor]]:
    facts = {}
    for drink in DRINKS:
        current = round(rng.uniform(1.0, 9.0), 2)
        floor = round(rng.uniform(0.5, 6.0), 2)
        charged = rng.sample(event_ids, rng.choice([0, 1, 3, 5]))
        facts[drink] = (PriceHistory(drink=drink, current_price=current, since=date(2025, 3, 1), charged_at=charged),
                        PriceFloor(drink=drink, price_floor=floor))
    return facts


def random_menu(rng: random.Random) -> list[tuple[str, MenuItem]]:
    out = []
    for n in range(rng.randint(0, 40)):
        host = rng.choice("abcd")
        size_oz, size_label = rng.choice(SIZES)
        price = round(rng.uniform(1.0, 15.0), 2)
        drink = rng.choice([*DRINKS, "other"])
        out.append((f"m{n}", MenuItem(cafe_name=f"Demo Cafe {host.upper()}", city="Charlottesville", drink=drink,
                                      menu_name=drink.title(), size_oz=size_oz, size_label=size_label,
                                      price_usd=price, source={"url": f"https://cafe-{host}.example/menu",
                                                               "quote": f"{drink} ${price:.2f}"})))
    return out


def violations(item: PricedItem, history: PriceHistory, floor: PriceFloor, menu: list[tuple[str, MenuItem]],
               known_events: set[str]) -> list[str]:
    found = []
    p = item.proposed_price
    if p < floor.price_floor or not item.above_cost_floor:
        found.append("below the price floor")
    if p * 4 != int(p * 4):
        found.append("not on the $0.25 grid")
    if abs(item.change - round(p - history.current_price, 2)) > 1e-9:
        found.append("change does not match")
    raised = "raised to meet the target margin" in item.flags
    if raised and p != quarter_up(floor.price_floor):
        found.append("raised further than the floor needs")
    if item.competitor_low is not None and not raised and not item.competitor_low <= p <= item.competitor_high:
        found.append("outside the competitor range")
    if item.competitor_low is None and not raised and p != quarter(history.current_price):
        found.append("moved without a competitor range")
    if ("above market" in item.flags) != (item.competitor_high is not None and p > item.competitor_high):
        found.append("above-market flag wrong")
    if not (item.citations.past_event_ids or item.citations.menu_item_ids):
        found.append("no evidence cited")
    if not set(item.citations.past_event_ids) <= known_events or item.citations.past_event_ids != history.charged_at:
        found.append("cites a past event that is not its price history")
    comps = {i for i, m in menu if m.drink == item.drink and is_regular(m)}
    if not set(item.citations.menu_item_ids) <= comps:
        found.append("cites a menu item that is not a regular-size price for this drink")
    if item.competitor_low is not None and set(item.citations.menu_item_ids) != comps:
        found.append("competitor range without citing its items")
    return found


def pricer_properties(cases: int = CASES, seed: int = SEED) -> dict:
    rng = random.Random(seed)
    event_ids = [e.id for e in DemoData().events]
    known = set(event_ids)
    items = skipped = ranged = raised = 0
    problems: dict[str, int] = {}
    for n in range(cases):
        facts, menu = random_facts(rng, event_ids), random_menu(rng)
        plan = plan_from(f"lead-{n}", "Demo Lead", "Charlottesville", facts, menu)
        for drink in plan.skipped:
            if facts[drink][0].charged_at:
                problems["skipped a drink that had past events"] = problems.get("skipped a drink that had past events", 0) + 1
        skipped += len(plan.skipped)
        for item in plan.items:
            items += 1
            ranged += item.competitor_low is not None
            raised += "raised to meet the target margin" in item.flags
            for v in violations(item, *facts[item.drink], menu, known):
                problems[v] = problems.get(v, 0) + 1
    return {
        "kind": "property check on seeded random inputs (demo shapes, invented prices)",
        "cases": cases, "seed": seed, "priced_items": items, "skipped_no_evidence": skipped,
        "items_with_competitor_range": ranged, "items_raised_to_floor": raised,
        "violations": sum(problems.values()), "violations_by_rule": problems,
    }
