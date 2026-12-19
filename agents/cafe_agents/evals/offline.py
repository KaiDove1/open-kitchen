from __future__ import annotations

import argparse
import sys

from cafe_agents.evals.backtest import HOLDOUT_WEEKS, forecaster_holdout
from cafe_agents.evals.common import save
from cafe_agents.evals.pricer_properties import pricer_properties
from cafe_agents.evals.scout_recall import scout_recall


def run(weeks: int = HOLDOUT_WEEKS) -> dict:
    return {"scout_recall_harness": scout_recall(), "forecaster_holdout": forecaster_holdout(weeks=weeks),
            "pricer_properties": pricer_properties()}


def table(r: dict) -> str:
    rows = [("Eval", "Method", "Result", "Kind")]
    s = r["scout_recall_harness"]
    rows.append(("Scout recall", "recorded run on the invented fixture",
                 f"harness OK: {s['proposed_by_recorded_model']} proposed, {s['rejected_by_scout_code']} rejected "
                 f"by scout code, ${s['spent_usd']:.2f}; recall figure waiting on the owner's list",
                 "harness check, no result reported"))
    h = r["forecaster_holdout"]
    for method, m in h["by_method"].items():
        rows.append((f"Forecaster holdout ({h['holdout_weeks']} wk)", method,
                     f"MAPE total {m['mape_total_cups_pct']}%, per drink {m['mape_cups_per_drink_pct']}%; "
                     f"within 10%: {m['total_within_10pct']}; within 20%: {m['total_within_20pct']}",
                     "pipeline check, demo data"))
    p = r["pricer_properties"]
    rows.append(("Pricer properties", f"{p['cases']} seeded random plans, {p['priced_items']} prices",
                 f"violations: {p['violations']}; with a competitor range: {p['items_with_competitor_range']}; "
                 f"raised to the floor: {p['items_raised_to_floor']}", "property check, invented inputs"))
    widths = [max(len(row[i]) for row in rows) for i in range(4)]
    lines = [" | ".join(c.ljust(w) for c, w in zip(row, widths)) for row in rows]
    lines.insert(1, "-+-".join("-" * w for w in widths))
    return "\n".join(lines)


def failures(r: dict) -> list[str]:
    found = []
    if r["pricer_properties"]["violations"]:
        found.append(f"pricer: {r['pricer_properties']['violations_by_rule']}")
    if r["scout_recall_harness"]["scout_failed"]:
        found.append("scout: the recorded run ended on an error")
    if r["scout_recall_harness"]["spent_usd"]:
        found.append("scout: the recorded run spent money")
    return found


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m cafe_agents.evals.offline",
                                     description="Offline evals on demo data and invented fixtures, $0, no network.")
    parser.add_argument("--weeks", type=int, default=HOLDOUT_WEEKS)
    parser.add_argument("--save", action="store_true")
    args = parser.parse_args(argv)
    results = run(args.weeks)
    print(table(results))
    if args.save:
        for name, result in results.items():
            save(name, result)
    found = failures(results)
    for f in found:
        print(f"FAILED {f}", file=sys.stderr)
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
