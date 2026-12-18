"""What every eval shares: a held-out view of the demo data, a confidence interval, and saved results."""
from __future__ import annotations

import json
import math
from datetime import date
from pathlib import Path

from cafe_agents.business_data import DemoData, EventSales, SimilarEvent, score_similarity

RESULTS_DIR = Path(__file__).parent / "results"
TASKS_DIR = Path(__file__).parent / "tasks"


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """95% interval for k successes out of n. With small n it is wide, and the table says so."""
    if n == 0:
        return 0.0, 1.0
    p = k / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return max(0.0, centre - half), min(1.0, centre + half)


def save(name: str, result: dict) -> None:
    RESULTS_DIR.mkdir(exist_ok=True)
    (RESULTS_DIR / f"{name}.json").write_text(json.dumps(result, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def load(name: str) -> dict | None:
    path = RESULTS_DIR / f"{name}.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


class HeldOut:
    """The demo data as it looked just before one event: only events strictly earlier, never the event itself.
    Without this, the held-out event is its own best match and the 'forecast' copies the answer."""

    def __init__(self, source: DemoData, before: date, exclude_id: str):
        self.source, self.before, self.exclude_id = source, before, exclude_id
        self.events = [e for e in source.events if e.date < before and e.id != exclude_id]

    def similar_past_events(self, event_type: str, city: str, month: int, attendance: int | None = None,
                            limit: int = 5) -> list[SimilarEvent]:
        scored = []
        for past in self.events:
            score, reasons = score_similarity(past, event_type, city, month, attendance)
            if score > 0:
                scored.append(SimilarEvent(event=past, score=score, reasons=reasons))
        scored.sort(key=lambda s: (-s.score, -s.event.date.toordinal(), s.event.id))
        return scored[:limit]

    def sales_for_event(self, event_id: str) -> EventSales:
        if event_id not in {e.id for e in self.events}:   # the answer, or the future: refused
            raise ValueError("That event is not visible from the held-out date.")
        return self.source.sales_for_event(event_id=event_id)
