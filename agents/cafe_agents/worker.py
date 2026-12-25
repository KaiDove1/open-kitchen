"""The worker: runs missions queued from the ops page, one at a time (build step 4).

Run from agents/:   python -m cafe_agents.worker          real scout runs (spends money, within the limits)
                    python -m cafe_agents.worker --fake   a made-up run that costs $0 (for testing the page)
                    python -m cafe_agents.worker --fake --seed-retry   the same, and the checker sends draft 1 back once

Why a worker and not the website starting Python itself: the website never holds the model API key, runs
can't overlap (so the overall spend guard sees every earlier run), and Kai decides when it is switched on.
It checks for a queued mission every few seconds and exits after a while with nothing to do.
"""
from __future__ import annotations

import argparse
import time

from cafe_agents import db, phone
from cafe_agents.fake_model import FakeClient
from cafe_agents.run_scout import real_client, run_mission

POLL_S = 5
IDLE_EXIT_S = 15 * 60
MAX_AGE_MIN = 10   # a mission queued longer ago than this is cancelled, never started


def run_once(conn, fake: bool, seed_retry: bool = False) -> bool:
    """Clean up stuck and stale missions, then claim and run one. Returns True if a mission ran."""
    for mission_id in db.fail_stuck(conn):
        db.log_event(conn, mission_id, "manager", "error",
                     "Mission marked failed: no activity for 15 minutes (its run stopped).")
    for mission_id in db.expire_stale(conn, MAX_AGE_MIN):
        db.log_event(conn, mission_id, "manager", "error",
                     f"Mission cancelled: it waited more than {MAX_AGE_MIN} minutes for the worker.")
    mission = db.claim_next_mission(conn, MAX_AGE_MIN)
    if mission is None:
        return False
    # A real mission is never run on the fake model, and a demo mission never spends money.
    use_fake = fake or mission["is_demo"]
    if mission["is_demo"] != use_fake:
        db.log_event(conn, mission["id"], "manager", "error",
                     "Mission failed: the worker is in demo mode and this mission is real. "
                     "Start the worker without --fake to run it.")
        db.set_status(conn, "missions", mission["id"], "failed")
        _text_kai(conn, mission)
        return True
    print(f"Running mission {mission['id']}{' (demo, $0)' if use_fake else ''}: {mission['prompt']}")
    try:
        # A demo mission whose request says "seed wrong number" shows the checker catching a planted bug ($0).
        seed = use_fake and "seed wrong number" in mission["prompt"].lower()
        client = FakeClient(seed_wrong_number=seed, claim_once=seed_retry) if use_fake else real_client()
        result = run_mission(conn, mission["id"], mission["prompt"], client)
        print(f"  done: {len(result.leads)} leads, {len(result.scores)} scored, ${result.spent_usd:.4f}")
    except BaseException as exc:   # anything, Ctrl+C included: never leave the mission "running"
        _mark_failed(conn, mission["id"], exc)
        print(f"  failed: {type(exc).__name__}")
        if not isinstance(exc, Exception):
            raise   # Ctrl+C still stops the worker
    _text_kai(conn, mission)
    return True


def _text_kai(conn, mission) -> None:
    try:
        outcome = phone.notify_mission(conn, mission["id"], mission["is_demo"])
    except Exception as exc:
        outcome = type(exc).__name__
    print(f"  phone: {outcome}")


def _mark_failed(conn, mission_id: str, exc: BaseException) -> None:
    db.set_status(conn, "missions", mission_id, "failed")   # harmless if run_mission already did it
    db.log_event(conn, mission_id, "manager", "error", f"Mission failed: {type(exc).__name__}")


def main(fake: bool, seed_retry: bool = False) -> None:
    print(f"Worker started ({'demo, $0' if fake else 'real runs'}). Waiting for missions; Ctrl+C to stop.")
    idle_since = time.monotonic()
    with db.connect() as conn:
        db.require_schema(conn)
        while time.monotonic() - idle_since < IDLE_EXIT_S:
            if run_once(conn, fake, seed_retry):
                idle_since = time.monotonic()
            else:
                time.sleep(POLL_S)
    print(f"No missions for {IDLE_EXIT_S // 60} minutes; worker stopped.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--fake", action="store_true", help="made-up runs that cost $0")
    parser.add_argument("--seed-retry", action="store_true",
                        help="demo runs only: the checker sends the first draft back once")
    args = parser.parse_args()
    main(args.fake, args.seed_retry)
