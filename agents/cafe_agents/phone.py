from __future__ import annotations

import json
import os
import urllib.request

from cafe_agents import db

API = "https://api.telegram.org"
TIMEOUT_S = 5
HOURLY_CAP = 6

NOTICES = {
    "done": "Open Kitchen: a mission finished. The results are on the ops page.",
    "waiting_approval": "Open Kitchen: a mission finished and something waits for your approval on the ops page.",
    "failed": "Open Kitchen: a mission failed. The ops page says why.",
}

RESULT_SUMMARIES = {
    "sent": "Kai got a text that the mission ended.",
    "demo": "Demo mission: the call is shown, but no text is sent.",
    "refused": "Telegram refused the text. The mission is not affected.",
}


def settings(env=os.environ) -> tuple[str, str] | None:
    token = env.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = env.get("TELEGRAM_CHAT_ID", "").strip()
    return (token, chat_id) if token and chat_id else None


def call_api(token: str, method: str, body: dict | None = None, timeout: float = TIMEOUT_S) -> dict:
    request = urllib.request.Request(
        f"{API}/bot{token}/{method}",
        data=json.dumps(body or {}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def failure_reason(exc: BaseException) -> str:
    code = getattr(exc, "code", None)
    return f"{type(exc).__name__} {code}" if isinstance(code, int) else type(exc).__name__


def notify_mission(conn, mission_id: str, is_demo: bool, *, env=os.environ, send=call_api) -> str:
    status = db.mission_status(conn, mission_id)
    text = NOTICES.get(status)
    if text is None:
        return "no_notice"
    config = settings(env)
    if not is_demo and config is None:
        return "off"
    if not is_demo and db.phone_texts_since(conn, 60) >= HOURLY_CAP:
        db.log_event(conn, mission_id, "manager", "thought",
                     f"Kai already got {HOURLY_CAP} texts this hour, so no text this time.")
        return "capped"
    db.log_event(conn, mission_id, "manager", "tool_call", "The manager goes to the phone booth to text Kai.",
                 payload={"tool": "telegram", "notice": status})
    reason = "demo" if is_demo else send_text(config, text, send)
    db.log_event(conn, mission_id, "manager", "tool_result",
                 RESULT_SUMMARIES.get(reason, f"The text did not go through ({reason}). The mission is not affected."),
                 payload={"tool": "telegram", "notice": status, "sent": reason == "sent", "reason": reason})
    return reason


def send_text(config: tuple[str, str], text: str, send=call_api) -> str:
    token, chat_id = config
    try:
        reply = send(token, "sendMessage", {"chat_id": chat_id, "text": text})
    except Exception as exc:
        return failure_reason(exc)
    return "sent" if reply.get("ok") else "refused"
