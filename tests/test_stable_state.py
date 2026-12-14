"""0.21.2: stav zony sa pri kazdom prepocte nesmie na chvilu vratit na odhad.

Prepocet (_compute) zapise entity hned, aplikovanie (_async_apply) az potom doplni
skutocny stav (hvac_action, zdroj, poruchy z meracov a pomaleho nabehu). Ked
_compute tieto udaje zahodil, kazdy prepocet zapisal 'kuri' -> 'nekuri' a poruchy
'zmiznu' -> 'su spat': binary_sensor v_chode blikal (zle 'Kurenie dnes'),
historia sa nafukovala a riadok poruch na karte skakal (stranka poskakovala)."""
from datetime import timedelta
from unittest.mock import AsyncMock, patch

from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.smart_heating.const import DOMAIN
from custom_components.smart_heating.coordinator import SmartHeatingCoordinator

Z = "z1"


def _coord(hass):
    zone = {"name": "Spalna", "zone_type": "floor", "climate_entity": "climate.floor"}
    entry = MockConfigEntry(domain=DOMAIN, version=2, data={}, options={"zones": {Z: zone}, "language": "sk"})
    entry.add_to_hass(hass)
    c = SmartHeatingCoordinator(hass, entry)
    c._lang = "sk"
    return c


async def _apply(c):
    with patch.object(c, "_apply_device", new=AsyncMock()), patch.object(c, "_notify", new=AsyncMock()):
        await c._async_apply()


async def test_recompute_keeps_actual_action_and_source(hass):
    # termostat ma svoju teplotu - rele vypnute, hlasi idle
    hass.states.async_set("climate.floor", "heat", {"hvac_action": "idle", "current_temperature": 21.5, "temperature": 21})
    c = _coord(hass)
    c.data = c._compute()
    await _apply(c)
    assert c.data["zones"][Z]["actual_action"] == "idle"
    source = c.data["zones"][Z]["heat_source"]
    assert source

    fresh = c._compute()          # toto sa zapise do entit pred dalsim aplikovanim
    assert fresh["zones"][Z].get("actual_action") == "idle"
    assert fresh["zones"][Z].get("heat_source") == source


async def test_recompute_keeps_dynamic_problems(hass):
    hass.states.async_set("climate.floor", "heat", {"current_temperature": 18, "temperature": 22})
    hass.states.async_set("select.smart_heating_z1_rezim", "Den")
    hass.states.async_set("number.smart_heating_z1_teplota_den", "22")
    c = _coord(hass)
    c._startup_time = dt_util.now() - timedelta(hours=1)
    c.data = c._compute()
    c._rt(Z)["slow_since"] = dt_util.now() - timedelta(hours=5)
    await _apply(c)
    problems = c.data["zones"][Z]["problems"]
    assert any("dohriať" in p for p in problems), problems

    fresh = c._compute()
    assert fresh["zones"][Z]["problems"] == problems


async def _calls(hass, c, entity, mode, target):
    calls = []
    for svc in ("set_temperature", "set_hvac_mode"):
        calls.append(async_mock_service(hass, "climate", svc))
    await c._apply_device(entity, mode, target)
    await hass.async_block_till_done()
    return [("climate", x.service, dict(x.data)) for lst in calls for x in lst]


async def test_apply_skips_unavailable_device(hass):
    c = _coord(hass)
    hass.states.async_set("climate.floor", "unavailable", {})
    assert await _calls(hass, c, "climate.floor", "heat", 21) == []


async def test_apply_rounds_target_to_device_step(hass):
    """Daikin ma krok 1 °C: 21,5 ulozi ako 22 - dalsi prepocet uz nic neposiela."""
    c = _coord(hass)
    hass.states.async_set("climate.ac", "heat", {"temperature": 22, "target_temp_step": 1})
    assert await _calls(hass, c, "climate.ac", "heat", 21.5) == []
    hass.states.async_set("climate.ac", "heat", {"temperature": 20, "target_temp_step": 1})
    calls = await _calls(hass, c, "climate.ac", "heat", 21.5)
    assert calls == [("climate", "set_temperature", {"entity_id": "climate.ac", "temperature": 22.0})]


async def test_apply_float_target_equal(hass):
    c = _coord(hass)
    hass.states.async_set("climate.floor", "heat", {"temperature": 21.0, "target_temp_step": 0.5})
    assert await _calls(hass, c, "climate.floor", "heat", 21) == []


def test_volatile_and_config_attributes_not_recorded():
    from custom_components.smart_heating.sensor import PvCascadeSensor, ZoneReasonSensor
    assert {"prebytok_w", "pridanie_za_min"} <= PvCascadeSensor._unrecorded_attributes
    assert {"power_entities", "sources", "presence_entities"} <= ZoneReasonSensor._unrecorded_attributes
    assert "problemy" not in ZoneReasonSensor._unrecorded_attributes


