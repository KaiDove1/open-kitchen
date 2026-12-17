"""The mission as a LangGraph graph: manager -> scouts in parallel -> merge -> analyst (build steps 5 and 6).

LangGraph holds the shared state (what each step found) and decides which step runs next. Each node is an
ordinary agent from this package; every node logs its own steps to `events`, and each handoff is logged too, so
the ops page shows who passed what to whom. No checkpointer: `events` is already the record.

    START -> manager --Send x3--> scout | scout | scout -> merge -> (no leads? END) -> analyst -> END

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

from cafe_agents import manager
from cafe_agents.analyst import Analyst, EventScore
from cafe_agents.business_data import BusinessData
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


class ScoutInput(TypedDict):
    index: int
    assignment: manager.Assignment


def build_graph(*, client_for: Callable, on_plan: Callable, scout_parts: Callable, analyst_parts: Callable,
                manager_log: Callable, source: BusinessData, today: date | None = None):
    """client_for(assignment or None) -> model client; on_plan(assignments) creates the task rows;
    scout_parts(i) and analyst_parts() -> (recorder, budget)."""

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

    graph = StateGraph(MissionState)
    graph.add_node("manager", manager_node)
    graph.add_node("scout", scout_node)
    graph.add_node("merge", merge_node)
    graph.add_node("analyst", analyst_node)
    graph.add_edge(START, "manager")
    graph.add_conditional_edges("manager", send_scouts, ["scout"])
    graph.add_edge("scout", "merge")
    graph.add_conditional_edges("merge", after_merge, ["analyst", END])
    graph.add_edge("analyst", END)
    return graph.compile()
