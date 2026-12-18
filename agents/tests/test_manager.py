"""Step 6 tests: the manager's split and merge, the shared mission budget, the 429 retry. No money, no database."""
import threading
from datetime import date

import anthropic
import httpx
import pytest

from cafe_agents import llm
from cafe_agents.manager import clean_name, merge, plan_scouts, same_event
from cafe_agents.scout import EventLead


# ---- the split ---------------------------------------------------------------------------------------

def test_dates_are_never_a_region():
    plan = plan_scouts("Charlottesville, March")
    assert [a.region for a in plan] == ["cville"] * 3
    assert all(a.request.startswith("Charlottesville, march.") for a in plan)
    assert len({a.focus for a in plan}) == 3   # three different kinds of event


def test_named_regions_get_one_scout_each_and_share_the_dates():
    plan = plan_scouts("DC and Northern Virginia, Richmond, March to May")
    assert [a.region for a in plan] == ["richmond", "dc_nova"]
    assert all(a.focus is None and a.request.endswith("march to may") for a in plan)


def test_no_region_means_all_three():
    assert [a.region for a in plan_scouts("spring festivals")] == ["cville", "richmond", "dc_nova"]


def test_region_keywords_are_whole_words():
    # "dc" inside another word, or "uva" inside "Suvaya", must not pick a region
    assert [a.region for a in plan_scouts("Suvaya pop-ups, abcdc")] == ["cville", "richmond", "dc_nova"]
    assert plan_scouts("UVA spring events")[0].region == "cville"


# ---- the merge -------------------------------------------------------------------------------------

def lead(name, start="2027-04-03", region="cville", city="Charlottesville", url="https://example.org/a"):
    return EventLead(name=name, organizer=None, city=city, region=region, venue=None, start_date=start,
                     end_date=None, event_type="festival", expected_attendance=None, vendor_fee_usd=None,
                     application_url=None, application_deadline=None, audience_notes=None,
                     sources=[{"url": url, "quote": "vendors wanted this spring"}], confidence=0.5)


def test_clean_name_drops_filler_years_and_schedule_notes():
    assert clean_name("The 2027 Annual Spring Festival!") == clean_name("Spring Festival") == "spring festival"
    # the real duplicate from the first one-region mission: same market, different notes in brackets
    assert clean_name("Market at Ix (Saturday market, April-September hours)") == \
        clean_name("Market at IX (Saturdays, April–September)") == "market ix"


def test_same_event_needs_same_date_and_region():
    assert same_event(lead("Spring Festival"), lead("The Spring Festival 2027"))
    assert same_event(lead("City Market Spring Opening"), lead("City Market Spring Openings"))   # 85%+ alike
    assert not same_event(lead("Spring Festival"), lead("Spring Festival", start="2027-04-10"))
    assert not same_event(lead("Spring Festival"), lead("Spring Festival", region="richmond", city="Richmond"))
    assert not same_event(lead("Spring Festival"), lead("Fall Festival"))


def test_a_shared_link_alone_is_not_a_duplicate():
    # one city calendar page lists many events
    assert not same_event(lead("Jazz Night", url="https://example.org/calendar"),
                          lead("Craft Fair", url="https://example.org/calendar"))


def test_generic_names_in_different_cities_or_venues_stay_apart():
    a = lead("Farmers Market", region="dc_nova", city="Arlington")
    assert not same_event(a, lead("Farmers Market", region="dc_nova", city="Fairfax"))
    assert same_event(a, lead("Farmers Market", region="dc_nova", city="Arlington, VA"))
    at = lambda v: lead("Spring Market").model_copy(update={"venue": v})
    assert not same_event(at("Main Street Lot"), at("River Park"))
    assert same_event(at("River Park"), lead("Spring Market"))   # one venue unknown: still the same event


def test_with_no_dates_only_an_exact_name_merges():
    assert same_event(lead("Spring Festival", start=None), lead("The Spring Festival", start=None))
    assert not same_event(lead("City Market Spring Opening", start=None),
                          lead("City Market Spring Openings", start=None))


def test_merge_keeps_the_first_and_records_why():
    kept, dups = merge([(lead("Spring Festival"), "a"), (lead("Fall Fair"), "b"),
                        (lead("The Spring Festival"), "c")])
    assert [i for _, i in kept] == ["a", "b"]
    assert dups == [{"id": "c", "name": "The Spring Festival", "duplicate_of": "a",
                     "rule": "same name, date and city"}]


