import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "agents"))

from dotenv import dotenv_values

from cafe_agents import phone

TEST_TEXT = "Open Kitchen: the phone booth is connected. The manager will text you here when a mission ends."
CHAT_LINE = re.compile(r"^TELEGRAM_CHAT_ID=[^\r\n]*", flags=re.M)


def latest_private_chat(updates: list[dict]) -> dict | None:
    for update in reversed(updates):
        chat = (update.get("message") or {}).get("chat") or {}
        if chat.get("type") == "private" and "id" in chat:
            return chat
    return None


def describe(chat: dict) -> str:
    name = " ".join(part for part in (chat.get("first_name"), chat.get("last_name")) if part)
    handle = f"@{chat['username']}" if chat.get("username") else ""
    if name and handle:
        return f"{name} ({handle})"
    return name or handle or "someone with no name"


def save_chat_id(env_path: Path, chat_id: str) -> None:
    text = env_path.read_bytes().decode("utf-8")
    line = f"TELEGRAM_CHAT_ID={chat_id}"
    if CHAT_LINE.search(text):
        text = CHAT_LINE.sub(line, text)
    else:
        newline = "\r\n" if "\r\n" in text else "\n"
        text = text.rstrip("\r\n") + newline + line + newline
    env_path.write_bytes(text.encode("utf-8"))


def main(env_path: Path, force: bool) -> int:
    if not env_path.exists():
        print(f"No .env at {env_path}.")
        return 1
    values = dotenv_values(env_path)
    token = (values.get("TELEGRAM_BOT_TOKEN") or "").strip()
    if not token:
        print("TELEGRAM_BOT_TOKEN is empty in .env. Paste the token from @BotFather there first.")
        return 1
    if (values.get("TELEGRAM_CHAT_ID") or "").strip() and not force:
        print("TELEGRAM_CHAT_ID is already set. Run again with --force to replace it.")
        return 1
    try:
        me = phone.call_api(token, "getMe")
        updates = phone.call_api(token, "getUpdates").get("result", [])
    except Exception as exc:
        print(f"Telegram did not answer ({phone.failure_reason(exc)}). Check the token in .env.")
        return 1
    bot = (me.get("result") or {}).get("username", "your bot")
    chat = latest_private_chat(updates)
    if chat is None:
        print(f"No message found. Open @{bot} in Telegram, tap Start, send 'hi', then run this again.")
        return 1
    answer = input(f"The last message to @{bot} came from {describe(chat)}. Is that you? [y/N] ")
    if answer.strip().lower() not in ("y", "yes"):
        print("Nothing saved. Send your bot a new message from your own account, then run this again.")
        return 1
    save_chat_id(env_path, str(chat["id"]))
    reason = phone.send_text((token, str(chat["id"])), TEST_TEXT)
    print(f"Chat id saved to .env. Test text: {reason}.")
    return 0 if reason == "sent" else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Connect the cafe's phone booth to your Telegram.")
    parser.add_argument("--env", type=Path, default=ROOT / ".env")
    parser.add_argument("--force", action="store_true", help="replace a chat id that is already saved")
    args = parser.parse_args()
    sys.exit(main(args.env, args.force))
