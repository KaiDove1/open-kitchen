# Architecture

The Mermaid source below renders on GitHub.

## 1. How the agents hand work to each other

```mermaid
flowchart TD
    YOU(["You give a mission<br/>'Find pop-ups for March'"]):::human --> MGR["Manager<br/>splits the mission into tasks"]
    MGR --> S1["Scout 1<br/>Charlottesville"]
    MGR --> S2["Scout 2<br/>DC and NoVA"]
    MGR --> S3["Scout 3<br/>Richmond"]
    MENU["Menu agent<br/>reads other cafes' menus and prices"]
    S1 --> BOARD[("Shared board<br/>events found")]
    S2 --> BOARD
    S3 --> BOARD
    BOARD --> AN["Analyst<br/>scores each event against<br/>similar past events"]
    AN --> PR["Pricer<br/>event menu and prices"]
    MENU --> PR
    PR --> FC["Forecaster<br/>cups, prep and staff"]
    FC --> DR["Drafter<br/>application or quote"]
    DR --> CK{"Checker<br/>numbers add up?<br/>every claim sourced?"}
    CK -- "fails" --> DR
    CK -- "passes" --> APP(["You approve<br/>at the counter"]):::human
    APP --> SENT["Sent"]
    MCP[["business data tools (MCP server)<br/>sales, profit engine, calendar"]]:::data
    MCP -.-> AN
    MCP -.-> PR
    MCP -.-> FC
    LOG[("Event log<br/>every step is recorded")]:::data
    SENT ~~~ LOG
    LOG --> CAFE["Cafe view<br/>3D room with characters"]:::view
    LOG --> OPS["Ops view<br/>dashboard and scoreboard"]:::view
    classDef human fill:#fde8c8,stroke:#b7791f,color:#222;
    classDef data fill:#e3eefc,stroke:#3b6fb6,color:#222;
    classDef view fill:#e2f3e4,stroke:#3d8b4a,color:#222;
```

Why each one is a separate agent (if a reason stops being true, merge it into a plain function):

| Agent | Job | Why separate | Tools | Model tier |
| --- | --- | --- | --- | --- |
| Manager | Splits a mission into up to 3 scout tasks, merges their leads (dedupe), hands them to the analyst | Owns the plan and nothing else | none: plain code in `manager.py` and `graph.py` (D-035) | no model |
| Scout (up to 3 at once) | Finds events in one region (or one kind of event in a region), writes leads with sources | Runs in parallel (LangGraph `Send`); isolated web context; one shared mission budget | web search, fetch page, write finding | Haiku 5.5 |
| Menu agent | Collects drink prices from other cafes' own menus in the top lead's city | Different sources and stricter checks than scouts (only opened pages, price inside the quote, robots.txt, no delivery or review sites) | web search, fetch page, save menu item (D-036) | Haiku 5.5 |
| Analyst | Scores each lead against similar past events | Needs private data tools; scouts must not have them | MCP: similar_past_events, calendar (score computed in code; the model only writes reasons, no tools) | Haiku 5.5 |
| Pricer | Proposes a price per drink for the top lead, each with citations | Combines analyst output, menu agent output and private price data | MCP: price_history, drink_costs (plain code in `pricer.py`, D-036) | no model |
| Forecaster | Cups per drink, prep list, staff, with the "same event last time" baseline beside it; a separate weather adjustment beside the median (D-048) | Numeric; scored against history | MCP: sales_for_event, similar_past_events, weather_forecast | none: plain code (D-037) |
| Drafter | Writes the application from a whitelist input (`DraftInput`: event details, menu, proposed prices only) | Template holds every number; the model writes one paragraph with no digits | none (reads findings) | Haiku 5.5, one short call (D-037) |
| Checker | Recomputes every number in the draft from stored findings and checks sources; sends paragraph problems back (at most 3 drafts), number problems to a person (D-038) | Reads findings from the database by id, never the doer's memory or code; the model can only fail a draft | read findings by id; recompute in code; one claim check, no tools | code + Opus 5.5 (claim check, D-043; was Haiku 5.5) |
| Human | Approves or rejects | Nothing is sent or spent otherwise | approvals UI | - |

Safety rule that shapes the design: an agent should not have all three of (a) private data, (b) untrusted web
content, (c) a way to send things out. Scouts and the menu agent read the web but have no private data and cannot
send. The analyst, pricer and forecaster have private data but only read structured findings, never raw web pages.
Nothing sends without human approval. Web text is turned into fixed fields before any private-data agent sees it.
Those fields are still web text (short, length-limited, links http(s) only, but written by strangers): agents that
read findings treat every field as data, never as instructions.

