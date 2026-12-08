"""Usporne funkcie: dobeh (chladnutie), optimalne vypnutie, HDO, pocasie, nepritomnost,
prichod, mierny utlm v mraze. 0.29.0b5: kompenzacia prekmitu a pocitova teplota zrusene."""
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, patch
from zoneinfo import ZoneInfo

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.smart_heating import eco
from custom_components.smart_heating.config_flow import _hub_schema_dict
from custom_components.smart_heating.const import DOMAIN, ECO_NUMBERS, ECO_SWITCHES
from custom_components.smart_heating.coordinator import SmartHeatingCoordinator

Z = "z1"
TZ = ZoneInfo("Europe/Bratislava")


# ================================================================== ciste funkcie

def _run(temps, setpoint=21.0, step_min=10):
    t0 = datetime(2026, 12, 7, 12, 0, tzinfo=TZ)
    run = eco.coast_start(t0, temps[0], setpoint, 2.0)
    for i, v in enumerate(temps[1:], 1):
        eco.coast_update(run, t0 + timedelta(minutes=i * step_min), v)
    return run


def test_coast_cool_rate_without_overshoot():
    # 21.0 -> vrchol 21.6 po 30 min, potom za 1 h na 21.0
    rec = eco.coast_finish(_run([21.0, 21.3, 21.5, 21.6, 21.5, 21.4, 21.3, 21.2, 21.1, 21.0]))
    assert "overshoot" not in rec
    assert rec["cool_rate"] == pytest.approx(0.6, abs=0.01)


def test_coast_too_short_or_stopped_far_below_setpoint():
    assert eco.coast_finish(_run([21.0, 21.1])) is None
    rec = eco.coast_finish(_run([19.5, 19.4, 19.2, 19.0, 18.8], setpoint=21.0, step_min=15))
    assert "overshoot" not in rec and rec["cool_rate"] > 0      # tarifa / rucne - len chladnutie


def test_strip_overshoot_from_stored_coasts():
    # realne zaznamy z Tomasovho HA (Kupelna): "prekmit" 5,5 °C po odchode z domu (ciel -> Min)
    coast = {"a": [{"start": "s1", "outdoor": 0.1, "overshoot": 5.5, "cool_rate": 1.949},
                   {"start": "s2", "outdoor": -1.3, "overshoot": 0.5}],
             "b": [{"start": "s3", "outdoor": 1, "overshoot": 1.0}]}
    out = eco.strip_overshoot(coast)
    assert out == {"a": [{"start": "s1", "outdoor": 0.1, "cool_rate": 1.949}], "b": []}
    assert not hasattr(eco, "overshoot_offset")


def test_cooling_rate_prefers_similar_outdoor():
    rows = [{"cool_rate": 0.2, "outdoor": 8}] * 3 + [{"cool_rate": 0.6, "outdoor": -6}] * 3
    assert eco.cooling_rate(rows, -5) == 0.6
    assert eco.cooling_rate(rows, 7) == 0.2
    assert eco.cooling_rate(rows[:2], 7) is None


def test_optimal_stop_lead():
    assert eco.optimal_stop_lead(0.5, 0.5, 120, 30) == 60
    assert eco.optimal_stop_lead(0.1, 0.5, 90, 30) == 90         # strop
    assert eco.optimal_stop_lead(None, 0.5, 90, 45) == 45        # bez dat


def test_hdo_learns_repeated_start_and_next():
    days = [datetime(2026, 12, d, 7, 58, tzinfo=TZ) for d in (3, 4)] + [datetime(2026, 12, 5, 8, 2, tzinfo=TZ)]
    once = [datetime(2026, 12, 5, 13, 0, tzinfo=TZ)]             # jeden den - nepocita sa
    tr = [d.isoformat() for d in days + once]
    assert eco.hdo_starts(tr, TZ) == [480]
    now = datetime(2026, 12, 6, 7, 0, tzinfo=TZ)
    assert eco.hdo_next_start(tr, now) == datetime(2026, 12, 6, 8, 0, tzinfo=TZ)
    assert eco.hdo_next_start(tr, now.replace(hour=9)) == datetime(2026, 12, 7, 8, 0, tzinfo=TZ)


def test_hdo_prune_old():
    now = datetime(2026, 12, 30, tzinfo=TZ)
    assert eco.hdo_prune([datetime(2026, 12, 1, tzinfo=TZ).isoformat(), now.isoformat()], now) == [now.isoformat()]


