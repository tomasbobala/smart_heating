"""Chladenie (sezona Chladenie): baterka FVE, hysterezia externeho teplomera,
ochrana kompresora, notifikacie a prikazy pre klimu a podlahu."""
from datetime import timedelta
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.smart_heating.const import (
    AC_MIN_SWITCH_MIN, CONF_AC_ENTITY, CONF_ZONE_NAME, CONF_ZONE_TYPE, DOMAIN, MODE_AUTO, MODE_VYPNUTE,
)
from custom_components.smart_heating.coordinator import SmartHeatingCoordinator

Z = "z1"
ZONE = {CONF_ZONE_NAME: "Obyvacka", CONF_ZONE_TYPE: "floor_ac", CONF_AC_ENTITY: "climate.ac"}


@pytest.fixture
def coordinator(hass):
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={})
    entry.add_to_hass(hass)
    coord = SmartHeatingCoordinator(hass, entry)
    coord._lang = "sk"
    coord._startup_time = dt_util.now() - timedelta(hours=1)
    coord.sent = []

    async def fake_notify(message):
        coord.sent.append(message)

    coord._notify = fake_notify
    return coord


async def _numbers(hass, thr="50", target="24", hyst="0.5"):
    hass.states.async_set(f"number.smart_heating_{Z}_bateria_hranica_chladenie", thr)
    hass.states.async_set(f"number.smart_heating_{Z}_teplota_chladenie", target)
    hass.states.async_set(f"number.smart_heating_{Z}_ac_hysterezia", hyst)
    await hass.async_block_till_done()


def _cool(coord, temp=26.0, soc=80, external=True, mode=MODE_AUTO):
    return coord._compute_zone_cooling(
        Z, ZONE, mode, False, temp, external, None, None, None, soc, "climate.floor",
    )


async def test_off_mode(hass, coordinator):
    await _numbers(hass)
    z = _cool(coordinator, mode=MODE_VYPNUTE)
    assert z["device_mode"] == "off" and z["target_temperature"] is None
    assert z["reason"] == "Režim Vypnuté" and z["season"] == "Chladenie"
    assert z["heating_allowed"] is False and z["ac_entity"] == "climate.ac"


async def test_battery_missing_and_low(hass, coordinator):
    await _numbers(hass)
    z = _cool(coordinator, soc=None)
    assert z["device_mode"] == "off" and "nie je nastavená" in z["reason"]
    z = _cool(coordinator, soc=40)
    assert z["device_mode"] == "off" and z["target_temperature"] is None
    assert z["reason"] == "Chladenie: batérka 40% < hranica 50.0% -> vypnuté"


async def test_battery_ok_without_thermometer(hass, coordinator):
    await _numbers(hass)
    z = _cool(coordinator, external=False)
    assert z["device_mode"] == "cool" and z["target_temperature"] == 24.0
    assert "batérka 80% >= hranica" in z["reason"]


async def test_thermometer_hysteresis(hass, coordinator, freezer):
    await _numbers(hass)
    z = _cool(coordinator, temp=24.2)          # prva decizia v pasme -> bezi
    assert z["device_mode"] == "cool" and "teplomer 24.2°C >= cieľ" in z["reason"]
    freezer.tick(timedelta(minutes=AC_MIN_SWITCH_MIN))
    z = _cool(coordinator, temp=23.5)          # <= ciel - hyst -> stoji
    assert z["device_mode"] == "off" and z["target_temperature"] == 24.0
    assert "cieľ" in z["reason"]
    freezer.tick(timedelta(minutes=AC_MIN_SWITCH_MIN))
    assert _cool(coordinator, temp=24.3)["device_mode"] == "off"   # v pasme drzi stav
    assert _cool(coordinator, temp=24.5)["device_mode"] == "cool"


async def test_cooling_does_not_short_cycle(hass, coordinator, freezer):
    """Rovnaka ochrana kompresora ako pri kureni (b5): min. 10 min chod aj pauza."""
    await _numbers(hass, hyst="0.1")
    assert _cool(coordinator, temp=24.5)["device_mode"] == "cool"
    modes = []
    for k in range(8):
        freezer.tick(timedelta(minutes=1))
        modes.append(_cool(coordinator, temp=23.5 if k % 2 == 0 else 24.5)["device_mode"])
    assert modes == ["cool"] * 8
    freezer.tick(timedelta(minutes=AC_MIN_SWITCH_MIN))
    assert _cool(coordinator, temp=23.5)["device_mode"] == "off"
    freezer.tick(timedelta(minutes=1))
    assert _cool(coordinator, temp=24.5)["device_mode"] == "off"
    freezer.tick(timedelta(minutes=AC_MIN_SWITCH_MIN))
    assert _cool(coordinator, temp=24.5)["device_mode"] == "cool"


async def test_low_battery_stops_at_once_but_restart_waits(hass, coordinator, freezer):
    await _numbers(hass)
    assert _cool(coordinator, external=False)["device_mode"] == "cool"
    freezer.tick(timedelta(minutes=60))      # bezi uz dlho
    assert _cool(coordinator, external=False, soc=49)["device_mode"] == "off"   # hned
    freezer.tick(timedelta(minutes=1))
    assert _cool(coordinator, external=False, soc=50)["device_mode"] == "off"   # pauza
    freezer.tick(timedelta(minutes=AC_MIN_SWITCH_MIN))
    assert _cool(coordinator, external=False, soc=50)["device_mode"] == "cool"


async def test_cooling_notifications(hass, coordinator):
    await _numbers(hass)
    _cool(coordinator, external=False)
    _cool(coordinator, external=False, soc=10)
    await hass.async_block_till_done()
    assert len(coordinator.sent) == 2
    assert "Obyvacka" in coordinator.sent[0] and "80%" in coordinator.sent[0] and "24.0°C" in coordinator.sent[0]
    assert "Obyvacka" in coordinator.sent[1]


async def test_apply_cooling_commands(hass, coordinator):
    """Klima dostane cool + ciel, podlaha sa vzdy vypne (nevie chladit)."""
    await _numbers(hass)
    zdata = _cool(coordinator, external=False)
    zdata.update(manual_override=False)
    coordinator.data = {"zones": {Z: zdata}}
    with patch.object(coordinator, "_apply_device", new=AsyncMock()) as dev, \
            patch.object(coordinator, "_manual_check", return_value=False):
        await coordinator._async_apply()
    calls = {c.args[0]: c.args[1:] for c in dev.call_args_list}
    assert calls["climate.ac"] == ("cool", 24.0)
    assert calls["climate.floor"] == ("off", None)
    assert zdata["src_cmd"] == {"ac": True, "floor": False}