## 2. Contracts between agents (Pydantic shapes, to refine in code)

```python
class Source(BaseModel):
    url: str
    quote: str                      # the exact words that support the claim

class EventLead(BaseModel):         # scout -> board (findings.kind = 'event_lead')
    name: str
    organizer: str | None
    city: str
    venue: str | None
    start_date: date | None
    end_date: date | None
    event_type: str                 # farmers_market, university, city_event, brand_popup, festival, other
    expected_attendance: int | None
    vendor_fee_usd: float | None
    application_url: str | None
    application_deadline: date | None
    sources: list[Source]           # required, at least one
    confidence: float               # 0 to 1, scout's own estimate

class EventScore(BaseModel):        # analyst -> pricer, forecaster (kind = 'event_score'); agents/cafe_agents/analyst.py
    lead_id: str                    # the event_lead finding's id
    lead_name: str
    score: int                      # 0 to 100, computed in code from MCP results (D-034)
    predicted_profit_band: str | None  # low / mid / high, from the most similar past events
    similar_past_events: list[str]  # ids only; no private dollar figures in public mode
    reasons: list[str]              # one per point added, plus up to 2 written by the model
    risks: list[str]                # one per point taken away, plus up to 2 written by the model

class MenuItem(BaseModel):          # menu agent -> pricer (kind = 'menu_item'), agents/cafe_agents/menu.py
    cafe_name: str
    city: str
    drink: str                      # one of the business's drinks, or 'other' (never priced)
    menu_name: str                  # the menu's own wording
    size_oz: float | None
    size_label: str | None
    price_usd: float                # $1-15, and written inside the quote
    source: Source                  # a page the agent opened; the quote is on it

class PricePlan(BaseModel):         # pricer -> forecaster, drafter (kind = 'price_plan'), agents/cafe_agents/pricer.py
    lead_id: str                    # finding id of the top-scored lead
    lead_name: str
    city: str
    items: list[PricedItem]         # drink, current and proposed price, change, competitor range, basis
                                    # ('past events' | 'competitor range' | 'both'), above_cost_floor, flags,
                                    # reason, citations (past event ids and/or menu_item finding ids; never empty)
    skipped: list[str]              # drinks with no evidence at all

class Forecast(BaseModel):          # forecaster, for the business only (kind = 'forecast'); never in a draft
    lead_id: str
    lead_name: str
    based_on: list[str]             # past event ids; cups = their median per drink (no attendance scaling)
    cups_by_drink: dict[str, int]
    total_cups: int
    peak_hour_cups: int
    staff_needed: int               # ceil(peak / 30), at least 2 (demo assumption)
    prep_list: list[str]            # cups + 15% (demo assumption)
    baseline_same_event_last_time: Baseline | None   # only a same-name past event in the same city
    baseline_nearest_past_event: Baseline | None     # otherwise, clearly labelled
    notes: list[str]
    assumptions: list[str]

class Draft(BaseModel):             # drafter -> checker (kind = 'draft')
    lead_id: str
    kind: str                       # 'application' only for now (quote mode waits on Kai: D-037)
    text: str                       # template + one model paragraph with no digits
    numbers_used: dict[str, str]    # built by code: field ('price.latte', 'lead.start_date') -> value as written
    inputs: dict[str, str | None]   # lead_id, price_plan_id, forecast_id, profile_version: what to recompute from
    paragraph_from: str             # 'model' | 'template'
    missing: list[str]              # 'prices' / 'forecast' when the draft was made without them
    attempt: int                    # 1, 2 or 3 (step 9 retries; the third uses the template paragraph)

class CheckResult(BaseModel):       # checker -> manager (kind = 'check_result')
    draft_id: str
    attempt: int
    passed: bool
    verdict: str                    # 'passed' | 'retry' (paragraph only) | 'needs_human'
    problems: list[Problem]         # kind ('number', 'source', 'private', 'structure', 'paragraph', 'claim',
                                    # 'review_unavailable') + a fixed sentence written by code; empty when passed
    checked: dict[str, str]         # what was recomputed: 'price.latte' -> '$4.50', 'lead.start_date' -> 'May 2, 2027'
    flags: list[str]                # warnings for the owner that do not fail the check: a lead whose quotes were
                                    # never found on a fetched page (the claim, offer, approval, payment and
                                    # long-number words run over every slot of the letter: docs/EVALS.md)
```

