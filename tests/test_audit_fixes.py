"""Opravy z auditu 0.29: vypnuta zona a FVE, protimrazova ochrana vo Vypnute,
kaskada so senzormi v kW, upozornenia na konflikty nastaveni, upratanie nastaveni."""
from datetime import timedelta

from homeassistant.helpers import issue_registry as ir
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.smart_heating.config_flow import _cleanup_options
from custom_components.smart_heating.const import DOMAIN
from custom_components.smart_heating.coordinator import SmartHeatingCoordinator

PV = {
    "pv_auto": True,
    "pv_power_entity": "sensor.pv",
    "grid_power_entity": "sensor.grid",
    "battery_power_entity": "sensor.bat",
    "battery_soc_entity": "sensor.soc",
}


def make(hass, zones=("a", "b"), **opts):
    conf = {z: {"name": z.upper(), "zone_type": "floor", "climate_entity": f"climate.{z}"} for z in zones}
    entry = MockConfigEntry(domain=DOMAIN, version=2, data={}, options={"zones": conf, "language": "sk", **opts})
    entry.add_to_hass(hass)
    for z in zones:
        hass.states.async_set(f"select.smart_heating_{z}_fve_priorita", "1")
        hass.states.async_set(f"climate.{z}", "heat", {"current_temperature": 20, "temperature": 22,
                                                     "min_temp": 5, "max_temp": 35, "target_temp_step": 0.5})
    c = SmartHeatingCoordinator(hass, entry)
    c._startup_time = dt_util.now() - timedelta(hours=1)
    return c


def surplus(hass, unit="W", scale=1):
    for eid, w in (("sensor.pv", 4000), ("sensor.grid", -1500), ("sensor.bat", 0)):
        hass.states.async_set(eid, str(w / scale), {"unit_of_measurement": unit})
    hass.states.async_set("sensor.soc", "98")


async def run(c):
    mocks = {k: async_mock_service(c.hass, "climate", k) for k in ("set_hvac_mode", "set_temperature")} \
        if not hasattr(c, "_m") else c._m
    c._m = mocks
    c.data = c._compute()
    await c._async_apply()
    await c.hass.async_block_till_done()
    return mocks


# ------------------------------------------------ 1. vypnuta zona a prebytok FVE

async def test_vypnute_zone_does_not_heat_from_pv(hass):
    c = make(hass, **PV)
    surplus(hass)
    c._pv_engine_state()["tier"] = 1
    hass.states.async_set("select.smart_heating_a_rezim", "Auto")
    await run(c)                                        # zona bezi v Auto
    hass.states.async_set("select.smart_heating_a_rezim", "Vypnute")
    m = await run(c)
    a, b = c.data["zones"]["a"], c.data["zones"]["b"]
    assert a["heating_allowed"] is False and a["pv_active"] is False and a["device_mode"] == "off"
    assert b["pv_active"] is True                       # ostatne zony kuria z FVE dalej
    assert [x.data for x in m["set_hvac_mode"] if x.data["entity_id"] == "climate.a"] == [
        {"entity_id": "climate.a", "hvac_mode": "off"}]
    await run(c)                                        # dalej uz zonu nechavame na pokoji
    assert c.data["zones"]["a"]["release_control"] is True


async def test_zone_off_button_does_not_heat_from_pv(hass):
    c = make(hass, **PV)
    surplus(hass)
    c._pv_engine_state()["tier"] = 1
    c._rt("a")["off_until"] = dt_util.now() + timedelta(minutes=60)
    assert "a" not in c._pv_participants()
    await run(c)
    a = c.data["zones"]["a"]
    assert a["heating_allowed"] is False and a["pv_active"] is False and a["device_mode"] == "off"
    assert c.data["zones"]["b"]["pv_active"] is True


async def test_vypnute_zone_off_in_switch_mode_too(hass):
    c = make(hass, pv_surplus_entity="input_boolean.fve")
    hass.states.async_set("input_boolean.fve", "on")
    hass.states.async_set("select.smart_heating_a_rezim", "Vypnute")
    data = c._compute()
    assert data["zones"]["a"]["heating_allowed"] is False
    assert data["zones"]["b"]["pv_active"] is True


# ------------------------------------------------ 4. protimrazova ochrana vo Vypnute

