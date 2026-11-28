"""Tyzdenny report spotreby kurenia (0.29.0b2)."""
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.smart_heating import weekly
from custom_components.smart_heating.const import DOMAIN
from custom_components.smart_heating.coordinator import SmartHeatingCoordinator

H = 3600.0


@pytest.fixture(autouse=True)
async def _bratislava(hass):
    """Tomasova casova zona - tyzden zacina v pondelok 00:00 miestneho casu."""
    await hass.config.async_set_time_zone("Europe/Bratislava")

ZONES = [{"name": "Obývačka", "energy": ["sensor.oby_kwh", "sensor.ac_kwh"]},
         {"name": "Kúpeľňa", "energy": ["sensor.kup_kwh"]}]
HOUSE = {"siet": "sensor.h_siet", "fve": "sensor.h_fve", "bateria": "sensor.h_bat"}


def rows(values, start=0.0, key="change"):
    return [{"start": start + i * H, key: v} for i, v in enumerate(values)]


def week(n_hours, oby, ac, kup, outdoor, mix=None):
    data = {
        "sensor.oby_kwh": rows([oby] * n_hours),
        "sensor.ac_kwh": rows([ac] * n_hours),
        "sensor.kup_kwh": rows([kup] * n_hours),
        "sensor.out": rows([outdoor] * n_hours, key="mean"),
    }
    if mix:
        for k, v in mix.items():
            data[HOUSE[k]] = rows([v] * n_hours)
    return data


def test_compute_week_totals_degree_days_and_sources():
    # 48 h: obyvacka 0,5 + 0,25, kupelna 0,25 kWh/h -> 48 kWh; vonku 6 °C -> 12 °C x 2 dni = 24 stupnodni
    cur = week(48, 0.5, 0.25, 0.25, 6.0, mix={"fve": 1.0, "bateria": 1.0, "siet": 2.0})
    prev = week(48, 0.6, 0.25, 0.25, 6.0)              # 52,8 kWh pri rovnakej zime
    d = weekly.compute_week(cur, prev, ZONES, "sensor.out", HOUSE)
    assert round(d["kwh"], 3) == 48 and round(d["kwh_prev"], 3) == 52.8
    assert round(d["hdd"], 3) == 24 and round(d["eff"], 3) == 2.0
    assert round(d["eff_delta"], 3) == round((2.0 - 2.2) / 2.2, 3)       # o 9 % lepsie
    assert {k: round(v, 2) for k, v in d["shares"].items()} == {"fve": 0.25, "bateria": 0.25, "siet": 0.5}
    assert d["top"] == {"name": "Obývačka", "kwh": 36.0}


def test_compute_week_no_comparison_when_previous_week_was_warm():
    cur = week(48, 0.5, 0, 0, 5.0)
    prev = week(48, 0.1, 0, 0, 17.5)                   # takmer bez stupnodni
    d = weekly.compute_week(cur, prev, ZONES, "sensor.out", HOUSE)
    assert d["eff"] is not None and d["eff_delta"] is None
    assert d["shares"] is None                         # bez senzorov domu sa zdroj neuvadza


def test_format_report_sk():
    cur = week(48, 0.5, 0.25, 0.25, 6.0, mix={"fve": 1.0, "bateria": 1.0, "siet": 2.0})
    prev = week(48, 0.6, 0.25, 0.25, 6.0)
    d = weekly.compute_week(cur, prev, ZONES, "sensor.out", HOUSE)
    start = datetime(2026, 11, 23)
    end = datetime(2026, 11, 29, 20)
    text = weekly.format_report("sk", d, {"Kúpeľňa": 2, "Alex": 1}, start, end)
    assert text.splitlines() == [
        "🔥 Smart Heating – týždeň 23. 11. – 29. 11.",
        "Kúrenie: 48,0 kWh (minulý týždeň 52,8 kWh)",
        "Na stupeňodeň: 2,00 kWh, o 9 % lepšie ako minulý týždeň",
        "Zdroj: FVE 25 % · batéria 25 % · sieť 50 %",
        "Najviac: Obývačka 36,0 kWh (75 %)",
        "Poruchy: 3 (Kúpeľňa 2, Alex 1)",
    ]


def test_format_report_without_meters():
    d = weekly.compute_week({}, {}, [{"name": "A", "energy": []}], None, {})
    text = weekly.format_report("en", d, {}, datetime(2026, 11, 23), datetime(2026, 11, 29, 20))
    assert text.splitlines()[1:] == ["No consumption data from the energy meters.", "Faults: none"]


