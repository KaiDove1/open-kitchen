"""The mission as a LangGraph graph (build step 5): scout -> analyst.

LangGraph holds the shared state (what each step found) and decides which step runs next. Each node is an
ordinary agent from this package; every node logs its own steps to `events`, and the handoff between them is
logged too, so the ops page shows who passed what to whom. No checkpointer: `events` is already the record.

    START -> scout -> (no leads? END) -> analyst -> END
"""
from __future__ import annotations

from datetime import date
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from cafe_agents import llm
from cafe_agents.analyst import Analyst, EventScore
from cafe_agents.business_data import BusinessData
from cafe_agents.scout import EventLead, Scout


class MissionState(TypedDict, total=False):
    request: str
    leads: list[EventLead]
    lead_ids: list[str]
    scores: list[EventScore]


def build_graph(*, client, scout_recorder, analyst_recorder, manager_log, make_budget, source: BusinessData,
                today: date | None = None):
    """make_budget() returns a fresh llm.Budget: the per-task limit applies to each agent's own task."""

    def scout_node(state: MissionState) -> MissionState:
        scout = Scout(client, scout_recorder, make_budget(), today=today)
        leads = scout.run(state["request"])
        return {"leads": leads, "lead_ids": scout.saved_ids}

    def analyst_node(state: MissionState) -> MissionState:
        manager_log("handoff", f"Scout hands {len(state['leads'])} leads to the analyst.",
                    payload={"from": "scout", "to": "analyst", "lead_ids": state["lead_ids"]})
        analyst = Analyst(client, analyst_recorder, make_budget(), source, today=today)
        return {"scores": analyst.run(state["leads"], state["lead_ids"])}

    def after_scout(state: MissionState) -> str:
        return "analyst" if state.get("leads") else END

    graph = StateGraph(MissionState)
    graph.add_node("scout", scout_node)
    graph.add_node("analyst", analyst_node)
    graph.add_edge(START, "scout")
    graph.add_conditional_edges("scout", after_scout, ["analyst", END])
    graph.add_edge("analyst", END)
    return graph.compile()
