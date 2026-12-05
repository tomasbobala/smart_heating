"""Kurit teraz (boost / predohrev): sluzba, ciel, trvanie, do dalsieho bloku rozvrhu."""
from datetime import datetime, time as dt_time, timedelta
from unittest.mock import AsyncMock, patch
from zoneinfo import ZoneInfo

from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.smart_heating import _async_register_services
from custom_components.smart_heating.const import DOMAIN
from custom_components.smart_heating.coordinator import SmartHeatingCoordinator
from custom_components.smart_heating.schedule import next_schedule_change

Z = "z1"
TZ = ZoneInfo("Europe/Bratislava")


def make(hass, mode="Auto", **opts):
    zone = {"name": "Spalna", "zone_type": "floor", "climate_entity": "climate.floor"}
    entry = MockConfigEntry(domain=DOMAIN, version=2, data={}, options={"zones": {Z: zone}, "language": "sk", **opts})
    entry.add_to_hass(hass)
    c = SmartHeatingCoordinator(hass, entry)
    c._startup_time = dt_util.now() - timedelta(hours=1)
    hass.states.async_set("select.smart_heating_z1_rezim", mode)
    hass.states.async_set("number.smart_heating_z1_teplota_den", "21")
    hass.states.async_set("number.smart_heating_z1_teplota_noc", "19")
    hass.states.async_set("number.smart_heating_z1_teplota_min", "17")
    hass.states.async_set("number.smart_heating_z1_boost_hodiny", "2")
    hass.states.async_set("climate.floor", "heat", {"temperature": 17, "current_temperature": 18, "hvac_action": "idle",
                                                    "min_temp": 5, "max_temp": 35, "target_temp_step": 0.5})
    return c


async def boost(c, **kw):
    with patch.object(c, "async_recompute_and_apply", new=AsyncMock()), patch.object(c, "_notify", new=AsyncMock()):
        await c.async_activate_boost(Z, **kw)
    c.data = c._compute()
    return c.data["zones"][Z]


# ------------------------------------------------------------------ rozvrh (cista funkcia)

def _times(weekday):
    if weekday >= 5:
        return [dt_time(7, 0), dt_time(22, 0)]
    return [dt_time(6, 0), dt_time(21, 0), dt_time(15, 0), dt_time(17, 30)]


def test_next_change_same_day():
    now = datetime(2026, 12, 7, 14, 0, tzinfo=TZ)        # pondelok
    assert next_schedule_change(now, _times) == datetime(2026, 12, 7, 15, 0, tzinfo=TZ)


def test_next_change_skips_boundary_closer_than_5_min():
    now = datetime(2026, 12, 7, 14, 57, tzinfo=TZ)
    assert next_schedule_change(now, _times) == datetime(2026, 12, 7, 17, 30, tzinfo=TZ)


def test_next_change_over_midnight_into_weekend():
    now = datetime(2026, 12, 11, 22, 0, tzinfo=TZ)       # piatok vecer -> sobota 7:00
    assert next_schedule_change(now, _times) == datetime(2026, 12, 12, 7, 0, tzinfo=TZ)


def test_next_change_none_without_times():
    assert next_schedule_change(datetime(2026, 12, 7, 14, 0, tzinfo=TZ), lambda wd: []) is None


# ------------------------------------------------------------------ coordinator

async def test_boost_default_is_day_temperature_and_duration(hass):
    c = make(hass)
    now = dt_util.now()
    for sfx in ("tyzden", "vikend"):                     # teraz je noc (aj pocas behu testu)
        hass.states.async_set(f"time.smart_heating_z1_noc_od_{sfx}", (now - timedelta(hours=1)).strftime("%H:%M:00"))
        hass.states.async_set(f"time.smart_heating_z1_den_od_{sfx}", (now + timedelta(hours=3)).strftime("%H:%M:00"))
    z = await boost(c)
    assert z["boost_active"] and z["heating_allowed"]
    assert z["target_temperature"] == 21                 # denna, aj ked je inak Min / noc
    left = (dt_util.parse_datetime(z["boost_until"]) - dt_util.now()).total_seconds() / 60
    assert 119 < left <= 120
    assert z["boost_target"] == 21


async def test_boost_custom_temperature_and_minutes(hass):
    c = make(hass)
    z = await boost(c, temperature=23.5, minutes=45)
    assert z["target_temperature"] == 23.5
    left = (dt_util.parse_datetime(z["boost_until"]) - dt_util.now()).total_seconds() / 60
    assert 44 < left <= 45
    assert "23.5" in z["reason"]


async def test_boost_add_extends_running(hass):
    c = make(hass)
    await boost(c, minutes=30)
    z = await boost(c, minutes=60, add=True, temperature=22)
    left = (dt_util.parse_datetime(z["boost_until"]) - dt_util.now()).total_seconds() / 60
    assert 89 < left <= 90 and z["target_temperature"] == 22


