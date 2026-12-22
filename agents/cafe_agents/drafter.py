"""The drafter: writes the vendor application for the top lead (build step 8, D-037).

The application is the one output that will later leave the business (after the checker and Kai's approval in
step 9). So it is built to be safe by construction:
- Code builds a whitelist input (DraftInput): the lead's name, date, venue and city, the menu with proposed
  prices only, and a fixed made-up business profile. No price reasons, flags, today's prices, cups, floors or
  costs exist in it, so they cannot leak (D-008: this agent reads untrusted web text and its output goes out,
  so it must hold no private data).
- Code writes the whole letter from a template. Every number in it comes from a template slot.
- Haiku writes ONE short "why we fit this event" paragraph from the event type, city and month only (never the
  lead's free text). Code drops it if it has a digit, a link, a domain, an email or a phone, or is too long, and
  uses a template paragraph instead.
- Code lists every number in the text and the field it came from (numbers_used), plus the ids of the findings it
  used, so the checker (step 9) can recompute each one.
"""
from __future__ import annotations

import re
import unicodedata
from datetime import date
from typing import Literal, Protocol

import anthropic
from pydantic import BaseModel, Field

from cafe_agents import llm
from cafe_agents.analyst import _DOMAIN, _PLAIN
from cafe_agents.menu import safe_city

MODEL = "claude-haiku-5-5"
MAX_TOKENS = 200
PROFILE_VERSION = "demo-1"
# A made-up business profile for demo mode. No digits on purpose: every number in a draft comes from a slot.
PROFILE = {
    "name": "the drinks cart team",
    "about": "We are a small mobile drinks business serving espresso drinks, cold brew, matcha, iced tea and "
             "lemonade from a self-contained cart.",
    "setup": "We bring our own cart, water and power, and we leave the space clean.",
}
EVENT_WORDS = {"farmers_market": "market", "university": "campus", "city_event": "community",
               "festival": "festival", "brand_popup": "pop-up", "other": "event"}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]


class MenuLine(BaseModel):
    drink: str
    price: float


class DraftInput(BaseModel):
    """Everything the drafter may see. Adding a field here is a privacy decision (D-037)."""
    lead_name: str = Field(max_length=120)
    event_type: str
    city: str | None = Field(default=None, max_length=60)
    venue: str | None = Field(default=None, max_length=120)
    start_date: date | None
    menu: list[MenuLine]


class Draft(BaseModel):
    lead_id: str
    kind: Literal["application"] = "application"
    text: str
    numbers_used: dict[str, str] = Field(description="field -> the value as written in the text")
    inputs: dict[str, str | None] = Field(description="finding ids and profile version the draft was built from")
    paragraph_from: Literal["model", "template"]
    missing: list[str] = Field(default_factory=list, description="what a complete draft would have: 'prices', 'forecast'")
    attempt: int = 1                        # step 9: 1 = first draft; a retry after the checker counts up


class Recorder(Protocol):
    def log(self, type: str, summary: str, **fields) -> None: ...


_ASCII = str.maketrans({"‘": "'", "’": "'", "“": '"', "”": '"', "…": "...", "‑": "-", " ": " "})
# A template slot (lead name, venue, city) holds letters (accents too), digits, spaces and plain punctuation.
_SLOT = re.compile(r"[^\W_]+|[ ,.'&()#:\-–—]", re.UNICODE)
_LINK = re.compile(r"https?|www\.|@", re.I)
_PAYMENT = re.compile(r"\b(pay|paid|payment|payments|payable|account|accounts|acct|invoice|wire|transfer|routing|"
                      r"iban|swift|deposit|venmo|zelle|paypal|cash ?app|remit)\b", re.I)
_LONG_DIGITS = re.compile(r"\d(?:[.\-]?\d){3,}")
_YEAR = re.compile(r"(19|20)\d\d")


def _named_slot(text: str | None, limit: int) -> str | None:
    text = _slot(text, limit)
    if not text or _PAYMENT.search(text) or any(not _YEAR.fullmatch(r) for r in _LONG_DIGITS.findall(text)):
        return None
    return text


