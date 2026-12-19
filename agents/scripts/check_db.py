"""Step 1 check: writes one demo mission and reads it back. The rows stay: events are append-only.

Run from the repo root:   python agents/scripts/check_db.py
Expected last line:        OK: database is ready.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from cafe_agents import db  # noqa: E402


def main() -> None:
    with db.connect() as conn:
        mission_id = db.create_mission(conn, "Test: setup check", "Confirm the database works", is_demo=True)
        task_id = db.create_task(conn, mission_id, "scout", "setup_check", {"region": "test"})
        db.log_event(conn, mission_id, "manager", "mission_started", "Mission received.")
        db.log_event(conn, mission_id, "scout", "task_started", "Scout is leaving the cafe.", task_id=task_id)
        db.log_event(conn, mission_id, "scout", "task_finished", "Scout is back.", task_id=task_id)
        db.set_status(conn, "tasks", task_id, "done")
        db.set_status(conn, "missions", mission_id, "done")
        events = db.events_for_mission(conn, mission_id)
        for e in events:
            print(f"  #{e['id']:>4}  {e['agent']:<8} {e['type']:<16} {e['summary']}")
        assert len(events) == 3, "expected 3 events"
    print("OK: database is ready.")


if __name__ == "__main__":
    main()
