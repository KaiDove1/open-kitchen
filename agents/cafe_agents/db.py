"""Database helpers. Every agent records what it does through log_event()."""
import json
import os
from contextlib import contextmanager

import psycopg
from dotenv import load_dotenv

load_dotenv()


@contextmanager
def connect():
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL is not set. Copy .env.example to .env and fill it in.")
    with psycopg.connect(url) as conn:
        yield conn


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
              tokens_in: int = 0, tokens_out: int = 0, cost_usd: float = 0.0) -> int:
    """Append one step to the event log. The log is append-only so missions can be replayed."""
    row = conn.execute(
        "INSERT INTO events (mission_id, task_id, agent, type, summary, payload, model, "
        "tokens_in, tokens_out, cost_usd) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id",
        (mission_id, task_id, agent, type, summary, json.dumps(payload or {}), model,
         tokens_in, tokens_out, cost_usd),
    ).fetchone()
    return int(row[0])


def events_for_mission(conn, mission_id: str, after_id: int = 0) -> list[dict]:
    """Events in replay order. Pass the last id you saw to get only newer ones."""
    cur = conn.execute(
        "SELECT id, agent, type, summary, payload, cost_usd, created_at FROM events "
        "WHERE mission_id = %s AND id > %s ORDER BY id",
        (mission_id, after_id),
    )
    cols = [c.name for c in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]
