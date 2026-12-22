"""Run one mission from the command line (build step 3; manager, parallel scouts and analyst since steps 5-6).

Run from agents/:   python -m cafe_agents.run_scout "Charlottesville, March"
Writes a mission, its tasks, every step to `events`, each lead and score to `findings`, then prints the leads
ranked by score, a link check (report only) and the cost of the run.
"""
from __future__ import annotations

import os
import sys
import urllib.request
from dataclasses import dataclass

import anthropic

from cafe_agents import db, llm, tracing
from cafe_agents.analyst import EventScore
from cafe_agents.business_data import load_source
from cafe_agents.checker import CheckResult
from cafe_agents.fake_model import FakeClient, seed_wrong_number
from cafe_agents.graph import build_graph
from cafe_agents.mcp_security import db_audit
from cafe_agents.menu import MenuItem
from cafe_agents.pricer import PricePlan
from cafe_agents.robots import RobotsCheck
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


class MenuDbRecorder:
    def __init__(self, conn, mission_id: str, task_id: str):
        self.conn, self.mission_id, self.task_id = conn, mission_id, task_id

    def log(self, type: str, summary: str, **fields) -> None:
        db.log_event(self.conn, self.mission_id, "menu", type, summary, task_id=self.task_id, **fields)

    def save_menu_item(self, item: MenuItem) -> str:
        data = item.model_dump(mode="json", exclude={"source"}) | {"quotes_checked_on_page": True}
        return db.save_finding(self.conn, self.mission_id, self.task_id, "menu", "menu_item",
                               f"{item.cafe_name}: {item.menu_name}", data=data,
                               sources=[item.source.model_dump()], score=None)


class PricerDbRecorder:
    def __init__(self, conn, mission_id: str, task_id: str):
        self.conn, self.mission_id, self.task_id = conn, mission_id, task_id

    def log(self, type: str, summary: str, **fields) -> None:
        db.log_event(self.conn, self.mission_id, "pricer", type, summary, task_id=self.task_id, **fields)

    def save_price_plan(self, plan: PricePlan) -> str:
        return db.save_finding(self.conn, self.mission_id, self.task_id, "pricer", "price_plan",
                               f"Price plan for {plan.lead_name}", data=plan.model_dump(mode="json"),
                               sources=[], score=None)


class FindingDbRecorder:
    """For agents that save one finding of their own kind (forecaster, drafter: step 8)."""
    def __init__(self, conn, mission_id: str, task_id: str, agent: str):
        self.conn, self.mission_id, self.task_id, self.agent = conn, mission_id, task_id, agent

    def log(self, type: str, summary: str, **fields) -> None:
        db.log_event(self.conn, self.mission_id, self.agent, type, summary, task_id=self.task_id, **fields)

    def save(self, kind: str, title: str, data: dict) -> str:
        return db.save_finding(self.conn, self.mission_id, self.task_id, self.agent, kind, title, data=data,
                               sources=[], score=None)


class DbStore:
    """How the checker reads findings: straight from the database, by id (step 9)."""
    def __init__(self, conn):
        self.conn = conn

    def finding(self, finding_id: str) -> dict | None:
        return db.get_finding(self.conn, finding_id)


@dataclass
class MissionResult:
    leads: list[EventLead]
    scores: list[EventScore]
    spent_usd: float
    price_plan: PricePlan | None = None
    draft_text: str | None = None
    check: CheckResult | None = None
    approval_id: str | None = None


SCOUT_LIMIT_USD = float(os.environ.get("SCOUT_LIMIT_USD", "0.25"))   # each scout's share of the mission
# The menu agent's share (step 7). $0.15 was too tight: read pages push the context past 100K tokens, where the
# worst-case check prices the next call at 5x, so the first real run stopped after spending only $0.04.
MENU_LIMIT_USD = float(os.environ.get("MENU_LIMIT_USD", "0.25"))
DRAFTER_LIMIT_USD = float(os.environ.get("DRAFTER_LIMIT_USD", "0.05"))   # one short paragraph (step 8)
# Up to two Opus claim checks (D-043): each reserves about $0.045 before it runs, a typical one costs about $0.0034.
CHECKER_LIMIT_USD = float(os.environ.get("CHECKER_LIMIT_USD", "0.06"))
MISSION_TARGET = 5


def run_mission(conn, mission_id: str, request: str, client) -> MissionResult:
    with tracing.mission(mission_id):
        return _run_mission(conn, mission_id, request, client)


