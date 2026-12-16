"""Creates the tables. Works on Windows, macOS and Linux with no extra tools.

Run from the repo root:   python agents/scripts/apply_schema.py
Safe to run more than once.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "agents"))

from cafe_agents import db  # noqa: E402


def main() -> None:
    sql = (ROOT / "db" / "schema.sql").read_text(encoding="utf-8")
    with db.connect() as conn:
        conn.execute(sql)
        tables = [r[0] for r in conn.execute(
            "SELECT table_name FROM information_schema.tables "
            "WHERE table_schema = 'public' ORDER BY table_name").fetchall()]
    print("Tables:", ", ".join(tables))
    print("OK: schema applied.")


if __name__ == "__main__":
    main()
