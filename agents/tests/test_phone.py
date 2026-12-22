import json
import urllib.error

import pytest

import telegram_setup
from cafe_agents import phone, worker

TOKEN = "123456:SECRET-token-value"
ENV = {"TELEGRAM_BOT_TOKEN": TOKEN, "TELEGRAM_CHAT_ID": "42"}


class FakeDb:
    def __init__(self, status="done", texts=0):
        self.status, self.texts, self.events = status, texts, []

    def mission_status(self, conn, mission_id):
        return self.status

    def phone_texts_since(self, conn, minutes):
        return self.texts

    def log_event(self, conn, mission_id, agent, type, summary, **kw):
        self.events.append({"agent": agent, "type": type, "summary": summary, "payload": kw.get("payload", {})})


@pytest.fixture
def fake_db(monkeypatch):
    db = FakeDb()
    monkeypatch.setattr(phone, "db", db)
    return db


def recorder(reply=None, error=None):
    calls = []

    def send(token, method, body):
        calls.append((method, body))
        if error:
            raise error
        return reply if reply is not None else {"ok": True}
    return calls, send


def test_a_real_mission_texts_a_fixed_template(fake_db):
    calls, send = recorder()
    assert phone.notify_mission(None, "m1", False, env=ENV, send=send) == "sent"
    assert calls == [("sendMessage", {"chat_id": "42", "text": phone.NOTICES["done"]})]
    assert [e["type"] for e in fake_db.events] == ["tool_call", "tool_result"]
    assert all(e["payload"]["tool"] == "telegram" for e in fake_db.events)
    assert fake_db.events[-1]["payload"]["sent"] is True


@pytest.mark.parametrize("status", ["done", "waiting_approval", "failed"])
def test_each_end_state_has_its_own_notice(fake_db, status):
    fake_db.status = status
    calls, send = recorder()
    phone.notify_mission(None, "m1", False, env=ENV, send=send)
    assert calls[0][1]["text"] == phone.NOTICES[status]


def test_unfinished_missions_send_nothing(fake_db):
    fake_db.status = "running"
    calls, send = recorder()
    assert phone.notify_mission(None, "m1", False, env=ENV, send=send) == "no_notice"
    assert calls == [] and fake_db.events == []


def test_demo_missions_show_the_call_but_never_send(fake_db):
    calls, send = recorder()
    assert phone.notify_mission(None, "m1", True, env=ENV, send=send) == "demo"
    assert calls == []
    assert fake_db.events[-1]["payload"] == {"tool": "telegram", "notice": "done", "sent": False, "reason": "demo"}


def test_without_settings_the_phone_is_off_and_silent(fake_db):
    calls, send = recorder()
    assert phone.notify_mission(None, "m1", False, env={"TELEGRAM_BOT_TOKEN": TOKEN}, send=send) == "off"
    assert calls == [] and fake_db.events == []


def test_the_hourly_cap_stops_texts(fake_db):
    fake_db.texts = phone.HOURLY_CAP
    calls, send = recorder()
    assert phone.notify_mission(None, "m1", False, env=ENV, send=send) == "capped"
    assert calls == [] and [e["type"] for e in fake_db.events] == ["thought"]


@pytest.mark.parametrize("error", [
    urllib.error.HTTPError(f"https://api.telegram.org/bot{TOKEN}/sendMessage", 401, f"bad {TOKEN}", {}, None),
    urllib.error.URLError(f"cannot reach bot{TOKEN}"),
    TimeoutError(TOKEN),
])
def test_a_failed_send_logs_no_token_and_does_not_raise(fake_db, error):
    calls, send = recorder(error=error)
    reason = phone.notify_mission(None, "m1", False, env=ENV, send=send)
    assert reason != "sent"
    assert fake_db.events[-1]["payload"]["sent"] is False
    assert TOKEN not in json.dumps(fake_db.events) and "SECRET" not in json.dumps(fake_db.events)


def test_a_refused_send_is_reported(fake_db):
    calls, send = recorder(reply={"ok": False, "description": "chat not found"})
    assert phone.notify_mission(None, "m1", False, env=ENV, send=send) == "refused"


def test_templates_carry_no_mission_details():
    for text in phone.NOTICES.values():
        assert "{" not in text and "$" not in text and not any(ch.isdigit() for ch in text)


def test_the_worker_texts_after_the_mission_and_survives_phone_errors(monkeypatch):
    from tests.test_worker import FakeDb as WorkerDb, patch
    mission = {"id": "m1", "is_demo": True, "prompt": "demo"}
    patch(monkeypatch, WorkerDb(mission=mission))
    seen = []

    def boom(conn, mission_id, is_demo):
        seen.append((mission_id, is_demo))
        raise RuntimeError("phone down")
    monkeypatch.setattr(worker.phone, "notify_mission", boom)
    assert worker.run_once(None, fake=True) is True
    assert seen == [("m1", True)]


def test_setup_finds_the_latest_private_chat():
    updates = [{"message": {"chat": {"id": 1, "type": "private"}}},
               {"message": {"chat": {"id": -5, "type": "group"}}},
               {"message": {"chat": {"id": 7, "type": "private"}}}]
    assert telegram_setup.latest_private_chat(updates)["id"] == 7
    assert telegram_setup.latest_private_chat([]) is None


def test_setup_names_the_sender_for_confirmation():
    chat = {"id": 7, "type": "private", "first_name": "Kai", "username": "kai_example"}
    assert telegram_setup.describe(chat) == "Kai (@kai_example)"
    assert telegram_setup.describe({"id": 7, "type": "private"}) == "someone with no name"


def test_setup_keeps_crlf_line_endings(tmp_path):
    env = tmp_path / ".env"
    env.write_bytes(b"DEMO_MODE=true\r\nTELEGRAM_CHAT_ID=\r\n")
    telegram_setup.save_chat_id(env, "99")
    assert env.read_bytes() == b"DEMO_MODE=true\r\nTELEGRAM_CHAT_ID=99\r\n"


def test_setup_saves_the_chat_id_and_keeps_other_lines(tmp_path):
    env = tmp_path / ".env"
    env.write_text("DEMO_MODE=true\nTELEGRAM_CHAT_ID=\n", encoding="utf-8")
    telegram_setup.save_chat_id(env, "99")
    assert env.read_text(encoding="utf-8") == "DEMO_MODE=true\nTELEGRAM_CHAT_ID=99\n"
    env.write_text("DEMO_MODE=true", encoding="utf-8")
    telegram_setup.save_chat_id(env, "99")
    assert env.read_text(encoding="utf-8") == "DEMO_MODE=true\nTELEGRAM_CHAT_ID=99\n"