def _run_mission(conn, mission_id: str, request: str, client) -> MissionResult:
    """Run manager -> parallel scouts -> merge -> analyst (the LangGraph graph) for a mission that already exists
    and is marked running. `client` is the model client; a fake one gives each scout its own copy (for_scout)."""
    manager_task = db.create_task(conn, mission_id, "manager", "plan_mission", {"request": request})
    analyst_task = db.create_task(conn, mission_id, "analyst", "score_leads", {}, parent_task_id=manager_task)
    db.log_event(conn, mission_id, "manager", "mission_started", f"Mission received: {request}",
                 task_id=manager_task)
    db.set_status(conn, "tasks", manager_task, "running")

    # One budget for the whole mission, shared by agents that run at the same time (llm.MissionBudget).
    budget = llm.MissionBudget.from_env(spent_before=db.model_spend_since(conn, SPEND_SINCE))
    scout_tasks: list[str] = []

    def set_task(task_id: str, status: str) -> None:
        db.set_status(conn, "tasks", task_id, status)

    def on_plan(assignments) -> None:   # one task row per scout, so the page can show who is working
        for a in assignments:
            scout_tasks.append(db.create_task(conn, mission_id, "scout", "scout_region",
                                              {"region": a.region, "focus": a.focus, "request": a.request},
                                              parent_task_id=manager_task))

    def scout_parts(i: int):
        task = scout_tasks[i]
        recorder = StatusRecorder(DbRecorder(conn, mission_id, task), lambda: set_task(task, "running"))
        return recorder, budget.for_agent(SCOUT_LIMIT_USD)

    def analyst_parts():
        recorder = StatusRecorder(AnalystDbRecorder(conn, mission_id, analyst_task),
                                  lambda: set_task(analyst_task, "running"))
        return recorder, budget.for_agent()   # whatever the scouts left of the mission budget

    # The menu agent and the pricer get a task row only when the mission reaches them.
    later_tasks: dict[str, str] = {}

    def later_task(agent: str, kind: str) -> str:
        if agent not in later_tasks:
            later_tasks[agent] = db.create_task(conn, mission_id, agent, kind, {}, parent_task_id=manager_task)
        return later_tasks[agent]

    def menu_parts():
        task = later_task("menu", "collect_menu_prices")
        return (StatusRecorder(MenuDbRecorder(conn, mission_id, task), lambda: set_task(task, "running")),
                budget.for_agent(MENU_LIMIT_USD))

    def pricer_parts():
        task = later_task("pricer", "price_plan")
        return StatusRecorder(PricerDbRecorder(conn, mission_id, task), lambda: set_task(task, "running"))

    def forecaster_parts():
        task = later_task("forecaster", "forecast")
        return StatusRecorder(FindingDbRecorder(conn, mission_id, task, "forecaster"), lambda: set_task(task, "running"))

    def drafter_parts():
        task = later_task("drafter", "draft_application")
        return (StatusRecorder(FindingDbRecorder(conn, mission_id, task, "drafter"), lambda: set_task(task, "running")),
                budget.for_agent(DRAFTER_LIMIT_USD))

    def checker_parts():
        task = later_task("checker", "check_draft")
        return (StatusRecorder(FindingDbRecorder(conn, mission_id, task, "checker"), lambda: set_task(task, "running")),
                budget.for_agent(CHECKER_LIMIT_USD), DbStore(conn), mission_id)

    tamper = tamper_for(client)

    def client_for(who):
        if who == "menu":
            return client.for_menu() if hasattr(client, "for_menu") else client
        return client.for_scout(who.region) if who and hasattr(client, "for_scout") else client

    graph = build_graph(
        client_for=client_for, on_plan=on_plan, scout_parts=scout_parts, analyst_parts=analyst_parts,
        manager_log=lambda type, summary, **f: db.log_event(conn, mission_id, "manager", type, summary,
                                                            task_id=manager_task, **f),
        source=load_source(), menu_parts=menu_parts, pricer_parts=pricer_parts,
        robots=getattr(client, "robots", None) or RobotsCheck(),
        forecaster_parts=forecaster_parts, drafter_parts=drafter_parts, checker_parts=checker_parts,
        tamper_draft=tamper, mcp_audit=db_audit(conn, mission_id))
    try:
        state = graph.invoke({"request": request}, config={"max_concurrency": 3})
    except Exception as exc:   # the agents log their own errors; this catches failures in logging itself
        for task_id in (manager_task, *scout_tasks, analyst_task, *later_tasks.values()):
            set_task(task_id, "failed")
        db.set_status(conn, "missions", mission_id, "failed")
        db.log_event(conn, mission_id, "manager", "error", f"Mission failed: {type(exc).__name__}",
                     task_id=manager_task)
        raise

    leads, scores = state.get("leads", []), state.get("scores", [])
    # A scout failed only if its run ended on an error; finding nothing in a region is a normal result.
    failed = set(state.get("scouts_failed", []))
    for i, task_id in enumerate(scout_tasks):
        set_task(task_id, "failed" if i in failed else "done")
    # The analyst's task is done only if it scored every lead. The mission stays done if there are leads:
    # they are useful even unscored, and the error event says what went wrong.
    set_task(analyst_task, "cancelled" if not leads else "done" if len(scores) == len(leads) else "failed")
    plan = state.get("price_plan")
    if "menu" in later_tasks:   # the menu agent "failing" only means fewer prices; the pricer still ran
        set_task(later_tasks["menu"], "failed" if state.get("menu_failed") else "done")
    if "pricer" in later_tasks:
        set_task(later_tasks["pricer"], "done" if plan else "failed")
    for agent, key in (("forecaster", "forecast"), ("drafter", "draft")):
        if agent in later_tasks:
            set_task(later_tasks[agent], "done" if state.get(key) else "failed")
    draft, check = state.get("draft"), state.get("check")
    if "checker" in later_tasks:   # the checker's task is done when it gave a verdict, whatever the verdict
        set_task(later_tasks["checker"], "done" if check else "failed")
    approval_id = None
    if draft and check and check.verdict == "passed" and check.draft_id == state.get("draft_id"):
        # Only a draft that passed can be approved. Approving sends nothing: Kai pastes the text himself (D-038).
        # The hash is of the text the checker read from the database, so the approval is for what was checked.
        gaps = f", incomplete: no {' and no '.join(draft.missing)}" if draft.missing else ""
        unread = ", lead source page never read: open it first" if check.flags else ""
        approval_id = db.create_approval(
            conn, mission_id, later_tasks.get("checker"), "send_application",
            f"Approve the application for {draft_lead_name(state)} (checked{gaps}{unread}; nothing is sent).",
            {"draft_id": check.draft_id, "check_id": state.get("check_id"), "lead_id": draft.lead_id,
             "price_plan_id": draft.inputs.get("price_plan_id"), "text_sha256": check.text_sha256,
             "missing": draft.missing, "flags": check.flags})
        db.log_event(conn, mission_id, "checker", "approval_requested",
                     "The checked application waits for Kai's approval.",
                     task_id=later_tasks.get("checker"), payload={"approval_id": approval_id})
    set_task(manager_task, "done")
    db.set_status(conn, "missions", mission_id,
                  "failed" if not leads else "waiting_approval" if approval_id else "done")
    dups = len(state.get("duplicates", []))
    short = "" if len(leads) >= MISSION_TARGET else f" (partial: target was {MISSION_TARGET})"
    if leads and len(scores) < len(leads):
        short += f" (only {len(scores)} of {len(leads)} scored)"
    priced = f", {len(plan.items)} drinks priced" if plan else ""
    priced += ", an application drafted (not sent)" if draft else ""
    if check:
        priced += {"passed": " and checked: it waits for approval",
                   "retry": " (check unfinished)", "needs_human": " but the check needs a person"}[check.verdict]
    db.log_event(conn, mission_id, "manager", "mission_finished",
                 f"Mission finished with {len(leads)} leads from {len(scout_tasks)} scouts{short}, "
                 f"{dups} duplicates merged, {len(scores)} scored{priced}.",
                 task_id=manager_task,
                 payload={"leads": len(leads), "scouts": len(scout_tasks), "duplicates": dups,
                          "scores": len(scores), "menu_items": len(state.get("menu_items", [])),
                          "priced": len(plan.items) if plan else 0, "forecast": bool(state.get("forecast")),
                          "draft": bool(draft), "drafts": state.get("attempts", 0),
                          "check": check.verdict if check else None, "approval_id": approval_id,
                          "cost_usd": budget.spent})
    return MissionResult(leads, scores, budget.spent, plan, draft.text if draft else None, check, approval_id)


