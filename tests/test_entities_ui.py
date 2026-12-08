"""Ovladacie entity a sluzby cez skutocne volania HA (ako z karty / HomeKitu):
obnova po restarte, termostat zony (rezim, sezona), prepinace, casy, tlacidla
a sluzby integracie."""
from datetime import timedelta

import pytest
from homeassistant.core import State
from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, mock_restore_cache

from custom_components.smart_heating.const import DOMAIN

Z = "ab12cd34"
E = f"smart_heating_{Z}"


async def _setup(hass, restore=()):
    if restore:
        mock_restore_cache(hass, restore)
    hass.states.async_set("climate.floor", "heat", {"current_temperature": 21.0, "temperature": 21})
    hass.states.async_set("climate.ac", "off", {"current_temperature": 21.0})
    entry = MockConfigEntry(domain=DOMAIN, version=2, data={}, options={"zones": {
        Z: {"name": "Obyvacka", "zone_type": "floor_ac", "climate_entity": "climate.floor",
            "ac_entity": "climate.ac"}}})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()



def _st(hass, eid):
    return hass.states.get(eid).state


async def test_restore_after_restart(hass):
    future = (dt_util.now() + timedelta(hours=1)).isoformat()
    await _setup(hass, (
        State(f"select.{E}_rezim", "Vypnute"),
        State(f"select.{E}_sezona", "Chladenie"),
        State(f"select.{E}_fve_priorita", "3"),
        State(f"switch.{E}_reaguj_na_krb", "on"),
        State(f"switch.{E}_predkurenie_povolene", "off"),
        State(f"time.{E}_den_od_tyzden", "05:45:00"),
        State(f"time.{E}_noc_od_tyzden", "nonsense"),
        State(f"number.{E}_teplota_den", "99"),          # mimo rozsahu -> orezane
        State(f"number.{E}_teplota_noc", "abc"),         # neplatne -> predvolene
        State("switch.smart_heating_fve_pauza", "on", {"do": future}),
    ))
    assert _st(hass, f"select.{E}_rezim") == "Vypnute"
    assert _st(hass, f"select.{E}_sezona") == "Chladenie"
    assert _st(hass, f"select.{E}_fve_priorita") == "3"
    assert _st(hass, f"switch.{E}_reaguj_na_krb") == "on"
    assert _st(hass, f"switch.{E}_predkurenie_povolene") == "off"
    assert _st(hass, f"time.{E}_den_od_tyzden") == "05:45:00"
    assert _st(hass, f"time.{E}_noc_od_tyzden") != "nonsense"
    num = hass.states.get(f"number.{E}_teplota_den")
    assert float(num.state) == num.attributes["max"]
    assert float(_st(hass, f"number.{E}_teplota_noc")) > 0
    assert _st(hass, "switch.smart_heating_fve_pauza") == "on"
    assert hass.states.get(f"climate.{E}").state == "off"     # Vypnute -> OFF


async def test_invalid_restore_values_ignored(hass):
    await _setup(hass, (
        State(f"select.{E}_rezim", "Neexistuje"),
        State(f"select.{E}_sezona", "Leto"),
        State(f"select.{E}_fve_priorita", "9"),
        State(f"switch.{E}_reaguj_na_krb", "unavailable"),
        State("switch.smart_heating_fve_pauza", "on", {"do": "2000-01-01T00:00:00+00:00"}),
    ))
    assert _st(hass, f"select.{E}_rezim") == "Auto"
    assert _st(hass, f"select.{E}_sezona") == "Auto"
    assert _st(hass, f"select.{E}_fve_priorita") == "1"
    assert _st(hass, f"switch.{E}_reaguj_na_krb") == "off"
    assert _st(hass, "switch.smart_heating_fve_pauza") == "off"   # pauza uz skoncila


async def test_thermostat_hvac_modes(hass):
    await _setup(hass)
    climate = f"climate.{E}"
    await hass.services.async_call("climate", "set_hvac_mode", {"entity_id": climate, "hvac_mode": "off"}, blocking=True)
    assert _st(hass, f"select.{E}_rezim") == "Vypnute"
    # Cool z vypnuteho: rezim -> Auto, sezona -> Chladenie
    await hass.services.async_call("climate", "set_hvac_mode", {"entity_id": climate, "hvac_mode": "cool"}, blocking=True)
    assert _st(hass, f"select.{E}_rezim") == "Auto"
    assert _st(hass, f"select.{E}_sezona") == "Chladenie"
    await hass.async_block_till_done()
    assert hass.states.get(climate).attributes["sezona"] == "Chladenie"
    await hass.services.async_call("climate", "set_hvac_mode", {"entity_id": climate, "hvac_mode": "heat"}, blocking=True)
    assert _st(hass, f"select.{E}_sezona") == "Kurenie"


