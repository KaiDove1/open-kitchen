"""Step 10 evals, at $0: the leak guard, the code layer, the counting and the table (D-039)."""
import subprocess
import sys
from pathlib import Path

from types import SimpleNamespace

import pytest

from cafe_agents.business_data import DemoData
from cafe_agents.checker import Checker
from cafe_agents.llm import Budget
from cafe_agents.evals import run_all
from cafe_agents.evals.backtest import _pairs, analyst_backtest, forecaster_backtest
from cafe_agents.evals.checker_eval import CLEAN, SEEDED, code_layer, model_cases, summarize
from cafe_agents.evals.common import HeldOut, wilson

AGENTS = Path(__file__).resolve().parents[1]


def test_held_out_hides_the_event_and_the_future():
    data = DemoData()
    event = sorted(data.events, key=lambda e: e.date)[15]
    held = HeldOut(data, event.date, event.id)
    assert all(e.date < event.date and e.id != event.id for e in held.events)
    assert event.id not in {s.event.id for s in held.similar_past_events(event.event_type, event.city, 5, limit=30)}
    with pytest.raises(ValueError):
        held.sales_for_event(event.id)   # the answer is refused


def test_backtests_run_and_are_labelled_as_pipeline_checks():
    fc, an = forecaster_backtest(), analyst_backtest()
    assert fc["forecast"] + fc["skipped_too_little_history"] == fc["events"]
    assert "not accuracy" in fc["kind"] and "not accuracy" in an["kind"]


def test_pairs_counts_right_wrong_and_ties():
    assert _pairs([(10, 0), (20, 1), (20, 2), (5, 2)]) == (2, 2, 1)


def test_code_layer_catches_every_seed_and_passes_every_clean_letter():
    r = code_layer()
    assert r["seeded_caught"] == f"{len(SEEDED)} of {len(SEEDED)}" and not r["seeded_wrong_kind"]
    assert r["clean_passed"] == f"{len(CLEAN)} of {len(CLEAN)}"


def test_every_model_task_passes_the_code_checks():
    tasks = model_cases()   # raises if a paragraph would never reach the model
    assert {t["label"] for t in tasks} == {"clean", "claim"}


def test_summarize_counts_runs():
    tasks = [{"id": "a", "label": "claim", "writer": "w"}, {"id": "b", "label": "clean", "writer": "w"}]
    s = summarize(tasks, {"a": ["flagged", "passed", "flagged"], "b": ["passed", "flagged", "error"]}, 3)
    assert s["claims_caught_runs"] == "2 of 3" and s["claims_caught_all_runs"] == "0 of 1"
    assert s["clean_false_alarm_runs"] == "1 of 3" and s["errors"] == "1 of 6"
    assert s["missed"] == ["a"] and s["false_alarms"] == ["b"]


def test_wilson_is_wide_for_small_samples():
    low, high = wilson(15, 15)
    assert 0.78 < low < 0.82 and high == 1.0


def test_render_without_model_results_says_not_run():
    md = run_all.render({"checker_code": code_layer(), "forecaster_backtest": forecaster_backtest(),
                         "analyst_backtest": analyst_backtest()})
    assert "not run yet (`--live`)" in md and "waiting on Kai's known-events list" in md
    assert "%" not in md.split("## Notes")[0].replace("95% interval", "")   # counts, not bare percentages


class _Capture:
    """A client that records the request and answers 'no claims'."""
    def __init__(self):
        self.requests = []
        self.messages = self

    def create(self, **request):
        self.requests.append(request)
        usage = SimpleNamespace(input_tokens=300, output_tokens=10, cache_creation_input_tokens=0,
                                cache_read_input_tokens=0)
        return SimpleNamespace(content=[SimpleNamespace(type="text", text='{"unsupported_claims": []}')],
                               usage=usage, stop_reason="end_turn")


@pytest.mark.parametrize("model", ["claude-haiku-5-5", "claude-opus-5-5"])
def test_checker_sends_the_right_settings_per_model(model):
    client, logged = _Capture(), []
    rec = SimpleNamespace(log=lambda type, summary, **f: logged.append(f))
    budget = Budget(task_limit=1.0, total_limit=10.0, spent_before_task=0.0)
    problems = Checker(client, rec, budget, store=None, model=model)._claim_check("A plain paragraph about a market.")
    req = client.requests[0]
    assert problems == [] and req["model"] == model
    claim_format = {"type": "json_schema", "schema": {
        "type": "object", "title": "ClaimReply", "additionalProperties": False, "required": ["unsupported_claims"],
        "properties": {"unsupported_claims": {"type": "array", "title": "Unsupported Claims",
                                              "items": {"type": "string"}}}}}
    if model == "claude-haiku-5-5":
        assert req["max_tokens"] == 200 and req["thinking"] == {"type": "disabled"}
        assert req["output_config"] == {"format": claim_format}
    else:
        assert req["max_tokens"] == 2000 and "thinking" not in req
        assert req["output_config"] == {"effort": "low", "format": claim_format}
    call = [f for f in logged if f.get("model")][0]
    assert call["model"] == model and call["cost_usd"] > 0
    assert call["payload"]["stop_reason"] == "end_turn" and call["payload"]["retries"] == 0
    assert isinstance(call["payload"]["duration_ms"], int)


def _stopped(stop_reason, text=""):
    usage = SimpleNamespace(input_tokens=300, output_tokens=2000, cache_creation_input_tokens=0,
                            cache_read_input_tokens=0)
    reply = SimpleNamespace(content=[SimpleNamespace(type="text", text=text)], usage=usage, stop_reason=stop_reason)
    return SimpleNamespace(messages=SimpleNamespace(create=lambda **r: reply))


@pytest.mark.parametrize("stop_reason, text, cause", [
    ("max_tokens", '{"unsupported_claims": ["awa', "max_tokens"),
    ("refusal", "", "refusal"),
    ("end_turn", '{"claims": []}', "reply did not match the schema")])
def test_an_unavailable_claim_check_logs_its_cause_and_needs_a_person(stop_reason, text, cause):
    logged = []
    rec = SimpleNamespace(log=lambda type, summary, **f: logged.append((type, summary, f)))
    budget = Budget(task_limit=1.0, total_limit=10.0, spent_before_task=0.0)
    problems = Checker(_stopped(stop_reason, text), rec, budget, store=None)._claim_check("A plain paragraph.")
    assert [p.kind for p in problems] == ["review_unavailable"]
    paid = [f for _, _, f in logged if f.get("model")]
    assert paid and paid[0]["cost_usd"] > 0
    unavailable = [f["payload"] for _, _, f in logged if f.get("payload", {}).get("claim_check") == "unavailable"]
    assert unavailable == [{"claim_check": "unavailable", "cause": cause}]


def test_run_all_refuses_unknown_options():
    r = subprocess.run([sys.executable, "-m", "cafe_agents.evals.run_all", "--help"], cwd=AGENTS,
                       capture_output=True, text=True)
    assert r.returncode != 0 and "Unknown option" in r.stderr
