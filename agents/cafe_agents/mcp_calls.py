from __future__ import annotations

import time
from typing import Protocol

from mcp import Client

from cafe_agents import llm


class EventLog(Protocol):
    def log(self, type: str, summary: str, **fields) -> None: ...


async def ask_tool(client: Client, rec: EventLog, tool: str, args: dict, who: str = "Analyst"):
    rec.log("tool_call", f"{who} asks {tool}.", payload={"tool": tool, "input": args})
    started = time.perf_counter()
    result = await client.call_tool(tool, args)
    took = {"tool": tool, "duration_ms": llm.elapsed_ms(started)}
    if result.is_error:
        rec.log("tool_result", f"{tool} answered with an error.", payload=took)
        return None
    rec.log("tool_result", f"{tool} answered.", payload=took)
    return result.structured_content
