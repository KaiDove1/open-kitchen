import json

import pytest
from mcp import Client
from starlette.testclient import TestClient

from cafe_agents.business_data import DemoData
from cafe_agents.db import log_tool_audit
from cafe_agents.mcp_security import (ALL_TOOLS, ROLE_TOOLS, db_audit, log_audit, redact, role_for_token,
                                      role_tokens_from_env)
from cafe_agents.mcp_server import build_http_app, build_server

pytestmark = pytest.mark.anyio

ANALYST_TOKEN = "a" * 40
SCOUT_TOKEN = "s" * 40
TOKENS = {"analyst": ANALYST_TOKEN, "scout": SCOUT_TOKEN}
BASE_URL = "http://127.0.0.1:8765"
ACCEPT = "application/json, text/event-stream"
CALENDAR_ARGS = {"start": "2027-01-01", "end": "2027-01-07"}


@pytest.fixture
def anyio_backend():
    return "asyncio"


class Sink:
    def __init__(self):
        self.records = []

    def __call__(self, record):
        self.records.append(record)


def rpc(method, params=None, request_id=1):
    return {"jsonrpc": "2.0", "id": request_id, "method": method, "params": params or {}}


def initialize():
    return rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                              "clientInfo": {"name": "test", "version": "0"}})


def http_client(sink=None):
    return TestClient(build_http_app(DemoData(), TOKENS, sink), base_url=BASE_URL)


def post(client, body, token=None, **headers):
    headers = {"Accept": ACCEPT, "Content-Type": "application/json", **headers}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post("/mcp", content=json.dumps(body), headers=headers)


def tool_call(client, token, tool, args):
    return post(client, rpc("tools/call", {"name": tool, "arguments": args}, 2), token)


def test_http_rejects_missing_token():
    sink = Sink()
    with http_client(sink) as client:
        response = post(client, initialize())
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert sink.records[-1]["outcome"] == "unauthenticated"


@pytest.mark.parametrize("header", ["Bearer wrong-token", f"Basic {ANALYST_TOKEN}", f"Bearer {ANALYST_TOKEN}x",
                                    "Bearer "])
def test_http_rejects_bad_tokens(header):
    with http_client() as client:
        response = client.post("/mcp", content=json.dumps(initialize()),
                               headers={"Accept": ACCEPT, "Content-Type": "application/json",
                                        "Authorization": header})
    assert response.status_code == 401


def test_http_accepts_valid_token_and_runs_an_allowed_tool():
    sink = Sink()
    with http_client(sink) as client:
        assert post(client, initialize(), ANALYST_TOKEN).status_code == 200
        response = tool_call(client, ANALYST_TOKEN, "calendar", CALENDAR_ARGS)
    assert response.status_code == 200
    body = response.json()
    assert body["result"].get("isError") is not True
    assert sink.records[-1]["tool"] == "calendar"
    assert sink.records[-1]["role"] == "analyst"
    assert sink.records[-1]["outcome"] == "ok"


def test_http_role_comes_from_the_token_not_the_client():
    sink = Sink()
    with http_client(sink) as client:
        response = tool_call(client, SCOUT_TOKEN, "drink_costs", {"drink": "matcha latte"})
        listed = post(client, rpc("tools/list", {}, 3), SCOUT_TOKEN, **{"X-Role": "owner"})
    assert response.status_code == 200
    assert response.json()["result"]["isError"] is True
    assert sink.records[-1]["outcome"] == "denied"
    assert sink.records[-1]["role"] == "scout"
    assert listed.json()["result"]["tools"] == []


def test_http_rejects_a_foreign_origin():
    with http_client() as client:
        response = post(client, initialize(), ANALYST_TOKEN, Origin="http://evil.example")
    assert response.status_code == 403


def test_http_rejects_a_foreign_host_header():
    app = build_http_app(DemoData(), TOKENS)
    with TestClient(app, base_url="http://attacker.example") as client:
        response = post(client, initialize(), ANALYST_TOKEN)
    assert response.status_code == 421


def test_token_comparison_and_env_loading():
    assert role_for_token(ANALYST_TOKEN, TOKENS) == "analyst"
    assert role_for_token("nope", TOKENS) is None
    env = {"OPEN_KITCHEN_MCP_TOKEN_ANALYST": ANALYST_TOKEN, "OTHER": "x"}
    assert role_tokens_from_env(env) == {"analyst": ANALYST_TOKEN}
    with pytest.raises(ValueError):
        role_tokens_from_env({"OPEN_KITCHEN_MCP_TOKEN_ANALYST": "short"})
    with pytest.raises(ValueError):
        role_tokens_from_env({"OPEN_KITCHEN_MCP_TOKEN_WIZARD": ANALYST_TOKEN})
    with pytest.raises(ValueError):
        role_tokens_from_env({"OPEN_KITCHEN_MCP_TOKEN_ANALYST": ANALYST_TOKEN,
                              "OPEN_KITCHEN_MCP_TOKEN_PRICER": ANALYST_TOKEN})


def test_http_app_refuses_to_start_without_tokens():
    with pytest.raises(ValueError):
        build_http_app(DemoData(), {})


