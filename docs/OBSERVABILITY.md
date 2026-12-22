# Observability: traces and the timeline latency report

Two additions on top of the `events` table (which stays the record of every agent action, written through
`cafe_agents.db.log_event`) and the per-call `duration_ms` report from D-047.

## 1. OpenTelemetry traces (`agents/cafe_agents/tracing.py`)

Tracing is off by default. With no `OTEL_EXPORTER_OTLP_ENDPOINT` (or `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`) set,
the code uses the OpenTelemetry no-op tracer: nothing is built, nothing is sent. Set `CAFE_TRACE_CONSOLE=true` to
print every finished span to the terminal instead (debugging; works with or without an endpoint).

Packages (in `agents/requirements.txt`): `opentelemetry-sdk` and `opentelemetry-exporter-otlp-proto-http`.
The HTTP/protobuf exporter is used because Langfuse accepts OTLP over HTTP only; Jaeger accepts it too.

### What is traced

| Span | Where it starts | Attributes |
|------|-----------------|------------|
| `mission` | `run_scout.run_mission` | `cafe.mission.id` |
| `agent.step <agent>.<node>` | every LangGraph node (`tracing.traced_node` in `graph.build_graph`) | `cafe.agent`, `cafe.mission.id`, `cafe.step`, `cafe.duration_ms`, and the sums of its model calls: `cafe.model_calls`, `cafe.tokens_in`, `cafe.tokens_out`, `cafe.cost_usd`, `cafe.models` |
| `chat <model>` (kind CLIENT) | every `llm.create_timed` call, so all agents' model calls | `cafe.agent`, `cafe.mission.id`, `gen_ai.system=anthropic`, `gen_ai.operation.name=chat`, `gen_ai.request.model`, `gen_ai.usage.input_tokens` (whole prompt, cached included, as in `events.tokens_in`), `gen_ai.usage.output_tokens`, `gen_ai.usage.cost` and `cafe.cost_usd` (from `llm.cost_of`, the same dollars as `events.cost_usd`), `cafe.duration_ms` and `cafe.retries` (as in the event payload), `gen_ai.response.finish_reasons` |

The merge node is traced as `agent.step manager.merge`. The three parallel scouts each get their own step span
under the same mission span: LangGraph runs them in threads that copy the context, so the parent link holds.

`log_event` also adds a span event (`event <type>`, with agent, type, and model/tokens/cost when present) to
whatever span is current, so a trace shows the same steps as the ops page. It sends no summary or payload text.
A model call that raises is an error span with the exception recorded. The service name is
`open-kitchen-agents` (override with `OTEL_SERVICE_NAME`).

### Langfuse (the default target, PLAN.md "Tracing: Langfuse")

Langfuse takes OTLP/HTTP at `/api/public/otel` with Basic auth made of the project's public and secret key.
In `.env` (never committed):

```
OTEL_EXPORTER_OTLP_ENDPOINT=https://cloud.langfuse.com/api/public/otel
OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic%20<base64 of "pk-lf-...:sk-lf-...">
```

The space after `Basic` is written `%20`: the exporter URL-decodes header values.

Use `https://us.cloud.langfuse.com/api/public/otel` for the US region, or your own host for self-hosted Langfuse.
The exporter appends `/v1/traces` to the endpoint. Langfuse reads the `gen_ai.*` attributes for model, tokens
and cost; the `cafe.*` attributes show as metadata.

### Jaeger (local)

```
docker run --rm -p 16686:16686 -p 4318:4318 jaegertracing/all-in-one:latest
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

Then open `http://localhost:16686` and pick the `open-kitchen-agents` service.

### Tests

`agents/tests/test_tracing.py` uses the OTel in-memory exporter: the model-call span's attributes, the step span's
sums and parent, an error span, a whole $0 demo mission on the fake model (one step span per node, three scout
steps, every model call under its agent's step), and that tracing is off without an endpoint.

## 2. Timeline latency report (added to `python -m cafe_agents.evals.latency`)

The D-047 report times model and tool calls from `duration_ms`. The new part times agents and missions from
`events.created_at`, so it also covers code-only agents (pricer, forecaster) and works on demo missions:

- per agent, **run** = first to last event of one agent's task, **step** = gap between two events of that task;
- per mission, **wall time** = first to last event of the mission, and the step gaps inside it.

Percentiles are nearest rank (`evals.latency.percentile`): p50 always, p95 only from 20 values (the D-047 rule;
fewer shows `n<20`). Options: `--missions real|demo|all` (default `demo` when `DEMO_MODE=true`, else `real`),
`--timeline-only`, `--last N` (missions listed one by one, default 10), `--include-fixtures` (keeps missions
titled `Test: ...`, which the web test helpers insert with made-up timestamps; left out by default).

### Measured output on demo data (2026-12-19)

`python -m cafe_agents.evals.latency --missions demo --timeline-only`, run against the project database. Demo
missions run on the fake model, which sleeps 1.5 s per call, so these are pipeline timings, not model latency:

```
agent         runs   run p50   run p95  steps  step p50  step p95
analyst         45     11225     11381   1443        17      1515
checker         33      1787     59408    550        92      1575
drafter         34      1561     21853    138       890      1516
eval-writer      1         0      n<20      0         -         -
forecaster      32       193       218    320        16        33
manager         50     18265     27604    344      1614     11311
menu            37      3792      3904   1665        14        44
owner           19         0      n<20      0         -         -
pricer          37        53        61     74        19        43
scout          134      5183      8189   2092        44      1529

Mission wall time over 57 missions: p50 20010 ms, p95 59408, max 11785309 ms
```

The step p95 near 1,515 ms is the fake model's 1.5 s sleep. The max mission wall time includes an approval
recorded hours after the run (agent `owner`), so wall time is "first to last event", not "agent compute time".
