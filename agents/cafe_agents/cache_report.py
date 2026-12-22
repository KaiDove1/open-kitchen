from __future__ import annotations

from dataclasses import dataclass

from cafe_agents import db

QUERY = ("SELECT mission_id::text, COUNT(*), COALESCE(SUM(tokens_in), 0), COALESCE(SUM(cache_read_tokens), 0), "
         "COALESCE(SUM(cache_write_tokens), 0) FROM events WHERE model IS NOT NULL "
         "GROUP BY mission_id ORDER BY MIN(id)")


@dataclass(frozen=True)
class MissionCache:
    mission_id: str
    calls: int
    input_tokens: int
    cache_read_tokens: int
    cache_write_tokens: int

    @property
    def read_share(self) -> float:
        return self.cache_read_tokens / self.input_tokens if self.input_tokens else 0.0


def mission_cache(conn) -> list[MissionCache]:
    return [MissionCache(str(m), int(c), int(i), int(r), int(w)) for m, c, i, r, w in conn.execute(QUERY).fetchall()]


def format_report(rows: list[MissionCache]) -> str:
    if not rows:
        return "No model calls recorded yet."
    lines = [f"{'mission':<36}  {'calls':>5}  {'input':>9}  {'read':>9}  {'written':>9}  {'read %':>6}"]
    for r in rows:
        lines.append(f"{r.mission_id:<36}  {r.calls:>5}  {r.input_tokens:>9}  {r.cache_read_tokens:>9}  "
                     f"{r.cache_write_tokens:>9}  {r.read_share:>6.1%}")
    total = MissionCache("all missions", sum(r.calls for r in rows), sum(r.input_tokens for r in rows),
                         sum(r.cache_read_tokens for r in rows), sum(r.cache_write_tokens for r in rows))
    lines.append(f"{total.mission_id:<36}  {total.calls:>5}  {total.input_tokens:>9}  {total.cache_read_tokens:>9}  "
                 f"{total.cache_write_tokens:>9}  {total.read_share:>6.1%}")
    return "\n".join(lines)


def main() -> None:
    with db.connect() as conn:
        print(format_report(mission_cache(conn)))


if __name__ == "__main__":
    main()