async def test_set_temperature_in_cooling_writes_cool_target(hass):
    await _setup(hass)
    await hass.services.async_call("select", "select_option",
                                   {"entity_id": f"select.{E}_sezona", "option": "Chladenie"}, blocking=True)
    await hass.services.async_call("climate", "set_temperature",
                                   {"entity_id": f"climate.{E}", "temperature": 25.5}, blocking=True)
    assert float(_st(hass, f"number.{E}_teplota_chladenie")) == 25.5


async def test_switch_time_number_select_writes(hass):
    await _setup(hass)
    await hass.services.async_call("switch", "turn_on", {"entity_id": f"switch.{E}_reaguj_na_krb"}, blocking=True)
    assert _st(hass, f"switch.{E}_reaguj_na_krb") == "on"
    await hass.services.async_call("switch", "turn_off", {"entity_id": f"switch.{E}_reaguj_na_krb"}, blocking=True)
    assert _st(hass, f"switch.{E}_reaguj_na_krb") == "off"
    await hass.services.async_call("time", "set_value", {"entity_id": f"time.{E}_den_od_tyzden", "time": "06:15:00"},
                                   blocking=True)
    assert _st(hass, f"time.{E}_den_od_tyzden") == "06:15:00"
    await hass.services.async_call("number", "set_value", {"entity_id": f"number.{E}_teplota_den", "value": 22.5},
                                   blocking=True)
    assert float(_st(hass, f"number.{E}_teplota_den")) == 22.5
    await hass.services.async_call("select", "select_option",
                                   {"entity_id": f"select.{E}_fve_priorita", "option": "2"}, blocking=True)
    assert _st(hass, f"select.{E}_fve_priorita") == "2"


async def test_pv_pause_switch(hass):
    await _setup(hass)
    sw = "switch.smart_heating_fve_pauza"
    await hass.services.async_call("switch", "turn_on", {"entity_id": sw}, blocking=True)
    await hass.async_block_till_done()
    assert _st(hass, sw) == "on" and hass.states.get(sw).attributes["do"]
    await hass.services.async_call("switch", "turn_off", {"entity_id": sw}, blocking=True)
    await hass.async_block_till_done()
    assert _st(hass, sw) == "off" and hass.states.get(sw).attributes["do"] is None


async def test_buttons_boost_and_resume(hass):
    await _setup(hass)
    await hass.services.async_call("button", "press", {"entity_id": f"button.{E}_boost"}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(f"climate.{E}").attributes["boost_aktivny"] is True
    await hass.services.async_call("button", "press", {"entity_id": f"button.{E}_obnovit_automatiku"}, blocking=True)
    await hass.async_block_till_done()


async def test_services(hass):
    await _setup(hass)
    stav = f"sensor.{E}_stav"
    # zone_id aj ako entita zony
    await hass.services.async_call(DOMAIN, "boost", {"zone_id": f"climate.{E}", "minutes": 30}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(f"climate.{E}").attributes["boost_aktivny"] is True
    await hass.services.async_call(DOMAIN, "boost_cancel", {"zone_id": stav}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(f"climate.{E}").attributes["boost_aktivny"] is False
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "boost", {"zone_id": "neexistuje"}, blocking=True)
    # nezname zony pri off/resume/cancel ticho ignoruje
    for svc in ("zone_off", "zone_resume", "boost_cancel"):
        await hass.services.async_call(DOMAIN, svc, {"zone_id": "neexistuje"}, blocking=True)

    await hass.services.async_call(DOMAIN, "zone_off", {"zone_id": Z, "minutes": 60}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(f"climate.{E}").attributes["rezim"] == "Vypnute"
    await hass.services.async_call(DOMAIN, "zone_resume", {"zone_id": f"select.{E}_rezim"}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(f"climate.{E}").attributes["rezim"] != "Vypnute"

    await hass.services.async_call(DOMAIN, "coming_home", {"minutes": 60}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(stav).attributes.get("prichod_tlacidlo_do") is not None
    await hass.services.async_call(DOMAIN, "coming_home_cancel", {}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(stav).attributes.get("prichod_tlacidlo_do") is None
    with pytest.raises(Exception):
        await hass.services.async_call(DOMAIN, "coming_home", {"minutes": 5}, blocking=True)

    await hass.services.async_call(DOMAIN, "pause_solar", {"minutes": 30}, blocking=True)
    await hass.async_block_till_done()
    assert _st(hass, "switch.smart_heating_fve_pauza") == "on"
    await hass.services.async_call(DOMAIN, "resume_solar", {}, blocking=True)
    await hass.async_block_till_done()
    assert _st(hass, "switch.smart_heating_fve_pauza") == "off"