async def test_every_tool_call_writes_one_audit_record():
    sink = Sink()
    async with Client(build_server(DemoData(), role="forecaster", audit=sink)) as client:
        await client.call_tool("weather_forecast", {"city": "Richmond", "day": "2027-03-01"})
        await client.call_tool("similar_past_events", {"event_type": "festival", "city": "Richmond", "month": 13})
    assert [r["outcome"] for r in sink.records] == ["ok", "error"]
    first = sink.records[0]
    assert first["tool"] == "weather_forecast"
    assert first["arguments"] == {"city": "Richmond", "day": "2027-03-01"}
    assert first["caller"] == "forecaster/in-process"
    assert isinstance(first["duration_ms"], int) and first["duration_ms"] >= 0


class FakeConn:
    def __init__(self, audit_table: bool = True):
        self.calls, self.audit_table = [], audit_table

    def execute(self, sql, params):
        self.calls.append((sql, params))
        return self

    def fetchone(self):
        if "to_regclass" in self.calls[-1][0] and not self.audit_table:
            return (None,)
        return (len(self.calls),)

    def inserts(self):
        return [call for call in self.calls if "INSERT" in call[0]]


async def test_audit_row_goes_to_its_own_table_with_redacted_arguments():
    conn = FakeConn()
    async with Client(build_server(DemoData(), role="pricer", audit=db_audit(conn))) as client:
        await client.call_tool("price_history", {"drink": "matcha latte"})
    sql, params = conn.inserts()[0]
    assert "INSERT INTO mcp_audit" in sql and "events" not in sql
    mission_id, caller, role, transport, tool, arguments, outcome, duration_ms = params
    assert (caller, role, transport, tool, outcome) == ("pricer/in-process", "pricer", "in-process",
                                                        "price_history", "ok")
    assert json.loads(arguments) == {"drink": "matcha latte"}
    assert mission_id is None


async def test_missing_audit_table_falls_back_to_stderr_and_the_tool_still_runs(caplog):
    conn = FakeConn(audit_table=False)
    sink = db_audit(conn, "m1")
    assert sink is log_audit
    assert "apply_schema.py" in caplog.text
    async with Client(build_server(DemoData(), role="pricer", audit=sink)) as client:
        result = await client.call_tool("price_history", {"drink": "matcha latte"})
    assert not result.is_error
    assert conn.inserts() == [] and len(conn.calls) == 1


def test_log_tool_audit_writes_the_given_fields():
    conn = FakeConn()
    log_tool_audit(conn, tool="calendar", arguments={"api_key": "[redacted]"}, caller="owner/stdio",
                   role="owner", transport="stdio", outcome="ok", duration_ms=3)
    assert conn.calls[0][1][-2:] == ("ok", 3)


def test_redaction_hides_sensitive_keys_and_trims_long_values():
    clean = redact({"api_key": "abc", "nested": {"password": "p", "city": "Richmond"}, "notes": "x" * 500,
                    "drink": "matcha"})
    assert clean["api_key"] == "[redacted]"
    assert clean["nested"] == {"password": "[redacted]", "city": "Richmond"}
    assert len(clean["notes"]) < 250
    assert clean["drink"] == "matcha"


def test_allowlist_matches_what_each_agent_uses():
    assert ROLE_TOOLS["owner"] == ALL_TOOLS
    assert ROLE_TOOLS["analyst"] == {"similar_past_events", "calendar"}
    assert ROLE_TOOLS["pricer"] == {"price_history", "drink_costs"}
    assert ROLE_TOOLS["forecaster"] == {"sales_for_event", "similar_past_events", "weather_forecast"}
    assert all(tools <= ALL_TOOLS for tools in ROLE_TOOLS.values())


async def test_allowlist_hides_and_denies_tools_outside_the_role():
    sink = Sink()
    async with Client(build_server(DemoData(), role="pricer", audit=sink)) as client:
        names = {t.name for t in (await client.list_tools()).tools}
        denied = await client.call_tool("calendar", CALENDAR_ARGS)
    assert names == {"price_history", "drink_costs"}
    assert denied.is_error
    assert sink.records[-1]["outcome"] == "denied"


async def test_every_tool_is_marked_read_only():
    async with Client(build_server(DemoData())) as client:
        tools = (await client.list_tools()).tools
    assert {t.name for t in tools} == ALL_TOOLS
    assert all(t.annotations.read_only_hint and not t.annotations.destructive_hint for t in tools)


@pytest.mark.parametrize("tool", sorted(ALL_TOOLS))
async def test_scouts_cannot_reach_any_business_tool(tool):
    sink = Sink()
    async with Client(build_server(DemoData(), role="scout", audit=sink)) as client:
        listed = (await client.list_tools()).tools
        result = await client.call_tool(tool, {})
    assert listed == []
    assert result.is_error
    assert sink.records == [{**sink.records[0], "tool": tool, "role": "scout", "outcome": "denied"}]


def test_scout_token_over_http_cannot_reach_any_business_tool():
    sink = Sink()
    with http_client(sink) as client:
        results = [tool_call(client, SCOUT_TOKEN, tool, {}).json()["result"] for tool in sorted(ALL_TOOLS)]
    assert all(r["isError"] is True for r in results)
    assert {r["outcome"] for r in sink.records} == {"denied"}
    assert len(sink.records) == len(ALL_TOOLS)


def test_unknown_role_gets_no_tools():
    assert ROLE_TOOLS.get("stranger") is None
    from cafe_agents.mcp_security import tools_for
    assert tools_for("stranger") == frozenset()
