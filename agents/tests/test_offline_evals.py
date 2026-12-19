import json
import subprocess
import sys
from datetime import date
from pathlib import Path

from cafe_agents import pricer
from cafe_agents.business_data import DemoData, PriceFloor, PriceHistory
from cafe_agents.evals import offline
from cafe_agents.evals.backtest import _scores, forecaster_holdout
from cafe_agents.evals.pricer_properties import pricer_properties, violations
from cafe_agents.evals.scout_recall import FAKE_FIXTURE, matches, score, scout_recall
from cafe_agents.pricer import Citations, PricedItem
from cafe_agents.scout import EventLead


AGENTS = Path(__file__).resolve().parents[1]


def _lead(name, day="2027-03-06", city="Charlottesville"):
    return EventLead(name=name, organizer=None, city=city, region="cville", venue=None, start_date=day,
                     end_date=None, event_type="farmers_market", expected_attendance=None, vendor_fee_usd=None,
                     application_url=None, application_deadline=None, audience_notes=None,
                     sources=[{"url": "https://x.example/", "quote": "a long enough quote"}], confidence=0.5)


KNOWN = [{"id": "k1", "name": "Lantern Hill Spring Market", "city": "Charlottesville", "start_date": "2027-03-06"},
         {"id": "k2", "name": "Copperleaf Night Market", "city": "Charlottesville", "start_date": "2027-03-13"}]


def test_matching_needs_the_cleaned_name_the_date_and_the_city():
    assert matches(_lead("The 2027 Lantern Hill Spring Market (Saturdays)"), KNOWN[0])
    assert not matches(_lead("Lantern Hill Spring Market", day="2027-03-07"), KNOWN[0])
    assert not matches(_lead("Lantern Hill Spring Market", city="Richmond"), KNOWN[0])


def test_score_counts_a_second_lead_for_one_event_as_a_false_positive():
    r = score([_lead("Lantern Hill Spring Market"), _lead("The Lantern Hill Spring Market"), _lead("Unrelated")],
              KNOWN)
    assert r["recall"] == "1 of 2" and r["precision"] == "1 of 3" and r["missed"] == ["k2"]
    assert len(r["false_positives"]) == 2


def test_the_recorded_scout_run_is_offline_free_and_runs_every_guard():
    r = scout_recall()
    assert r["spent_usd"] == 0 and not r["scout_failed"]
    assert r["proposed_by_recorded_model"] == 21 and r["rejected_by_scout_code"] == 7
    assert r["missed"] == ["k12", "k14"]
    assert "Charlottesville Coffee Crawl" in r["false_positives"]
    assert "not search skill" in r["kind"] and "owner's known-events list" in r["kind"]


def test_the_fixture_is_invented():
    fixture = json.loads(FAKE_FIXTURE.read_text(encoding="utf-8"))
    urls = [r["url"] for t in fixture["turns"] for s in t["searches"] for r in s["results"]]
    urls += [s["url"] for t in fixture["turns"] for s in t["saves"]]
    assert all(".example/" in u for u in urls) and "INVENTED" in fixture["_note"]


def test_holdout_scores_only_events_after_the_cutoff_and_is_labelled():
    h = forecaster_holdout(weeks=26)
    assert h["held_out"] == h["by_method"]["forecaster"]["events"] > 0
    assert h["first_held_out"] > h["cutoff"] and "not accuracy" in h["kind"]
    assert set(h["by_method"]) == {"forecaster", "previous event", "same weekday, most recent"}


def test_a_longer_holdout_holds_out_more_events():
    assert forecaster_holdout(weeks=52)["held_out"] > forecaster_holdout(weeks=12)["held_out"]


def test_scores_give_mape_and_within_counts():
    s = _scores([({"a": 90, "b": 10}, {"a": 100, "b": 0}), ({"a": 50}, {"a": 100})])
    assert s["mape_total_cups_pct"] == 25.0 and s["mape_cups_per_drink_pct"] == 30.0
    assert s["total_within_10pct"] == "1 of 2" and s["total_within_20pct"] == "1 of 2"


def test_the_pricer_keeps_every_property_on_seeded_random_inputs():
    r = pricer_properties(cases=200)
    assert r["violations"] == 0, r["violations_by_rule"]
    assert r["items_with_competitor_range"] > 0 and r["items_raised_to_floor"] > 0 and r["skipped_no_evidence"] > 0


def test_the_property_check_catches_a_pricer_that_ignores_the_floor(monkeypatch):
    monkeypatch.setattr(pricer, "quarter_up", lambda x: pricer.quarter(x - 0.5))
    r = pricer_properties(cases=100)
    assert r["violations_by_rule"].get("below the price floor", 0) > 0


def test_the_property_check_catches_a_price_outside_the_range_and_a_bad_citation():
    history = PriceHistory(drink="latte", current_price=4.5, since=date(2025, 3, 1), charged_at=["demo-001"])
    floor = PriceFloor(drink="latte", price_floor=3.0)
    item = PricedItem(drink="latte", current_price=4.5, proposed_price=6.0, change=1.5, basis="both",
                      competitor_low=4.0, competitor_high=5.0, above_cost_floor=True, reason="x",
                      citations=Citations(past_event_ids=["demo-999"], menu_item_ids=["m9"]))
    found = violations(item, history, floor, [], {e.id for e in DemoData().events})
    assert "outside the competitor range" in found and "above-market flag wrong" in found
    assert "cites a past event that is not its price history" in found
    assert "cites a menu item that is not a regular-size price for this drink" in found


def test_the_command_prints_one_table_and_exits_zero():
    r = subprocess.run([sys.executable, "-m", "cafe_agents.evals.offline", "--weeks", "26"], cwd=AGENTS,
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert "Scout recall" in r.stdout and "Forecaster holdout (26 wk)" in r.stdout
    assert "Pricer properties" in r.stdout and "waiting on the owner's list" in r.stdout


def test_failures_are_reported():
    results = offline.run()
    results["pricer_properties"] = dict(results["pricer_properties"], violations=1,
                                        violations_by_rule={"below the price floor": 1})
    assert offline.failures(results) == ["pricer: {'below the price floor': 1}"]
