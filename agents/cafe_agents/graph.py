"""The mission as a LangGraph graph: manager -> scouts in parallel -> merge -> analyst (build steps 5 and 6).

LangGraph holds the shared state (what each step found) and decides which step runs next. Each node is an
ordinary agent from this package; every node logs its own steps to `events`, and each handoff is logged too, so
the ops page shows who passed what to whom. No checkpointer: `events` is already the record.

    START -> manager --Send x3--> scout | scout | scout -> merge -> (no leads? END) -> analyst
          -> (no scores? END) -> menu agent (top lead's city) -> pricer (code)               [menu + pricer: step 7]
          -> forecaster (code) -> drafter (template + one Haiku paragraph) -> END             [step 8]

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

from cafe_agents import drafter, forecaster, manager, pricer
from cafe_agents.analyst import Analyst, EventScore
from cafe_agents.business_data import BusinessData
from cafe_agents.menu import MenuAgent
from cafe_agents.scout import EventLead, Scout

SCOUT_SEARCHES, SCOUT_TARGET = 6, 3   # each scout covers less ground than the single scout of step 3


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
    draft: drafter.Draft
    draft_id: str


class ScoutInput(TypedDict):
    index: int
    assignment: manager.Assignment


def build_graph(*, client_for: Callable, on_plan: Callable, scout_parts: Callable, analyst_parts: Callable,
                manager_log: Callable, source: BusinessData, today: date | None = None,
                menu_parts: Callable | None = None, pricer_parts: Callable | None = None,
                robots: Callable[[str], bool] | None = None,
                forecaster_parts: Callable | None = None, drafter_parts: Callable | None = None):
    """client_for(assignment, None for the analyst, or "menu") -> model client; on_plan(assignments) creates the
    task rows; scout_parts(i), analyst_parts() and menu_parts() -> (recorder, budget); pricer_parts() -> recorder.
    Without menu_parts the mission ends after the analyst (as in step 6); without forecaster_parts, after the
    pricer (step 7). forecaster_parts() -> recorder; drafter_parts() -> (recorder, budget). Their recorders
    have save(kind, title, data) -> finding id."""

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
        analyst = Analyst(client_for(None), recorder, budget, source, today=today)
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
            plan = pricer.make_plan(lead_id, lead.name, lead.city, source, items)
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
            fc = forecaster.run_forecaster(source, lead, lead_id, score.similar_past_events, recorder, month)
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
        inputs = {"lead_id": lead_id, "price_plan_id": state.get("price_plan_id"),
                  "forecast_id": state.get("forecast_id")}
        manager_log("handoff", f"Manager asks the drafter to write the application for {lead.name}.",
                    payload={"from": "manager", "to": "drafter", "lead_ids": [lead_id]} | inputs)
        recorder, budget = drafter_parts()
        try:
            draft = drafter.Drafter(client_for(None), recorder, budget).run(lead, lead_id, plan, inputs)
        except Exception as exc:
            recorder.log("error", f"Drafter stopped: {type(exc).__name__}: {exc}"[:500])
            return {}
        draft_id = recorder.save("draft", f"Application for {lead.name}", draft.model_dump(mode="json"))
        gaps = f" Incomplete: no {' and no '.join(draft.missing)}." if draft.missing else ""
        recorder.log("finding", f"Draft application ready ({len(draft.numbers_used)} numbers, each from a "
                                f"listed field). Nothing is sent.{gaps}",
                     payload={"draft_id": draft_id, "missing": draft.missing})
        recorder.log("task_finished", f"Drafter is done (${budget.spent_in_task:.4f}).",
                     payload={"cost_usd": budget.spent_in_task})
        return {"draft": draft, "draft_id": draft_id}

    def after_analyst(state: MissionState) -> str:
        return "menu" if menu_parts and top_lead(state) else END

    def after_pricer(state: MissionState) -> str:
        return "forecaster" if forecaster_parts and drafter_parts else END

    graph = StateGraph(MissionState)
    graph.add_node("manager", manager_node)
    graph.add_node("scout", scout_node)
    graph.add_node("merge", merge_node)
    graph.add_node("analyst", analyst_node)
    graph.add_node("menu", menu_node)
    graph.add_node("pricer", pricer_node)
    graph.add_edge(START, "manager")
    graph.add_conditional_edges("manager", send_scouts, ["scout"])
    graph.add_edge("scout", "merge")
    graph.add_conditional_edges("merge", after_merge, ["analyst", END])
    graph.add_conditional_edges("analyst", after_analyst, ["menu", END])
    graph.add_node("forecaster", forecaster_node)
    graph.add_node("drafter", drafter_node)
    graph.add_edge("menu", "pricer")
    graph.add_conditional_edges("pricer", after_pricer, ["forecaster", END])
    graph.add_edge("forecaster", "drafter")
    graph.add_edge("drafter", END)
    return graph.compile()
