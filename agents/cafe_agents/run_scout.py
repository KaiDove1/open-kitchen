"""Run one scout mission from the command line (build step 3).

Run from agents/:   python -m cafe_agents.run_scout "Charlottesville, March"
Writes a mission, a task, every step to `events`, each lead to `findings`, then prints the leads,
a link check (report only) and the cost of the run.
"""
from __future__ import annotations

import os
import sys
import urllib.request

import anthropic

from cafe_agents import db, llm
from cafe_agents.scout import EventLead, Scout

SPEND_SINCE = os.environ.get("SPEND_SINCE", "2026-12-17")


class DbRecorder:
    def __init__(self, conn, mission_id: str, task_id: str):
        self.conn, self.mission_id, self.task_id = conn, mission_id, task_id

    def log(self, type: str, summary: str, **fields) -> None:
        db.log_event(self.conn, self.mission_id, "scout", type, summary, task_id=self.task_id, **fields)

    def save_lead(self, lead: EventLead, quotes_checked: bool) -> str:
        data = lead.model_dump(mode="json", exclude={"sources"}) | {"quotes_checked_on_page": quotes_checked}
        return db.save_finding(self.conn, self.mission_id, self.task_id, "scout", "event_lead", lead.name,
                               data=data, sources=[s.model_dump() for s in lead.sources], score=lead.confidence)


def link_works(url: str) -> bool:
    """One GET with a short timeout, http(s) only. Many event sites block scripts, so a FAIL needs a human look."""
    if not url.lower().startswith(("http://", "https://")):
        return False
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (link check)"})
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status < 400
    except Exception:
        return False


def real_client():
    # No hidden SDK retries (each could be billed without being recorded), and a firm per-call timeout.
    return anthropic.Anthropic(max_retries=0, timeout=90)


def run_mission(conn, mission_id: str, request: str, client) -> tuple[list[EventLead], llm.Budget]:
    """Run the scout for a mission that already exists and is marked running. Used by main() and the worker."""
    task_id = db.create_task(conn, mission_id, "scout", "scout_region", {"request": request})
    db.set_status(conn, "tasks", task_id, "running")
    db.log_event(conn, mission_id, "manager", "mission_started", f"Mission received: {request}")

    budget = llm.Budget.from_env(spent_before_task=db.model_spend_since(conn, SPEND_SINCE))
    scout = Scout(client, DbRecorder(conn, mission_id, task_id), budget)
    try:
        leads = scout.run(request)
    except Exception as exc:   # Scout.run logs its own errors; this catches failures in logging itself
        db.set_status(conn, "tasks", task_id, "failed")
        db.set_status(conn, "missions", mission_id, "failed")
        db.log_event(conn, mission_id, "manager", "error", f"Mission failed: {type(exc).__name__}")
        raise

    status = "done" if leads else "failed"
    db.set_status(conn, "tasks", task_id, status)
    db.set_status(conn, "missions", mission_id, status)
    short = "" if len(leads) >= scout.target_leads else f" (partial: target was {scout.target_leads})"
    db.log_event(conn, mission_id, "manager", "mission_finished",
                 f"Mission finished with {len(leads)} leads{short}.",
                 payload={"leads": len(leads), "cost_usd": budget.spent_in_task})
    return leads, budget


def main(request: str) -> None:
    with db.connect() as conn:
        mission_id = db.create_mission(conn, f"Scout: {request}", request, is_demo=False)
        db.set_status(conn, "missions", mission_id, "running")
        leads, budget = run_mission(conn, mission_id, request, real_client())

    print(f"\nMission {mission_id}: {len(leads)} leads")
    for lead in leads:
        print(f"- {lead.name} | {lead.city} | {lead.start_date or 'date unknown'} | {lead.event_type}")
        for s in lead.sources:
            print(f"    [{'OK  ' if link_works(s.url) else 'FAIL'}] {s.url}")
    print(f"\nCost of this run: ${budget.spent_in_task:.4f} "
          f"(overall since {SPEND_SINCE}: ${budget.spent_before_task + budget.spent_in_task:.4f} "
          f"of ${budget.total_limit:.2f})")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit('Usage: python -m cafe_agents.run_scout "Charlottesville, March"')
    main(sys.argv[1])
