from __future__ import annotations

import argparse
import math
import os
import statistics
from collections import defaultdict

from cafe_agents import db

MIN_FOR_P95 = 20

QUERY = """
SELECT e.mission_id::text, e.agent, e.type, e.model, e.payload
FROM events e JOIN missions m ON m.id = e.mission_id
WHERE m.is_demo = false AND e.payload ? 'duration_ms'
ORDER BY e.id
"""


TIMELINE_QUERY = """
SELECT e.mission_id::text, e.task_id::text, e.agent, e.created_at
FROM events e JOIN missions m ON m.id = e.mission_id
WHERE m.is_demo = ANY(%s) AND (%s OR m.title NOT LIKE 'Test:%%')
ORDER BY e.created_at, e.id
"""

MISSION_KINDS = {"real": [False], "demo": [True], "all": [False, True]}


def percentile(values: list[float], q: float) -> float:
    ordered = sorted(values)
    return ordered[max(math.ceil(q * len(ordered)), 1) - 1]


def p95(values: list[int]) -> int:
    return percentile(values, 0.95)


def p50_p95(values: list[float]) -> dict:
    row = {"n": len(values), "p50_ms": percentile(values, 0.5), "max_ms": max(values)}
    if len(values) >= MIN_FOR_P95:
        row["p95_ms"] = percentile(values, 0.95)
    return row


def ms_between(earlier, later) -> int:
    return round((later - earlier).total_seconds() * 1000)


def agent_runs(rows: list[dict]) -> dict[tuple[str, str, str], list]:
    runs: dict[tuple[str, str, str], list] = defaultdict(list)
    for row in rows:
        runs[(row["mission_id"], row["agent"], row["task_id"] or "")].append(row["created_at"])
    return {key: sorted(stamps) for key, stamps in runs.items()}


def timeline_by_agent(rows: list[dict]) -> dict[str, dict]:
    walls: dict[str, list[int]] = defaultdict(list)
    gaps: dict[str, list[int]] = defaultdict(list)
    for (_, agent, _), stamps in agent_runs(rows).items():
        walls[agent].append(ms_between(stamps[0], stamps[-1]))
        gaps[agent] += [ms_between(a, b) for a, b in zip(stamps, stamps[1:])]
    return {agent: {"run": p50_p95(walls[agent]), "step": p50_p95(gaps[agent]) if gaps[agent] else None}
            for agent in sorted(walls)}


def timeline_by_mission(rows: list[dict]) -> dict[str, dict]:
    stamps: dict[str, list] = defaultdict(list)
    for row in rows:
        stamps[row["mission_id"]].append(row["created_at"])
    result = {}
    for mission_id, times in stamps.items():
        times = sorted(times)
        gaps = [ms_between(a, b) for a, b in zip(times, times[1:])]
        result[mission_id] = {"events": len(times), "wall_ms": ms_between(times[0], times[-1]),
                              "step": p50_p95(gaps) if gaps else None}
    return result


def show_p95(summary: dict | None) -> str:
    if summary is None:
        return "-"
    return str(summary["p95_ms"]) if "p95_ms" in summary else f"n<{MIN_FOR_P95}"


def render_timeline(rows: list[dict], kind: str, last: int = 10) -> str:
    if not rows:
        return f"No events from {kind} missions yet."
    lines = [f"Time between events, from events.created_at ({kind} missions)",
             "Run = first to last event of one agent's task; step = gap between two events of that task.",
             f"{'agent':<12} {'runs':>5} {'run p50':>9} {'run p95':>9} {'steps':>6} {'step p50':>9} {'step p95':>9}"]
    for agent, s in timeline_by_agent(rows).items():
        run, step = s["run"], s["step"]
        lines.append(f"{agent:<12} {run['n']:>5} {run['p50_ms']:>9} {show_p95(run):>9} "
                     f"{step['n'] if step else 0:>6} {step['p50_ms'] if step else '-':>9} {show_p95(step):>9}")
    missions = timeline_by_mission(rows)
    overall = p50_p95([m["wall_ms"] for m in missions.values()])
    lines += ["", f"Mission wall time over {overall['n']} missions: p50 {overall['p50_ms']} ms, "
                  f"p95 {show_p95(overall)}, max {overall['max_ms']} ms",
              f"Latest {min(last, len(missions))} missions:",
              f"{'mission':<10} {'events':>6} {'wall ms':>9} {'step p50':>9} {'step p95':>9}"]
    for mission_id, m in list(missions.items())[-last:]:
        step = m["step"]
        lines.append(f"{mission_id[:8]:<10} {m['events']:>6} {m['wall_ms']:>9} "
                     f"{step['p50_ms'] if step else '-':>9} {show_p95(step):>9}")
    return "\n".join(lines)