def tamper_for(client):
    """A wrong number seeded on purpose, so the checker's catch can be shown: fake ($0) clients only. Anything else,
    even an object that claims seed_wrong_number, gets None."""
    return seed_wrong_number if type(client) is FakeClient and client.seed_wrong_number is True else None


def draft_lead_name(state) -> str:
    lead_ids, leads = state.get("lead_ids", []), state.get("leads", [])
    draft = state.get("draft")
    return next((l.name for l, i in zip(leads, lead_ids) if draft and i == draft.lead_id), "the top lead")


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
        db.require_schema(conn)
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
    if result.price_plan:
        print(f"\nPrice plan for {result.price_plan.lead_name} (proposal only; nothing changes a price):")
        for i in result.price_plan.items:
            flags = f" [{', '.join(i.flags)}]" if i.flags else ""
            print(f"- {i.drink}: ${i.current_price:.2f} -> ${i.proposed_price:.2f}{flags} | {i.reason}")
    if result.draft_text:
        print("\nDraft application (not sent):\n")
        print(result.draft_text)
    if result.check:
        print(f"\nCheck: {result.check.verdict}" + "".join(f"\n- {p.text}" for p in result.check.problems))
        if result.approval_id:
            print(f"Waiting for your approval on the ops page (approval {result.approval_id[:8]}).")
    print(f"\nCost of this run: ${result.spent_usd:.4f} (overall since {SPEND_SINCE}: ${overall:.4f} "
          f"of ${float(os.environ.get('SPEND_LIMIT_USD', '10')):.2f})")


if __name__ == "__main__":
    # A real run costs money, so anything that looks like an option only prints the usage.
    if len(sys.argv) != 2 or not sys.argv[1].strip() or sys.argv[1].startswith("-"):
        sys.exit('Usage: python -m cafe_agents.run_scout "Charlottesville, March"   (a real, paid run)')
    main(sys.argv[1])
