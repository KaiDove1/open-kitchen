from cafe_agents.evals.latency import MIN_FOR_P95, by_agent_and_kind, by_mission, p95, render, summarize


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