async def test_week_bounds_sunday_evening(hass):
    now = dt_util.as_local(dt_util.parse_datetime("2026-11-29T20:05:00+01:00"))
    start, end, pstart, pend = weekly.week_bounds(now)
    assert (start.weekday(), start.hour, start.day) == (0, 0, 23)
    assert (end.day, end.hour, end.minute) == (29, 20, 0)
    assert end - start == pend - pstart and start - pstart == timedelta(days=7)


# ------------------------------------------------------------- coordinator

def make(hass, **opts):
    zone = {"name": "Obývačka", "zone_type": "floor", "climate_entity": "climate.a",
            "floor_energy_entities": ["sensor.oby_kwh"]}
    entry = MockConfigEntry(domain=DOMAIN, version=2, data={}, options={
        "zones": {"z1": zone}, "language": "sk", "outdoor_sensor": "sensor.out",
        "notify_entity": ["notify.phone"], **opts})
    entry.add_to_hass(hass)
    hass.states.async_set("climate.a", "heat", {"current_temperature": 20, "temperature": 21})
    c = SmartHeatingCoordinator(hass, entry)
    c._lang = "sk"
    return c


SUNDAY = dt_util.as_local(dt_util.parse_datetime("2026-11-29T20:05:00+01:00"))


async def test_weekly_tick_sends_on_sunday_only(hass):
    c = make(hass)
    fetch = AsyncMock(return_value={"sensor.oby_kwh": rows([1.0] * 10)})
    with patch.object(weekly, "async_fetch", fetch), patch.object(c, "_notify", new=AsyncMock()) as notify:
        await c._weekly_tick(SUNDAY - timedelta(days=1))          # sobota
        notify.assert_not_called()
        await c._weekly_tick(SUNDAY)
    msg = notify.call_args.args[0]
    assert msg.startswith("🔥 Smart Heating – týždeň 23. 11. – 29. 11.") and "Kúrenie: 10,0 kWh" in msg
    ids = fetch.call_args_list[0].args[1]
    assert ids == {"sensor.oby_kwh", "sensor.out"}


async def test_weekly_tick_respects_option(hass):
    c = make(hass, notify_weekly_report=False)
    with patch.object(weekly, "async_fetch", AsyncMock(return_value={})), \
            patch.object(c, "_notify", new=AsyncMock()) as notify:
        await c._weekly_tick(SUNDAY)
    notify.assert_not_called()


async def test_weekly_report_failure_does_not_raise(hass):
    c = make(hass)
    with patch.object(weekly, "async_fetch", AsyncMock(side_effect=RuntimeError("db"))), \
            patch.object(c, "_notify", new=AsyncMock()) as notify:
        await c.async_send_weekly_report(SUNDAY)
    notify.assert_not_called()


async def test_faults_counted_per_week_and_reset(hass):
    c = make(hass)
    c._startup_time = dt_util.now() - timedelta(hours=1)
    zdata = {"name": "Obývačka", "diag_static": [("unavailable:climate.a", "nedostupné")]}
    with patch.object(c, "_notify", new=AsyncMock()):
        c._diag_dynamic_and_notify("z1", dict(zdata))
        c._diag_dynamic_and_notify("z1", dict(zdata))            # trvajuca porucha sa neráta znova
        assert c._weekly_faults() == {"Obývačka": 1}
        c._diag_dynamic_and_notify("z1", {"name": "Obývačka", "diag_static": []})
        c._diag_dynamic_and_notify("z1", dict(zdata))            # nova porucha
    assert c._weekly_faults() == {"Obývačka": 2}
    c._weekly["week"] = "2000-W01"                               # novy tyzden -> od nuly
    assert c._weekly_faults() == {}


async def test_faults_counted_even_with_diag_notifications_off(hass):
    c = make(hass, notify_diagnostics=False)
    c._startup_time = dt_util.now() - timedelta(hours=1)
    with patch.object(c, "_notify", new=AsyncMock()) as notify:
        c._diag_dynamic_and_notify("z1", {"name": "Obývačka", "diag_static": [("x", "porucha")]})
    notify.assert_not_called()
    assert c._weekly_faults() == {"Obývačka": 1}


async def test_send_weekly_report_service(hass):
    hass.states.async_set("climate.a", "heat", {"current_temperature": 21, "temperature": 21})
    entry = MockConfigEntry(domain=DOMAIN, version=2, data={}, options={"zones": {"z1": {
        "name": "Obývačka", "zone_type": "floor", "climate_entity": "climate.a"}}, "language": "sk"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    with patch.object(SmartHeatingCoordinator, "async_send_weekly_report", new=AsyncMock()) as send:
        await hass.services.async_call(DOMAIN, "send_weekly_report", {}, blocking=True)
    send.assert_awaited_once()