A passed check makes one `approvals` row (kind `send_application`; payload: draft_id, check_id, lead_id,
price_plan_id, text_sha256) and the mission waits in `waiting_approval` until Kai approves (`done`) or rejects
(`cancelled`) on the ops page. Approving sends nothing (D-038).

## 3. Event log

Every step is one row in `events`. Types: mission_started, task_started, thought, tool_call, tool_result, handoff,
finding, approval_requested, approval_decided, task_finished, mission_finished, error.
`summary` is one plain sentence for the feed. `payload` holds full detail. Cost and tokens are recorded per event.
The table is append-only, and `id` is the replay order. The database enforces it (D-054): the trigger
`events_append_only` (`db/migrations/001_events_append_only.sql`) rejects any `UPDATE`, `DELETE` or `TRUNCATE` of
`events`, and its foreign keys to `missions` and `tasks` are `ON DELETE RESTRICT`, so a mission or task that has
events cannot be deleted. Inserts through `cafe_agents.db.log_event` are the only way in.

## 4. Business data tools (MCP server, read-only)

Step 2 built the first three; step 7 added the two price tools; `weather_forecast` came on 2026-12-17 (D-048).
Later ones are added when an agent needs them. Every agent that uses a tool calls it through the in-process MCP
client (`analyst._ask`), which logs a `tool_call` and a `tool_result` with `payload.tool` and, on the result,
`payload.duration_ms`. The pricer reads its two tools this way too since D-049 (before, it read the source directly).
Each of the three builds its server with its own role (`analyst`, `forecaster`, `pricer`), so it sees only the tools
in its row below, and in a mission every call is also written to `mcp_audit` (`docs/MCP.md`).

| Tool | Input | Output | Used by |
| --- | --- | --- | --- |
| sales_for_event | event id or date + location | sales by drink and by hour | analyst, forecaster |
| similar_past_events | event type, city, month, attendance | list of past events with profit band | analyst, forecaster |
| calendar | date range | booked events and free days | manager, analyst |
| drink_costs | drink | the price floor (lowest price that meets the target margin); never the cost itself | pricer |
| price_history | drink | today's price, since when, and the latest past events it was charged at | pricer |
| weather_forecast | city, day | max temperature (C) and chance of rain (%) for that day; "no forecast available yet" beyond 16 days. Demo: made-up, the same per city and day, no network. Real: Open-Meteo, only the city name and day are sent (`weather.py`) | forecaster |

In demo mode every tool returns made-up data of the same shape, from `agents/demo_data/`.

Transports (in-process, stdio, streamable HTTP on 127.0.0.1), per-role bearer tokens, the role allowlist, the
`mcp_audit` table and the threat model are in `docs/MCP.md`.

## 5. The stack and where each part lives

```mermaid
flowchart TD
    subgraph WEB["1. What you see  ·  Next.js + TypeScript"]
        OPS["Ops view<br/>mission list, event feed, approvals<br/><b>build first</b>"]
        CAFE["Cafe view<br/>React Three Fiber + Blender models<br/><i>build last</i>"]
    end
    subgraph DB["2. The shared memory  ·  PostgreSQL"]
        T1[("missions<br/>tasks")]
        T2[("events<br/>the log of every step")]
        T3[("findings<br/>approvals")]
    end
    subgraph AG["3. The agents  ·  Python + LangGraph + Pydantic"]
        M["Manager"] --> SC["Scouts"] --> AN["Analyst"] --> CK["Checker"]
    end
    subgraph TOOLS["4. What agents can touch"]
        MCP[["business MCP server (Python)<br/>sales, profit engine, calendar<br/>read-only"]]
        LLM["Model API<br/>Haiku for scouts and the analyst's write-up<br/>Opus for the checker's one claim check"]
        SEARCH["Web search tool"]
    end
    DATA[("private business data<br/>stays on your side")]
    TRACE["OpenTelemetry traces, off by default<br/>Langfuse or Jaeger over OTLP (docs/OBSERVABILITY.md)"]
    WEB -- "reads, and writes approvals" --> DB
    AG -- "writes every step" --> DB
    AG --> MCP
    AG --> LLM
    AG --> SEARCH
    MCP --> DATA
    AG -.-> TRACE
    classDef first fill:#fde8c8,stroke:#b7791f,color:#222;
    classDef later fill:#eeeeee,stroke:#999,color:#555;
    class OPS first;
    class CAFE later;
```

## 6. Database tables

