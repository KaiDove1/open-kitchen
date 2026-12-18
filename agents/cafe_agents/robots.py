"""Does a site's robots.txt let us keep what we read from it? (build step 7, D-036)

The page itself is fetched on Anthropic's side (web_fetch), so this code cannot stop the visit. What it does
decide is whether we KEEP data from that site: a menu item from a host whose robots.txt disallows the page, for
Anthropic's per-request agent (Claude-User) or for every agent (*), is not saved.

Rules (RFC 9309, the robots.txt standard, with one deliberate difference):
- The group for an agent is the one whose User-agent line names it (case-insensitive); otherwise the `*` group.
- Allow/Disallow paths may use `*` (any characters) and `$` (end of the path). The longest matching rule wins;
  on a tie, Allow wins. No matching rule means allowed.
- A missing robots.txt (404) means allowed. Deliberately stricter than the standard: any other error, any other
  4xx, a timeout, or a redirect to a different host means NOT allowed (we would rather lose a price than keep one
  we may not). A redirect between "example.com" and "www.example.com" is followed.
- Only http(s), a 5 second timeout, at most 64 KB. One answer per host per run, including a failed read.
(Python's urllib.robotparser was not used: it ignores `*` and `$`, so a wildcard Disallow would fail open.)
"""
from __future__ import annotations

import re
import urllib.error
import urllib.request
from urllib.parse import urlsplit

AGENTS = ("claude-user", "*")
MAX_BYTES = 64 * 1024


def _bare(host: str | None) -> str:
    host = (host or "").lower().rstrip(".")
    return host[4:] if host.startswith("www.") else host


class _SameSiteOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if _bare(urlsplit(newurl).hostname) != _bare(urlsplit(req.full_url).hostname):
            raise urllib.error.HTTPError(newurl, code, "redirect to another host", headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch_robots(robots_url: str) -> str | None:
    """The robots.txt text, "" if there is none (404), or None if it could not be read."""
    opener = urllib.request.build_opener(_SameSiteOnly)
    req = urllib.request.Request(robots_url, headers={"User-Agent": "open-kitchen-robots-check"})
    try:
        with opener.open(req, timeout=5) as resp:
            return resp.read(MAX_BYTES).decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        return "" if exc.code == 404 else None
    except Exception:
        return None


def parse(text: str) -> dict[str, list[tuple[bool, str]]]:
    """{agent (lower case): [(allow?, path pattern), ...]}. Consecutive User-agent lines share one group."""
    groups: dict[str, list[tuple[bool, str]]] = {}
    current: list[str] = []
    last_was_agent = False
    for raw in text.splitlines():
        line = raw.split("#", 1)[0].strip()
        if ":" not in line:
            continue
        key, value = (part.strip() for part in line.split(":", 1))
        key = key.lower()
        if key == "user-agent":
            if not last_was_agent:
                current = []
            current.append(value.lower())
            groups.setdefault(value.lower(), [])
            last_was_agent = True
        elif key in ("allow", "disallow"):
            last_was_agent = False
            if value:   # an empty Disallow means "nothing is disallowed"
                for agent in current:
                    groups[agent].append((key == "allow", value))
        else:
            last_was_agent = False
    return groups


def _pattern(path: str) -> re.Pattern:
    anchored = path.endswith("$")
    body = re.escape(path[:-1] if anchored else path).replace(r"\*", ".*")
    return re.compile(body + ("$" if anchored else ""))


def path_allowed(rules: list[tuple[bool, str]], path: str) -> bool:
    best_len, allowed = -1, True
    for allow, pattern in rules:
        if _pattern(pattern).match(path):
            length = len(pattern)
            if length > best_len or (length == best_len and allow):
                best_len, allowed = length, allow
    return allowed


def allowed_by(robots_text: str | None, url: str) -> bool:
    if robots_text is None:
        return False
    groups = parse(robots_text)
    parts = urlsplit(url)
    path = (parts.path or "/") + (f"?{parts.query}" if parts.query else "")
    for agent in AGENTS:
        rules = groups.get(agent, groups.get("*", [])) if agent != "*" else groups.get("*", [])
        if not path_allowed(rules, path):
            return False
    return True


class RobotsCheck:
    """One answer per host per run, so a site's robots.txt is read at most once (a failed read is kept too)."""

    def __init__(self, fetch=fetch_robots):
        self.fetch, self.cache = fetch, {}

    def __call__(self, url: str) -> bool:
        parts = urlsplit(url)
        if parts.scheme not in ("http", "https") or not parts.hostname:
            return False
        host = f"{parts.scheme}://{parts.netloc.lower()}"
        if host not in self.cache:
            self.cache[host] = self.fetch(f"{host}/robots.txt")
        return allowed_by(self.cache[host], url)
