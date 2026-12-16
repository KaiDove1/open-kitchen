-- Open Kitchen: foundation schema
-- Run once on an empty database:  psql "$DATABASE_URL" -f db/schema.sql
-- Safe to re-run: every statement uses IF NOT EXISTS.

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()

-- A mission is one thing you ask the cafe to do ("Find pop-ups for March").
CREATE TABLE IF NOT EXISTS missions (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title         text        NOT NULL,
    prompt        text        NOT NULL,
    status        text        NOT NULL DEFAULT 'queued'
                  CHECK (status IN ('queued','running','waiting_approval','done','failed','cancelled')),
    is_demo       boolean     NOT NULL DEFAULT false,   -- true = made-up numbers, safe to show publicly
    created_at    timestamptz NOT NULL DEFAULT now(),
    started_at    timestamptz,
    finished_at   timestamptz
);

-- A task is one piece of a mission given to one agent.
CREATE TABLE IF NOT EXISTS tasks (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id     uuid        NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    parent_task_id uuid        REFERENCES tasks(id) ON DELETE SET NULL,
    agent          text        NOT NULL,            -- 'manager', 'scout', 'analyst', 'checker', ...
    kind           text        NOT NULL,            -- 'scout_region', 'score_event', 'check_draft', ...
    input          jsonb       NOT NULL DEFAULT '{}'::jsonb,
    output         jsonb,
    status         text        NOT NULL DEFAULT 'queued'
                   CHECK (status IN ('queued','running','done','failed','cancelled')),
    created_at     timestamptz NOT NULL DEFAULT now(),
    started_at     timestamptz,
    finished_at    timestamptz
);

-- The event log: every step any agent takes. Both views (ops and cafe) draw from this table.
-- Append-only: never update or delete rows here, so any mission can be replayed.
CREATE TABLE IF NOT EXISTS events (
    id          bigserial   PRIMARY KEY,            -- increasing id = replay order
    mission_id  uuid        NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    task_id     uuid        REFERENCES tasks(id) ON DELETE SET NULL,
    agent       text        NOT NULL,
    type        text        NOT NULL
                CHECK (type IN ('mission_started','task_started','thought','tool_call','tool_result',
                                'handoff','finding','approval_requested','approval_decided',
                                'task_finished','mission_finished','error')),
    summary     text        NOT NULL,               -- one plain sentence a person can read in the feed
    payload     jsonb       NOT NULL DEFAULT '{}'::jsonb,  -- full detail: tool name, arguments, result
    model       text,
    tokens_in   integer     NOT NULL DEFAULT 0,
    tokens_out  integer     NOT NULL DEFAULT 0,
    cost_usd    numeric(10,5) NOT NULL DEFAULT 0,
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- A finding is something an agent produced that other agents build on (an event found, a score, a price).
CREATE TABLE IF NOT EXISTS findings (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id  uuid        NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    task_id     uuid        REFERENCES tasks(id) ON DELETE SET NULL,
    agent       text        NOT NULL,
    kind        text        NOT NULL,               -- 'event_lead', 'event_score', 'price_plan', ...
    title       text        NOT NULL,
    data        jsonb       NOT NULL DEFAULT '{}'::jsonb,
    sources     jsonb       NOT NULL DEFAULT '[]'::jsonb,  -- list of {url, quote}; the checker requires these
    score       numeric,
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- An approval is a decision that waits for a person. Nothing is sent or spent without one.
CREATE TABLE IF NOT EXISTS approvals (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id  uuid        NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    task_id     uuid        REFERENCES tasks(id) ON DELETE SET NULL,
    kind        text        NOT NULL,               -- 'send_application', 'change_price', ...
    summary     text        NOT NULL,
    payload     jsonb       NOT NULL DEFAULT '{}'::jsonb,
    status      text        NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','approved','rejected')),
    decided_by  text,
    note        text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    decided_at  timestamptz
);

CREATE INDEX IF NOT EXISTS tasks_mission_idx     ON tasks (mission_id, created_at);
CREATE INDEX IF NOT EXISTS events_mission_idx    ON events (mission_id, id);
CREATE INDEX IF NOT EXISTS findings_mission_idx  ON findings (mission_id, kind);
CREATE INDEX IF NOT EXISTS approvals_pending_idx ON approvals (status, created_at);