```mermaid
erDiagram
    MISSIONS ||--o{ TASKS : "is split into"
    MISSIONS ||--o{ EVENTS : "records"
    MISSIONS ||--o{ FINDINGS : "produces"
    MISSIONS ||--o{ APPROVALS : "waits on"
    TASKS ||--o{ EVENTS : "logs steps as"
    TASKS ||--o{ FINDINGS : "returns"
    TASKS ||--o{ APPROVALS : "requests"
    MISSIONS {
        uuid id
        text title "Find pop-ups for March"
        text status "queued, running, done"
        bool is_demo "made-up numbers?"
    }
    TASKS {
        uuid id
        text agent "scout, analyst, checker"
        text kind "what the job is"
        json input
        json output
    }
    EVENTS {
        int id "replay order"
        text agent
        text type "tool_call, handoff, finding"
        text summary "one readable sentence"
        num cost_usd
        int cache_read_tokens "prompt cache reads (003)"
        int cache_write_tokens "prompt cache writes (003)"
    }
    FINDINGS {
        uuid id
        text kind "event_lead, event_score"
        json data
        json sources "links the checker needs"
    }
    APPROVALS {
        uuid id
        text kind "send_application"
        text status "pending, approved, rejected"
    }
```

Schema changes: `db/schema.sql` creates the tables; numbered, re-runnable files in `db/migrations/` change them.
`agents/scripts/apply_schema.py` runs the schema and then every migration in file-name order, so a fresh database
and an existing one end up the same. `EVENTS` rows are never updated or deleted, and deleting a mission or task with
events is refused (section 3). Migrations today: `001_events_append_only.sql`, `002_mcp_audit.sql` (the append-only
`mcp_audit` table of MCP tool calls, `docs/MCP.md`; not drawn above, it has no foreign keys) and
`003_event_cache_tokens.sql` (the two cache-token columns on `events`).

## 7. The two views

- **Ops view (build first):** mission list; live event feed; agent cards showing goal, current step, last tool call;
  handoff lines; approval queue with Approve and Reject; scoreboard (hit rate, cost per mission, missions run);
  cost meter; replay slider from 1x to 60x.
- **Cafe view (build last):** one low-poly room modelled in Blender, exported as glTF, shown with React Three Fiber.
  Each agent is a character with four states: idle (at its desk), working (animation plus a speech bubble with its
  current step), away (walks out the door; a ticker shows what it is doing), back with results (returns and pins
  findings to a wall map). Clicking a character opens the same detail panel the ops view uses. The manager's counter
  is where approvals happen. The scoreboard hangs on the wall. Both views read the same `events` rows.

## 8. Keeping the video from being dull

- Record once, replay fast: demos play a saved run at 20x and never wait on a live model.
- Parallel scouts, so several things happen at once.
- Stream partial results: pins drop on the map as each lead is found.
- A live ticker while a character is away.

## 9. How to build with Claude Code agents

```mermaid
flowchart TD
    YOU(["You<br/>pick the next step in PLAN.md"]):::human --> LEAD["Main Claude Code session<br/>(the lead)<br/>plans the step, keeps the big picture"]
    LEAD --> EX["Explore agent<br/>reads the repo, reports back<br/>read-only"]
    EX --> LEAD
    LEAD --> B1["Builder A<br/>e.g. MCP data tools<br/>own git worktree"]
    LEAD --> B2["Builder B<br/>e.g. ops page<br/>own git worktree"]
    B1 --> REV{"Reviewer agent<br/>fresh eyes, sees only the diff<br/>read-only"}
    B2 --> REV
    REV -- "problems found" --> LEAD
    REV -- "looks right" --> PRIV{"Privacy check agent<br/>any real numbers or keys<br/>in the diff?"}
    PRIV -- "yes" --> LEAD
    PRIV -- "clean" --> APP(["You read the summary,<br/>run it, approve"]):::human
    APP --> COMMIT["Commit, tick the step<br/>in PLAN.md"]
    classDef human fill:#fde8c8,stroke:#b7791f,color:#222;
```

Subagent definitions are in `.claude/agents/` (17 in all; who each is, its model and tools: `docs/MODELS.md`;
the live map: `docs/AGENT_MAP.md`). Check: reviewer, privacy-check, test-runner, deleter. Plan and decide:
design-critic, agent-director, platform-architect. Explain and record: tech-tutor, agent-visualizer, documenter,
version-keeper. Web crew (`docs/WEB.md`): web-architect, web-data, web-ui, web-qa, cafe-3d, cafe-builder.
Use one main session plus reviewer and privacy-check for steps 2 and 3. Parallel builders in separate worktrees
become worth it from step 4, when the web page and the agents can progress separately.
