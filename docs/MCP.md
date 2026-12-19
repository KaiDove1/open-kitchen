# The business data MCP server

The six business data tools (`docs/ARCHITECTURE.md` section 4) are served by one MCP server,
`agents/cafe_agents/mcp_server.py`, built on the official `mcp` Python SDK (2.3, `MCPServer`). The security parts
live in `agents/cafe_agents/mcp_security.py`. Tests: `agents/tests/test_mcp_server.py` and
`agents/tests/test_mcp_security.py`.

Every tool is read-only. No tool writes to the database, sends anything or changes a price. Each tool is
registered with the MCP annotations `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, and
a test checks that.

## Transports

| Transport | How to start (from `agents/`) | Who uses it | Identity |
| --- | --- | --- | --- |
| In-process | `Client(build_server(source, role=...))` | the analyst, pricer and forecaster today | the `role` passed in code |
| stdio | `python -m cafe_agents.mcp_server --role analyst` | Claude Code, a local subprocess | the `--role` flag (default `owner`) |
| Streamable HTTP | `python -m cafe_agents.mcp_server --transport http [--port 8765]` | a separate process or a later hosted agent | the bearer token |

Over stdio nothing in the process may print to stdout: stdout is the protocol. Logs and the fallback audit go to
stderr.

Streamable HTTP is served at `http://127.0.0.1:8765/mcp`, stateless (`stateless_http=True`) with plain JSON
responses (`json_response=True`). It binds to `127.0.0.1` only: the host is a constant, not a flag, so it cannot
be opened to the network by mistake. Putting it on a network later is a platform decision (`docs/PLATFORM.md`)
and needs TLS in front.

How the tool schemas are built: `MCPServer.tool()` reads each function's type hints and docstring to build the
input and output schema, so the model sees exact field names and limits. A bad input (month 13) is rejected by
pydantic and comes back as a tool error, never a crash.

## Auth (HTTP)

- One bearer token per role, read from the environment: `OPEN_KITCHEN_MCP_TOKEN_<ROLE>`, for example
  `OPEN_KITCHEN_MCP_TOKEN_ANALYST`. See `.env.example`. A role with no token cannot connect over HTTP.
- The server refuses to start when no token is set, when a token is shorter than 32 characters, when two roles
  share a token, or when the variable names an unknown role (`role_tokens_from_env`).
- Every HTTP request needs `Authorization: Bearer <token>`. A missing, malformed or unknown token gets
  `401` with `WWW-Authenticate: Bearer` before the request reaches the MCP layer (`BearerTokenGuard`).
- The token is compared with `hmac.compare_digest` against every role's token, and the loop does not stop
  early, so the time taken does not tell an attacker how much of a token was right (`role_for_token`).
- The role comes from which token matched, never from anything the client says. A client cannot ask for a
  bigger role by sending a header or a `role` argument: a test sends a scout token with `X-Role: owner` and
  still gets the scout's empty tool list.
- DNS rebinding: the SDK's `TransportSecuritySettings` (`LOCAL_SECURITY` in `mcp_server.py`) checks the `Host`
  and `Origin` headers. Only `127.0.0.1` and `localhost` are allowed; a browser page from another origin gets
  `403`, a foreign `Host` gets `421`. This follows the MCP Streamable HTTP transport spec, which says servers
  must validate `Origin` and should bind to localhost when running locally.

Why our own small middleware and not the SDK's OAuth `AuthSettings`: the SDK's bearer support is built for a
full OAuth authorization server (issuer URL, protected resource metadata). We have one owner and a few agent
roles, so static per-role tokens are simpler to run and to explain. If the server is ever opened to other
businesses, move to the SDK's `TokenVerifier` with real OAuth (`docs/PLATFORM.md`).

stdio and in-process have no token: whoever can start the process already has the code and the `.env`. Their
role is fixed when the server is built.

## Least privilege: the role allowlist

`ROLE_TOOLS` in `mcp_security.py` says which role may call which tool. It matches what each agent uses
(`docs/ARCHITECTURE.md` section 4), and a test pins it.

| Role | Tools |
| --- | --- |
| owner | all six |
| manager | calendar |
| analyst | similar_past_events, calendar |
| pricer | price_history, drink_costs |
| forecaster | sales_for_event, similar_past_events, weather_forecast |
| scout, menu, checker | none |
| any other name | none |

It is enforced twice:

1. When a server is built for one role (in-process, stdio), only that role's tools are registered. The others
   do not exist in that server.
2. `ToolGate`, an SDK `ServerMiddleware`, runs on every request. It hides tools outside the caller's role from
   `tools/list`, and refuses a `tools/call` for them with a tool error and a `denied` audit row. Over HTTP all
   six tools are registered and this gate is what separates the roles.

