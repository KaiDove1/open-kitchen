"""Forecaster and analyst backtests on the demo data, at $0 (D-039).

Leave-one-out: each past event is hidden in turn, and the agent sees only events strictly before it.
The demo sales are random draws (agents/demo_data/make_demo.py), so these are PIPELINE checks, not accuracy:
- forecaster: the error should be about the same as the baselines (no skill is possible on random data);
- analyst: ranking should be close to a coin toss.
A result far better than that would mean the answer leaked. Accuracy waits on real history.
"""
from __future__ import annotations

import random
import statistics
from datetime import date
from types import SimpleNamespace

from cafe_agents.analyst import score_lead, same_city
from cafe_agents.business_data import DemoData
from cafe_agents.evals.common import HeldOut, save
from cafe_agents.forecaster import clean_name, make_forecast

MIN_HISTORY = 3   # the forecaster uses up to 3 similar events; an event with fewer is skipped and counted


def _lead(e) -> SimpleNamespace:
    """The held-out event as a lead: only what a scout could know before the day."""
    return SimpleNamespace(name=e.name, city=e.city, event_type=e.event_type, start_date=e.date, end_date=None,
                           expected_attendance=e.attendance, audience_notes=None, application_deadline=None,
                           vendor_fee_usd=None)


def _cups(sales) -> dict[str, int]:
    return {d.drink: d.cups for d in sales.by_drink}


def _error(guess: dict[str, int], actual: dict[str, int]) -> float:
    """Mean absolute error in cups per drink, over every drink either side mentions."""
    drinks = set(guess) | set(actual)
    return statistics.fmean(abs(guess.get(d, 0) - actual.get(d, 0)) for d in drinks) if drinks else 0.0


def forecaster_backtest(source: DemoData | None = None) -> dict:
    source = source or DemoData()
    errors = {"forecaster": [], "nearest past event": [], "same event last time": [], "average of earlier": []}
    skipped, wins = 0, 0
    for e in sorted(source.events, key=lambda e: e.date):
        held = HeldOut(source, e.date, e.id)
        similar = held.similar_past_events(e.event_type, e.city, e.date.month, e.attendance, limit=MIN_HISTORY)
        if len(similar) < MIN_HISTORY:
            skipped += 1
            continue
        sales = {s.event.id: held.sales_for_event(s.event.id).model_dump(mode="json") for s in similar}
        same_events = [p for p in held.events if clean_name(p.name) and clean_name(p.name) == clean_name(e.name)
                       and same_city(p.city, e.city)]
        same = held.sales_for_event(max(same_events, key=lambda p: p.date).id).model_dump(mode="json") \
            if same_events else None
        fc = make_forecast(_lead(e), e.id, sales, same)
        for i in fc.based_on:   # the leak guard: raises if the forecast used the answer or a later event
            held.sales_for_event(i)
        if e.id in fc.based_on:
            raise RuntimeError("leak: the held-out event is in its own forecast")
        actual = _cups(source.sales_for_event(event_id=e.id))
        earlier = [_cups(held.sales_for_event(p.id)) for p in held.events]
        average = {d: round(statistics.fmean(c.get(d, 0) for c in earlier)) for d in {d for c in earlier for d in c}}
        errors["forecaster"].append(_error(fc.cups_by_drink, actual))
        nearest = _error({d["drink"]: d["cups"] for d in sales[similar[0].event.id]["by_drink"]}, actual)
        errors["nearest past event"].append(nearest)
        errors["average of earlier"].append(_error(average, actual))
        if same:
            errors["same event last time"].append(_error({d["drink"]: d["cups"] for d in same["by_drink"]}, actual))
        wins += errors["forecaster"][-1] < nearest
    n = len(errors["forecaster"])
    result = {
        "kind": "pipeline check on random demo data (not accuracy)",
        "events": len(source.events), "forecast": n, "skipped_too_little_history": skipped,
        "mean_abs_error_cups_per_drink": {k: round(statistics.fmean(v), 1) if v else None for k, v in errors.items()},
        "events_compared": {k: len(v) for k, v in errors.items()},
        "forecaster_beat_nearest_event": f"{wins} of {n}",
        "leak_guard": "held-out event never in its own forecast; only earlier events visible (checked every event)",
    }
    save("forecaster_backtest", result)
    return result


BAND_ORDER = {"low": 0, "mid": 1, "high": 2}
SHUFFLES = 1000


def _pairs(rows: list[tuple[int, int]]) -> tuple[int, int, int]:
    """(score, band) rows -> pairs ranked right, wrong, and tied on score (pairs with the same band are left out)."""
    right = wrong = ties = 0
    for i, (s1, b1) in enumerate(rows):
        for s2, b2 in rows[i + 1:]:
            if b1 == b2:
                continue
            if s1 == s2:
                ties += 1
            elif (s1 > s2) == (b1 > b2):
                right += 1
            else:
                wrong += 1
    return right, wrong, ties


