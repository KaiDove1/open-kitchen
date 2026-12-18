"""Unit tests for the demo business data (build step 2). Run from agents/:  python -m pytest"""
from datetime import date

import pytest

from cafe_agents.business_data import DemoData, PastEvent, RealData, score_similarity

DATA = DemoData()


def test_demo_files_say_they_are_fabricated():
    import json
    from cafe_agents.business_data import DEMO_DIR
    for name in ("events.json", "sales.json", "calendar.json"):
        note = json.loads((DEMO_DIR / name).read_text(encoding="utf-8"))["_note"]
        assert "FABRICATED" in note


def test_sales_by_day_and_city_matches_sales_by_id():
    first = DATA.events[0]
    by_id = DATA.sales_for_event(event_id=first.id)
    by_place = DATA.sales_for_event(day=first.date, city=first.city.upper())  # city match ignores case
    assert by_id == by_place
    assert by_id.total_cups == sum(d.cups for d in by_id.by_drink) == sum(h.cups for h in by_id.by_hour)
    assert all(8 <= h.hour <= 17 for h in by_id.by_hour)


def test_sales_needs_id_or_day_and_city():
    with pytest.raises(ValueError):
        DATA.sales_for_event(city="Richmond")
    with pytest.raises(ValueError):
        DATA.sales_for_event(day=date(1999, 1, 1), city="Richmond")


def _event(**kw) -> PastEvent:
    base = dict(id="x", name="Test Market", event_type="farmers_market", city="Richmond",
                date=date(2026, 1, 10), attendance=1000, profit_band="mid")
    return PastEvent(**(base | kw))


def test_score_counts_each_reason():
    score, reasons = score_similarity(_event(), "farmers_market", "richmond", 1, 1200)
    assert score == 7  # type 3 + city 2 + month 1 + attendance 1
    assert len(reasons) == 4


def test_december_is_next_to_january():
    score, _ = score_similarity(_event(date=date(2025, 12, 5)), "festival", "Arlington", 1, None)
    assert score == 1


def test_missing_attendance_is_skipped_and_said():
    score, reasons = score_similarity(_event(attendance=None), "festival", "Arlington", 6, 500)
    assert score == 0
    assert "attendance unknown, not compared" in reasons


def test_similar_events_sorted_stable_and_no_zero_scores():
    results = DATA.similar_past_events("farmers_market", "Charlottesville", 6, 2000, limit=10)
    assert results and all(r.score > 0 for r in results)
    keys = [(-r.score, -r.event.date.toordinal(), r.event.id) for r in results]
    assert keys == sorted(keys)
    assert results == DATA.similar_past_events("farmers_market", "Charlottesville", 6, 2000, limit=10)


def test_calendar_splits_booked_and_free_days():
    cal = DATA.calendar(date(2027, 1, 1), date(2027, 1, 31))
    assert len(cal.booked) + len(cal.free_days) == 31
    assert not {b.date for b in cal.booked} & set(cal.free_days)
    with pytest.raises(ValueError):
        DATA.calendar(date(2027, 2, 1), date(2027, 1, 1))


def test_calendar_refuses_huge_ranges():
    with pytest.raises(ValueError):
        DATA.calendar(date(2000, 1, 1), date(2100, 1, 1))


def test_event_id_must_agree_with_day_and_city():
    first, other = DATA.events[0], DATA.events[1]
    with pytest.raises(ValueError):
        DATA.sales_for_event(day=other.date, city=first.city, event_id=first.id)


def test_two_events_same_day_and_city_is_an_error(tmp_path):
    import json
    from cafe_agents.business_data import DEMO_DIR
    events = json.loads((DEMO_DIR / "events.json").read_text(encoding="utf-8"))
    twin = dict(events["rows"][0], id="demo-twin")
    events["rows"].append(twin)
    (tmp_path / "events.json").write_text(json.dumps(events), encoding="utf-8")
    for name in ("sales.json", "calendar.json", "prices.json"):
        (tmp_path / name).write_text((DEMO_DIR / name).read_text(encoding="utf-8"), encoding="utf-8")
    data = DemoData(tmp_path)
    with pytest.raises(ValueError, match="give event_id"):
        data.sales_for_event(day=date.fromisoformat(twin["date"]), city=twin["city"])


def test_real_mode_refuses_until_connected():
    with pytest.raises(NotImplementedError):
        RealData()