def _slot(text: str | None, limit: int) -> str | None:
    """Web text into a template slot of a letter that will leave the business. One line, no control or
    direction-changing characters, no link, domain or email; anything else odd and the slot is left out."""
    if not text:
        return None
    text = "".join(c for c in text.translate(_ASCII) if unicodedata.category(c) not in ("Cc", "Cf"))
    text = " ".join(text.split())[:limit].strip()
    if not text or _LINK.search(text) or _DOMAIN.search(text) or "".join(_SLOT.findall(text)) != text:
        return None
    return text


def build_input(lead, plan) -> DraftInput:
    """The whitelist, built by code. `plan` may be None (the pricer failed): then there is no menu section."""
    return DraftInput(
        lead_name=_named_slot(lead.name, 120) or "your event", event_type=lead.event_type,
        city=_named_slot(lead.city, 60), venue=_named_slot(lead.venue, 120), start_date=lead.start_date,
        menu=[MenuLine(drink=i.drink, price=i.proposed_price) for i in (plan.items if plan else []) if i.drink])


def template_paragraph(inp: DraftInput) -> str:
    where = f" in {inp.city}" if inp.city else ""
    return (f"A {EVENT_WORDS.get(inp.event_type, 'event')} crowd{where} is the kind of crowd we serve best: "
            "people who want a good drink quickly while they enjoy the day.")


# Numbers written as words, and offers the business never made, in a letter that will be sent.
_PROMISE_WORDS = re.compile(
    r"\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|fifty|hundred|thousand|"
    r"million|half|double|twice|triple|dozen|percent|discount|discounts|free|guarantee|guaranteed|"
    r"cheapest|lowest)\b", re.I)


def paragraph_problem(text: str) -> str | None:
    """Why the model's paragraph can't be used (None if it can). Plain words only: no digits or number words,
    no offers, links, domains, emails or phones. The reason is logged, never the text."""
    if not (20 <= len(text) <= 300):
        return f"length {len(text)}, must be 20-300"
    if re.search(r"\d", text) or any(unicodedata.category(c) == "No" for c in text):
        return "has a digit"
    if "@" in text or _DOMAIN.search(text):
        return "has an email or a domain"
    if "$" in text or "%" in text or _PROMISE_WORDS.search(text):
        return "has a number word, a price or an offer"
    if not _PLAIN.fullmatch(text):
        bad = sorted({c for c in text if not _PLAIN.fullmatch(c)})
        return "has characters outside plain words: " + " ".join(f"U+{ord(c):04X}" for c in bad[:5])
    return None


def _tidy(text: str) -> str:
    return " ".join((text or "").translate(_ASCII).split()).strip().strip('"\'')


def clean_paragraph(text: str) -> str | None:
    text = _tidy(text)
    return None if paragraph_problem(text) else text


def _money(x: float) -> str:
    return f"${x:.2f}"


def render(inp: DraftInput, paragraph: str) -> tuple[str, dict[str, str]]:
    """The letter and, for every slot that holds a number, the field it came from."""
    numbers: dict[str, str] = {}
    when = ""
    if inp.start_date:
        when = f" on {MONTHS[inp.start_date.month - 1]} {inp.start_date.day}, {inp.start_date.year}"
        numbers["lead.start_date"] = inp.start_date.isoformat()
    where = f" at {inp.venue}" if inp.venue else ""
    lines = [f"Vendor application: {inp.lead_name}", "", "Hello,", "",
             f"We would like to apply as a drinks vendor at {inp.lead_name}{when}"
             f"{f' in {inp.city}' if inp.city else ''}{where}.", "",
             PROFILE["about"], "", paragraph, ""]
    if inp.menu:
        lines.append("Our menu and prices:")
        for m in inp.menu:
            lines.append(f"- {m.drink.capitalize()}: {_money(m.price)}")
            numbers[f"price.{m.drink}"] = _money(m.price)
    else:
        lines.append("We will send our menu and prices on request.")
    lines += ["", PROFILE["setup"], "", "Thank you for considering us,", PROFILE["name"].capitalize()]
    for slot, value in (("lead.name", inp.lead_name), ("lead.venue", inp.venue), ("lead.city", inp.city)):
        if value and re.search(r"\d", value):
            numbers[slot] = value
    return "\n".join(lines), numbers


