import pytest


@pytest.fixture(autouse=True)
def no_live_weather(monkeypatch):
    monkeypatch.delenv("WEATHER_LIVE", raising=False)
