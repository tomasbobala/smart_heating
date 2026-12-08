"""Doplnkove vetvy: auto-sezona, priblizovanie/vzdalovanie osoby, notifikacia
sviatkov, zdroj radiator + podlaha a diagnostika nerealnej teploty vzduchu."""
from datetime import timedelta
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.util import dt as dt_util

from custom_components.smart_heating.const import SEASON_CHLADENIE, SEASON_KURENIE

from .test_floor_radiator_diag import Z, _entry, _floor_zone, _radiator_zone, _run, _set


@pytest.fixture
def base(hass):
    hass.states.async_set("climate.floor", "heat", {"current_temperature": 21, "temperature": 21})
    return hass


async def test_auto_season_follows_outdoor(base):
    c = _entry(base, _floor_zone())
    assert c._resolve_season(Z, 30.0, 25.0) == SEASON_CHLADENIE
    assert c._resolve_season(Z, 25.0, 25.0) == SEASON_CHLADENIE
    assert c._resolve_season(Z, 24.9, 25.0) == SEASON_KURENIE
    assert c._resolve_season(Z, None, 25.0) == SEASON_KURENIE
    base.states.async_set(f"select.smart_heating_{Z}_sezona", "Kurenie")
    assert c._resolve_season(Z, 30.0, 25.0) == SEASON_KURENIE    # rucna volba ma prednost


async def test_arrivals_approach_leave_and_home(base, freezer):
    hass = base
    hass.config.latitude, hass.config.longitude = 48.0, 17.0
    c = _entry(hass, _floor_zone())
    now = dt_util.now()

    def at(lat, state="not_home"):
        hass.states.async_set("person.a", state, {"latitude": lat, "longitude": 17.0})

    at(48.06)                                   # ~6,7 km - prvy zaznam = kotva
    assert c._arrivals(["person.a"], now) == set()
    at(48.05)                                   # priblizil sa o ~1,1 km pod 10 km
    assert c._arrivals(["person.a"], now) == {"person.a"}
    at(48.0505)                                 # maly pohyb (< 0,3 km) - stale prichadza
    assert c._arrivals(["person.a"], now) == {"person.a"}
    at(48.06)                                   # vzdaluje sa
    assert c._arrivals(["person.a"], now) == set()
    at(48.05)
    assert c._arrivals(["person.a"], now) == {"person.a"}
    at(48.5)                                    # daleko za hranicou -> nie
    assert c._arrivals(["person.a"], now) == set()
    at(48.05)
    c._arrivals(["person.a"], now)
    assert c._arrivals(["person.a"], now + timedelta(minutes=31)) == set()   # drzi len 30 min
    at(None, state="home")                     # doma -> zabudne kotvu
    assert c._arrivals(["person.a"], now) == set() and "person.a" not in c._person_anchor
    hass.states.async_set("person.a", "not_home", {})       # bez GPS - ignoruje
    assert c._arrivals(["person.a"], now) == set()


async def test_holiday_notification(base):
    hass = base
    c = _entry(hass, _floor_zone())
    c._startup_time = dt_util.now() - timedelta(hours=1)
    with patch.object(c, "_notify", new=AsyncMock()) as notify:
        c._process_global_notifications(True, True, {})
        await hass.async_block_till_done()
        c._process_global_notifications(True, True, {})
        await hass.async_block_till_done()
        c._process_global_notifications(True, False, {})
        await hass.async_block_till_done()
    msgs = [a.args[0] for a in notify.await_args_list]
    assert len(msgs) == 2
    assert msgs[0] == c._t("notif_holiday_start") and msgs[1] == c._t("notif_holiday_stop")


async def test_radiator_and_floor_together(base):
    hass = base
    c = _entry(hass, _radiator_zone())
    _set(hass, sensor__air=20, sensor__floor=20, number__smart_heating_z1_floor_min=24,
         select__smart_heating_z1_rezim="Den", number__smart_heating_z1_teplota_den=22)
    z, calls, _ = await _run(c)
    assert ("switch.radiator", True) in calls["switch"]
    assert z["heat_source"] == "Radiátor + Podlaha"


async def test_implausible_air_value(base):
    hass = base
    c = _entry(hass, _floor_zone())
    hass.states.async_set("climate.floor", "heat", {"current_temperature": 70, "temperature": 21})
    _set(hass, sensor__floor=22)
    z, _, _ = await _run(c)
    assert any("Nezmyselná teplota v miestnosti: 70" in p for p in z["problems"])