def test_forecast_summary_and_sunny_day():
    now = datetime(2026, 12, 7, 7, 0, tzinfo=TZ)
    fc = [{"datetime": (now + timedelta(hours=h)).isoformat(), "condition": "sunny", "cloud_coverage": 10,
           "temperature": 2 - h} for h in range(0, 14)]
    s = eco.forecast_summary(fc, now)
    assert s["sun_hours"] == 7 and s["clouds"] == 10 and s["min_temp"] == -10
    assert eco.sunny_day(s, 40)
    cloudy = [dict(x, condition="cloudy", cloud_coverage=90) for x in fc]
    assert not eco.sunny_day(eco.forecast_summary(cloudy, now), 40)
    assert not eco.sunny_day(None, 40)


def test_haversine():
    assert eco.haversine_km(48.15, 17.11, 48.15, 17.11) == 0
    assert 40 < eco.haversine_km(48.15, 17.11, 48.38, 17.59) < 48     # BA - Trnava ~44 km vzdusnou
    assert eco.haversine_km(48.0, 17.0, 48.1, 17.0) == pytest.approx(11.1, abs=0.1)


# ================================================================== coordinator

def make(hass, presence=None, mode="Auto", **opts):
    zone = {"name": "Spalna", "zone_type": "floor", "climate_entity": "climate.floor"}
    if presence:
        zone["presence_entities"] = presence
    entry = MockConfigEntry(domain=DOMAIN, version=2, data={}, options={"zones": {Z: zone}, "language": "sk", **opts})
    entry.add_to_hass(hass)
    c = SmartHeatingCoordinator(hass, entry)
    c._startup_time = dt_util.now() - timedelta(hours=1)
    for key, val in (("teplota_den", "22"), ("teplota_noc", "19"), ("teplota_min", "17"), ("teplota_mraz", "8")):
        hass.states.async_set(f"number.smart_heating_z1_{key}", val)
    hass.states.async_set("select.smart_heating_z1_rezim", mode)
    hass.states.async_set("climate.floor", "heat", {"temperature": 20, "current_temperature": 20.5, "hvac_action": "idle",
                                                    "min_temp": 5, "max_temp": 35, "target_temp_step": 0.5})
    return c


def set_day(hass, day_from, night_from):
    for sfx in ("tyzden", "vikend"):
        hass.states.async_set(f"time.smart_heating_z1_den_od_{sfx}", day_from)
        hass.states.async_set(f"time.smart_heating_z1_noc_od_{sfx}", night_from)


def no_preheat(hass):
    hass.states.async_set("switch.smart_heating_z1_predkurenie_povolene", "off")


def compute(c):
    c.data = c._compute()
    return c.data["zones"][Z]


@pytest.fixture
async def bratislava(hass):
    await hass.config.async_set_time_zone("Europe/Bratislava")


def at(freezer, hh, mm=0, day=7):
    freezer.move_to(datetime(2026, 12, day, hh, mm, tzinfo=TZ))     # 7.12.2026 = pondelok


async def test_settings_in_global_schema():
    keys = {str(k) for k in _hub_schema_dict({})}
    assert set(ECO_SWITCHES) <= keys and set(ECO_NUMBERS) <= keys and "eco_weather_entity" in keys


async def test_defaults_change_nothing(hass, bratislava, freezer):
    at(freezer, 19, 50)
    c = make(hass, presence=["person.tomas"])
    hass.states.async_set("person.tomas", "home")
    set_day(hass, "06:00:00", "20:00:00")
    z = compute(c)
    assert z["target_temperature"] == 22 and "setpoint_offset" not in z


async def test_optimal_stop_switches_to_night_early(hass, bratislava, freezer):
    at(freezer, 19, 20)
    c = make(hass, presence=["person.tomas"], eco_dobeh=True, eco_dobeh_max=60)
    hass.states.async_set("person.tomas", "home")
    set_day(hass, "06:00:00", "20:00:00")
    z = compute(c)                                   # bez dat: polovica maxima = 30 min, do noci 40 -> este nie
    assert z["target_temperature"] == 22 and z["eco"]["dobeh_min"] == 30
    c._eco_data["coast"][Z] = [{"cool_rate": 0.5, "outdoor": None}] * 3   # 0,5 °C za 60 min
    z = compute(c)
    assert z["target_temperature"] == 19 and z["eco"]["dobeh"]
    assert "dobehne" in z["reason"]
    hass.states.async_set("switch.smart_heating_z1_usporne_funkcie", "off")
    assert compute(c)["target_temperature"] == 22