The scouts read the open web, so they are the agents most exposed to prompt injection. They get no business
tools at all: `test_scouts_cannot_reach_any_business_tool` tries every tool in-process and
`test_scout_token_over_http_cannot_reach_any_business_tool` tries every tool over HTTP; each one is refused and
audited.

`analyst.py`, `forecaster.py` and `pricer.py` each build their in-process server with their own role
(`role="analyst"`, `"forecaster"`, `"pricer"`), so each sees only its own tools. In a mission,
`run_scout.run_mission` hands `db_audit(conn, mission_id)` to the graph, which passes it to all three, so their calls
land in `mcp_audit` with the mission id. Tests: `test_analyst_calls_the_business_server_in_its_own_role` and
`test_forecaster_and_pricer_call_the_business_server_in_their_own_roles`. The database needs `002_mcp_audit.sql`
(run `agents/scripts/apply_schema.py`) before the next mission, or the audit write fails.

## Audit

Every `tools/call` writes one audit record, whether it succeeded, failed or was refused, and every rejected HTTP
request writes one too. A record holds:

| Field | Meaning |
| --- | --- |
| tool | the tool name (empty for an unauthenticated request) |
| arguments | the arguments after redaction |
| caller | `<role>/<transport>`, for example `analyst/http` |
| role, transport | the same, split |
| outcome | `ok`, `error`, `denied` or `unauthenticated` |
| duration_ms | time spent in the tool |

Redaction (`redact`): any argument whose name contains token, secret, password, key, auth, cookie, credential,
email or phone becomes `[redacted]`, also inside nested objects, and long strings are cut to 200 characters. None
of today's tools takes such an argument; the rule is there for the next one. Results are never recorded, so the
price floor and sales figures do not end up in the audit.

Where records go:

- When the server runs as its own process (stdio or HTTP) and `DATABASE_URL` is set, into the `mcp_audit` table.
  If the table does not exist yet, it warns on stderr and audits to stderr.
- Without a database, to the `open_kitchen.mcp.audit` logger on stderr.
- In-process, to whatever `audit=` sink the agent passes: `db_audit(conn, mission_id)` for the table, or the
  stderr logger by default. `db_audit` checks once that the table exists (`to_regclass`); if it does not, it warns
  and returns the stderr logger, so tool calls still run on a database that was not migrated. The agents also keep logging their own `tool_call` and `tool_result` events
  (`mcp_calls.ask_tool`), which is what the ops and cafe views draw.

### Why a separate table, not `events`

`events.mission_id` is `NOT NULL` and `events.type` is a fixed list. A standalone MCP server has no mission: a
request over HTTP or stdio is not part of any one agent run. Faking a mission per server session, or adding an
audit type to `events`, would mix security records into the feed the views replay. So the audit has its own
table, `mcp_audit`, added as a new migration `db/migrations/002_mcp_audit.sql` (the base `db/schema.sql` is not
edited). `mission_id` is optional there and has no foreign key, so deleting a mission can never cascade into the
audit.

`mcp_audit` is append-only and the database enforces it: a trigger raises an error on any `UPDATE`, `DELETE` or
`TRUNCATE`. `agents/scripts/apply_schema.py` applies `db/schema.sql` and then every file in `db/migrations/` in
name order; all of them are safe to run more than once.

## Threat model

| Threat | What stops it |
| --- | --- |
| A web page read by a scout carries instructions to look up prices or costs | Scouts have no business tools; refused and audited (tests above) |
| A compromised or confused agent calls a tool outside its job | Role allowlist, in the registered tools and in `ToolGate` |
| A client claims a bigger role | Role comes only from the token that matched |
| Someone on the machine or network calls the HTTP endpoint | Bind to 127.0.0.1; bearer token required; 401 audited |
| Token guessing by timing | `hmac.compare_digest`, no early exit |
| Weak or shared tokens | Startup refuses tokens under 32 characters and tokens shared by two roles |
| A browser page uses DNS rebinding to reach localhost | `Host` and `Origin` checks from the SDK |
| A tool changes data or spends money | Every tool is read-only; anything that sends, spends or changes a price goes through `approvals` |
| Secrets leak into the audit | Argument redaction; results are never recorded |
| Someone edits the audit to hide a call | `mcp_audit` rejects UPDATE, DELETE and TRUNCATE |
| Private figures leave through a tool | `drink_costs` returns only the price floor, never the cost; weather sends only a city and a day |

Not covered yet: rate limiting, token rotation without a restart, TLS (not needed while the server only listens
on 127.0.0.1).