def test_jumpy_temperatures_not_recorded():
    """Teplota podlahy skace medzi dvoma hodnotami (aj 100x za hodinu); kazda zmena
    atributu zapisala cely riadok termostatu a stavu do recorderu."""
    from custom_components.smart_heating.climate import SmartHeatingZoneClimate
    from custom_components.smart_heating.sensor import ZoneReasonSensor
    assert {"teplota_podlahy", "vonkajsia_teplota", "pocitova_teplota", "dovod"} \
        <= SmartHeatingZoneClimate._unrecorded_attributes
    assert {"floor_temperature", "outdoor_temperature", "felt_temperature", "humidity", "dew_point"} \
        <= ZoneReasonSensor._unrecorded_attributes
    # karta "Kurenie dnes" bez binarnych senzorov cita z historie termostatu hvac_action
    assert "hvac_action" not in SmartHeatingZoneClimate._unrecorded_attributes


def test_shown_floor_temperature_changes_at_most_every_5_min(hass):
    """Termostat hlasi podlahu 27,5 <-> 28 kazdych par sekund; atribut (a tym riadok
    v recorderi) sa smie zmenit najviac raz za 5 min, pri skoku o 1 °C hned."""
    c = _coord(hass)
    t = dt_util.utcnow()
    seen = []
    with patch.object(dt_util, "utcnow") as now:
        for i in range(120):                       # 1 hodina, hlasenie kazdych 30 s
            now.return_value = t + timedelta(seconds=30 * i)
            seen.append(c._shown_floor("z1", 27.5 if i % 2 else 28.0))
        changes = sum(1 for a, b in zip(seen, seen[1:]) if a != b)
        assert changes <= 12, changes
        now.return_value = t + timedelta(seconds=30 * 120 + 5)
        assert c._shown_floor("z1", 30.5) == 30.5          # skok >= 1 °C hned
        assert c._shown_floor("z1", None) is None          # vypadok senzora hned
        assert c._shown_floor("z1", 29.0) == 29.0          # navrat senzora hned


def test_shown_room_temperature_flaps_held_trend_passes(hass):
    """Izbova teplota z termostatu skace 22,5 <-> 23; v atribute sa smie zmenit najviac
    raz za 5 min. Skutocny pohyb jednym smerom (23 -> 23,5 -> 24) sa ukaze hned."""
    c = _coord(hass)
    t = dt_util.utcnow()
    with patch.object(dt_util, "utcnow") as now:
        seen = []
        for i in range(120):                       # 1 hodina, hlasenie kazdych 30 s
            now.return_value = t + timedelta(seconds=30 * i)
            seen.append(c._shown("z1", "current_temperature", 23.0 if i % 2 else 22.5, 1.0, trend=True))
        changes = sum(1 for a, b in zip(seen, seen[1:]) if a != b)
        assert changes <= 13, changes
        last = seen[-1]
        nxt = 23.5 if last == 23.0 else 23.0
        now.return_value = t + timedelta(seconds=3601)
        assert c._shown("z1", "current_temperature", nxt, 1.0, trend=True) == nxt   # dalej -> hned
        now.return_value = t + timedelta(seconds=3602)
        assert c._shown("z1", "current_temperature", nxt + 0.5, 1.0, trend=True) == nxt + 0.5
        assert c._shown("z1", "current_temperature", nxt, 1.0, trend=True) == nxt + 0.5  # spat -> drzi


def test_entities_show_steady_values(hass):
    """Atributy entit berú ustalene hodnoty, rozhodovanie presne (zdata ostava bez zmeny)."""
    from custom_components.smart_heating.coordinator import shown
    z = {"current_temperature": 23.0, "humidity": 51.0,
         "shown": {"current_temperature": 22.5, "humidity": 50.0}}
    assert shown(z, "current_temperature") == 22.5
    assert shown(z, "humidity") == 50.0
    assert shown(z, "dew_point") is None
    assert shown({"floor_temperature": 27.0}, "floor_temperature") == 27.0


def test_heat_hours_accumulate_per_zone_and_house(hass):
    """Hodiny kurenia: zona len ked realne kuri (nie pri chladeni / necinnosti),
    dom = aspon jedna zona; dlhy vypadok sa nedopocitava."""
    c = _coord(hass)
    c.data = {"zones": {"a": {"actual_action": "heating"}, "b": {"actual_action": "idle"},
                        "c": {"device_mode": "heat"}, "d": {"actual_action": "cooling"}}}
    t = dt_util.utcnow()
    with patch.object(dt_util, "utcnow") as now:
        for i in range(121):                       # 1 h po 30 s
            now.return_value = t + timedelta(seconds=30 * i)
            c._accumulate_heat_hours()
        assert abs(c.heat_hours("a") - 1.0) < 1e-6
        assert c.heat_hours("c") == 0          # len odhad z rezimu (po starte) - nerata sa
        assert c.heat_hours("b") == 0 and c.heat_hours("d") == 0
        assert abs(c.heat_hours("_dom") - 1.0) < 1e-6      # dve zony naraz = stale 1 h domu
        now.return_value = t + timedelta(hours=3)          # vypadok 2 h
        c._accumulate_heat_hours()
        assert abs(c.heat_hours("a") - 1.0) < 1e-6
    c.restore_heat_hours("a", "5.5")
    assert c.heat_hours("a") == 5.5
