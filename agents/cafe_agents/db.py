"""Database helpers. Every agent records what it does through log_event()."""
import json
import os
import uuid
from contextlib import contextmanager

import psycopg
from dotenv import load_dotenv

from cafe_agents import tracing

load_dotenv()


@contextmanager
def connect():
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL is not set. Copy .env.example to .env and fill it in.")
    # autocommit: each event is saved the moment it is logged, so a crash mid-run keeps the trail and the
    # recorded spend, and the ops page can show events live.
    with psycopg.connect(url, autocommit=True) as conn:
        yield conn


MIGRATE_FIRST = "run python agents/scripts/apply_schema.py first"


def table_exists(conn, name: str) -> bool:
    return conn.execute("SELECT to_regclass(%s)", (name,)).fetchone()[0] is not None


def column_exists(conn, table: str, column: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM information_schema.columns "
        "WHERE table_schema = current_schema() AND table_name = %s AND column_name = %s",
        (table, column)).fetchone()
    return row is not None


def missing_schema(conn) -> list[str]:
    missing = []
    if not column_exists(conn, "events", "cache_read_tokens"):
        missing.append("events.cache_read_tokens column")
    if not table_exists(conn, "mcp_audit"):
        missing.append("mcp_audit table")
    return missing


def require_schema(conn) -> None:
    missing = missing_schema(conn)
    if missing:
        raise SystemExit(f"The database is missing the {' and the '.join(missing)}: {MIGRATE_FIRST}.")


def create_mission(conn, title: str, prompt: str, is_demo: bool = True) -> str:
    row = conn.execute(
        "INSERT INTO missions (title, prompt, is_demo) VALUES (%s, %s, %s) RETURNING id",
        (title, prompt, is_demo),
    ).fetchone()
    return str(row[0])


def create_task(conn, mission_id: str, agent: str, kind: str, input: dict | None = None,
                parent_task_id: str | None = None) -> str:
    row = conn.execute(
        "INSERT INTO tasks (mission_id, parent_task_id, agent, kind, input) "
        "VALUES (%s, %s, %s, %s, %s) RETURNING id",
        (mission_id, parent_task_id, agent, kind, json.dumps(input or {})),
    ).fetchone()
    return str(row[0])


def log_event(conn, mission_id: str, agent: str, type: str, summary: str, *,
              task_id: str | None = None, payload: dict | None = None, model: str | None = None,
              tokens_in: int = 0, tokens_out: int = 0, cost_usd: float = 0.0,
              cache_read_tokens: int = 0, cache_write_tokens: int = 0) -> int:
    """Append one step to the event log. The log is append-only so missions can be replayed."""
    row = conn.execute(
        "INSERT INTO events (mission_id, task_id, agent, type, summary, payload, model, "
        "tokens_in, tokens_out, cost_usd, cache_read_tokens, cache_write_tokens) "
        "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id",
        (mission_id, task_id, agent, type, summary, json.dumps(payload or {}), model,
         tokens_in, tokens_out, cost_usd, cache_read_tokens, cache_write_tokens),
    ).fetchone()
    tracing.record_event(agent, type, model, tokens_in, tokens_out, cost_usd)
    return int(row[0])


def mission_status(conn, mission_id: str) -> str | None:
    row = conn.execute("SELECT status FROM missions WHERE id = %s", (mission_id,)).fetchone()
    return row[0] if row else None


def phone_texts_since(conn, minutes: int) -> int:
    row = conn.execute(
        "SELECT count(*) FROM events WHERE type = 'tool_result' AND payload->>'tool' = 'telegram' "
        "AND payload->>'sent' = 'true' AND created_at > now() - make_interval(mins => %s)",
        (minutes,),
    ).fetchone()
    return int(row[0])


def log_tool_audit(conn, *, tool: str | None, arguments: dict, caller: str, role: str, transport: str,
                   outcome: str, duration_ms: int, mission_id: str | None = None) -> int:
    row = conn.execute(
        "INSERT INTO mcp_audit (mission_id, caller, role, transport, tool, arguments, outcome, duration_ms) "
        "VALUES (%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id",
        (mission_id, caller, role, transport, tool, json.dumps(arguments, default=str), outcome, duration_ms),
    ).fetchone()
    return int(row[0])


def save_finding(conn, mission_id: str, task_id: str | None, agent: str, kind: str, title: str,
                 data: dict, sources: list[dict], score: float | None = None) -> str:
    row = conn.execute(
        "INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, score) "
        "VALUES (%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id",
        (mission_id, task_id, agent, kind, title, json.dumps(data), json.dumps(sources), score),
    ).fetchone()
    return str(row[0])


