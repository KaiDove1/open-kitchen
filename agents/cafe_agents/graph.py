"""The mission as a LangGraph graph: manager -> scouts in parallel -> merge -> analyst (build steps 5 and 6).

LangGraph holds the shared state (what each step found) and decides which step runs next. Each node is an
ordinary agent from this package; every node logs its own steps to `events`, and each handoff is logged too, so
the ops page shows who passed what to whom. No checkpointer: `events` is already the record.

    START -> manager --Send x3--> scout | scout | scout -> merge -> (no leads? END) -> analyst
          -> (no scores? END) -> menu agent (top lead's city) -> pricer (code)               [menu + pricer: step 7]
          -> forecaster (code) -> drafter (template + one Haiku paragraph)                   [step 8]
          -> checker (code + Opus claim check) -> passed / needs a human: END [step 9]
                                                -> paragraph problem: back to the drafter (at most 3 drafts)

`Send` starts one scout per assignment. LangGraph runs them in the same step, in parallel threads (at most
`max_concurrency` at once, set when the graph is invoked). Parallel branches all write `found`, so it needs a
reducer (`operator.add`: the lists are joined) or LangGraph refuses the second write.
"""
from __future__ import annotations

import operator
from datetime import date
from typing import Annotated, Callable, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from cafe_agents import checker, drafter, forecaster, manager, pricer
from cafe_agents.analyst import Analyst, EventScore
from cafe_agents.business_data import BusinessData
from cafe_agents.fake_model import FakeClient
from cafe_agents.menu import MenuAgent
from cafe_agents.scout import EventLead, Scout
from cafe_agents.tracing import traced_node

SCOUT_SEARCHES, SCOUT_TARGET = 6, 3   # each scout covers less ground than the single scout of step 3
MAX_DRAFTS = 3   # step 9: the first draft and at most two retries; the third uses the template paragraph


class MissionState(TypedDict, total=False):
    request: str
    assignments: list[manager.Assignment]
    found: Annotated[list, operator.add]   # (scout index, order, lead, finding id) from every scout
    scouts_failed: Annotated[list, operator.add]   # index of each scout whose run ended on an error
    leads: list[EventLead]                 # merged: one per event
    lead_ids: list[str]
    duplicates: list[dict]
    scores: list[EventScore]
    menu_items: list                       # (finding id, MenuItem) the menu agent saved (step 7)
    menu_failed: bool
    price_plan: pricer.PricePlan
    price_plan_id: str
    forecast: forecaster.Forecast          # step 8
    forecast_id: str
    draft: drafter.Draft | None
    draft_id: str | None
    attempts: int                          # step 9: drafts written so far (at most MAX_DRAFTS)
    check: checker.CheckResult | None      # the last check (None after a drafter error)
    check_id: str


class ScoutInput(TypedDict):
    index: int
    assignment: manager.Assignment


