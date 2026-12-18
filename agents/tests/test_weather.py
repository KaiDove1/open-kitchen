import asyncio
import io
from datetime import date, timedelta

import pytest
from mcp import Client

from cafe_agents import weather
from cafe_agents.business_data import DemoData, load_source
from cafe_agents.mcp_server import CITY_MAX_LENGTH, build_server
from cafe_agents.weather import FORECAST_DAYS, DemoWeather, OpenMeteo, WeatherError, demo_forecast

TODAY = date(2027, 4, 1)
RICHMOND_VA = {"name": "Richmond", "admin1": "Virginia", "latitude": 37.55, "longitude": -77.46}
RICHMOND_IN = {"name": "Richmond", "admin1": "Indiana", "latitude": 39.83, "longitude": -84.89}
PLACE = {"results": [RICHMOND_VA]}
BOTH = {"results": [RICHMOND_IN, RICHMOND_VA]}
DAILY = {"daily": {"time": ["2027-04-03"], "temperature_2m_max": [28.4], "precipitation_probability_max": [65]}}


class Stub:
    def __init__(self, *answers):
        self.answers, self.asked = list(answers), []

    def __call__(self, url, params):
        self.asked.append((url, params))
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer


def live(stub):
    return OpenMeteo(fetch=stub, today=lambda: TODAY)


def test_a_normal_forecast_sends_only_the_city_name_and_the_day():
    stub = Stub(PLACE, DAILY)
    w = live(stub).weather_forecast("Richmond, VA", TODAY + timedelta(days=2))
    assert (w.available, w.max_temp_c, w.rain_probability_pct, w.source) == (True, 28.4, 65, "open-meteo")
    assert "Open-Meteo" in w.note
    (geo_url, geo), (fc_url, fc) = stub.asked
    assert geo_url == weather.GEOCODE_URL and geo["name"] == "Richmond"
    assert geo["count"] == weather.GEOCODE_COUNT and geo["countryCode"] == "US"
    assert set(geo) == {"name", "count", "countryCode", "format"}
    assert fc_url == weather.FORECAST_URL and fc["start_date"] == fc["end_date"] == "2027-04-03"
    assert set(fc) == {"latitude", "longitude", "daily", "timezone", "start_date", "end_date"}


def test_the_state_picks_the_right_city_by_code_or_by_name():
    in_va = Stub(BOTH, DAILY)
    live(in_va).weather_forecast("Richmond, VA", TODAY + timedelta(days=2))
    assert in_va.asked[1][1]["latitude"] == RICHMOND_VA["latitude"]
    in_in = Stub(BOTH, DAILY)
    live(in_in).weather_forecast("Richmond, indiana", TODAY + timedelta(days=2))
    assert in_in.asked[1][1]["latitude"] == RICHMOND_IN["latitude"]


def test_no_state_and_several_places_is_unavailable_and_asks_for_the_state():
    stub = Stub(BOTH)
    w = live(stub).weather_forecast("Richmond", TODAY + timedelta(days=2))
    assert not w.available and "give the state" in w.note and len(stub.asked) == 1


def test_a_state_with_no_matching_place_is_unavailable():
    stub = Stub(BOTH)
    w = live(stub).weather_forecast("Richmond, TX", TODAY + timedelta(days=2))
    assert not w.available and "Texas" in w.note and len(stub.asked) == 1


def test_a_json_answer_that_is_not_an_object_is_an_error(monkeypatch):
    class Answer(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    monkeypatch.setattr(weather.urllib.request, "urlopen", lambda *a, **k: Answer(b"[1, 2, 3]"))
    with pytest.raises(WeatherError, match="other than a JSON object"):
        weather.fetch_json(weather.GEOCODE_URL, {"name": "Richmond"})


def test_beyond_the_forecast_horizon_is_a_clear_answer_not_an_error_and_asks_nothing():
    stub = Stub()
    w = live(stub).weather_forecast("Richmond", TODAY + timedelta(days=FORECAST_DAYS))
    assert not w.available and "no forecast available yet" in w.note and stub.asked == []
    assert live(Stub(PLACE, DAILY)).weather_forecast("Richmond", TODAY + timedelta(days=FORECAST_DAYS - 1)).available


def test_a_past_day_has_no_forecast():
    assert not live(Stub()).weather_forecast("Richmond", TODAY - timedelta(days=1)).available


def test_an_unknown_city_is_an_error():
    with pytest.raises(WeatherError, match="does not know the city"):
        live(Stub({"generationtime_ms": 0.1})).weather_forecast("Nowhere", TODAY)


def test_a_timeout_is_an_error_with_the_reason(monkeypatch):
    def slow(*a, **k):
        raise TimeoutError("timed out")
    monkeypatch.setattr(weather.urllib.request, "urlopen", slow)
    with pytest.raises(WeatherError, match="did not answer within"):
        OpenMeteo(today=lambda: TODAY).weather_forecast("Richmond", TODAY)


def test_a_reply_without_the_day_is_an_error():
    with pytest.raises(WeatherError, match="without a forecast"):
        live(Stub(PLACE, {"daily": {}})).weather_forecast("Richmond", TODAY)


def test_demo_weather_is_made_up_the_same_every_time_and_never_uses_the_network(monkeypatch):
    def no_network(*a, **k):
        raise AssertionError("demo weather must not use the network")
    monkeypatch.setattr(weather.urllib.request, "urlopen", no_network)
    day = date(2027, 6, 1)
    first = DemoData().weather_forecast("Richmond, VA", day)
    assert first == demo_forecast("Richmond", day) and first.source == "demo" and first.available
    assert 12 <= first.max_temp_c <= 33 and 0 <= first.rain_probability_pct <= 100


def test_weather_live_switches_only_the_weather_source_and_is_off_by_default(monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "true")
    monkeypatch.delenv("WEATHER_LIVE", raising=False)
    assert isinstance(load_source().weather, DemoWeather)
    monkeypatch.setenv("WEATHER_LIVE", "TRUE")
    source = load_source()
    assert isinstance(source, DemoData) and isinstance(source.weather, OpenMeteo)
    monkeypatch.setenv("WEATHER_LIVE", "yes")
    assert isinstance(load_source().weather, DemoWeather)


def test_live_weather_on_demo_data_goes_through_open_meteo():
    stub = Stub(PLACE, DAILY)
    w = DemoData(weather=live(stub)).weather_forecast("Richmond, VA", TODAY + timedelta(days=2))
    assert w.source == "open-meteo" and len(stub.asked) == 2


def test_the_mcp_tool_answers_in_demo_mode_and_turns_a_failure_into_a_tool_error():
    class Broken(DemoData):
        def weather_forecast(self, city, day):
            raise WeatherError("the weather service did not answer within 5 s")

    async def ask(source):
        async with Client(build_server(source)) as client:
            return await client.call_tool("weather_forecast", {"city": "Richmond", "day": "2027-06-01"})

    ok, broken = asyncio.run(ask(DemoData())), asyncio.run(ask(Broken()))
    assert not ok.is_error and ok.structured_content["source"] == "demo"
    assert broken.is_error


def test_the_mcp_tool_refuses_a_city_longer_than_the_bound():
    async def ask(city):
        async with Client(build_server(DemoData())) as client:
            return await client.call_tool("weather_forecast", {"city": city, "day": "2027-06-01"})

    assert asyncio.run(ask("R" * CITY_MAX_LENGTH)).is_error is False
    assert asyncio.run(ask("R" * (CITY_MAX_LENGTH + 1))).is_error