def analyst_backtest(source: DemoData | None = None) -> dict:
    """Does a higher score go with a better profit band? Counted over pairs of events whose bands differ."""
    source = source or DemoData()
    rows, skipped = [], 0
    for e in sorted(source.events, key=lambda e: e.date):
        held = HeldOut(source, e.date, e.id)
        similar = held.similar_past_events(e.event_type, e.city, e.date.month, e.attendance, limit=5)
        if len(similar) < MIN_HISTORY:
            skipped += 1
            continue
        facts = {"similar": [s.model_dump(mode="json") for s in similar], "booked": None}
        score = score_lead(_lead(e), e.id, facts, today=e.date)
        if e.id in score.similar_past_events:   # the leak guard
            raise RuntimeError("leak: the held-out event is among its own similar events")
        rows.append((score.score, BAND_ORDER[e.profit_band]))
    right, wrong, ties = _pairs(rows)
    # How often does chance alone do this well? Shuffle the bands (fixed seed, so the table never changes).
    rng, scores, bands = random.Random(10), [s for s, _ in rows], [b for _, b in rows]
    as_good = 0
    for _ in range(SHUFFLES):
        rng.shuffle(bands)
        r, w, _ = _pairs(list(zip(scores, bands)))
        as_good += r / max(1, r + w) >= right / max(1, right + wrong)
    result = {
        "kind": "pipeline check on random demo data (not accuracy)",
        "events": len(source.events), "scored": len(rows), "skipped_too_little_history": skipped,
        "pairs_ranked_right": f"{right} of {right + wrong}", "pairs_tied": ties,
        "shuffled_bands_as_good": f"{as_good} of {SHUFFLES}",
        "expected_on_random_data": ("about half right on average, but with so few events chance alone often does "
                                    "better; compare with the shuffled count"),
        "leak_guard": "held-out event never among its own similar events (checked every event)",
        "note": "attendance is the event's recorded attendance, where a scout would only have an estimate",
    }
    save("analyst_backtest", result)
    return result


HOLDOUT_WEEKS = 26
WITHIN_PCT = (10, 20)


def _ape(guess: float, actual: float) -> float | None:
    return abs(guess - actual) / actual * 100 if actual else None


def _scores(pairs: list[tuple[dict[str, int], dict[str, int]]]) -> dict:
    totals = [_ape(sum(g.values()), sum(a.values())) for g, a in pairs]
    per_drink = [_ape(g.get(d, 0), c) for g, a in pairs for d, c in a.items()]
    totals, per_drink = [x for x in totals if x is not None], [x for x in per_drink if x is not None]
    out = {"events": len(pairs),
           "mape_total_cups_pct": round(statistics.fmean(totals), 1) if totals else None,
           "mape_cups_per_drink_pct": round(statistics.fmean(per_drink), 1) if per_drink else None}
    for x in WITHIN_PCT:
        out[f"total_within_{x}pct"] = f"{sum(t <= x for t in totals)} of {len(totals)}"
    return out


def forecaster_holdout(source: DemoData | None = None, weeks: int = HOLDOUT_WEEKS) -> dict:
    source = source or DemoData()
    events = sorted(source.events, key=lambda e: e.date)
    cutoff = date.fromordinal(events[-1].date.toordinal() - 7 * weeks)
    held_out = [e for e in events if e.date > cutoff]
    pairs: dict[str, list] = {"forecaster": [], "previous event": [], "same weekday, most recent": []}
    for e in held_out:
        held = HeldOut(source, e.date, e.id)
        actual = _cups(source.sales_for_event(event_id=e.id))
        similar = held.similar_past_events(e.event_type, e.city, e.date.month, e.attendance, limit=MIN_HISTORY)
        sales = {s.event.id: held.sales_for_event(s.event.id).model_dump(mode="json") for s in similar}
        fc = make_forecast(_lead(e), e.id, sales, None)
        for i in fc.based_on:
            held.sales_for_event(i)
        if e.id in fc.based_on:
            raise RuntimeError("leak: the forecast used the held-out event or a later one")
        pairs["forecaster"].append((fc.cups_by_drink, actual))
        previous = max(held.events, key=lambda p: p.date)
        pairs["previous event"].append((_cups(held.sales_for_event(previous.id)), actual))
        weekday = [p for p in held.events if p.date.weekday() == e.date.weekday()]
        if weekday:
            last = max(weekday, key=lambda p: p.date)
            pairs["same weekday, most recent"].append((_cups(held.sales_for_event(last.id)), actual))
    return {
        "kind": "pipeline check on random demo data (not accuracy)",
        "holdout_weeks": weeks, "cutoff": cutoff.isoformat(), "events": len(events), "held_out": len(held_out),
        "first_held_out": held_out[0].date.isoformat() if held_out else None,
        "by_method": {k: _scores(v) for k, v in pairs.items()},
        "naive_baseline_note": ("demo sales are one row per event, 10 to 25 days apart, so 'same weekday last week' "
                                "becomes 'the most recent earlier event on the same weekday'; 'previous event' is the "
                                "plain last-value baseline"),
        "leak_guard": "each held-out event sees only events strictly before it (rolling origin, checked every event)",
    }
