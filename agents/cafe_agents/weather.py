from __future__ import annotations

import hashlib
import json
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from typing import Callable, Literal

from pydantic import BaseModel

GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
FORECAST_DAYS = 16
TIMEOUT_S = 5
COUNTRY = "US"
GEOCODE_COUNT = 10
US_STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado",
    "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia",
    "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "IA": "Iowa", "KS": "Kansas",
    "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan",
    "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada",
    "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York", "NC": "North Carolina",
    "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania",
    "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas",
    "UT": "Utah", "VT": "Vermont", "VA": "Virginia", "WA": "Washington", "WV": "West Virginia",
    "WI": "Wisconsin", "WY": "Wyoming",
}


class WeatherError(ValueError):
    pass


class Weather(BaseModel):
    city: str
    day: date
    available: bool
    max_temp_c: float | None = None
    rain_probability_pct: int | None = None
    source: Literal["open-meteo", "demo"]
    note: str


def city_name(city: str) -> str:
    return city.split(",")[0].strip()


def state_name(city: str) -> str | None:
    parts = city.split(",")
    if len(parts) < 2 or not parts[1].strip():
        return None
    given = parts[1].strip()
    return US_STATES.get(given.upper(), given)


def pick_place(found: list[dict], state: str | None) -> dict | None:
    if state is None:
        return found[0] if len(found) == 1 else None
    matches = [place for place in found if str(place.get("admin1", "")).casefold() == state.casefold()]
    return matches[0] if matches else None


def demo_forecast(city: str, day: date) -> Weather:
    seed = hashlib.sha256(f"{city_name(city).lower()}|{day.isoformat()}".encode()).digest()
    return Weather(city=city_name(city), day=day, available=True, max_temp_c=float(12 + seed[0] % 22),
                   rain_probability_pct=seed[1] % 101, source="demo", note="made-up demo weather")


class DemoWeather:
    def weather_forecast(self, city: str, day: date) -> Weather:
        return demo_forecast(city, day)


def fetch_json(url: str, params: dict) -> dict:
    try:
        with urllib.request.urlopen(f"{url}?{urllib.parse.urlencode(params)}", timeout=TIMEOUT_S) as response:
            answer = json.load(response)
    except TimeoutError as exc:
        raise WeatherError(f"the weather service did not answer within {TIMEOUT_S} s") from exc
    except (urllib.error.URLError, OSError, ValueError) as exc:
        raise WeatherError(f"the weather service could not be read ({type(exc).__name__})") from exc
    if not isinstance(answer, dict):
        raise WeatherError("the weather service answered with something other than a JSON object")
    return answer


class OpenMeteo:
    def __init__(self, fetch: Callable[[str, dict], dict] = fetch_json, today: Callable[[], date] = date.today):
        self.fetch, self.today = fetch, today

    def weather_forecast(self, city: str, day: date) -> Weather:
        name = city_name(city)
        ahead = (day - self.today()).days
        if ahead < 0:
            return Weather(city=name, day=day, available=False, source="open-meteo",
                           note="the day has passed: no forecast")
        if ahead >= FORECAST_DAYS:
            return Weather(city=name, day=day, available=False, source="open-meteo",
                           note=f"no forecast available yet: Open-Meteo forecasts {FORECAST_DAYS} days ahead")
        state = state_name(city)
        places = self.fetch(GEOCODE_URL, {"name": name, "count": GEOCODE_COUNT, "countryCode": COUNTRY,
                                          "format": "json"})
        found = (places or {}).get("results") or []
        if not found:
            raise WeatherError(f"the weather service does not know the city {name!r}")
        place = pick_place(found, state)
        if place is None:
            note = (f"no place named {name!r} in {state}" if state else
                    f"{len(found)} US places are named {name!r}: give the state, e.g. '{name}, VA'")
            return Weather(city=name, day=day, available=False, source="open-meteo", note=note)
        daily = self.fetch(FORECAST_URL, {
            "latitude": place["latitude"], "longitude": place["longitude"],
            "daily": "temperature_2m_max,precipitation_probability_max", "timezone": "auto",
            "start_date": day.isoformat(), "end_date": day.isoformat()}).get("daily") or {}
        try:
            max_temp = daily["temperature_2m_max"][0]
            rain = daily["precipitation_probability_max"][0]
        except (KeyError, IndexError, TypeError) as exc:
            raise WeatherError("the weather service answered without a forecast for that day") from exc
        return Weather(city=name, day=day, available=max_temp is not None and rain is not None,
                       max_temp_c=max_temp, rain_probability_pct=None if rain is None else round(rain),
                       source="open-meteo", note="Weather data by Open-Meteo.com (CC BY 4.0)")
