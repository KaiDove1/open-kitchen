"""The business data tools as an MCP server (build step 2). Read-only.

Run from agents/:   python -m cafe_agents.mcp_server
It talks MCP over stdin/stdout, so nothing in this process may print to stdout.

The tools never write to the database and never log events themselves: they have no mission.
The agent that calls them logs each tool_call and tool_result (build step 3).
"""
from __future__ import annotations

from datetime import date
from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from cafe_agents.business_data import (BusinessData, Calendar, EventSales, EventType, PriceFloor,
                                        PriceHistory, SimilarEvent, load_source)
from cafe_agents.weather import Weather

CITY_MAX_LENGTH = 80


def build_server(source: BusinessData) -> MCPServer:
    server = MCPServer("open-kitchen-business-data",
                       instructions="Read-only business data for the cafe's agents. Hours are US Eastern.")

    # Each @server.tool() reads the function's type hints and docstring to build the tool's input and output
    # schema, so the model sees exact field names and limits. A bad input (month 13) is rejected by pydantic
    # and comes back to the caller as a tool error, never a crash.
    @server.tool()
    def sales_for_event(day: date | None = None, city: str | None = None,
                        event_id: str | None = None) -> EventSales:
        """Cups sold at one past event, by drink and by hour. Give day + city, or an event_id."""
        return source.sales_for_event(day, city, event_id)

    @server.tool()
    def similar_past_events(event_type: EventType, city: str,
                            month: Annotated[int, Field(ge=1, le=12)],
                            attendance: Annotated[int, Field(ge=0)] | None = None,
                            limit: Annotated[int, Field(ge=1, le=20)] = 5) -> list[SimilarEvent]:
        """Past events most like a new lead, with a score and the reasons for it. month is 1-12."""
        return source.similar_past_events(event_type, city, month, attendance, limit)

    @server.tool()
    def calendar(start: date, end: date) -> Calendar:
        """Booked events and free days between two dates (inclusive)."""
        return source.calendar(start, end)

    @server.tool()
    def price_history(drink: str) -> PriceHistory:
        """The drink's current price, since when, and the most recent past events where it was charged."""
        return source.price_history(drink)

    @server.tool()
    def drink_costs(drink: str) -> PriceFloor:
        """The lowest price for the drink that still meets the business's target margin (never the cost itself)."""
        return source.drink_costs(drink)

    @server.tool()
    def weather_forecast(city: Annotated[str, Field(min_length=1, max_length=CITY_MAX_LENGTH)],
                         day: date) -> Weather:
        """Forecast for one day: max temperature in C and chance of rain in %. Only the city name and day are sent."""
        return source.weather_forecast(city, day)

    return server


def main() -> None:
    build_server(load_source()).run("stdio")


if __name__ == "__main__":
    main()