def summarize(values: list[int]) -> dict:
    row = {"n": len(values), "median_ms": statistics.median(values), "max_ms": max(values)}
    if len(values) >= MIN_FOR_P95:
        row["p95_ms"] = p95(values)
    return row


def what_was_timed(row: dict) -> str:
    payload = row["payload"] or {}
    if row["model"]:
        return row["model"] + (" (with web search)" if payload.get("includes_search") else "")
    return f"tool {payload.get('tool', '?')}"


def by_agent_and_kind(rows: list[dict]) -> dict[tuple[str, str], dict]:
    groups: dict[tuple[str, str], list[int]] = defaultdict(list)
    for row in rows:
        groups[(row["agent"], what_was_timed(row))].append(int(row["payload"]["duration_ms"]))
    return {key: summarize(values) for key, values in sorted(groups.items())}


def by_mission(rows: list[dict]) -> dict[str, dict]:
    totals: dict[str, dict] = defaultdict(lambda: {"model_ms": 0, "tool_ms": 0, "model_calls": 0, "tool_calls": 0,
                                                  "retries": 0})
    for row in rows:
        mission = totals[row["mission_id"]]
        kind = "model" if row["model"] else "tool"
        mission[f"{kind}_ms"] += int(row["payload"]["duration_ms"])
        mission[f"{kind}_calls"] += 1
        mission["retries"] += int(row["payload"].get("retries", 0))
    return dict(totals)


def render(rows: list[dict]) -> str:
    if not rows:
        return "No timed calls from real missions yet. Run a real mission first (demo missions are left out)."
    lines = ["Call duration per agent and model or tool (real missions only)",
             f"{'agent':<12} {'model or tool':<40} {'n':>4} {'median ms':>10} {'max ms':>8} {'p95 ms':>8}"]
    for (agent, kind), s in by_agent_and_kind(rows).items():
        p = str(s["p95_ms"]) if "p95_ms" in s else f"n<{MIN_FOR_P95}"
        lines.append(f"{agent:<12} {kind:<40} {s['n']:>4} {s['median_ms']:>10g} {s['max_ms']:>8} {p:>8}")
    lines += ["", "Per mission (sum of timed calls; agents in parallel overlap, so this is not wall time)",
              f"{'mission':<10} {'model calls':>11} {'model ms':>9} {'tool calls':>10} {'tool ms':>8} {'retries':>7}"]
    for mission_id, t in by_mission(rows).items():
        lines.append(f"{mission_id[:8]:<10} {t['model_calls']:>11} {t['model_ms']:>9} {t['tool_calls']:>10} "
                     f"{t['tool_ms']:>8} {t['retries']:>7}")
    return "\n".join(lines)


def load_rows(conn) -> list[dict]:
    cur = conn.execute(QUERY)
    cols = [c.name for c in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def load_timeline(conn, kind: str, include_fixtures: bool = False) -> list[dict]:
    cur = conn.execute(TIMELINE_QUERY, (MISSION_KINDS[kind], include_fixtures))
    cols = [c.name for c in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def default_kind() -> str:
    return "demo" if os.environ.get("DEMO_MODE", "").lower() == "true" else "real"


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m cafe_agents.evals.latency")
    parser.add_argument("--missions", choices=sorted(MISSION_KINDS), default=default_kind(),
                        help="which missions the timeline report reads (default: demo when DEMO_MODE=true, else real)")
    parser.add_argument("--timeline-only", action="store_true")
    parser.add_argument("--last", type=int, default=10, help="how many of the newest missions to list one by one")
    parser.add_argument("--include-fixtures", action="store_true",
                        help="keep missions titled 'Test: ...', which test helpers insert with made-up timestamps")
    args = parser.parse_args(argv)
    with db.connect() as conn:
        if not args.timeline_only:
            print(render(load_rows(conn)))
            print()
        rows = load_timeline(conn, args.missions, args.include_fixtures)
        print(render_timeline(rows, args.missions, args.last))


if __name__ == "__main__":
    main()
