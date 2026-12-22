from __future__ import annotations

import hmac
import logging
import os
import time
from collections.abc import Callable, Mapping
from contextvars import ContextVar
from typing import Any

from mcp_types import CallToolResult, ListToolsResult, TextContent
from starlette.datastructures import Headers
from starlette.responses import JSONResponse

ALL_TOOLS = frozenset({"sales_for_event", "similar_past_events", "calendar", "price_history", "drink_costs",
                       "weather_forecast"})

ROLE_TOOLS: dict[str, frozenset[str]] = {
    "owner": ALL_TOOLS,
    "manager": frozenset({"calendar"}),
    "analyst": frozenset({"similar_past_events", "calendar"}),
    "pricer": frozenset({"price_history", "drink_costs"}),
    "forecaster": frozenset({"sales_for_event", "similar_past_events", "weather_forecast"}),
    "scout": frozenset(),
    "menu": frozenset(),
    "checker": frozenset(),
}

TOKEN_ENV_PREFIX = "OPEN_KITCHEN_MCP_TOKEN_"
MIN_TOKEN_LENGTH = 32
SENSITIVE_KEY_PARTS = ("token", "secret", "password", "passwd", "key", "auth", "cookie", "credential", "email",
                       "phone")
MAX_ARGUMENT_CHARS = 200
REDACTED = "[redacted]"

AuditSink = Callable[[dict[str, Any]], None]

authenticated_role: ContextVar[str | None] = ContextVar("authenticated_role", default=None)

audit_logger = logging.getLogger("open_kitchen.mcp.audit")


def tools_for(role: str) -> frozenset[str]:
    return ROLE_TOOLS.get(role, frozenset())


def redact(arguments: Mapping[str, Any] | None) -> dict[str, Any]:
    clean: dict[str, Any] = {}
    for key, value in (arguments or {}).items():
        if any(part in str(key).lower() for part in SENSITIVE_KEY_PARTS):
            clean[key] = REDACTED
        elif isinstance(value, Mapping):
            clean[key] = redact(value)
        elif isinstance(value, str) and len(value) > MAX_ARGUMENT_CHARS:
            clean[key] = value[:MAX_ARGUMENT_CHARS] + "..."
        else:
            clean[key] = value
    return clean


def log_audit(record: dict[str, Any]) -> None:
    audit_logger.info("mcp tool call %s", record)


def db_audit(conn, mission_id: str | None = None) -> AuditSink:
    from cafe_agents.db import MIGRATE_FIRST, log_tool_audit, table_exists

    if not table_exists(conn, "mcp_audit"):
        audit_logger.warning("mcp_audit table missing: %s. Auditing to stderr.", MIGRATE_FIRST)
        return log_audit

    def write(record: dict[str, Any]) -> None:
        log_tool_audit(conn, mission_id=mission_id, **record)
    return write


def _is_error(result: Any) -> bool:
    if isinstance(result, CallToolResult):
        return bool(result.is_error)
    if isinstance(result, Mapping):
        return bool(result.get("isError") or result.get("is_error"))
    return False


def _only_allowed(result: Any, allowed: frozenset[str]) -> Any:
    if isinstance(result, ListToolsResult):
        return result.model_copy(update={"tools": [t for t in result.tools if t.name in allowed]})
    if isinstance(result, Mapping) and "tools" in result:
        return {**result, "tools": [t for t in result["tools"] if _tool_name(t) in allowed]}
    return result


def _tool_name(tool: Any) -> str | None:
    return tool.get("name") if isinstance(tool, Mapping) else getattr(tool, "name", None)


def _denied(tool: str, role: str) -> CallToolResult:
    return CallToolResult(content=[TextContent(type="text", text=f"Role '{role}' may not call tool '{tool}'.")],
                          is_error=True)


class ToolGate:
    def __init__(self, role: str | None, transport: str, audit: AuditSink | None = None):
        self.role = role
        self.transport = transport
        self.audit = audit or log_audit

    def current_role(self) -> str:
        return authenticated_role.get() or self.role or "anonymous"

    async def __call__(self, ctx, call_next):
        if ctx.method == "tools/list":
            return _only_allowed(await call_next(ctx), tools_for(self.current_role()))
        if ctx.method != "tools/call":
            return await call_next(ctx)
        params = ctx.params or {}
        tool = str(params.get("name", ""))
        role = self.current_role()
        record = {"tool": tool, "arguments": redact(params.get("arguments")), "role": role,
                  "caller": f"{role}/{self.transport}", "transport": self.transport}
        if tool not in tools_for(role):
            self.audit({**record, "outcome": "denied", "duration_ms": 0})
            return _denied(tool, role)
        started = time.perf_counter()
        try:
            result = await call_next(ctx)
        except Exception:
            self.audit({**record, "outcome": "error", "duration_ms": _elapsed_ms(started)})
            raise
        outcome = "error" if _is_error(result) else "ok"
        self.audit({**record, "outcome": outcome, "duration_ms": _elapsed_ms(started)})
        return result


def _elapsed_ms(started: float) -> int:
    return round((time.perf_counter() - started) * 1000)


def role_tokens_from_env(environ: Mapping[str, str] | None = None) -> dict[str, str]:
    environ = os.environ if environ is None else environ
    tokens: dict[str, str] = {}
    for name, value in environ.items():
        if not name.upper().startswith(TOKEN_ENV_PREFIX) or not value:
            continue
        role = name[len(TOKEN_ENV_PREFIX):].lower()
        if role not in ROLE_TOOLS:
            raise ValueError(f"{name}: '{role}' is not a known role.")
        if len(value) < MIN_TOKEN_LENGTH:
            raise ValueError(f"{name} is shorter than {MIN_TOKEN_LENGTH} characters.")
        tokens[role] = value
    if len(set(tokens.values())) != len(tokens):
        raise ValueError("Each role needs its own token.")
    return tokens


def role_for_token(presented: str, tokens: Mapping[str, str]) -> str | None:
    match = None
    presented_bytes = presented.encode()
    for role, expected in tokens.items():
        if hmac.compare_digest(presented_bytes, expected.encode()):
            match = role
    return match


class BearerTokenGuard:
    def __init__(self, app, tokens: Mapping[str, str], audit: AuditSink | None = None):
        if not tokens:
            raise ValueError(f"No tokens set. Set {TOKEN_ENV_PREFIX}<ROLE> for each role that may connect.")
        self.app = app
        self.tokens = dict(tokens)
        self.audit = audit or log_audit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        role = self._role(scope)
        if role is None:
            self.audit({"tool": None, "arguments": {}, "role": "anonymous", "caller": "anonymous/http",
                        "transport": "http", "outcome": "unauthenticated", "duration_ms": 0})
            response = JSONResponse({"error": "unauthorized"}, status_code=401,
                                    headers={"WWW-Authenticate": "Bearer"})
            return await response(scope, receive, send)
        reset = authenticated_role.set(role)
        try:
            await self.app(scope, receive, send)
        finally:
            authenticated_role.reset(reset)

    def _role(self, scope) -> str | None:
        scheme, _, presented = Headers(scope=scope).get("authorization", "").partition(" ")
        if scheme.lower() != "bearer" or not presented.strip():
            return None
        return role_for_token(presented.strip(), self.tokens)