async def test_frost_protection_in_vypnute_then_released(hass):
    c = make(hass, zones=("a",), nudzova_teplota=8)
    hass.states.async_set("select.smart_heating_a_rezim", "Vypnute")
    hass.states.async_set("climate.a", "off", {"current_temperature": 15, "min_temp": 5, "max_temp": 35})
    await run(c)
    await run(c)
    assert c.data["zones"]["a"]["release_control"] is True       # bezne: hands-off

    hass.states.async_set("climate.a", "off", {"current_temperature": 7, "min_temp": 5, "max_temp": 35})
    m = await run(c)
    a = c.data["zones"]["a"]
    assert a["emergency_active"] is True and a["release_control"] is False
    assert a["device_mode"] == "heat"
    assert m["set_hvac_mode"][-1].data == {"entity_id": "climate.a", "hvac_mode": "heat"}

    # ochrana skoncila: raz off, potom znova hands-off
    hass.states.async_set("climate.a", "heat", {"current_temperature": 9.5, "temperature": 10, "min_temp": 5, "max_temp": 35})
    await run(c)
    a = c.data["zones"]["a"]
    assert a["emergency_active"] is False and a["release_control"] is False and a["device_mode"] == "off"
    assert m["set_hvac_mode"][-1].data == {"entity_id": "climate.a", "hvac_mode": "off"}
    await run(c)
    assert c.data["zones"]["a"]["release_control"] is True


# ------------------------------------------------ 3. kaskada so senzormi v kW

async def test_pv_engine_converts_kw(hass):
    c = make(hass, **PV)
    surplus(hass, unit="kW", scale=1000)                # 4 kW vyroba, 1,5 kW export
    c._pv_engine_step()
    vals = c._pv_engine_state()["values"]
    assert vals["pv"] == 4000 and vals["export"] == 1500 and vals["available"] == 1500
    c._pv_engine_state()["add_since"] = dt_util.now() - timedelta(minutes=6)
    assert c._pv_engine_step() == 1                     # 1,5 kW >= 1000 W -> pridane, nie "low_pv"


# ------------------------------------------------ 2. konflikty nastaveni (Opravy)

def _issues(hass):
    return {i for (d, i) in ir.async_get(hass).issues if d == DOMAIN}


async def test_issue_soc_without_gap(hass):
    c = make(hass, **PV, pv_start_soc=95, pv_stop_soc=95)
    c._update_config_issues()
    assert _issues(hass) == {"pv_soc_no_gap"}
    hass.config_entries.async_update_entry(c.entry, options={**c.entry.options, "pv_stop_soc": 85})
    c._update_config_issues()
    assert _issues(hass) == set()


async def test_no_krb_pv_issue_and_old_one_is_removed(hass):
    """0.29.0b5: upozornenie 'akumulacia z FVE nad hranicou krbu' je zrusene - teplo
    z FVE sa po prebytku neberie ako horiaci krb (pozri _krb_after_pv). Stare
    upozornenie z registra sa pri prvom prepocte odstrani."""
    c = make(hass, zones=("a",), fireplace_temp_entity="sensor.krb", krb_threshold=25)
    zones = {"a": {**c.entry.options["zones"]["a"], "external_temp_entity": "sensor.krb"}}
    hass.config_entries.async_update_entry(c.entry, options={**c.entry.options, "zones": zones})
    hass.states.async_set("number.smart_heating_a_fve_max_teplota", "26")
    hass.states.async_set("switch.smart_heating_a_reaguj_na_krb", "on")
    ir.async_create_issue(hass, DOMAIN, "krb_pv_conflict_a", is_fixable=False,
                          severity=ir.IssueSeverity.WARNING, translation_key="krb_pv_conflict")
    c._update_config_issues()
    assert _issues(hass) == set()


async def test_krb_after_pv_ignores_solar_heat(hass):
    c = make(hass, zones=("a",), fireplace_temp_entity="sensor.krb", krb_threshold=25, krb_hysterezia=1)
    f = c._krb_after_pv
    assert f(22.0, 25, True) == 25                 # prebytok: izba sa nahrieva z FVE
    assert f(26.0, 25, True) == 25                 # vrchol 26
    assert f(26.0, 24, False) == 27.0              # po prebytku: krb az pri 27 (vrchol + 1)
    assert f(25.5, 24, False) == 27.0              # chladne - stale nie krb
    assert f(27.2, 24, False) == 24                # naozaj sa zakurilo -> krb plati
    assert f(26.0, 24, False) == 24                # sledovanie skoncilo
    # izba vychladla pod hranicu - hysterezu -> sledovanie konci
    assert f(23.0, 25, True) == 25
    assert f(23.9, 25, False) == 25
    assert c._global_rt["krb_pv_peak"] is None


async def test_krb_burning_before_pv_still_counts(hass):
    c = make(hass, zones=("a",), fireplace_temp_entity="sensor.krb", krb_threshold=25, krb_hysterezia=1)
    assert c._krb_after_pv(28.0, 24, True) == 24   # krb horel uz pri zaciatku prebytku
    assert c._krb_after_pv(27.0, 24, False) == 24  # po prebytku krb dalej vypina


# ------------------------------------------------ 5. upratanie nastaveni