def build_graph(*, client_for: Callable, on_plan: Callable, scout_parts: Callable, analyst_parts: Callable,
                manager_log: Callable, source: BusinessData, today: date | None = None,
                menu_parts: Callable | None = None, pricer_parts: Callable | None = None,
                robots: Callable[[str], bool] | None = None,
                forecaster_parts: Callable | None = None, drafter_parts: Callable | None = None,
                checker_parts: Callable | None = None, tamper_draft: Callable | None = None,
                mcp_audit: Callable | None = None):
    """client_for(assignment, None for the analyst, or "menu") -> model client; on_plan(assignments) creates the
    task rows; scout_parts(i), analyst_parts() and menu_parts() -> (recorder, budget); pricer_parts() -> recorder.
    Without menu_parts the mission ends after the analyst (as in step 6); without forecaster_parts, after the
    pricer (step 7). forecaster_parts() -> recorder; drafter_parts() -> (recorder, budget). Their recorders
    have save(kind, title, data) -> finding id. checker_parts() -> (recorder, budget, store, mission_id), where
    store.finding(id) reads a finding back from the database (step 9). tamper_draft is for $0 demo runs only."""

    def manager_node(state: MissionState) -> MissionState:
        assignments = manager.plan_scouts(state["request"])
        on_plan(assignments)
        manager_log("thought", f"Manager sends {len(assignments)} scouts: "
                               + "; ".join(a.label() for a in assignments) + ".",
                    payload={"assignments": [a.__dict__ for a in assignments]})
        return {"assignments": assignments}

    def send_scouts(state: MissionState) -> list[Send]:
        return [Send("scout", {"index": i, "assignment": a}) for i, a in enumerate(state["assignments"])]

    def scout_node(task: ScoutInput) -> MissionState:
        a = task["assignment"]
        recorder, budget = scout_parts(task["index"])
        scout = Scout(client_for(a), recorder, budget, today=today, max_searches=SCOUT_SEARCHES,
                      target_leads=SCOUT_TARGET, region=a.region)
        leads = scout.run(a.request)
        return {"found": [(task["index"], n, lead, lead_id)
                          for n, (lead, lead_id) in enumerate(zip(leads, scout.saved_ids))],
                "scouts_failed": [task["index"]] if scout.failed else []}

    def merge_node(state: MissionState) -> MissionState:
        found = sorted(state.get("found", []), key=lambda f: (f[0], f[1]))   # same order every run
        kept, duplicates = manager.merge([(lead, lead_id) for _, _, lead, lead_id in found])
        manager_log("handoff", f"Scouts hand {len(found)} leads to the manager: {len(kept)} events, "
                               f"{len(duplicates)} duplicates merged.",
                    payload={"from": "scout", "to": "manager", "found": len(found),
                             "kept": [i for _, i in kept], "duplicates": duplicates})
        return {"leads": [lead for lead, _ in kept], "lead_ids": [i for _, i in kept], "duplicates": duplicates}

    def analyst_node(state: MissionState) -> MissionState:
        manager_log("handoff", f"Manager hands {len(state['leads'])} leads to the analyst.",
                    payload={"from": "manager", "to": "analyst", "lead_ids": state["lead_ids"]})
        recorder, budget = analyst_parts()
        analyst = Analyst(client_for(None), recorder, budget, source, today=today, audit=mcp_audit)
        return {"scores": analyst.run(state["leads"], state["lead_ids"])}

    def after_merge(state: MissionState) -> str:
        return "analyst" if state.get("leads") else END

    def top_lead(state: MissionState) -> tuple[EventLead, str] | None:
        """The highest score among scored leads; on a tie, the lead that comes first in the merged list."""
        ids = state.get("lead_ids", [])
        by_id = dict(zip(ids, state.get("leads", [])))
        scored = [s for s in state.get("scores", []) if s.lead_id in by_id]
        if not scored:
            return None
        best = min(scored, key=lambda s: (-s.score, ids.index(s.lead_id)))
        return by_id[best.lead_id], best.lead_id

    def menu_node(state: MissionState) -> MissionState:
        lead, lead_id = top_lead(state)
        manager_log("handoff", f"Manager sends the menu agent to {lead.city} for the top lead, {lead.name}.",
                    payload={"from": "manager", "to": "menu", "lead_ids": [lead_id], "city": lead.city})
        recorder, budget = menu_parts()
        try:   # the agent logs its own errors; this catches a failure before its loop starts
            agent = MenuAgent(client_for("menu"), recorder, budget, city=lead.city, robots=robots, today=today)
        except Exception as exc:
            recorder.log("error", f"Menu agent could not start: {type(exc).__name__}: {exc}"[:500])
            return {"menu_items": [], "menu_failed": True}
        agent.run("")
        return {"menu_items": list(zip(agent.saved_ids, agent.saved_items)), "menu_failed": agent.failed}

    def pricer_node(state: MissionState) -> MissionState:
        lead, lead_id = top_lead(state)
        items = state.get("menu_items", [])
        manager_log("handoff", f"Manager hands {len(items)} menu prices to the pricer.",
                    payload={"from": "manager", "to": "pricer", "lead_ids": [lead_id],
                             "menu_item_ids": [i for i, _ in items]})
        recorder = pricer_parts()
        recorder.log("task_started", f"Pricer is pricing the menu for {lead.name}.")
        try:   # a pricing error must not throw away the leads and scores already found
            plan = pricer.make_plan(lead_id, lead.name, lead.city, source, items, recorder, mcp_audit)
        except Exception as exc:
            recorder.log("error", f"Pricer stopped: {type(exc).__name__}: {exc}"[:500],
                         payload={"reason": str(exc)[:2000], "kind": type(exc).__name__})
            return {}
        plan_id = recorder.save_price_plan(plan)
        changed = sum(1 for i in plan.items if i.change)
        recorder.log("finding", f"Price plan: {len(plan.items)} drinks priced, {changed} changed, "
                                f"{len(plan.skipped)} skipped.",
                     payload={"price_plan_id": plan_id, "plan": plan.model_dump(mode="json")})
        recorder.log("task_finished", f"Pricer is done: {len(plan.items)} prices, each with a citation.",
                     payload={"items": len(plan.items), "cost_usd": 0})
        return {"price_plan": plan, "price_plan_id": plan_id}

    def forecaster_node(state: MissionState) -> MissionState:
        lead, lead_id = top_lead(state)
        score = next(s for s in state["scores"] if s.lead_id == lead_id)
        manager_log("handoff", f"Manager asks the forecaster how much {lead.name} will sell.",
                    payload={"from": "manager", "to": "forecaster", "lead_ids": [lead_id],
                             "past_event_ids": score.similar_past_events[:3]})
        recorder = forecaster_parts()
        recorder.log("task_started", f"Forecaster is looking at {len(score.similar_past_events[:3])} past events.")
        try:
            month = (lead.start_date or today or date.today()).month
            fc = forecaster.run_forecaster(source, lead, lead_id, score.similar_past_events, recorder, month,
                                           mcp_audit)
        except Exception as exc:   # a forecast error must not throw away what the mission already has
            recorder.log("error", f"Forecaster stopped: {type(exc).__name__}: {exc}"[:500])
            return {}
        fc_id = recorder.save("forecast", f"Forecast for {lead.name}", fc.model_dump(mode="json"))
        recorder.log("finding", f"Forecast: {fc.total_cups} cups, peak {fc.peak_hour_cups} an hour, "
                                f"{fc.staff_needed} staff.", payload={"forecast_id": fc_id})
        recorder.log("task_finished", "Forecaster is done.", payload={"cost_usd": 0})
        return {"forecast": fc, "forecast_id": fc_id}

    def drafter_node(state: MissionState) -> MissionState:
        lead, lead_id = top_lead(state)
        plan = state.get("price_plan")
        attempt = state.get("attempts", 0) + 1
        last = state.get("check")
        problems = [p.text for p in last.problems] if last else []
        inputs = {"lead_id": lead_id, "price_plan_id": state.get("price_plan_id"),
                  "forecast_id": state.get("forecast_id")}
        if attempt == 1:
            manager_log("handoff", f"Manager asks the drafter to write the application for {lead.name}.",
                        payload={"from": "manager", "to": "drafter", "lead_ids": [lead_id]} | inputs)
        else:
            manager_log("handoff", f"Checker sends the draft back to the drafter (attempt {attempt}).",
                        payload={"from": "checker", "to": "drafter", "attempt": attempt, "problems": problems})
        recorder, budget = drafter_parts()
        try:
            draft = drafter.Drafter(client_for(None), recorder, budget).run(
                lead, lead_id, plan, inputs, problems=problems, attempt=attempt,
                force_template=attempt >= MAX_DRAFTS)
        except Exception as exc:
            # the type only: an error message can echo the letter's text
            recorder.log("error", f"Drafter stopped: {type(exc).__name__}.")
            # A retry that failed: the last word on this mission is "a person looks". The saved check keeps the
            # last check's draft_id, which is right: that draft is the newest one saved.
            if last and checker_parts:
                crec = checker_parts()[0]
                final = last.model_copy(update={"verdict": "needs_human", "attempt": attempt, "problems": [
                    checker.Problem(kind="review_unavailable", text="The drafter could not write the retry.")]})
                crec.save("check_result", f"Check of draft attempt {attempt}", final.model_dump(mode="json"))
                crec.log("finding", f"Check of attempt {attempt}: the retry was not written, so a person must look.",
                         payload={"verdict": "needs_human"})
            return {"attempts": attempt, "draft": None, "draft_id": None, "check": None}   # nothing stale is checked
        if tamper_draft:   # $0 demo runs only: seeds a wrong number so the checker's catch can be shown
            draft = tamper_draft(draft)
        title = f"Application for {lead.name}" + (f" (attempt {attempt})" if attempt > 1 else "")
        draft_id = recorder.save("draft", title, draft.model_dump(mode="json"))
        gaps = f" Incomplete: no {' and no '.join(draft.missing)}." if draft.missing else ""
        recorder.log("finding", f"Draft application ready ({len(draft.numbers_used)} numbers, each from a "
                                f"listed field). Nothing is sent.{gaps}",
                     payload={"draft_id": draft_id, "missing": draft.missing})
        recorder.log("task_finished", f"Drafter is done (${budget.spent_in_task:.4f}).",
                     payload={"cost_usd": budget.spent_in_task})
        return {"draft": draft, "draft_id": draft_id, "attempts": attempt}

    def checker_node(state: MissionState) -> MissionState:
        draft_id, attempt = state["draft_id"], state["attempts"]
        manager_log("handoff", f"Drafter hands draft attempt {attempt} to the checker.",
                    payload={"from": "drafter", "to": "checker", "draft_id": draft_id})
        recorder, budget, store, mission_id = checker_parts()
        client = client_for(None)
        try:   # each attempt gets its own small budget share; the mission budget still caps the total
            result = checker.Checker(client, recorder, budget, store,
                                     name_check_required=not isinstance(client, FakeClient)).run(
                draft_id, mission_id, attempt)
        except Exception as exc:   # a checker that cannot run never lets a draft through
            recorder.log("error", f"Checker stopped: {type(exc).__name__}.")   # the type only (no letter text)
            result = checker.CheckResult(draft_id=draft_id, attempt=attempt, passed=False, verdict="needs_human",
                                         problems=[checker.Problem(kind="review_unavailable",
                                                                   text="The checker could not run.")], checked={})
        if result.verdict == "retry" and attempt >= MAX_DRAFTS:   # no tries left
            result = result.model_copy(update={"verdict": "needs_human"})
        check_id = recorder.save("check_result", f"Check of draft attempt {attempt}", result.model_dump(mode="json"))
        words = {"passed": "passed: it can go to Kai for approval",
                 "retry": "found a problem in the paragraph: back to the drafter",
                 "needs_human": "found a problem retrying cannot fix: a person must look"}[result.verdict]
        recorder.log("finding", f"Check of attempt {attempt} {words}"
                                + (f" ({len(result.problems)} problem(s))." if result.problems else "."),
                     payload={"check_id": check_id, "verdict": result.verdict,
                              "problems": [p.model_dump() for p in result.problems], "flags": result.flags})
        recorder.log("task_finished", f"Checker is done (${budget.spent_in_task:.4f}).",
                     payload={"cost_usd": budget.spent_in_task})
        return {"check": result, "check_id": check_id}

    def after_drafter(state: MissionState) -> str:
        return "checker" if checker_parts and state.get("draft_id") else END

    def after_checker(state: MissionState) -> str:
        return "drafter" if state["check"].verdict == "retry" else END

    def after_analyst(state: MissionState) -> str:
        return "menu" if menu_parts and top_lead(state) else END

    def after_pricer(state: MissionState) -> str:
        return "forecaster" if forecaster_parts and drafter_parts else END

    graph = StateGraph(MissionState)
    graph.add_node("manager", traced_node("manager", "manager", manager_node))
    graph.add_node("scout", traced_node("scout", "scout", scout_node))
    graph.add_node("merge", traced_node("manager", "merge", merge_node))
    graph.add_node("analyst", traced_node("analyst", "analyst", analyst_node))
    graph.add_node("menu", traced_node("menu", "menu", menu_node))
    graph.add_node("pricer", traced_node("pricer", "pricer", pricer_node))
    graph.add_edge(START, "manager")
    graph.add_conditional_edges("manager", send_scouts, ["scout"])
    graph.add_edge("scout", "merge")
    graph.add_conditional_edges("merge", after_merge, ["analyst", END])
    graph.add_conditional_edges("analyst", after_analyst, ["menu", END])
    graph.add_node("forecaster", traced_node("forecaster", "forecaster", forecaster_node))
    graph.add_node("drafter", traced_node("drafter", "drafter", drafter_node))
    graph.add_edge("menu", "pricer")
    graph.add_conditional_edges("pricer", after_pricer, ["forecaster", END])
    graph.add_edge("forecaster", "drafter")
    graph.add_node("checker", traced_node("checker", "checker", checker_node))
    graph.add_conditional_edges("drafter", after_drafter, ["checker", END])
    graph.add_conditional_edges("checker", after_checker, ["drafter", END])
    return graph.compile()
