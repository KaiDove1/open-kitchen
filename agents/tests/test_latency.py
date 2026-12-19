from datetime import datetime, timedelta

from cafe_agents.evals.latency import (MIN_FOR_P95, by_agent_and_kind, by_mission, p50_p95, p95, percentile, render,
                                       render_timeline, summarize, timeline_by_agent, timeline_by_mission)

START = datetime(2026, 12, 19, 9, 0, 0)


def stamp(mission, agent, task, ms):
    return {"mission_id": mission, "agent": agent, "task_id": task, "created_at": START + timedelta(milliseconds=ms)}


def test_percentile_is_nearest_rank():
    values = list(range(1, 101))
    assert percentile(values, 0.5) == 50 and percentile(values, 0.95) == 95 and percentile(values, 1.0) == 100
    assert percentile([7], 0.5) == 7 and percentile([7], 0.95) == 7
    assert percentile([40, 10, 30, 20], 0.5) == 20 and percentile([40, 10, 30, 20], 0.95) == 40


def test_p50_always_and_p95_only_from_twenty_values():
    assert p50_p95([300, 100, 200]) == {"n": 3, "p50_ms": 200, "max_ms": 300}
    many = p50_p95(list(range(10, 210, 10)))
    assert many["n"] == MIN_FOR_P95 and many["p50_ms"] == 100 and many["p95_ms"] == 190


def test_timeline_per_agent_run_and_step():
    rows = [stamp("m1", "scout", "t1", 0), stamp("m1", "scout", "t1", 400), stamp("m1", "scout", "t1", 1000),
            stamp("m1", "scout", "t2", 100), stamp("m1", "scout", "t2", 300),
            stamp("m1", "manager", "t0", 0)]
    agents = timeline_by_agent(rows)
    assert agents["scout"]["run"] == {"n": 2, "p50_ms": 200, "max_ms": 1000}
    assert agents["scout"]["step"] == {"n": 3, "p50_ms": 400, "max_ms": 600}
    assert agents["manager"]["run"]["p50_ms"] == 0 and agents["manager"]["step"] is None


def test_timeline_per_mission_wall_time():
    rows = [stamp("m1", "scout", "t1", 0), stamp("m1", "analyst", "t2", 2500), stamp("m1", "manager", "t0", 3000),
            stamp("m2", "manager", "t9", 50)]
    missions = timeline_by_mission(rows)
    assert missions["m1"] == {"events": 3, "wall_ms": 3000, "step": {"n": 2, "p50_ms": 500, "max_ms": 2500}}
    assert missions["m2"] == {"events": 1, "wall_ms": 0, "step": None}


def test_render_timeline():
    assert "No events from demo missions" in render_timeline([], "demo")
    text = render_timeline([stamp("abcdef1234", "scout", "t1", 0), stamp("abcdef1234", "scout", "t1", 900)], "demo")
    assert "scout" in text and "abcdef12" in text and "p50 900 ms" in text and "n<20" in text


def row(mission, agent, ms, model=None, **payload):
    return {"mission_id": mission, "agent": agent, "type": "thought" if model else "tool_result", "model": model,
            "payload": {"duration_ms": ms, **payload}}


def test_median_and_max_and_no_p95_below_twenty_calls():
    s = summarize([300, 100, 200, 900])
    assert s == {"n": 4, "median_ms": 250, "max_ms": 900}


def test_p95_appears_from_twenty_calls():
    values = list(range(1, MIN_FOR_P95 + 1))
    assert summarize(values)["p95_ms"] == 19 and p95(list(range(1, 101))) == 95


def test_groups_by_agent_and_model_or_tool():
    rows = [row("m1", "scout", 4000, "claude-haiku-5-5", retries=1, includes_search=True),
            row("m1", "scout", 6000, "claude-haiku-5-5", retries=0, includes_search=True),
            row("m1", "checker", 900, "claude-opus-5-5", retries=0),
            row("m1", "analyst", 12, tool="calendar"),
            row("m2", "analyst", 20, tool="calendar")]
    groups = by_agent_and_kind(rows)
    assert groups[("scout", "claude-haiku-5-5 (with web search)")] == {"n": 2, "median_ms": 5000, "max_ms": 6000}
    assert groups[("analyst", "tool calendar")]["n"] == 2
    totals = by_mission(rows)
    assert totals["m1"] == {"model_ms": 10900, "tool_ms": 12, "model_calls": 3, "tool_calls": 1, "retries": 1}
    assert totals["m2"]["tool_ms"] == 20 and totals["m2"]["model_calls"] == 0


def test_render_works_with_no_rows_and_with_rows():
    assert "No timed calls" in render([])
    text = render([row("abcdef1234", "checker", 900, "claude-opus-5-5", retries=0)])
    assert "claude-opus-5-5" in text and "n<20" in text and "abcdef12" in text