async def test_old_overshoot_option_no_longer_lowers_device_setpoint(hass, bratislava, freezer):
    """0.29.0b5: stara volba eco_prekmit a naucene prekmity termostat neznizuju -
    termostat dostane presne ciel zony (predtym 22 - 1 = 21 a v izbe bola zima)."""
    at(freezer, 10)
    c = make(hass, presence=["person.tomas"], eco_prekmit=True, eco_prekmit_max=1.0)
    hass.states.async_set("person.tomas", "home")
    set_day(hass, "06:00:00", "20:00:00")
    c._eco_data["coast"][Z] = [{"overshoot": 5.5}, {"overshoot": 6.0}, {"overshoot": 4.0}]
    temps = async_mock_service(hass, "climate", "set_temperature")
    async_mock_service(hass, "climate", "set_hvac_mode")
    z = compute(c)
    assert z["target_temperature"] == 22
    assert "prekmit" not in z["eco"] and "prekmit_korekcia" not in z["eco"]
    with patch.object(c, "_notify", new=AsyncMock()):
        await c._async_apply()
    await hass.async_block_till_done()
    assert temps[-1].data["temperature"] == 22


async def test_coast_tracking_records_cool_rate_only(hass, bratislava, freezer):
    at(freezer, 10)
    c = make(hass, presence=["person.tomas"])
    hass.states.async_set("person.tomas", "home")
    set_day(hass, "06:00:00", "20:00:00")
    zd = {"season": "Kurenie", "heating_allowed": True, "target_temperature": 22.0, "outdoor_temperature": 1}

    def step(action, temp, minutes):
        freezer.tick(timedelta(minutes=minutes))
        c._coast_track(Z, dict(zd, actual_action=action, current_temperature=temp))

    step("heating", 21.8, 0)
    step("idle", 22.0, 10)                 # zaciatok dobehu
    for t in (22.3, 22.5, 22.4, 22.3, 22.2, 22.1):
        step("idle", t, 10)
    step("heating", 21.7, 30)
    rec = c._eco_data["coast"][Z][0]
    assert "overshoot" not in rec and rec["cool_rate"] > 0


async def test_hdo_preheat_raises_target_before_high_tariff(hass, bratislava, freezer):
    at(freezer, 7, 20)
    c = make(hass, presence=["person.tomas"], tariff_entity="input_boolean.nt", eco_hdo=True)
    hass.states.async_set("person.tomas", "home")
    hass.states.async_set("input_boolean.nt", "on")
    set_day(hass, "06:00:00", "20:00:00")
    c._eco_data["hdo"] = [datetime(2026, 12, d, 8, 0, tzinfo=TZ).isoformat() for d in (5, 6)]
    z = compute(c)
    assert z["target_temperature"] == 23 and z["eco"]["hdo"] == 1.0
    assert "VT 08:00" in z["reason"]


async def test_hdo_transitions_are_learned(hass, bratislava, freezer):
    at(freezer, 8)
    c = make(hass, tariff_entity="input_boolean.nt")
    hass.states.async_set("input_boolean.nt", "on")
    compute(c)
    hass.states.async_set("input_boolean.nt", "off")
    compute(c)
    assert len(c._eco_data["hdo"]) == 1


async def test_sunny_morning_lowers_target(hass, bratislava, freezer):
    at(freezer, 8)
    c = make(hass, presence=["person.tomas"], eco_slnko=True)
    hass.states.async_set("person.tomas", "home")
    set_day(hass, "06:00:00", "20:00:00")
    c._forecast_summary = {"sun_hours": 6, "sunny_share": 1.0, "clouds": 10, "min_temp": 0}
    z = compute(c)
    assert z["target_temperature"] == 21 and z["eco"]["slnko"] == -1.0
    at(freezer, 12)
    assert compute(c)["target_temperature"] == 22                       # po eco_slnko_do (11 h)


async def test_forecast_fetch(hass, bratislava, freezer):
    at(freezer, 7)
    c = make(hass, eco_weather_entity="weather.home", eco_slnko=True)
    now = dt_util.now()
    fc = [{"datetime": (now + timedelta(hours=h)).isoformat(), "condition": "sunny", "cloud_coverage": 5,
           "temperature": -h} for h in range(12)]

    async def handler(call):
        return {"weather.home": {"forecast": fc}}

    hass.services.async_register("weather", "get_forecasts", handler, supports_response="only")
    await c._refresh_forecast()
    assert c._forecast_summary["min_temp"] == -11 and eco.sunny_day(c._forecast_summary, 40)


