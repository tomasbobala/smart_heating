"""0.29.0b5: ochrana kompresora klimy (pevny setpoint) a senzor pozadovanej teploty."""
from datetime import timedelta
from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.smart_heating.config_flow import _cleanup_options
from custom_components.smart_heating.const import AC_MIN_SWITCH_MIN, DOMAIN
from custom_components.smart_heating.coordinator import SmartHeatingCoordinator

Z = "z1"


@pytest.fixture
def coordinator(hass):
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={})
    entry.add_to_hass(hass)
    coord = SmartHeatingCoordinator(hass, entry)
    coord._lang = "sk"
    return coord


async def _setup(hass, hyst="0.1"):
    hass.states.async_set("climate.ac", "heat", {"current_temperature": 25, "temperature": 28})
    hass.states.async_set("climate.floor", "off", {})
    hass.states.async_set(f"switch.smart_heating_{Z}_pouzit_pevny_ac_setpoint", "on")
    hass.states.async_set(f"number.smart_heating_{Z}_ac_setpoint_teplota", "28")
    hass.states.async_set(f"number.smart_heating_{Z}_ac_hysterezia", hyst)
    hass.states.async_set(f"number.smart_heating_{Z}_ac_priorita_rozdiel", "2")
    hass.states.async_set(f"number.smart_heating_{Z}_ac_priorita_minuty", "30")
    await hass.async_block_till_done()


async def _ac_cmd(coordinator, temp, target=22.9):
    zdata = {
        "name": "Obyvacka", "ac_entity": "climate.ac", "climate_entity": "climate.floor",
        "heating_allowed": True, "target_temperature": target, "current_temperature": temp,
        "has_external_temp": False, "release_control": False,
    }
    with patch.object(coordinator, "_apply_device", new=AsyncMock()) as mock_apply:
        await coordinator._apply_floor_ac(Z, zdata)
    return [c.args[1] for c in mock_apply.call_args_list if c.args[0] == "climate.ac"][-1]


async def test_ac_does_not_short_cycle_on_jumping_thermometer(hass, coordinator, freezer):
    """Zivy HA 8.12.: teplomer skakal 22,5 <-> 23,0 okolo ciela 22,9 s hysterezou 0,1
    a klima sa zapinala/vypinala kazdu minutu. Teraz bezi aj stoji najmenej 10 min."""
    await _setup(hass)
    assert await _ac_cmd(coordinator, 22.5) == "heat"
    cmds = []
    for k in range(8):                         # 8 minut skakania teploty
        freezer.tick(timedelta(minutes=1))
        cmds.append(await _ac_cmd(coordinator, 23.0 if k % 2 == 0 else 22.5))
    assert cmds == ["heat"] * 8
    freezer.tick(timedelta(minutes=AC_MIN_SWITCH_MIN))
    assert await _ac_cmd(coordinator, 23.0) == "off"   # po 10 min sa smie vypnut
    freezer.tick(timedelta(minutes=1))
    assert await _ac_cmd(coordinator, 22.5) == "off"   # a pauza tiez trva aspon 10 min
    freezer.tick(timedelta(minutes=AC_MIN_SWITCH_MIN))
    assert await _ac_cmd(coordinator, 22.5) == "heat"


async def test_ac_first_decision_is_immediate(hass, coordinator):
    await _setup(hass, hyst="0.5")
    assert await _ac_cmd(coordinator, 24.0, target=23.0) == "off"


def test_cleanup_removes_old_eco_options():
    opts = {"eco_prekmit": True, "eco_prekmit_max": 1.0, "eco_pocitova": True,
            "eco_pocitova_max": 0.5, "eco_dobeh": True}
    assert _cleanup_options(opts) == {"eco_dobeh": True}


async def test_target_sensor(hass):
    from custom_components.smart_heating.sensor import ZoneTargetSensor

    coord = type("C", (), {})()
    coord.data = {"zones": {Z: {"target_temperature": 22.9}}}
    coord.async_add_listener = lambda *a, **k: (lambda: None)
    s = ZoneTargetSensor(coord, Z, "Obyvacka")
    assert s.entity_id == "sensor.smart_heating_z1_ciel"
    assert s.unique_id == "smart_heating_z1_ciel"
    assert s.native_value == 22.9
    assert s.state_class == "measurement"
    coord.data["zones"][Z]["target_temperature"] = None
    assert s.native_value is None
