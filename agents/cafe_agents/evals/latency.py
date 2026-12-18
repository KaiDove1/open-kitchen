from __future__ import annotations

import math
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


def p95(values: list[int]) -> int:
    ordered = sorted(values)
    return ordered[math.ceil(0.95 * len(ordered)) - 1]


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


def main() -> None:
    with db.connect() as conn:
        print(render(load_rows(conn)))


if __name__ == "__main__":
    main()