# ---- the shared mission budget -------------------------------------------------------------------------

def test_parallel_agents_cannot_overspend_together():
    """Three threads each try to reserve $0.40 of a $1.00 mission at the same moment: only two may."""
    mission = llm.MissionBudget(mission_limit=1.0, total_limit=10.0, spent_before=0.0)
    start, allowed = threading.Barrier(3), []

    def agent():
        share = mission.for_agent(0.5)
        start.wait()
        try:
            share.check(0.40)
            allowed.append(True)
        except llm.BudgetExceeded:
            allowed.append(False)

    threads = [threading.Thread(target=agent) for _ in range(3)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(allowed) == [False, True, True]
    assert mission.reserved == pytest.approx(0.80)


def test_paying_releases_the_reservation():
    mission = llm.MissionBudget(mission_limit=1.0, total_limit=10.0, spent_before=0.0)
    share = mission.for_agent(0.25)
    share.check(0.20)
    share.add(0.03)
    assert mission.reserved == 0 and mission.spent == pytest.approx(0.03) and share.spent_in_task == pytest.approx(0.03)
    with pytest.raises(llm.BudgetExceeded, match="agent limit"):
        share.check(0.23)   # 0.03 + 0.23 > 0.25


def test_a_failed_call_does_not_hold_money_forever():
    mission = llm.MissionBudget(mission_limit=1.0, total_limit=10.0, spent_before=0.0)
    share = mission.for_agent()
    share.check(0.60)        # the call then fails: add() never runs
    share.check(0.60)        # the next check drops the old hold first
    assert mission.reserved == pytest.approx(0.60)


def test_a_scout_whose_call_fails_gives_its_hold_back_and_is_marked_failed():
    from cafe_agents.scout import Scout

    class Rec:
        def log(self, *a, **k): ...
        def save_lead(self, lead, q): return "x"

    class Broken:
        def __init__(self):
            self.messages = self

        def create(self, **kw):
            raise RuntimeError("connection dropped")

    mission = llm.MissionBudget(mission_limit=1.0, total_limit=10.0, spent_before=0.0)
    scout = Scout(Broken(), Rec(), mission.for_agent(0.25), today=date(2026, 12, 17))
    assert scout.run("anything") == [] and scout.failed
    assert mission.reserved == 0


def test_the_overall_limit_still_applies():
    mission = llm.MissionBudget(mission_limit=1.0, total_limit=10.0, spent_before=9.95)
    with pytest.raises(llm.BudgetExceeded, match="overall limit"):
        mission.for_agent(0.25).check(0.10)


# ---- the 429 retry -------------------------------------------------------------------------------------

def rate_limited():
    req = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    return anthropic.RateLimitError("slow down", response=httpx.Response(429, request=req), body=None)


class Flaky:
    def __init__(self, fails, error):
        self.calls, self.fails, self.error = 0, fails, error
        self.messages = self

    def create(self, **kw):
        self.calls += 1
        if self.calls <= self.fails:
            raise self.error()
        return "ok"


def test_429_is_retried_twice_then_given_up():
    assert llm.create_with_retry(Flaky(2, rate_limited), waits=(0, 0), model="m") == "ok"
    with pytest.raises(anthropic.RateLimitError):
        llm.create_with_retry(Flaky(3, rate_limited), waits=(0, 0), model="m")


def test_each_call_is_timed_without_the_retry_waits():
    timed = llm.create_timed(Flaky(2, rate_limited), waits=(0.3, 0.3), model="m")
    assert timed.response == "ok" and timed.retries == 2 and timed.duration_ms < 250
    assert timed.latency(includes_search=True) == {"duration_ms": timed.duration_ms, "retries": 2,
                                                   "includes_search": True}


def test_other_errors_are_not_retried():
    client = Flaky(1, lambda: RuntimeError("boom"))
    with pytest.raises(RuntimeError):
        llm.create_with_retry(client, waits=(0, 0), model="m")
    assert client.calls == 1


# ---- a scout keeps to its region --------------------------------------------------------------------

def test_scout_rejects_a_lead_from_another_region():
    from cafe_agents.scout import Scout

    class Rec:
        def log(self, *a, **k): ...
        def save_lead(self, lead, q): return "x"

    scout = Scout(None, Rec(), llm.Budget(0.5, 10, 0), today=date(2026, 12, 17), region="richmond")
    raw = lead("Spring Festival").model_dump(mode="json")
    ok, message = scout.save_lead(raw)
    assert not ok and "covering region richmond" in message
