"""Run one scout mission from the command line (build step 3).

Run from agents/:   python -m cafe_agents.run_scout "Charlottesville, March"
Writes a mission, a task, every step to `events`, each lead to `findings`, then prints the leads,
a link check (report only) and the cost of the run.
"""
from __future__ import annotations

import os
import sys
import urllib.request
from dataclasses import dataclass

import anthropic

from cafe_agents import db, llm
from cafe_agents.analyst import EventScore
from cafe_agents.business_data import load_source
from cafe_agents.graph import build_graph
from cafe_agents.scout import EventLead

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


class AnalystDbRecorder:
    def __init__(self, conn, mission_id: str, task_id: str):
        self.conn, self.mission_id, self.task_id = conn, mission_id, task_id

    def log(self, type: str, summary: str, **fields) -> None:
        db.log_event(self.conn, self.mission_id, "analyst", type, summary, task_id=self.task_id, **fields)

    def save_score(self, score: EventScore) -> str:
        data = score.model_dump(mode="json", exclude={"lead_name"})
        return db.save_finding(self.conn, self.mission_id, self.task_id, "analyst", "event_score",
                               score.lead_name, data=data, sources=[], score=score.score)


@dataclass
class MissionResult:
    leads: list[EventLead]
    scores: list[EventScore]
    spent_usd: float


def run_mission(conn, mission_id: str, request: str, client) -> MissionResult:
    """Run scout -> analyst (the LangGraph graph) for a mission that already exists and is marked running."""
    scout_task = db.create_task(conn, mission_id, "scout", "scout_region", {"request": request})
    analyst_task = db.create_task(conn, mission_id, "analyst", "score_leads", {}, parent_task_id=scout_task)
    db.log_event(conn, mission_id, "manager", "mission_started", f"Mission received: {request}")

    budgets: list[llm.Budget] = []
    def make_budget() -> llm.Budget:   # one per agent task; reads the overall spend fresh each time
        budgets.append(llm.Budget.from_env(spent_before_task=db.model_spend_since(conn, SPEND_SINCE)))
        return budgets[-1]

    def set_task(task_id: str, status: str) -> None:
        db.set_status(conn, "tasks", task_id, status)

    graph = build_graph(
        client=client,
        scout_recorder=StatusRecorder(DbRecorder(conn, mission_id, scout_task), lambda: set_task(scout_task, "running")),
        analyst_recorder=StatusRecorder(AnalystDbRecorder(conn, mission_id, analyst_task),
                                        lambda: set_task(analyst_task, "running")),
        manager_log=lambda type, summary, **f: db.log_event(conn, mission_id, "manager", type, summary, **f),
        make_budget=make_budget, source=load_source())
    try:
        state = graph.invoke({"request": request})
    except Exception as exc:   # the agents log their own errors; this catches failures in logging itself
        for task_id in (scout_task, analyst_task):
            set_task(task_id, "failed")
        db.set_status(conn, "missions", mission_id, "failed")
        db.log_event(conn, mission_id, "manager", "error", f"Mission failed: {type(exc).__name__}")
        raise

    leads, scores = state.get("leads", []), state.get("scores", [])
    set_task(scout_task, "done" if leads else "failed")
    # The analyst's task is done only if it scored every lead. The mission stays done if there are leads:
    # they are useful even unscored, and the error event says what went wrong.
    set_task(analyst_task, "cancelled" if not leads else "done" if len(scores) == len(leads) else "failed")
    status = "done" if leads else "failed"
    db.set_status(conn, "missions", mission_id, status)
    spent = sum(b.spent_in_task for b in budgets)
    short = "" if len(leads) >= 5 else " (partial: target was 5)"
    if leads and len(scores) < len(leads):
        short += f" (only {len(scores)} of {len(leads)} scored)"
    db.log_event(conn, mission_id, "manager", "mission_finished",
                 f"Mission finished with {len(leads)} leads{short}, {len(scores)} scored.",
                 payload={"leads": len(leads), "scores": len(scores), "cost_usd": spent})
    return MissionResult(leads, scores, spent)


class StatusRecorder:
    """Wraps a recorder: marks the agent's task running the first time it logs anything."""
    def __init__(self, inner, on_start):
        self.inner, self.on_start, self.started = inner, on_start, False

    def log(self, type: str, summary: str, **fields) -> None:
        if not self.started:
            self.started = True
            self.on_start()
        self.inner.log(type, summary, **fields)

    def __getattr__(self, name):   # save_lead / save_score pass straight through
        if name == "inner":        # not set yet (e.g. while copying): fail instead of looping forever
            raise AttributeError(name)
        return getattr(self.inner, name)


def main(request: str) -> None:
    with db.connect() as conn:
        mission_id = db.create_mission(conn, f"Scout: {request}", request, is_demo=False)
        db.set_status(conn, "missions", mission_id, "running")
        result = run_mission(conn, mission_id, request, real_client())
        overall = db.model_spend_since(conn, SPEND_SINCE)

    print(f"\nMission {mission_id}: {len(result.leads)} leads, ranked by the analyst's score")
    by_name = {s.lead_name: s for s in result.scores}
    ranked = sorted(result.leads, key=lambda l: -(by_name[l.name].score if l.name in by_name else -1))
    for lead in ranked:
        s = by_name.get(lead.name)
        print(f"- [{s.score if s else '--':>3}] {lead.name} | {lead.city} | {lead.start_date or 'date unknown'}"
              f" | {lead.event_type}{f' | band {s.predicted_profit_band}' if s else ''}")
        for r in (s.reasons[1:] + s.risks if s else []):
            print(f"        {r}")
        for src in lead.sources:
            print(f"    [{'OK  ' if link_works(src.url) else 'FAIL'}] {src.url}")
    print(f"\nCost of this run: ${result.spent_usd:.4f} (overall since {SPEND_SINCE}: ${overall:.4f} "
          f"of ${float(os.environ.get('SPEND_LIMIT_USD', '10')):.2f})")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit('Usage: python -m cafe_agents.run_scout "Charlottesville, March"')
    main(sys.argv[1])
