"""Worker and fake-model tests: no API calls, no money, no database (db calls are replaced)."""
from datetime import date
from types import SimpleNamespace

from cafe_agents import fake_model, llm, worker
from cafe_agents.scout import Scout
from tests.test_scout import MemoryRecorder

TODAY = date(2026, 12, 17)


def test_fake_model_runs_the_real_scout_loop_for_free():
    rec = MemoryRecorder()
    budget = llm.Budget(task_limit=0.5, total_limit=10.0, spent_before_task=0.0)
    client = fake_model.FakeClient(delay_s=0, today=TODAY)
    leads = Scout(client, rec, budget, today=TODAY).run("demo")
    assert len(leads) == 3
    assert budget.spent_in_task == 0
    assert rec.types()[-1] == "task_finished" and "error" not in rec.types()


class FakeDb:
    """Records what the worker asks of the database."""
    def __init__(self, mission=None, stale=()):
        self.mission, self.stale, self.events, self.statuses = mission, list(stale), [], []

    def fail_stuck(self, conn):
        return []

    def expire_stale(self, conn, max_age):
        return self.stale

    def claim_next_mission(self, conn, max_age):
        mission, self.mission = self.mission, None
        return mission

    def log_event(self, conn, mission_id, agent, type, summary, **kw):
        self.events.append((mission_id, type, summary))

    def set_status(self, conn, table, row_id, status):
        self.statuses.append((table, row_id, status))


def patch(monkeypatch, fake_db):
    monkeypatch.setattr(worker, "db", fake_db)
    ran = []
    monkeypatch.setattr(worker, "run_mission",
                        lambda conn, mid, prompt, client: ran.append((mid, type(client).__name__))
                        or SimpleNamespace(leads=[], scores=[], spent_usd=0.0))
    monkeypatch.setattr(worker, "real_client", lambda: object())
    monkeypatch.setattr(worker.phone, "notify_mission", lambda conn, mid, is_demo: "off")
    return ran


def test_nothing_queued_means_nothing_runs(monkeypatch):
    ran = patch(monkeypatch, FakeDb())
    assert worker.run_once(None, fake=False) is False and ran == []


def test_stale_missions_are_cancelled_with_a_reason(monkeypatch):
    fake_db = FakeDb(stale=["m-old"])
    patch(monkeypatch, fake_db)
    worker.run_once(None, fake=False)
    assert fake_db.events[0][0] == "m-old" and "waited more than" in fake_db.events[0][2]


def test_demo_mission_always_uses_the_fake_model(monkeypatch):
    ran = patch(monkeypatch, FakeDb({"id": "m1", "prompt": "x", "is_demo": True}))
    assert worker.run_once(None, fake=False) is True
    assert ran == [("m1", "FakeClient")]


def test_real_mission_uses_the_real_client(monkeypatch):
    ran = patch(monkeypatch, FakeDb({"id": "m2", "prompt": "x", "is_demo": False}))
    worker.run_once(None, fake=False)
    assert ran == [("m2", "object")]


def test_a_failure_before_the_run_starts_still_marks_the_mission_failed(monkeypatch):
    fake_db = FakeDb({"id": "m4", "prompt": "x", "is_demo": False})
    patch(monkeypatch, fake_db)
    def broken():
        raise ValueError("bad TASK_LIMIT_USD")
    monkeypatch.setattr(worker, "real_client", broken)
    assert worker.run_once(None, fake=False) is True
    assert ("missions", "m4", "failed") in fake_db.statuses
    assert any(t == "error" for _, t, _ in fake_db.events)


def test_ctrl_c_marks_the_mission_failed_and_still_stops(monkeypatch):
    fake_db = FakeDb({"id": "m5", "prompt": "x", "is_demo": True})
    patch(monkeypatch, fake_db)
    def interrupted(*a):
        raise KeyboardInterrupt
    monkeypatch.setattr(worker, "run_mission", interrupted)
    import pytest
    with pytest.raises(KeyboardInterrupt):
        worker.run_once(None, fake=False)
    assert ("missions", "m5", "failed") in fake_db.statuses


def test_fake_worker_refuses_a_real_mission(monkeypatch):
    fake_db = FakeDb({"id": "m3", "prompt": "x", "is_demo": False})
    ran = patch(monkeypatch, fake_db)
    worker.run_once(None, fake=True)
    assert ran == [] and ("missions", "m3", "failed") in fake_db.statuses
