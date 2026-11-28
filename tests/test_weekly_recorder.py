"""Tyzdenny report: skutocne citanie hodinovych statistik z recorderu."""
from datetime import timedelta

import pytest
from homeassistant.util import dt as dt_util

from custom_components.smart_heating import weekly


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(recorder_mock, enable_custom_integrations):
    """Recorder sa musi spustit pred hass (prepisuje autouse fixture z conftest)."""
    yield


async def test_fetch_reads_real_recorder_statistics(recorder_mock, hass):
    """Skutocne volanie recorderu: hodinove 'change' energie a 'mean' teploty."""
    from homeassistant.components.recorder.statistics import async_import_statistics
    from pytest_homeassistant_custom_component.components.recorder.common import async_wait_recording_done

    start = dt_util.as_utc(dt_util.parse_datetime("2026-11-23T00:00:00+01:00"))
    async_import_statistics(hass, {
        "source": "recorder", "statistic_id": "sensor.oby_kwh", "name": None, "unit_of_measurement": "kWh",
        "has_mean": False, "has_sum": True,
    }, [{"start": start + timedelta(hours=i), "state": 10 + i, "sum": float(i + 1)} for i in range(5)])
    async_import_statistics(hass, {
        "source": "recorder", "statistic_id": "sensor.out", "name": None, "unit_of_measurement": "°C",
        "has_mean": True, "has_sum": False,
    }, [{"start": start + timedelta(hours=i), "mean": 6.0, "min": 5.0, "max": 7.0} for i in range(5)])
    await async_wait_recording_done(hass)
    res = await weekly.async_fetch(hass, {"sensor.oby_kwh", "sensor.out"}, start, start + timedelta(hours=5))
    d = weekly.compute_week(res, {}, [{"name": "A", "energy": ["sensor.oby_kwh"]}], "sensor.out", {})
    assert len(res["sensor.oby_kwh"]) == 5 and len(res["sensor.out"]) == 5
    assert round(d["kwh"], 3) == 5.0          # sum 1..5 kWh, kazda hodina +1
    assert round(d["hdd"], 3) == round(5 * 12 / 24, 3)
