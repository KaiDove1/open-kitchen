from __future__ import annotations

import argparse
import os
from collections.abc import Callable
from datetime import date
from typing import Annotated

from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from mcp_types import ToolAnnotations
from pydantic import Field

from cafe_agents.business_data import (BusinessData, Calendar, EventSales, EventType, PriceFloor,
                                        PriceHistory, SimilarEvent, load_source)
from cafe_agents.mcp_security import (ALL_TOOLS, ROLE_TOOLS, AuditSink, BearerTokenGuard, ToolGate, log_audit,
                                      role_tokens_from_env, tools_for)
from cafe_agents.weather import Weather

CITY_MAX_LENGTH = 80
HTTP_HOST = "127.0.0.1"
HTTP_PORT = 8765
HTTP_PATH = "/mcp"
READ_ONLY = ToolAnnotations(read_only_hint=True, destructive_hint=False, idempotent_hint=True)
LOCAL_SECURITY = TransportSecuritySettings(
    enable_dns_rebinding_protection=True,
    allowed_hosts=["127.0.0.1", "127.0.0.1:*", "localhost", "localhost:*"],
    allowed_origins=["http://127.0.0.1", "http://127.0.0.1:*", "http://localhost", "http://localhost:*"],
)


def _read_only_tool_decorator(server: MCPServer, allowed: frozenset[str]) -> Callable:
    def register(fn: Callable) -> Callable:
        if fn.__name__ in allowed:
            server.tool(annotations=READ_ONLY)(fn)
        return fn
    return register


def build_server(source: BusinessData, role: str | None = "owner", transport: str = "in-process",
                 audit: AuditSink | None = None) -> MCPServer:
    allowed = ALL_TOOLS if role is None else tools_for(role)
    server = MCPServer("open-kitchen-business-data",
                       instructions="Read-only business data for the cafe's agents. Hours are US Eastern.",
                       middleware=[ToolGate(role, transport, audit)])
    tool = _read_only_tool_decorator(server, allowed)

    @tool
    def sales_for_event(day: date | None = None, city: str | None = None,
                        event_id: str | None = None) -> EventSales:
        """Cups sold at one past event, by drink and by hour. Give day + city, or an event_id."""
        return source.sales_for_event(day, city, event_id)

    @tool
    def similar_past_events(event_type: EventType, city: str,
                            month: Annotated[int, Field(ge=1, le=12)],
                            attendance: Annotated[int, Field(ge=0)] | None = None,
                            limit: Annotated[int, Field(ge=1, le=20)] = 5) -> list[SimilarEvent]:
        """Past events most like a new lead, with a score and the reasons for it. month is 1-12."""
        return source.similar_past_events(event_type, city, month, attendance, limit)

    @tool
    def calendar(start: date, end: date) -> Calendar:
        """Booked events and free days between two dates (inclusive)."""
        return source.calendar(start, end)

    @tool
    def price_history(drink: str) -> PriceHistory:
        """The drink's current price, since when, and the most recent past events where it was charged."""
        return source.price_history(drink)

    @tool
    def drink_costs(drink: str) -> PriceFloor:
        """The lowest price for the drink that still meets the business's target margin (never the cost itself)."""
        return source.drink_costs(drink)

    @tool
    def weather_forecast(city: Annotated[str, Field(min_length=1, max_length=CITY_MAX_LENGTH)],
                         day: date) -> Weather:
        """Forecast for one day: max temperature in C and chance of rain in %. Only the city name and day are sent."""
        return source.weather_forecast(city, day)

    return server


def build_http_app(source: BusinessData, tokens: dict[str, str], audit: AuditSink | None = None):
    server = build_server(source, role=None, transport="http", audit=audit)
    app = server.streamable_http_app(streamable_http_path=HTTP_PATH, stateless_http=True, json_response=True,
                                     transport_security=LOCAL_SECURITY, host=HTTP_HOST)
    return BearerTokenGuard(app, tokens, audit)


def _audit_sink() -> tuple[AuditSink, Callable[[], None]]:
    if not os.environ.get("DATABASE_URL"):
        return log_audit, lambda: None
    from cafe_agents import db
    from cafe_agents.mcp_security import db_audit
    opened = db.connect()
    conn = opened.__enter__()
    sink = db_audit(conn)
    if sink is log_audit:
        opened.__exit__(None, None, None)
        return log_audit, lambda: None
    return sink, lambda: opened.__exit__(None, None, None)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m cafe_agents.mcp_server")
    parser.add_argument("--transport", choices=["stdio", "http"], default="stdio")
    parser.add_argument("--role", choices=sorted(ROLE_TOOLS), default="owner")
    parser.add_argument("--port", type=int, default=HTTP_PORT)
    args = parser.parse_args(argv)
    audit, close = _audit_sink()
    try:
        if args.transport == "stdio":
            build_server(load_source(), role=args.role, transport="stdio", audit=audit).run("stdio")
            return
        import uvicorn
        app = build_http_app(load_source(), role_tokens_from_env(), audit)
        uvicorn.run(app, host=HTTP_HOST, port=args.port, log_level="warning")
    finally:
        close()


if __name__ == "__main__":
    main()
