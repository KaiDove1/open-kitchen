from types import SimpleNamespace

import pytest

from cafe_agents import db, run_scout, worker


class SchemaConn:
    def __init__(self, cache_column: bool = True, audit_table: bool = True):
        self.cache_column, self.audit_table, self.calls = cache_column, audit_table, []

    def execute(self, sql, params=None):
        self.calls.append((sql, params))
        if "to_regclass" in sql:
            row = ("mcp_audit",) if self.audit_table else (None,)
        elif "information_schema.columns" in sql:
            row = (1,) if self.cache_column else None
        else:
            raise AssertionError(f"unexpected query before the schema check passed: {sql}")
        return SimpleNamespace(fetchone=lambda: row)


def test_migrated_database_passes():
    conn = SchemaConn()
    assert db.missing_schema(conn) == []
    db.require_schema(conn)


@pytest.mark.parametrize("cache_column, audit_table, named", [
    (False, True, ["events.cache_read_tokens"]),
    (True, False, ["mcp_audit"]),
    (False, False, ["events.cache_read_tokens", "mcp_audit"]),
])
def test_unmigrated_database_exits_with_the_migrate_first_message(cache_column, audit_table, named):
    with pytest.raises(SystemExit) as stopped:
        db.require_schema(SchemaConn(cache_column, audit_table))
    message = str(stopped.value)
    assert "run python agents/scripts/apply_schema.py first" in message
    assert all(name in message for name in named)


def test_column_check_asks_about_the_events_cache_column():
    conn = SchemaConn()
    db.missing_schema(conn)
    column_query = next(params for sql, params in conn.calls if "information_schema.columns" in sql)
    assert column_query == ("events", "cache_read_tokens")


class OpenedConn:
    def __init__(self, conn):
        self.conn = conn

    def __enter__(self):
        return self.conn

    def __exit__(self, *exc):
        return False


def test_worker_stops_before_any_mission_work(monkeypatch):
    monkeypatch.setattr(db, "connect", lambda: OpenedConn(SchemaConn(cache_column=False)))
    monkeypatch.setattr(worker, "run_once", lambda conn, fake: pytest.fail("a mission ran"))
    with pytest.raises(SystemExit, match="apply_schema.py"):
        worker.main(fake=True)


def test_run_scout_stops_before_creating_a_mission(monkeypatch):
    monkeypatch.setattr(db, "connect", lambda: OpenedConn(SchemaConn(audit_table=False)))
    monkeypatch.setattr(run_scout, "real_client", lambda: pytest.fail("a model client was made"))
    with pytest.raises(SystemExit, match="apply_schema.py"):
        run_scout.main("Richmond, March")