def test_cleanup_options():
    out = _cleanup_options({"fireplace_burning_entity": "input_boolean.krb", "pv_auto": True,
                            "pv_surplus_entity": "input_boolean.fve", "krb_threshold": 25})
    assert out == {"pv_auto": True, "krb_threshold": 25}
    keep = _cleanup_options({"pv_auto": False, "pv_surplus_entity": "input_boolean.fve"})
    assert keep == {"pv_auto": False, "pv_surplus_entity": "input_boolean.fve"}


# ------------------------------------------------ b2: drobne opravy

async def test_restart_in_vypnute_does_not_switch_device_off(hass):
    """Prvy prepocet po starte HA: zona vo Vypnute uz bola pustena - nic neposielame."""
    c = make(hass, zones=("a",))
    hass.states.async_set("select.smart_heating_a_rezim", "Vypnute")
    hass.states.async_set("climate.a", "heat", {"current_temperature": 21, "temperature": 23,
                                               "min_temp": 5, "max_temp": 35})      # rucne kuri
    m = await run(c)
    assert c.data["zones"]["a"]["release_control"] is True
    assert m["set_hvac_mode"] == [] and m["set_temperature"] == []


async def test_switch_to_vypnute_still_sends_off_once(hass):
    c = make(hass, zones=("a",))
    hass.states.async_set("select.smart_heating_a_rezim", "Den")
    await run(c)
    hass.states.async_set("select.smart_heating_a_rezim", "Vypnute")
    m = await run(c)
    assert m["set_hvac_mode"][-1].data == {"entity_id": "climate.a", "hvac_mode": "off"}


async def test_frost_protection_beats_manual_takeover(hass):
    """Rucne nastavenych 5 °C na termostate nesmie zablokovat protimrazovu ochranu."""
    c = make(hass, zones=("a",), nudzova_teplota=8)
    hass.states.async_set("select.smart_heating_a_rezim", "Den")
    hass.states.async_set("number.smart_heating_a_teplota_den", "21")
    hass.states.async_set("climate.a", "heat", {"current_temperature": 20, "temperature": 21,
                                               "min_temp": 5, "max_temp": 35, "target_temp_step": 0.5})
    await run(c)
    c._last_cmd["climate.a"]["at"] = dt_util.now() - timedelta(minutes=5)
    # pouzivatel rucne stiahne termostat na 5 °C a izba vychladne
    hass.states.async_set("climate.a", "heat", {"current_temperature": 7, "temperature": 5,
                                               "min_temp": 5, "max_temp": 35, "target_temp_step": 0.5})
    m = await run(c)
    a = c.data["zones"]["a"]
    assert a["emergency_active"] and a["manual_until"] is None
    assert m["set_temperature"][-1].data == {"entity_id": "climate.a", "temperature": 21.0}


async def test_manual_takeover_still_works_without_emergency(hass):
    c = make(hass, zones=("a",), nudzova_teplota=8)
    hass.states.async_set("select.smart_heating_a_rezim", "Den")
    hass.states.async_set("number.smart_heating_a_teplota_den", "21")
    hass.states.async_set("climate.a", "heat", {"current_temperature": 20, "temperature": 21,
                                               "min_temp": 5, "max_temp": 35, "target_temp_step": 0.5})
    await run(c)
    c._last_cmd["climate.a"]["at"] = dt_util.now() - timedelta(minutes=5)
    hass.states.async_set("climate.a", "heat", {"current_temperature": 20, "temperature": 18,
                                               "min_temp": 5, "max_temp": 35, "target_temp_step": 0.5})
    await run(c)
    assert c.data["zones"]["a"]["manual_until"] is not None


def _krb(hass, c, temp):
    hass.states.async_set("sensor.krb", str(temp))
    return c._compute()["zones"]["a"]


async def test_krb_reason_shows_set_threshold_and_resume(hass):
    c = make(hass, zones=("a",), fireplace_temp_entity="sensor.krb", krb_threshold=25, krb_hysterezia=1)
    hass.states.async_set("select.smart_heating_a_rezim", "Den")
    hass.states.async_set("switch.smart_heating_a_reaguj_na_krb", "on")
    z = _krb(hass, c, 26)
    assert z["krb_override"] and z["reason"] == "STOP: teplota pri krbe 26°C >= 25°C"
    z = _krb(hass, c, 24.5)                             # drzi hystereza
    assert z["krb_override"] and z["reason"] == "Krb: 24.5°C (hranica 25°C), kúrenie sa vráti pod 24°C"
    z = _krb(hass, c, 23.9)
    assert not z["krb_override"]


async def test_vypnute_zone_reason_not_overwritten_by_krb(hass):
    c = make(hass, zones=("a",), fireplace_temp_entity="sensor.krb", krb_threshold=25)
    hass.states.async_set("select.smart_heating_a_rezim", "Vypnute")
    hass.states.async_set("switch.smart_heating_a_reaguj_na_krb", "on")
    z = _krb(hass, c, 27)
    assert not z["krb_override"] and z["reason"] == "Režim Vypnuté"