def get_finding(conn, finding_id: str) -> dict | None:
    """One finding by id, as the checker reads it (step 9): it never takes the doer's word from memory."""
    try:
        uuid.UUID(str(finding_id))
    except ValueError:   # not a uuid: the same as not found
        return None
    row = conn.execute("SELECT id, mission_id, kind, data, sources FROM findings WHERE id = %s",
                       (finding_id,)).fetchone()
    if row is None:
        return None
    return {"id": str(row[0]), "mission_id": str(row[1]), "kind": row[2], "data": row[3], "sources": row[4]}


def create_approval(conn, mission_id: str, task_id: str | None, kind: str, summary: str, payload: dict) -> str:
    """A decision that waits for a person (status 'pending'). Nothing is sent or spent without one."""
    row = conn.execute(
        "INSERT INTO approvals (mission_id, task_id, kind, summary, payload) VALUES (%s,%s,%s,%s,%s) RETURNING id",
        (mission_id, task_id, kind, summary, json.dumps(payload))).fetchone()
    return str(row[0])


def set_status(conn, table: str, row_id: str, status: str) -> None:
    """Missions and tasks only (events stay append-only). Stamps started_at / finished_at."""
    if table not in ("missions", "tasks"):   # the table name goes into the SQL text, so allow only these two
        raise ValueError(f"set_status works on missions and tasks only, not {table!r}")
    stamp = ", started_at = now()" if status == "running" else \
            ", finished_at = now()" if status in ("done", "failed", "cancelled") else ""
    conn.execute(f"UPDATE {table} SET status = %s{stamp} WHERE id = %s", (status, row_id))


def claim_next_mission(conn, max_age_minutes: int = 10) -> dict | None:
    """Take the oldest queued mission and mark it running, in one statement.

    FOR UPDATE SKIP LOCKED means two workers can never take the same mission. Missions queued more than
    max_age_minutes ago are not taken (an old click must not start a paid run later); see expire_stale.
    """
    row = conn.execute(
        "UPDATE missions SET status = 'running', started_at = now() WHERE id = ("
        "  SELECT id FROM missions WHERE status = 'queued' "
        "  AND created_at > now() - make_interval(mins => %s) "
        "  AND NOT EXISTS (SELECT 1 FROM missions r WHERE r.status = 'running') "   # never two runs at once
        "  ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED"
        ") RETURNING id, prompt, is_demo", (max_age_minutes,)).fetchone()
    return None if row is None else {"id": str(row[0]), "prompt": row[1], "is_demo": row[2]}


def expire_stale(conn, max_age_minutes: int = 10) -> list[str]:
    """Cancel queued missions too old to start. Returns their ids so the caller can log why."""
    rows = conn.execute(
        "UPDATE missions SET status = 'cancelled', finished_at = now() WHERE status = 'queued' "
        "AND created_at <= now() - make_interval(mins => %s) RETURNING id", (max_age_minutes,)).fetchall()
    return [str(r[0]) for r in rows]


def fail_stuck(conn, quiet_minutes: int = 15) -> list[str]:
    """Mark failed any mission still 'running' with no event for quiet_minutes (its process died).

    Otherwise a crashed run would block the ops page's form forever. Returns the ids so the caller logs why.
    """
    rows = conn.execute(
        "UPDATE missions m SET status = 'failed', finished_at = now() WHERE m.status = 'running' "
        "AND COALESCE((SELECT max(created_at) FROM events e WHERE e.mission_id = m.id), m.started_at, m.created_at)"
        "    < now() - make_interval(mins => %s) RETURNING m.id", (quiet_minutes,)).fetchall()
    ids = [str(r[0]) for r in rows]
    if ids:   # their tasks stopped too
        conn.execute("UPDATE tasks SET status = 'failed', finished_at = now() "
                     "WHERE status = 'running' AND mission_id = ANY(%s::uuid[])", (ids,))
    return ids


def model_spend_since(conn, since: str) -> float:
    """Dollars spent on model calls (rows with a model) since a date. Feeds the spend guard."""
    row = conn.execute("SELECT COALESCE(SUM(cost_usd), 0) FROM events "
                       "WHERE model IS NOT NULL AND created_at >= %s", (since,)).fetchone()
    return float(row[0])


def events_for_mission(conn, mission_id: str, after_id: int = 0) -> list[dict]:
    """Events in replay order. Pass the last id you saw to get only newer ones."""
    cur = conn.execute(
        "SELECT id, agent, type, summary, payload, cost_usd, created_at FROM events "
        "WHERE mission_id = %s AND id > %s ORDER BY id",
        (mission_id, after_id),
    )
    cols = [c.name for c in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]
