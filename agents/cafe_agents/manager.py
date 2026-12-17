"""The manager (build step 6): splits a mission between scouts, then merges what they found. Plain code, no model.

Split: look for known region keywords in the request. The rest of the request (usually the dates) goes to every
scout unchanged, so "Charlottesville, March" never turns "March" into a region.
  - no region named  -> one scout per region (3);
  - one region named -> 3 scouts in that region, each with a different kind of event to look for;
  - 2 or 3 named     -> one scout per named region.

Merge: two leads are the same event when they are in the same city (and at the same venue, when both give one),
have the same start date, and their names match after cleaning ("The 2027 Spring Festival" = "Spring Festival")
or are at least 85% alike. With no start date on either, only an exact cleaned name counts. A shared link is
never enough on its own: one calendar page or one vendor form often covers many events. Duplicates are not
deleted; the merge is recorded (with the rule that matched) so a wrong merge can be seen. The first lead found is
kept as it is: the duplicate's extra sources are not copied over.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from difflib import SequenceMatcher

from cafe_agents.analyst import same_city
from cafe_agents.scout import EventLead

MAX_SCOUTS = 3

REGIONS = {   # region -> (label, keywords). Matched as whole words, lower case.
    "cville": ("Charlottesville", ["charlottesville", "cville", "uva", "albemarle", "crozet"]),
    "richmond": ("Richmond", ["richmond", "rva", "vcu"]),
    "dc_nova": ("DC and Northern Virginia", ["dc", "d c", "washington", "nova", "northern virginia", "arlington",
                                             "alexandria", "fairfax"]),
}
ANGLES = ["farmers markets and recurring markets", "university and student events", "festivals and city events"]


@dataclass(frozen=True)
class Assignment:
    region: str          # cville / richmond / dc_nova
    focus: str | None    # a kind of event, when several scouts share one region
    request: str         # what this scout is told to find

    def label(self) -> str:
        return REGIONS[self.region][0] + (f", {self.focus}" if self.focus else "")


def _words(text: str) -> str:
    return " " + " ".join(re.sub(r"[^a-z0-9]+", " ", text.lower()).split()) + " "


def plan_scouts(request: str) -> list[Assignment]:
    text = _words(request)
    named = [r for r, (_, keys) in REGIONS.items() if any(f" {k} " in text for k in keys)]
    rest = text
    for _, keys in REGIONS.values():
        for k in sorted(keys, key=len, reverse=True):
            rest = rest.replace(f" {k} ", " ")
    rest = " ".join(w for w in rest.split() if w not in {"and", "in", "or", "the"})   # e.g. "march to may"
    when = f", {rest}" if rest else ""

    if len(named) == 1:
        region = named[0]
        return [Assignment(region, angle, f"{REGIONS[region][0]}{when}. Focus on {angle}.")
                for angle in ANGLES[:MAX_SCOUTS]]
    regions = named or list(REGIONS)
    return [Assignment(r, None, f"{REGIONS[r][0]}{when}") for r in regions[:MAX_SCOUTS]]


# ---- merging leads from several scouts ------------------------------------------------------------------

_FILLER = {"the", "annual", "a", "an", "of", "at", "and"}


def clean_name(name: str) -> str:
    """'The 2027 Annual Spring Festival (Saturdays, April-May)' -> 'spring festival'. Text in brackets is
    usually a schedule note, not part of the name."""
    name = re.sub(r"\([^)]*\)|\[[^\]]*\]", " ", name)
    words = re.sub(r"[^a-z0-9]+", " ", name.lower()).split()
    return " ".join(w for w in words if w not in _FILLER and not re.fullmatch(r"(19|20)\d\d|\d+(st|nd|rd|th)", w))


def same_event(a: EventLead, b: EventLead) -> str | None:
    """The rule that says a and b are one event, or None. Generic names ("Farmers Market") are common, so the
    city must match too, and the venue when both leads give one."""
    if a.region != b.region or a.start_date != b.start_date or not same_city(a.city, b.city):
        return None
    if a.venue and b.venue and clean_name(a.venue) != clean_name(b.venue):
        return None
    na, nb = clean_name(a.name), clean_name(b.name)
    if na and na == nb:
        return "same name, date and city"
    if a.start_date is None:   # with no date to agree on, only an exact name match counts
        return None
    if na and nb and SequenceMatcher(None, na, nb).ratio() >= 0.85:
        return "similar name, same date and city"
    return None


def merge(found: list[tuple[EventLead, str]]) -> tuple[list[tuple[EventLead, str]], list[dict]]:
    """Keep the first of each event (in the order found). Returns (kept, duplicates); each duplicate says which
    kept lead it matched and why."""
    kept: list[tuple[EventLead, str]] = []
    duplicates: list[dict] = []
    for lead, lead_id in found:
        for k_lead, k_id in kept:
            rule = same_event(lead, k_lead)
            if rule:
                duplicates.append({"id": lead_id, "name": lead.name, "duplicate_of": k_id, "rule": rule})
                break
        else:
            kept.append((lead, lead_id))
    return kept, duplicates
