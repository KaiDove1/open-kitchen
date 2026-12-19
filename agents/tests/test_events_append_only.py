import os

import apply_schema
import psycopg
import pytest

from cafe_agents import db

TEST_URL = os.environ.get("TEST_DATABASE_URL")

pytestmark = pytest.mark.skipif(not TEST_URL, reason="TEST_DATABASE_URL is not set")


@pytest.fixture(scope="module")
def conn():
    with psycopg.connect(TEST_URL, autocommit=True) as c:
        apply_schema.apply(c)
        yield c


@pytest.fixture
def mission_with_event(conn):
    mission_id = db.create_mission(conn, "Test: append-only", "Check the event log rules", is_demo=True)
    task_id = db.create_task(conn, mission_id, "scout", "append_only_check")
    event_id = db.log_event(conn, mission_id, "scout", "task_started", "Test event.", task_id=task_id)
    return mission_id, task_id, event_id


def test_insert_still_works(conn, mission_with_event):
    mission_id, _, event_id = mission_with_event
    second = db.log_event(conn, mission_id, "manager", "thought", "Another test event.")
    assert second > event_id
    assert [e["id"] for e in db.events_for_mission(conn, mission_id)] == [event_id, second]


def test_update_is_rejected(conn, mission_with_event):
    _, _, event_id = mission_with_event
    with pytest.raises(psycopg.errors.RestrictViolation, match="append-only"):
        conn.execute("UPDATE events SET summary = 'changed' WHERE id = %s", (event_id,))
    row = conn.execute("SELECT summary FROM events WHERE id = %s", (event_id,)).fetchone()
    assert row[0] == "Test event."


def test_delete_is_rejected(conn, mission_with_event):
    _, _, event_id = mission_with_event
    with pytest.raises(psycopg.errors.RestrictViolation, match="append-only"):
        conn.execute("DELETE FROM events WHERE id = %s", (event_id,))
    assert conn.execute("SELECT 1 FROM events WHERE id = %s", (event_id,)).fetchone()


def test_truncate_is_rejected(conn, mission_with_event):
    with pytest.raises(psycopg.errors.RestrictViolation, match="append-only"):
        conn.execute("TRUNCATE events CASCADE")


def test_deleting_a_mission_with_events_is_blocked(conn, mission_with_event):
    mission_id, _, event_id = mission_with_event
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        conn.execute("DELETE FROM missions WHERE id = %s", (mission_id,))
    assert conn.execute("SELECT 1 FROM events WHERE id = %s", (event_id,)).fetchone()


def test_deleting_a_task_with_events_is_blocked(conn, mission_with_event):
    _, task_id, event_id = mission_with_event
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        conn.execute("DELETE FROM tasks WHERE id = %s", (task_id,))
    row = conn.execute("SELECT task_id FROM events WHERE id = %s", (event_id,)).fetchone()
    assert str(row[0]) == task_id


def test_a_mission_without_events_can_still_be_deleted(conn):
    mission_id = db.create_mission(conn, "Test: no events", "Nothing logged", is_demo=True)
    conn.execute("DELETE FROM missions WHERE id = %s", (mission_id,))
    assert conn.execute("SELECT 1 FROM missions WHERE id = %s", (mission_id,)).fetchone() is None


def test_applying_twice_keeps_the_rules(conn, mission_with_event):
    apply_schema.apply(conn)
    _, _, event_id = mission_with_event
    with pytest.raises(psycopg.errors.RestrictViolation):
        conn.execute("DELETE FROM events WHERE id = %s", (event_id,))
