"""Creates the tables, then runs every migration in db/migrations in file-name order.

Run from the repo root:   python agents/scripts/apply_schema.py
Safe to run more than once.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "agents"))

from cafe_agents import db  # noqa: E402


def migration_files() -> list[Path]:
    return sorted((ROOT / "db" / "migrations").glob("*.sql"))


def apply(conn) -> list[str]:
    conn.execute((ROOT / "db" / "schema.sql").read_text(encoding="utf-8"))
    applied = []
    for path in migration_files():
        conn.execute(path.read_text(encoding="utf-8"))
        applied.append(path.name)
    return applied


def main() -> None:
    with db.connect() as conn:
        applied = apply(conn)
        tables = [r[0] for r in conn.execute(
            "SELECT table_name FROM information_schema.tables "
            "WHERE table_schema = 'public' ORDER BY table_name").fetchall()]
    print("Migrations:", ", ".join(applied) or "none")
    print("Tables:", ", ".join(tables))
    print("OK: schema applied.")


if __name__ == "__main__":
    main()
