"""Tests that act as an MCP client (build step 2 "done when").

Most checks run the server in-process (fast). One test starts it as a real subprocess over
stdin/stdout, the way Claude Code or an agent would.
"""
import os
import sys
from pathlib import Path

import anyio
import pytest
from mcp import Client
from mcp.client.stdio import StdioServerParameters

from cafe_agents.business_data import DemoData
from cafe_agents.mcp_server import build_server

AGENTS_DIR = Path(__file__).resolve().parents[1]
TOOLS = {"sales_for_event", "similar_past_events", "calendar", "price_history", "drink_costs", "weather_forecast"}

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


async def test_lists_exactly_the_six_tools():
    async with Client(build_server(DemoData())) as client:
        tools = (await client.list_tools()).tools
    assert {t.name for t in tools} == TOOLS


async def test_each_tool_answers_with_demo_data():
    data = DemoData()
    first = data.events[0]
    async with Client(build_server(data)) as client:
        sales = await client.call_tool("sales_for_event",
                                       {"day": first.date.isoformat(), "city": first.city})
        similar = await client.call_tool("similar_past_events",
                                         {"event_type": "festival", "city": "Richmond", "month": 9})
        cal = await client.call_tool("calendar", {"start": "2027-01-01", "end": "2027-01-31"})
    assert not sales.is_error and sales.structured_content["event"]["id"] == first.id
    assert sales.structured_content["total_cups"] == data.sales_for_event(event_id=first.id).total_cups
    assert not similar.is_error and similar.structured_content["result"]
    assert not cal.is_error and len(cal.structured_content["free_days"]) > 0


async def test_bad_input_is_a_tool_error_not_a_crash():
    async with Client(build_server(DemoData())) as client:
        result = await client.call_tool("sales_for_event", {"city": "Richmond"})
    assert result.is_error


async def test_out_of_range_inputs_are_rejected():
    async with Client(build_server(DemoData())) as client:
        bad_month = await client.call_tool("similar_past_events",
                                           {"event_type": "festival", "city": "Richmond", "month": 13})
        bad_limit = await client.call_tool("similar_past_events",
                                           {"event_type": "festival", "city": "Richmond", "month": 5, "limit": -1})
    assert bad_month.is_error and bad_limit.is_error


# Client(server) runs the server inside this test process (no subprocess), which keeps these tests fast.
# The test below is the one that starts a real subprocess, the way an agent or Claude Code would.
async def test_runs_as_a_real_subprocess_over_stdio():
    env = dict(os.environ, DEMO_MODE="true", WEATHER_LIVE="false", PYTHONPATH=str(AGENTS_DIR), DATABASE_URL="")
    params = StdioServerParameters(command=sys.executable, args=["-m", "cafe_agents.mcp_server"],
                                   cwd=str(AGENTS_DIR), env=env)
    with anyio.fail_after(30):  # a hung pipe fails the test instead of stalling the run
        async with Client(params) as client:
            tools = (await client.list_tools()).tools
            cal = await client.call_tool("calendar", {"start": "2027-02-01", "end": "2027-02-07"})
    assert {t.name for t in tools} == TOOLS
    assert not cal.is_error