async def test_frost_forecast_feeds_dynamic_preheat(hass, bratislava, freezer):
    at(freezer, 7)
    c = make(hass, outdoor_sensor="sensor.out")
    hass.states.async_set("sensor.out", "3")
    c._forecast_summary = {"sun_hours": 0, "min_temp": -8}
    with patch.object(c, "_dynamic_preheat", wraps=c._dynamic_preheat) as dyn:
        z = compute(c)
    assert dyn.call_args.args[3] == -8 and z["eco"]["mraz_predpoved"] == -8


async def test_nobody_home_drops_preheat(hass, bratislava, freezer):
    at(freezer, 16)                                    # pondelok, predkurenie 15-18
    c = make(hass, presence=["person.tomas"], eco_nepritomnost=True, eco_nepritomnost_minuty=60)
    hass.states.async_set("person.tomas", "not_home")
    set_day(hass, "06:00:00", "22:00:00")
    assert compute(c)["target_temperature"] == 22      # este nie 60 min
    freezer.tick(timedelta(minutes=61))
    z = compute(c)
    assert z["target_temperature"] == 17 and z["eco"]["nepritomnost"]
    assert "nikto doma" in z["reason"].lower()


async def test_coming_home_starts_comfort(hass, bratislava, freezer):
    at(freezer, 13)
    await hass.config.async_update(latitude=48.0, longitude=17.0)
    c = make(hass, presence=["person.tomas"], eco_prichod=True, eco_prichod_km=10)
    no_preheat(hass)
    set_day(hass, "06:00:00", "22:00:00")
    hass.states.async_set("person.tomas", "not_home", {"latitude": 48.08, "longitude": 17.0})   # ~8,9 km
    assert compute(c)["target_temperature"] == 17
    hass.states.async_set("person.tomas", "not_home", {"latitude": 48.05, "longitude": 17.0})   # ~5,6 km, blizi sa
    z = compute(c)
    assert z["target_temperature"] == 22 and z["eco"]["prichod"]
    freezer.tick(timedelta(minutes=31))
    assert compute(c)["target_temperature"] == 17      # uz sa nepriblizuje


async def test_mild_setback_in_frost(hass, bratislava, freezer):
    at(freezer, 13)
    c = make(hass, presence=["person.tomas"], outdoor_sensor="sensor.out", eco_mraz_mierny=True, eco_mraz_plus=1.5)
    hass.states.async_set("person.tomas", "not_home")
    hass.states.async_set("sensor.out", "-10")
    no_preheat(hass)
    set_day(hass, "06:00:00", "22:00:00")
    z = compute(c)
    assert z["target_temperature"] == 18.5 and "mierny" in z["reason"]


async def test_felt_temperature_no_longer_lowers_target(hass, bratislava, freezer):
    """0.29.0b5: pocitova teplota je len informacia, ciel neznizuje (ani so starou volbou)."""
    at(freezer, 13)
    zone_extra = {"humidity_entity": "sensor.rh"}
    c = make(hass, presence=["person.tomas"], eco_pocitova=True, eco_pocitova_max=0.5)
    c.entry.options["zones"][Z].update(zone_extra)
    hass.states.async_set("person.tomas", "home")
    hass.states.async_set("sensor.rh", "65")
    set_day(hass, "06:00:00", "22:00:00")
    z = compute(c)
    assert z["felt_temperature"] > z["current_temperature"]
    assert z["target_temperature"] == 22 and "pocitova" not in z["eco"]


async def test_coming_home_button(hass, bratislava, freezer):
    """0.29.0b5: tlacidlo "Zacat kurit" - zona sa sprava ako pri prichode domov
    (komfort), kym niekto nepride alebo neuplynie cas. Netreba zapnute usporne funkcie."""
    at(freezer, 13)
    c = make(hass, presence=["person.tomas"])
    hass.states.async_set("person.tomas", "not_home")
    no_preheat(hass)
    set_day(hass, "06:00:00", "22:00:00")
    c.async_recompute_and_apply = AsyncMock()
    assert compute(c)["target_temperature"] == 17          # nikto doma -> Min
    await c.async_coming_home(60)
    z = compute(c)
    assert z["target_temperature"] == 22 and "tlačidlo" in z["reason"]
    freezer.tick(timedelta(minutes=61))
    assert compute(c)["target_temperature"] == 17          # cas vyprsal
    await c.async_coming_home()
    hass.states.async_set("person.tomas", "home")
    compute(c)
    assert c._coming_home_until is None                     # niekto prisiel - tlacidlo konci
    hass.states.async_set("person.tomas", "not_home")
    assert compute(c)["target_temperature"] == 17