def numbers_accounted_for(text: str, numbers: dict[str, str]) -> bool:
    """Every number in the text must come from a slot listed in numbers_used (dates are written out in words)."""
    allowed = set()
    for value in numbers.values():
        allowed.update(re.findall(r"\d+(?:\.\d+)?", value))
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            y, m, d = value.split("-")
            allowed.update({y, str(int(d))})
    return all(n in allowed for n in re.findall(r"\d+(?:\.\d+)?", text))


# fake_model.py spots the drafter's call by the words "one short paragraph": keep them if this is reworded.
SYSTEM = ("You write one short paragraph (two sentences at most) for a small mobile drinks business's application "
          "to sell at an event: why its drinks suit this kind of event. Plain words only: no numbers, no prices, "
          "no dates, no names, no links, no emails, no phone numbers. Reply with the paragraph only.")


class Drafter:
    def __init__(self, client, recorder: Recorder, budget: llm.Budget):
        self.client, self.rec, self.budget = client, recorder, budget

    def run(self, lead, lead_id: str, plan, inputs: dict[str, str | None],
            problems: list[str] | None = None, attempt: int = 1, force_template: bool = False) -> Draft:
        """`problems` (step 9): fixed sentences from the checker about the last draft, for a retry.
        `force_template`: the last retry uses the template paragraph, so the loop always ends."""
        which = "the application" if attempt == 1 else f"the application again (attempt {attempt})"
        self.rec.log("task_started", f"Drafter is writing {which} for {lead.name}.")
        inp = build_input(lead, plan)
        try:
            paragraph = None if force_template else self._paragraph(inp, problems or [])
        finally:
            self.budget.release()
        source = "model" if paragraph else "template"
        text, numbers = render(inp, paragraph or template_paragraph(inp))
        if not numbers_accounted_for(text, numbers):   # cannot happen unless a slot is wrong: fail loudly
            raise ValueError("draft has a number that no slot accounts for")
        missing = (["prices"] if not inp.menu else []) + (["forecast"] if not inputs.get("forecast_id") else [])
        return Draft(lead_id=lead_id, text=text, numbers_used=numbers,
                     inputs=inputs | {"profile_version": PROFILE_VERSION}, paragraph_from=source, missing=missing,
                     attempt=attempt)

    def _paragraph(self, inp: DraftInput, problems: list[str]) -> str | None:
        month = MONTHS[inp.start_date.month - 1] if inp.start_date else "this season"
        # The city is web text: only letters, spaces and dots go into the prompt (safe_city), and only if the
        # letter has one at all (safe_city would otherwise fall back to a default city).
        city = safe_city(inp.city) if inp.city else "a nearby town"
        ask = f"Event type: {EVENT_WORDS.get(inp.event_type, 'event')}. City: {city}. Month: {month}."
        if problems:
            ask += " Avoid these problems from the last draft: " + " ".join(p[:200] for p in problems[:3])
        try:
            self.budget.check(llm.worst_case(MODEL, 1000, MAX_TOKENS, 0))
            timed = llm.create_timed(self.client, model=MODEL, max_tokens=MAX_TOKENS,
                                     system=llm.cached_system(SYSTEM), thinking={"type": "disabled"},
                                     messages=[{"role": "user", "content": ask}])
            response = timed.response
            cost = llm.cost_of(MODEL, response.usage)
            self.budget.add(cost)
            self.rec.log("thought", "Drafter writes the paragraph.", model=MODEL, cost_usd=cost,
                         **llm.usage_fields(response.usage),
                         payload=timed.latency(stop_reason=response.stop_reason))
            if response.stop_reason != "end_turn":
                return None
            text = "".join(getattr(b, "text", "") for b in response.content if getattr(b, "type", "") == "text")
            kept = clean_paragraph(text)
            if not kept:
                why = paragraph_problem(_tidy(text))
                self.rec.log("thought", f"Drafter dropped the model's paragraph ({why}).", payload={"problem": why})
            return kept
        except (llm.BudgetExceeded, anthropic.APIError, ValueError, TypeError, AttributeError) as exc:
            self.rec.log("thought", f"Drafter uses the template paragraph ({type(exc).__name__}).")
            return None