async def test_boost_until_next_block(hass):
    c = make(hass)
    nb = dt_util.now() + timedelta(minutes=77)
    with patch.object(c, "next_schedule_block", return_value=nb):
        z = await boost(c, until_next_block=True)
    assert dt_util.parse_datetime(z["boost_until"]) == nb


async def test_next_block_attribute_from_time_entities(hass):
    c = make(hass)
    now = dt_util.now()
    soon = (now + timedelta(minutes=40)).replace(second=0, microsecond=0)
    key = "den_od_vikend" if now.weekday() >= 5 else "den_od_tyzden"
    hass.states.async_set(f"time.smart_heating_z1_{key}", soon.strftime("%H:%M:%S"))
    if soon.date() == now.date():
        assert c.next_schedule_block(Z) == soon


async def test_boost_respects_tariff_unless_override(hass):
    c = make(hass, tariff_entity="input_boolean.tarifa")
    hass.states.async_set("input_boolean.tarifa", "off")
    z = await boost(c)
    assert z["boost_active"] and not z["heating_allowed"] and z["tariff_blocked"]
    z = await boost(c, override_tariff=True)
    assert z["heating_allowed"] and not z["tariff_blocked"]


async def test_boost_ends_switch_off_and_cancel_returns_to_schedule(hass):
    c = make(hass)
    with patch.object(c, "async_recompute_and_apply", new=AsyncMock()):
        await c.async_zone_off(Z, 60)
    z = await boost(c)
    assert z["off_until"] is None and z["heating_allowed"]
    with patch.object(c, "async_recompute_and_apply", new=AsyncMock()):
        await c.async_cancel_boost(Z)
    c.data = c._compute()
    z = c.data["zones"][Z]
    assert not z["boost_active"] and z["boost_until"] is None
    assert z["target_temperature"] == 17                  # Auto, nikto doma -> Min


async def test_boost_in_off_mode_controls_device_then_sends_off_once(hass):
    c = make(hass, mode="Vypnute")
    c.data = c._compute()
    c.data = c._compute()                                 # Vypnute uz dlhsie -> zariadenie pustene
    assert c.data["zones"][Z]["release_control"]
    z = await boost(c)
    assert not z["release_control"] and z["device_mode"] == "heat"
    c._rt(Z)["boost_until"] = dt_util.now() - timedelta(seconds=1)
    c.data = c._compute()
    z = c.data["zones"][Z]
    assert not z["boost_active"] and not z["release_control"] and z["device_mode"] == "off"   # raz off
    c.data = c._compute()
    assert c.data["zones"][Z]["release_control"]          # potom znova pustene


async def test_expired_boost_recomputes_in_fast_tick(hass):
    c = make(hass)
    await boost(c)
    c._rt(Z)["boost_until"] = dt_util.now() - timedelta(seconds=1)
    with patch.object(c, "async_recompute_and_apply", new=AsyncMock()) as rec, \
         patch.object(c, "_pv_engine_tick", new=AsyncMock()):
        await c._fast_tick()
    assert rec.await_count >= 1


async def test_boost_service_accepts_zone_id_or_climate_entity(hass):
    c = make(hass)
    hass.data.setdefault(DOMAIN, {})["entry"] = c
    _async_register_services(hass)
    with patch.object(c, "async_activate_boost", new=AsyncMock()) as act, \
         patch.object(c, "async_cancel_boost", new=AsyncMock()) as cancel:
        await hass.services.async_call(DOMAIN, "boost", {"zone_id": Z, "temperature": 22, "minutes": 30}, blocking=True)
        await hass.services.async_call(DOMAIN, "boost", {"zone_id": "climate.smart_heating_z1", "until_next_block": True}, blocking=True)
        await hass.services.async_call(DOMAIN, "boost_cancel", {"zone_id": Z}, blocking=True)
    assert act.await_args_list[0].kwargs["temperature"] == 22 and act.await_args_list[0].kwargs["minutes"] == 30
    assert act.await_args_list[1].args == (Z,) and act.await_args_list[1].kwargs["until_next_block"] is True
    assert cancel.await_count == 1


async def test_boost_notification_mentions_target_and_time(hass):
    c = make(hass)
    with patch.object(c, "async_recompute_and_apply", new=AsyncMock()), \
         patch.object(c, "_notify", new=AsyncMock()) as notify:
        await c.async_activate_boost(Z, temperature=22.5, minutes=60)
        await hass.async_block_till_done()
    msg = notify.await_args.args[0]
    assert "22.5" in msg and "Spalna" in msg


async def test_boost_applies_to_thermostat(hass):
    c = make(hass)
    calls = async_mock_service(hass, "climate", "set_temperature")
    async_mock_service(hass, "climate", "set_hvac_mode")
    await boost(c, temperature=22)
    with patch.object(c, "_notify", new=AsyncMock()):
        await c._async_apply()
    await hass.async_block_till_done()
    assert any(call.data.get("temperature") == 22 for call in calls)
