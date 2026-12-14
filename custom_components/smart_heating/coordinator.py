"""Coordinator - centralna rozhodovacia logika Smart Heating v2 (+ sezona/chladenie)."""
from __future__ import annotations

import asyncio
import logging
from datetime import datetime, time as dt_time, timedelta

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.event import (
    async_call_later,
    async_track_state_change_event,
    async_track_time_change,
    async_track_time_interval,
)
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.util import dt as dt_util

from . import comfort, eco, i18n, weekly
from .schedule import next_schedule_change
from .const import (
    CONF_HUMIDITY_ENTITY,
    CONF_NOTIFY_HUMIDITY,
    CONF_OUTDOOR_HUMIDITY,
    HUMIDITY_ALERT_MINUTES,
    HUMIDITY_HIGH,
    HUMIDITY_LOW,
    AC_NUMBER_DEFS,
    COOLING_NUMBER_DEFS,
    DEFAULT_BOOST_HOURS,
    CONF_AC_ENTITY,
    CONF_BATTERY_SOC_ENTITY,
    CONF_CLIMATE_ENTITY,
    CONF_EXTERNAL_TEMP_ENTITY,
    CONF_FIREPLACE_TEMP_ENTITY,
    CONF_FLOOR_TEMP_ENTITY,
    CONF_KRB_THRESHOLD,
    CONF_LANGUAGE,
    CONF_MANUAL_PRESENCE_ENTITIES,
    CONF_NOTIFY_AC_BACKUP,
    CONF_NOTIFY_BOOST,
    CONF_NOTIFY_COLD_OUTDOOR,
    CONF_NOTIFY_COOLING,
    CONF_NOTIFY_DIAGNOSTICS,
    CONF_NOTIFY_WEEKLY,
    WEEKLY_REPORT_TIME,
    CONF_PV_PAUSE_MINUTES,
    CONF_MANUAL_MINUTES,
    CONF_MANUAL_ON_OFF,
    CONF_MANUAL_ON_TEMP,
    CONF_NOTIFY_MANUAL,
    CONF_ZONE_OFF_MINUTES,
    CONF_KRB_HYSTEREZIA,
    DEFAULT_KRB_HYSTEREZIA,
    AC_RATE_WINDOW_MIN,
    AC_RATE_MIN_SPAN_MIN,
    PAUSE_MANUAL_NUMBERS,
    CONF_NOTIFY_EMERGENCY,
    CONF_NOTIFY_ENTITY,
    CONF_NOTIFY_FLOOR,
    CONF_NOTIFY_HOLIDAY,
    CONF_NOTIFY_KRB,
    CONF_NOTIFY_PREHEAT,
    CONF_NOTIFY_TARIFF,
    CONF_NUDZOVA_TEPLOTA,
    CONF_OUTDOOR_SENSOR,
    CONF_HOLIDAY_ACTIVE,
    CONF_PRESENCE_ENTITIES,
    CONF_PV_SURPLUS_ENTITY,
    CONF_PV_AUTO,
    CONF_PV_POWER_ENTITY,
    CONF_GRID_POWER_ENTITY,
    CONF_BATTERY_POWER_ENTITY,
    CONF_GRID_EXPORT_NEGATIVE,
    CONF_BATTERY_CHARGE_POSITIVE,
    HUB_EXTRA_NUMBERS,
    PV_ENGINE_NUMBERS,
    SOURCE_METERS,
    METER_ON_W,
    METER_STUCK_W,
    CONF_POWER_ENTITIES,
    CONF_RADIATOR_ENTITY,
    CONF_TARIFF_ENTITY,
    CONF_ECO_WEATHER,
    ECO_ARRIVAL_HOLD_MIN,
    ECO_ARRIVAL_MIN_DELTA_KM,
    ECO_FORECAST_INTERVAL_MIN,
    AC_MIN_SWITCH_MIN,
    COMING_HOME_DEFAULT_MIN,
    KRB_PV_RISE,
    ECO_NUMBERS,
    ECO_STORE_VERSION,
    ECO_SWITCHES,
    CONF_USE_FIREPLACE_GUARD,
    CONF_USE_FIXED_AC_SETPOINT,
    CONF_USE_FLOOR_MIN,
    CONF_ZONE_NAME,
    CONF_ZONE_TYPE,
    DEFAULT_EMERGENCY_TEMP,
    DEFAULT_FIREPLACE_THRESHOLD,
    DOMAIN,
    MODE_AUTO,
    MODE_DEN,
    MODE_MIN,
    MODE_MRAZ,
    MODE_NOC,
    MODE_VYPNUTE,
    NUMBER_DEFS,
    RADIATOR_NUMBER_DEFS,
    OPT_ZONES,
    SEASON_AUTO,
    SEASON_CHLADENIE,
    SEASON_KURENIE,
    AC_SWITCH_DEFS,
    SWITCH_DEFS,
    TIME_DEFS,
    ZONE_TYPE_FLOOR_AC,
    ZONE_TYPE_RADIATOR_FLOOR,
)

_LOGGER = logging.getLogger(__name__)

RECOMPUTE_INTERVAL = timedelta(minutes=5)
NOTIFY_STARTUP_GRACE = timedelta(minutes=3)
NOTIFY_TIMEOUT = 15  # s - nedostupny ciel nesmie blokovat notifikacie dlhsie

# Diagnostika
DIAG_UNAVAILABLE_AFTER = timedelta(minutes=15)   # entita nedostupna dlhsie -> porucha
DIAG_SLOW_AFTER = timedelta(hours=3)             # kuri a stale je hlboko pod cielom
DIAG_SLOW_GAP = 1.0                              # °C pod cielom, od ktorych sa to sleduje
DIAG_AIR_RANGE = (-20.0, 50.0)                   # mimo = nezmyselna hodnota
DIAG_FLOOR_RANGE = (-10.0, 45.0)
FLOOR_SENSOR_GRACE = timedelta(minutes=10)      # senzor podlahy nedostupny tak dlho -> podlahovka stop
# Teplota podlahy v atributoch (len zobrazenie): termostaty ju hlasia aj 100x za hodinu,
# casto skace medzi dvoma hodnotami, a kazda zmena atributu = novy riadok v recorderi.
FLOOR_SHOWN_INTERVAL = timedelta(minutes=5)     # najcastejsie raz za 5 min ...
FLOOR_SHOWN_JUMP = 1.0                          # ... alebo hned pri zmene aspon o 1 °C

# Logovanie nabehov (zaklad pre buduce adaptivne predkurenie)
WARMUP_MIN_GAP = 0.5        # nabeh sa zacne logovat, ked chyba aspon tolko °C
WARMUP_MIN_MINUTES = 5      # kratsie nabehy su sum
WARMUP_KEEP = 200           # poslednych N nabehov na zonu
WARMUP_READY = 6            # tolko pouzitelnych nabehov treba na dynamicke predkurenie
WARMUP_NEAR_OUTDOOR = 4.0   # nabehy pri podobnej vonkajsej teplote (± °C) maju prednost
WARMUP_NEAR_MIN = 3
WARMUP_BANDS = ((None, 0), (0, 5), (5, 10), (10, 15), (15, None))  # pasma vonkajsej teploty
WARMUP_STORE_VERSION = 1

# Kaskada FVE prebytku
PV_CASCADE_DELAY = timedelta(minutes=10)   # vyssie priority nahriate tak dlho -> pridaj dalsiu
PV_SATISFIED_MARGIN = 0.2                  # °C pod FVE cielom = este "nahriata"
PV_RELEASE_GAP = 0.5                       # °C pod cielom vo vyssej priorite -> nizsie hned odpoj
PV_ENGINE_INTERVAL = timedelta(seconds=30)
MANUAL_GRACE = timedelta(seconds=60)   # po vlastnom prikaze cakame na odozvu zariadenia, kym porovnavame
METER_CHECK_AFTER = timedelta(minutes=10)   # merac v rozpore s ocakavanim tak dlho -> porucha  # vyhodnotenie vykonov (nie pri kazdej zmene senzora)


def mode_entity_id(zone_id: str) -> str:
    return f"select.smart_heating_{zone_id}_rezim"


def season_entity_id(zone_id: str) -> str:
    return f"select.smart_heating_{zone_id}_sezona"


def pv_priority_entity_id(zone_id: str) -> str:
    return f"select.smart_heating_{zone_id}_fve_priorita"


def number_entity_id(zone_id: str, key: str) -> str:
    return f"number.smart_heating_{zone_id}_{key}"


def time_entity_id(zone_id: str, key: str) -> str:
    return f"time.smart_heating_{zone_id}_{key}"


def switch_entity_id(zone_id: str, key: str) -> str:
    return f"switch.smart_heating_{zone_id}_{key}"


def shown(z: dict, key: str):
    """Hodnota pre atributy entit: ustalena verzia z coordinatora (bez poskakovania), inak presna."""
    sh = z.get("shown")
    return sh[key] if sh and key in sh else z.get(key)


def _minutes_since(now_t: dt_time, start_t: dt_time) -> int:
    """Minuty od start_t do now_t v ramci dna (zaporne = este nenastal)."""
    return (now_t.hour * 60 + now_t.minute) - (start_t.hour * 60 + start_t.minute)


def _is_unreachable_error(err: BaseException) -> bool:
    """Chyba spojenia (vypnute zariadenie, timeout) - aj ked ju integracia ciela
    zabali do HomeAssistantError. Prechadza retazec __cause__ / __context__."""
    seen = 0
    while err is not None and seen < 6:
        if isinstance(err, (OSError, TimeoutError)):
            return True
        name = type(err).__name__
        if "Connect" in name or "Timeout" in name:     # aiohttp / httpx chyby spojenia
            return True
        err = err.__cause__ or err.__context__
        seen += 1
    return False


def _time_in_range(now_t: dt_time, start_t: dt_time, end_t: dt_time) -> bool:
    """True ak now_t lezi v intervale <start_t, end_t), s podporou prechodu cez polnoc."""
    if start_t <= end_t:
        return start_t <= now_t < end_t
    return now_t >= start_t or now_t < end_t


class SmartHeatingCoordinator(DataUpdateCoordinator):
    """Sleduje relevantne entity a prepocitava/aplikuje stav kurenia/chladenia."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        # config_entry explicitne - HA inak hlasi "relies on ContextVar" (2025.x+)
        super().__init__(hass, _LOGGER, config_entry=entry, name=DOMAIN, update_interval=None)
        self.entry = entry
        self._unsub_tracking = None
        self._unsub_interval = None
        self._unsub_debounce = None
        self._unsub_pv_engine = None
        self._pv_pause_until = None        # pauza kurenia z FVE (datetime)
        self._last_cmd: dict[str, dict] = {}   # posledny prikaz pre zariadenie: mode, temp, at
        self._meter_cache: dict[str, bool] = {}
        self._pv_energy_kwh = 0.0          # energia kurenia v case FVE kaskady (sensor energia_z_fve)
        self._pv_energy_at = None
        # energia domu podla zdroja (siet / FVE priamo / bateria) - z okamzitych tokov
        # kazdych 30 s; karta z nej v kazdej hodine rozdeli spotrebu kurenia
        self._house_energy_kwh: dict[str, float] = {"siet": 0.0, "fve": 0.0, "bateria": 0.0}
        self._house_energy_at = None
        self._notify_fail_logged: dict[str, datetime] = {}
        # entity, ktore sa menia aj medzi prepoctami (30 s tick): kaskada FVE, energie,
        # pohotovost klimy v senzore stav. Ostatne entity (~200) sa obnovuju len pri
        # prepocte - 30 s tick ich zbytocne prepisoval vsetky.
        self._fast_listeners: list = []
        # runtime stav, ktory neprezije restart HA (zamerne - boost/deficit su kratkodobe)
        self._runtime: dict[str, dict] = {}
        self._global_rt: dict = {"tariff_blocked": False, "holiday_active": False, "krb_zones": set(), "emergency_zones": set()}
        self._startup_time = dt_util.now()
        self._lang = "en"
        self._warmup_store = Store(hass, WARMUP_STORE_VERSION, f"{DOMAIN}.warmup.{entry.entry_id}")
        self._warmup_data: dict[str, list] = {}
        # spotreba klimy v pohotovosti (prikon pod prahom "bezi"): zona -> {"day", "kwh"}
        self._standby_store = Store(hass, 1, f"{DOMAIN}.standby.{entry.entry_id}")
        self._standby: dict[str, dict] = {}
        self._standby_at: datetime | None = None
        # hodiny kurenia (kumulativne, senzory ..._hodiny_kurenia) - z nich su dlhodobe
        # statistiky, takze karta Audit vie cas kurenia aj za mesiace (historia stavov
        # sa drzi len ~10-15 dni). Kluc "_dom" = aspon jedna zona kurila.
        self._heat_hours: dict[str, float] = {}
        self._heat_hours_at: datetime | None = None
        # tyzdenny report: pocet novych poruch v aktualnom tyzdni (prezije restart)
        self._weekly_store = Store(hass, 1, f"{DOMAIN}.weekly.{entry.entry_id}")
        self._weekly: dict = {"week": None, "faults": {}}
        self._unsub_weekly = None
        # usporne funkcie: naucene dobehy (chladnutie) a zaciatky VT (HDO)
        self._eco_store = Store(hass, ECO_STORE_VERSION, f"{DOMAIN}.eco.{entry.entry_id}")
        self._eco_data: dict = {"coast": {}, "hdo": []}
        self._eco_ctx: dict = {}
        self._forecast_summary: dict | None = None
        self._forecast_at: datetime | None = None
        self._person_anchor: dict[str, float] = {}     # osoba -> vzdialenost pri poslednej zmene (km)
        self._arriving: dict[str, datetime] = {}       # osoba -> do kedy plati "blizi sa domov"
        self._house_away_since: datetime | None = None
        self._coming_home_until: datetime | None = None  # tlacidlo "Zacat kurit" (ako prichod domov)

    @callback
    def async_add_fast_listener(self, update_callback) -> callable:
        """Entita, ktoru treba obnovit aj v 30 s ticku (bez celeho prepoctu)."""
        self._fast_listeners.append(update_callback)

        @callback
        def _remove() -> None:
            if update_callback in self._fast_listeners:
                self._fast_listeners.remove(update_callback)

        return _remove

    @callback
    def async_update_fast_listeners(self) -> None:
        for update_callback in list(self._fast_listeners):
            update_callback()

    @property
    def zones(self) -> dict:
        return self.entry.options.get(OPT_ZONES, {})

    def _t(self, key: str, **kwargs) -> str:
        return i18n.t(self._lang, key, **kwargs)

    def _shown(self, zone_id: str, key: str, value, jump: float, trend: bool = False):
        """Hodnota pre atributy entit (nie pre rozhodovanie - to pouziva presnu hodnotu).
        Senzory casto skacu medzi dvoma hodnotami (22,5 <-> 23 °C) a kazda zmena atributu
        je novy riadok v recorderi. Hodnota sa preto meni najviac raz za
        FLOOR_SHOWN_INTERVAL; hned len pri skoku aspon o `jump`, pri vypadku / navrate
        senzora a s `trend` aj pri pohybe dalej (nie spat na predchadzajucu hodnotu)."""
        st = self._rt(zone_id).setdefault("shown", {}).setdefault(key, {})
        now = dt_util.utcnow()
        shown, at, prev = st.get("v"), st.get("at"), st.get("prev")
        try:
            delta = abs(float(value) - float(shown))
        except (TypeError, ValueError):
            delta = None
        if value == shown and at is not None:
            return shown
        if (delta is None or at is None or delta >= jump or now - at >= FLOOR_SHOWN_INTERVAL
                or (trend and value != prev)):
            st.update(v=value, at=now, prev=shown)
            return value
        return shown

    def _shown_floor(self, zone_id: str, value):
        return self._shown(zone_id, "floor_temperature", value, FLOOR_SHOWN_JUMP)

    def _rt(self, zone_id: str) -> dict:
        return self._runtime.setdefault(
            zone_id,
            {"boost_until": None, "ac_deficit_since": None, "prev_raw_mode": None},
        )

    async def async_setup(self) -> None:
        try:
            self._warmup_data = await self._warmup_store.async_load() or {}
        except Exception:  # noqa: BLE001 - poskodeny subor nesmie zastavit kurenie
            _LOGGER.warning("Nepodarilo sa nacitat historiu nabehov, zacina sa odznova")
            self._warmup_data = {}
        try:
            self._standby = await self._standby_store.async_load() or {}
        except Exception:  # noqa: BLE001
            self._standby = {}
        try:
            self._weekly = await self._weekly_store.async_load() or {"week": None, "faults": {}}
        except Exception:  # noqa: BLE001
            self._weekly = {"week": None, "faults": {}}
        try:
            loaded = await self._eco_store.async_load() or {}
            self._eco_data = {"coast": eco.strip_overshoot(loaded.get("coast") or {}), "hdo": loaded.get("hdo") or []}
        except Exception:  # noqa: BLE001
            self._eco_data = {"coast": {}, "hdo": []}
        self.data = self._compute()
        self._update_config_issues()
        self._track_entities()
        self._unsub_interval = async_track_time_interval(
            self.hass, self._periodic_tick, RECOMPUTE_INTERVAL
        )
        self._unsub_pv_engine = async_track_time_interval(
            self.hass, self._fast_tick, PV_ENGINE_INTERVAL
        )
        self._unsub_weekly = async_track_time_change(
            self.hass, self._weekly_tick, hour=WEEKLY_REPORT_TIME[0], minute=WEEKLY_REPORT_TIME[1], second=0
        )

    def _tracked_entity_ids(self) -> list[str]:
        ids: list[str] = []
        opt = self.entry.options
        for key in (CONF_OUTDOOR_SENSOR, CONF_TARIFF_ENTITY, CONF_FIREPLACE_TEMP_ENTITY, CONF_PV_SURPLUS_ENTITY, CONF_BATTERY_SOC_ENTITY, CONF_OUTDOOR_HUMIDITY):
            if opt.get(key):
                ids.append(opt[key])

        for zone_id, zone in self.zones.items():
            ids.append(zone[CONF_CLIMATE_ENTITY])
            if zone.get(CONF_AC_ENTITY):
                ids.append(zone[CONF_AC_ENTITY])
            if zone.get(CONF_FLOOR_TEMP_ENTITY):
                ids.append(zone[CONF_FLOOR_TEMP_ENTITY])
            # externy teplomer a rele radiatora - bez sledovania by sa zmena prejavila
            # az pri 5-minutovom ticku (zle pre hysterezu)
            if zone.get(CONF_EXTERNAL_TEMP_ENTITY):
                ids.append(zone[CONF_EXTERNAL_TEMP_ENTITY])
            if zone.get(CONF_RADIATOR_ENTITY):
                ids.append(zone[CONF_RADIATOR_ENTITY])
            if zone.get(CONF_HUMIDITY_ENTITY):
                ids.append(zone[CONF_HUMIDITY_ENTITY])
            ids.extend(zone.get(CONF_PRESENCE_ENTITIES, []))
            ids.extend(zone.get(CONF_MANUAL_PRESENCE_ENTITIES, []))
            ids.append(mode_entity_id(zone_id))
            ids.append(pv_priority_entity_id(zone_id))
            is_floor_ac = zone.get(CONF_ZONE_TYPE) == ZONE_TYPE_FLOOR_AC
            if is_floor_ac:
                ids.append(season_entity_id(zone_id))
            for key in NUMBER_DEFS:
                ids.append(number_entity_id(zone_id, key))
            if is_floor_ac:
                for key in AC_NUMBER_DEFS:
                    ids.append(number_entity_id(zone_id, key))
                for key in COOLING_NUMBER_DEFS:
                    ids.append(number_entity_id(zone_id, key))
                for key in AC_SWITCH_DEFS:
                    ids.append(switch_entity_id(zone_id, key))
            if zone.get(CONF_ZONE_TYPE) == ZONE_TYPE_RADIATOR_FLOOR:
                for key in RADIATOR_NUMBER_DEFS:
                    ids.append(number_entity_id(zone_id, key))
            for key in TIME_DEFS:
                ids.append(time_entity_id(zone_id, key))
            for key in SWITCH_DEFS:
                ids.append(switch_entity_id(zone_id, key))
        return ids

    def _track_entities(self) -> None:
        if self._unsub_tracking:
            self._unsub_tracking()
        self._unsub_tracking = async_track_state_change_event(
            self.hass, self._tracked_entity_ids(), self._handle_state_change
        )

    @callback
    def _handle_state_change(self, _event: Event) -> None:
        # Debounce: rychlo po sebe iduce zmeny (napr. termostat hlasi teplotu kazdych
        # par sekund) zluc do JEDNEHO prepoctu namiesto prepoctu vsetkych zon pri
        # kazdej jednotlivej zmene - zbytocne casty prepocet zatazoval cely system.
        if self._unsub_debounce:
            self._unsub_debounce()
        self._unsub_debounce = async_call_later(self.hass, 2.0, self._debounced_recompute)

    @callback
    def _debounced_recompute(self, _now) -> None:
        self._unsub_debounce = None
        self.async_set_updated_data(self._compute())
        self.hass.async_create_task(self._async_apply())

    @callback
    def _periodic_tick(self, now) -> None:
        """Casovo zavisle veci (den/noc hranica, predkurenie okno, boost timeout) sa
        nemusia prejavit ako zmena stavu ziadnej sledovanej entity - preto tento tick."""
        self._update_config_issues()
        self.async_set_updated_data(self._compute())
        self.hass.async_create_task(self._async_apply())

    async def async_recompute_and_apply(self) -> None:
        self.async_set_updated_data(self._compute())
        await self._async_apply()

    # ------------------------------------------------- konflikty nastaveni (Opravy)

    def _config_issues(self) -> dict[str, tuple[str, dict]]:
        """{issue_id: (translation_key, placeholders)} pre nastavenia, ktore si odporuju."""
        opt = self.entry.options
        issues: dict[str, tuple[str, dict]] = {}
        # Start SOC musi byt nad stop SOC, inak sa kaskada pri kolisani baterie okolo
        # jednej hodnoty zapina a vypina (rele termostatov cvakaju).
        if self._pv_auto_enabled() and opt.get(CONF_BATTERY_SOC_ENTITY):
            start, stop = self._pv_param("pv_start_soc"), self._pv_param("pv_stop_soc")
            if start <= stop:
                issues["pv_soc_no_gap"] = ("pv_soc_no_gap", {"start": f"{start:g}", "stop": f"{stop:g}"})
        return issues

    @callback
    def _update_config_issues(self) -> None:
        """Upozornenia v Nastavenia -> Opravy; zmiznu samy, ked sa nastavenie opravi."""
        wanted = self._config_issues()
        if wanted == getattr(self, "_issues_shown", None):
            return
        self._issues_shown = wanted
        for (domain, issue_id) in list(ir.async_get(self.hass).issues):
            if domain == DOMAIN and issue_id not in wanted:
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)
        for issue_id, (key, placeholders) in wanted.items():
            ir.async_create_issue(
                self.hass, DOMAIN, issue_id, is_fixable=False, severity=ir.IssueSeverity.WARNING,
                translation_key=key, translation_placeholders=placeholders,
            )

    # ------------------------------------------------- pauza kurenia z FVE

    def _pv_paused(self) -> bool:
        return self._pv_pause_until is not None and dt_util.now() < self._pv_pause_until

    async def async_pv_pause(self, minutes=None, until_midnight: bool = False) -> None:
        """Zastavi kurenie z prebytku na cas; zony sa hned vratia na bezne ciele."""
        now = dt_util.now()
        if until_midnight:
            until = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
        else:
            if minutes is None:
                minutes = self.entry.options.get(CONF_PV_PAUSE_MINUTES, PAUSE_MANUAL_NUMBERS[CONF_PV_PAUSE_MINUTES][4])
            until = now + timedelta(minutes=float(minutes))
        self._pv_pause_until = until
        self._pv_engine_state().update(tier=0, add_since=None, bad_since=None, reason="paused")
        self._global_rt["pv_tier"] = None
        self._global_rt["pv_sat_since"] = None
        await self.async_recompute_and_apply()

    async def async_pv_resume(self) -> None:
        self._pv_pause_until = None
        await self.async_recompute_and_apply()

    # ------------------------------------------------- rucne prevzatie

    def _zone_devices(self, zone: dict) -> list[str]:
        return [e for e in (zone.get(CONF_CLIMATE_ENTITY), zone.get(CONF_AC_ENTITY), zone.get(CONF_RADIATOR_ENTITY)) if e]

    def _record_cmd(self, entity_id: str, mode: str, temp, sent: bool) -> None:
        """Zapamata si, co zariadenie od nas ma mat. 'at' = kedy sme naposledy nieco
        poslali (pocas MANUAL_GRACE este caka na odozvu zariadenia)."""
        prev = self._last_cmd.get(entity_id)
        same = prev is not None and prev["mode"] == mode and prev["temp"] == temp
        if sent:
            at = dt_util.now()
        elif same:
            at = prev["at"]
        else:
            at = dt_util.now() - timedelta(hours=1)    # zariadenie uz je v pozadovanom stave
        self._last_cmd[entity_id] = {"mode": mode, "temp": None if temp is None else float(temp), "at": at}

    def _manual_change(self, entity_id: str):
        """'onoff' / 'temp' ak sa zariadenie lisi od nasho posledneho prikazu, inak None."""
        last = self._last_cmd.get(entity_id)
        if not last or dt_util.now() - last["at"] < MANUAL_GRACE:
            return None
        state = self.hass.states.get(entity_id)
        if state is None or state.state in ("unavailable", "unknown"):
            return None
        opt = self.entry.options
        if state.state != last["mode"]:
            return "onoff" if opt.get(CONF_MANUAL_ON_OFF, True) else None
        if entity_id.startswith("climate.") and last["mode"] != "off" and last["temp"] is not None:
            if not opt.get(CONF_MANUAL_ON_TEMP, True):
                return None
            preset = str(state.attributes.get("preset_mode") or "").lower()
            if preset in ("program", "auto", "schedule", "smart"):
                return None                      # termostat si teplotu meni sam podla programu
            try:
                current = state.attributes.get("temperature")
                if current is not None and abs(float(current) - last["temp"]) >= 0.25:
                    return "temp"
            except (TypeError, ValueError):
                return None
        return None

    def _manual_check(self, zone_id: str, zdata: dict) -> bool:
        """Je zona v rucnom rezime? Pri novej rucnej zmene ho zapne na manual_minutes."""
        rt = self._rt(zone_id)
        now = dt_util.now()
        zone = self.zones.get(zone_id, {})
        until = rt.get("manual_until")
        if until is not None and now >= until:
            self._clear_manual(zone_id)
            until = None
        if until is None and self._state_bool(switch_entity_id(zone_id, "rucne_prevzatie"), True):
            for entity_id in self._zone_devices(zone):
                if self._manual_change(entity_id):
                    minutes = float(self.entry.options.get(CONF_MANUAL_MINUTES, PAUSE_MANUAL_NUMBERS[CONF_MANUAL_MINUTES][4]))
                    until = now + timedelta(minutes=minutes)
                    rt["manual_until"] = until
                    rt["manual_device"] = entity_id
                    if self.entry.options.get(CONF_NOTIFY_MANUAL, False):
                        self.hass.async_create_task(self._notify(self._t(
                            "notify_manual", zone=zdata.get("name", zone_id), time=dt_util.as_local(until).strftime("%H:%M"))))
                    break
        if until is None:
            zdata["manual_until"] = None
            zdata["manual_device"] = None
            return False
        zdata["manual_until"] = until.isoformat()
        zdata["manual_device"] = rt.get("manual_device")
        zdata["reason"] = self._t("reason_manual", time=dt_util.as_local(until).strftime("%H:%M"))
        zdata["heat_source"] = self._t("source_manual")
        zdata["src_cmd"] = {}
        running = "cooling" if zdata.get("season") == SEASON_CHLADENIE else "heating"
        zdata["actual_action"] = self._resolve_action(self._zone_devices(zone), True, running)
        return True

    def _clear_manual(self, zone_id: str) -> None:
        rt = self._rt(zone_id)
        rt.pop("manual_until", None)
        rt.pop("manual_device", None)
        # po navrate automatiky porovnavame az s novym prikazom
        for entity_id in self._zone_devices(self.zones.get(zone_id, {})):
            self._last_cmd.pop(entity_id, None)

    def _ac_warm_rate(self, zone_id: str, current, track: bool):
        """Rychlost nahrievania (°C/h) za poslednych AC_RATE_WINDOW_MIN minut, kym hreje
        len klima. None, ked je usek prilis kratky alebo chyba teplota."""
        rt = self._rt(zone_id)
        hist = rt.setdefault("ac_hist", [])
        now = dt_util.now()
        if not track or current is None:
            hist.clear()
            return None
        hist.append((now, float(current)))
        while hist and (now - hist[0][0]).total_seconds() > AC_RATE_WINDOW_MIN * 60:
            hist.pop(0)
        span = (now - hist[0][0]).total_seconds() / 3600
        if span * 60 < AC_RATE_MIN_SPAN_MIN:
            return None
        return (hist[-1][1] - hist[0][1]) / span

    def _krb_effective_threshold(self, fireplace_temp, threshold):
        """Hysterezia krbu: zapne sa pri >= hranici, vypne az pod hranicou - hysterezia.
        Pocas aktivneho krbu vrati znizenu hranicu, takze zony ostanu vypnute aj ked
        teplota pri krbe mierne klesne pod hranicu."""
        if threshold is None:
            return threshold
        try:
            hyst = float(self.entry.options.get(CONF_KRB_HYSTEREZIA, DEFAULT_KRB_HYSTEREZIA) or 0)
        except (TypeError, ValueError):
            hyst = DEFAULT_KRB_HYSTEREZIA
        active = bool(self._global_rt.get("krb_active"))
        if fireplace_temp is None:
            active = False
        elif fireplace_temp >= threshold:
            active = True
        elif fireplace_temp < threshold - hyst:
            active = False
        self._global_rt["krb_active"] = active
        return threshold - hyst if active and hyst > 0 else threshold

    def _krb_after_pv(self, fireplace_temp, threshold, pv_heating: bool):
        """Teplo z FVE akumulacie nie je horiaci krb. Pocas kurenia z prebytku si
        zapamata najvyssiu teplotu pri krbe; po skonceni prebytku sa krb rata az
        ked teplota stupne o KRB_PV_RISE nad tento vrchol (naozaj sa zakurilo).
        Plati, kym izba nevychladne pod hranicu - hysterezu. Ak krb horel uz pri
        zaciatku prebytku, nic sa nemeni."""
        rt = self._global_rt
        track = rt.get("krb_pv_peak")
        if fireplace_temp is None or threshold is None:
            rt["krb_pv_peak"] = None
            return threshold
        set_thr = float(self.entry.options.get(CONF_KRB_THRESHOLD, DEFAULT_FIREPLACE_THRESHOLD) or threshold)
        try:
            hyst = float(self.entry.options.get(CONF_KRB_HYSTEREZIA, DEFAULT_KRB_HYSTEREZIA) or 0)
        except (TypeError, ValueError):
            hyst = DEFAULT_KRB_HYSTEREZIA
        if pv_heating:
            if track is None:
                track = "fire" if fireplace_temp >= set_thr else fireplace_temp
            elif track != "fire":
                track = max(track, fireplace_temp)
            rt["krb_pv_peak"] = track
            return threshold
        if track is None or track == "fire":
            rt["krb_pv_peak"] = None
            return threshold
        if fireplace_temp < set_thr - hyst or fireplace_temp >= track + KRB_PV_RISE:
            rt["krb_pv_peak"] = None          # izba vychladla / naozaj sa zakurilo
            return threshold
        return max(threshold, track + KRB_PV_RISE)

    async def async_resume_zone(self, zone_id: str) -> None:
        """Automatika hned znova riadi zonu: ukonci rucne prevzatie aj docasne vypnutie."""
        self._clear_manual(zone_id)
        self._rt(zone_id).pop("off_until", None)
        await self.async_recompute_and_apply()

    # ------------------------------------------------- docasne vypnutie zony

    def _zone_off_until(self, zone_id: str):
        until = self._rt(zone_id).get("off_until")
        return until if until is not None and dt_util.now() < until else None

    def _zone_off_active(self, zone_id: str) -> bool:
        return self._zone_off_until(zone_id) is not None

    async def async_zone_off(self, zone_id: str, minutes=None, add: bool = False) -> None:
        """Vypne kurenie zony na cas (predvolene zone_off_minutes); add=True predlzi
        prebiehajuce vypnutie. Boost sa zrusi, rucne prevzatie tiez (zariadenia
        teraz riadime my - drzime ich vypnute)."""
        if zone_id not in self.zones:
            return
        if minutes is None:
            minutes = self.entry.options.get(CONF_ZONE_OFF_MINUTES, PAUSE_MANUAL_NUMBERS[CONF_ZONE_OFF_MINUTES][4])
        rt = self._rt(zone_id)
        base = self._zone_off_until(zone_id) if add else None
        rt["off_until"] = (base or dt_util.now()) + timedelta(minutes=float(minutes))
        rt["boost_until"] = None
        self._clear_manual(zone_id)
        await self.async_recompute_and_apply()

    def _boost_until(self, zone_id: str):
        until = self._rt(zone_id).get("boost_until")
        return until if until is not None and dt_util.now() < until else None

    def next_schedule_block(self, zone_id: str) -> datetime | None:
        """Najblizsia zmena rozvrhu zony: zaciatok dna/noci (tyzden/vikend), zaciatok
        a koniec predkurenia (Po-Pia, ked je povolene). Pre boost "do dalsieho bloku"."""
        preheat = self._state_bool(switch_entity_id(zone_id, "predkurenie_povolene"), True)

        def day_times(weekday: int) -> list[dt_time]:
            sfx = "vikend" if weekday >= 5 else "tyzden"
            keys = [f"den_od_{sfx}", f"noc_od_{sfx}"]
            if preheat and weekday < 5:
                keys += ["predkurenie_od", "predkurenie_do"]
            return [self._state_time(time_entity_id(zone_id, k), TIME_DEFS[k][1]) for k in keys]

        return next_schedule_change(dt_util.now(), day_times)

    async def async_activate_boost(
        self, zone_id: str, temperature=None, minutes=None, until_next_block: bool = False,
        override_tariff: bool = False, add: bool = False,
    ) -> None:
        """Rucne zapnutie kurenia (predohrev / boost) zony.

        temperature: ciel (predvolene denna teplota zony); minutes: trvanie (predvolene
        number boost_hodiny); until_next_block: do najblizsej zmeny rozvrhu;
        add: predlzi beziaci boost o minutes. Potom sa zona vrati k rozvrhu.
        Ukonci docasne vypnutie aj rucne prevzatie zony (pouzivatel chce kurit teraz).
        Ochrana podlahy, krb a nudzova ochrana platia dalej, tarifu prerazi len
        override_tariff."""
        if zone_id not in self.zones:
            return
        rt = self._rt(zone_id)
        now = dt_util.now()
        until = None
        if until_next_block:
            until = self.next_schedule_block(zone_id)
        if until is None:
            if minutes is None:
                minutes = self._state_float(number_entity_id(zone_id, "boost_hodiny"), DEFAULT_BOOST_HOURS) * 60
            base = self._boost_until(zone_id) if add else None
            until = (base or now) + timedelta(minutes=float(minutes))
        rt["boost_until"] = until
        rt["boost_target"] = float(temperature) if temperature is not None else None
        rt["boost_override_tariff"] = bool(override_tariff)
        rt.pop("off_until", None)
        self._clear_manual(zone_id)
        zone_name = self.zones.get(zone_id, {}).get(CONF_ZONE_NAME, zone_id)
        if self.entry.options.get(CONF_NOTIFY_BOOST, True) and not add:
            target = temperature if temperature is not None else self._state_float(
                number_entity_id(zone_id, "teplota_den"), NUMBER_DEFS["teplota_den"][4])
            self.hass.async_create_task(self._notify(self._t(
                "notif_boost_until", zone=zone_name, temp=f"{float(target):g}",
                time=dt_util.as_local(until).strftime("%H:%M"))))
        await self.async_recompute_and_apply()

    def _coming_home_active(self) -> bool:
        return self._coming_home_until is not None and dt_util.now() < self._coming_home_until

    async def async_coming_home(self, minutes=None) -> None:
        """Tlacidlo "Zacat kurit": zony v Auto sa spravaju, akoby niekto prichadzal
        domov (komfort), kym niekto nepride alebo neuplynie cas."""
        minutes = float(minutes) if minutes else COMING_HOME_DEFAULT_MIN
        self._coming_home_until = dt_util.now() + timedelta(minutes=minutes)
        await self.async_recompute_and_apply()

    async def async_coming_home_cancel(self) -> None:
        self._coming_home_until = None
        await self.async_recompute_and_apply()

    async def async_cancel_boost(self, zone_id: str) -> None:
        """Ukonci boost - zona sa hned vrati k rozvrhu."""
        if zone_id not in self.zones:
            return
        rt = self._rt(zone_id)
        rt["boost_until"] = None
        rt.pop("boost_target", None)
        rt.pop("boost_override_tariff", None)
        await self.async_recompute_and_apply()

    # ---------------------------------------------------------------- usporne funkcie

    def _eco_on(self, key: str) -> bool:
        return bool(self.entry.options.get(key, ECO_SWITCHES[key]))

    def _eco_num(self, key: str) -> float:
        try:
            return float(self.entry.options.get(key, ECO_NUMBERS[key][4]))
        except (TypeError, ValueError):
            return float(ECO_NUMBERS[key][4])

    def _eco_save(self) -> None:
        self._eco_store.async_delay_save(lambda: self._eco_data, 60)

    def _coast_records(self, zone_id: str) -> list[dict]:
        return self._eco_data.setdefault("coast", {}).get(zone_id, [])

    def _house_presence(self) -> tuple[list[str], list[str]]:
        persons, manual = [], []
        for zone in self.zones.values():
            for p in zone.get(CONF_PRESENCE_ENTITIES, []):
                if p not in persons:
                    persons.append(p)
            for p in zone.get(CONF_MANUAL_PRESENCE_ENTITIES, []):
                if p not in manual:
                    manual.append(p)
        return persons, manual

    def _eco_context(self, tariff_ok: bool) -> dict:
        """Spolocne vstupy uspornych funkcii pre jeden prepocet: neprítomnost celeho domu,
        osoby blizace sa domov, dalsi zaciatok VT (HDO) a suhrn predpovede pocasia."""
        now = dt_util.now()
        opt = self.entry.options
        ctx: dict = {"forecast": self._forecast_summary, "arriving": set(), "house_away": False}

        # HDO: zapamataj si prechody NT -> VT (tarifa on -> off), z nich sa ucia casy VT
        if opt.get(CONF_TARIFF_ENTITY):
            prev = self._global_rt.get("tariff_prev")
            if prev is True and not tariff_ok:
                self._eco_data["hdo"] = eco.hdo_prune(list(self._eco_data.get("hdo", [])) + [now.isoformat()], now)
                self._eco_save()
            self._global_rt["tariff_prev"] = tariff_ok
            ctx["hdo_next"] = eco.hdo_next_start(self._eco_data.get("hdo", []), dt_util.as_local(now))

        persons, manual = self._house_presence()
        if persons or manual:
            home = any(self.hass.states.is_state(p, "home") for p in persons) or any(
                self.hass.states.is_state(p, "on") for p in manual)
            if home:
                self._house_away_since = None
                self._coming_home_until = None      # uz je niekto doma - tlacidlo splnilo ucel
            elif self._house_away_since is None:
                self._house_away_since = now
            since = self._house_away_since
            ctx["away_since"] = since.isoformat() if since else None
            ctx["house_away"] = since is not None and (now - since).total_seconds() / 60 >= self._eco_num(
                "eco_nepritomnost_minuty")
        if self._eco_on("eco_prichod"):
            ctx["arriving"] = self._arrivals(persons, now)
        return ctx

    def _arrivals(self, persons: list[str], now: datetime) -> set[str]:
        """Osoby, ktore sa blizia domov: vzdialenost pod eco_prichod_km a klesla aspon
        o ECO_ARRIVAL_MIN_DELTA_KM od poslednej zaznamenanej zmeny. Plati ECO_ARRIVAL_HOLD_MIN."""
        lat0, lon0 = self.hass.config.latitude, self.hass.config.longitude
        limit = self._eco_num("eco_prichod_km")
        for p in persons:
            st = self.hass.states.get(p)
            if st is None or st.state == "home":
                self._person_anchor.pop(p, None)
                self._arriving.pop(p, None)
                continue
            lat, lon = st.attributes.get("latitude"), st.attributes.get("longitude")
            if lat is None or lon is None or lat0 is None or lon0 is None:
                continue
            dist = eco.haversine_km(float(lat0), float(lon0), float(lat), float(lon))
            anchor = self._person_anchor.get(p)
            if anchor is None:
                self._person_anchor[p] = dist
            elif anchor - dist >= ECO_ARRIVAL_MIN_DELTA_KM:
                self._person_anchor[p] = dist
                if dist <= limit:
                    self._arriving[p] = now + timedelta(minutes=ECO_ARRIVAL_HOLD_MIN)
            elif dist - anchor >= ECO_ARRIVAL_MIN_DELTA_KM:
                self._person_anchor[p] = dist
                self._arriving.pop(p, None)          # vzdaluje sa
            if dist > limit:
                self._arriving.pop(p, None)
        return {p for p, until in self._arriving.items() if until > now}

    def _eco_adjust(self, zone_id: str, zdata: dict, tariff_ok: bool) -> None:
        """Upravy ciela v Auto rezime pri kureni: slnecny den (-) a predhrev pred VT (+).
        Termostat vzdy dostane ciel zony bez ineho posunu."""
        info = zdata.setdefault("eco", {"povolene": True})
        ctx = self._eco_ctx or {}
        now = dt_util.as_local(dt_util.now())
        if ctx.get("hdo_next"):
            info["hdo_dalsi_vt"] = ctx["hdo_next"].isoformat()
        fc = ctx.get("forecast")
        if fc:
            info["predpoved"] = {
                "slnecno": eco.sunny_day(fc, self._eco_num("eco_slnko_oblacnost")),
                "oblacnost": None if fc.get("clouds") is None else round(fc["clouds"]),
                "min_teplota": fc.get("min_temp"),
            }
        info["dobehy"] = len(self._coast_records(zone_id))
        if not info.get("povolene") or zdata.get("season") != SEASON_KURENIE:
            return
        target = zdata.get("target_temperature")
        active = (
            zdata.get("heating_allowed") and target is not None
            and not zdata.get("boost_active") and not zdata.get("pv_active") and not zdata.get("emergency_active")
        )
        if not active:
            return
        if zdata.get("mode") != MODE_AUTO or zdata.get("effective_mode") not in (MODE_DEN, MODE_NOC):
            return
        new = float(target)
        parts = []
        if (
            self._eco_on("eco_slnko") and now.hour < self._eco_num("eco_slnko_do")
            and eco.sunny_day(fc, self._eco_num("eco_slnko_oblacnost"))
            and self._state_bool(switch_entity_id(zone_id, "vyuzi_fve_prebytok"), True)
        ):
            drop = self._eco_num("eco_slnko_znizenie")
            new -= drop
            info["slnko"] = -drop
            parts.append(self._t("eco_part_sun", v=f"{drop:g}"))
        nxt = ctx.get("hdo_next")
        if self._eco_on("eco_hdo") and tariff_ok and nxt is not None:
            minutes = (nxt - now).total_seconds() / 60
            if 0 < minutes <= self._eco_num("eco_hdo_minuty"):
                plus = self._eco_num("eco_hdo_plus")
                new += plus
                info["hdo"] = plus
                parts.append(self._t("eco_part_hdo", v=f"{plus:g}", time=nxt.strftime("%H:%M")))
        min_t = zdata.get("min_temp")
        if min_t is not None:
            new = max(new, float(min_t))
        new = round(new, 1)
        if parts and abs(new - float(target)) >= 0.05:
            zdata["target_temperature"] = new
            zdata["reason"] = f"{zdata.get('reason', '')}{self._t('eco_suffix', parts=', '.join(parts))}"

    def _coast_track(self, zone_id: str, zdata: dict) -> None:
        """Dobeh po vypnuti kurenia: rychlost chladnutia po vrchole (pre optimalne vypnutie)."""
        rt = self._rt(zone_id)
        now = dt_util.now()
        act = zdata.get("actual_action")
        prev = rt.get("coast_prev_action")
        rt["coast_prev_action"] = act
        cur = zdata.get("current_temperature")
        run = rt.get("coast")
        if zdata.get("season") != SEASON_KURENIE or cur is None:
            rt["coast"] = None
            return
        cur = float(cur)
        if run is None:
            sp = zdata.get("target_temperature")
            if (
                prev == "heating" and act != "heating" and zdata.get("heating_allowed") and sp is not None
                and not zdata.get("pv_active") and not zdata.get("floor_guard")
            ):
                rt["coast"] = eco.coast_start(now, cur, float(sp), zdata.get("outdoor_temperature"))
            return
        timeout = (now - run["start"]).total_seconds() >= eco.COAST_MAX_HOURS * 3600
        if act == "heating" or timeout or zdata.get("pv_active"):
            rec = eco.coast_finish(run)
            if rec:
                rows = self._eco_data.setdefault("coast", {}).setdefault(zone_id, [])
                rows.append(rec)
                del rows[:-eco.COAST_KEEP]
                self._eco_save()
            rt["coast"] = None
            return
        eco.coast_update(run, now, cur)

    async def _refresh_forecast(self) -> None:
        """Hodinova predpoved (weather.get_forecasts) raz za ECO_FORECAST_INTERVAL_MIN."""
        ent = self.entry.options.get(CONF_ECO_WEATHER)
        if not ent or not (self._eco_on("eco_slnko") or self._eco_on("eco_mraz")):
            self._forecast_summary = None
            return
        now = dt_util.now()
        if self._forecast_at and now - self._forecast_at < timedelta(minutes=ECO_FORECAST_INTERVAL_MIN):
            return
        self._forecast_at = now
        try:
            resp = await self.hass.services.async_call(
                "weather", "get_forecasts", {"entity_id": ent, "type": "hourly"},
                blocking=True, return_response=True,
            )
            forecast = ((resp or {}).get(ent) or {}).get("forecast") or []
            self._forecast_summary = eco.forecast_summary(forecast, dt_util.as_local(now))
        except Exception as err:  # noqa: BLE001 - predpoved je len doplnok
            _LOGGER.debug("Predpoved pocasia %s sa nepodarilo nacitat: %s", ent, err)

    # ---------------------------------------------------------------- stav helpers

    def _state_float(self, entity_id: str | None, default: float | None = None):
        if not entity_id:
            return default
        state = self.hass.states.get(entity_id)
        if state is None or state.state in ("unknown", "unavailable"):
            return default
        try:
            return float(state.state)
        except ValueError:
            return default

    def _state_time(self, entity_id: str, default: str) -> dt_time:
        state = self.hass.states.get(entity_id)
        raw = state.state if state and state.state not in ("unknown", "unavailable") else default
        try:
            return dt_time.fromisoformat(raw)
        except ValueError:
            return dt_time.fromisoformat(default)

    def _state_bool(self, entity_id: str | None, default: bool = False) -> bool:
        if not entity_id:
            return default
        state = self.hass.states.get(entity_id)
        if state is None or state.state in ("unknown", "unavailable"):
            return default
        return state.state == "on"

    # ---------------------------------------------------------------- vypocet

    def _compute(self) -> dict:
        opt = self.entry.options
        self._lang = i18n.resolve_lang(self.hass, opt.get(CONF_LANGUAGE))
        outdoor = self._state_float(opt.get(CONF_OUTDOOR_SENSOR))
        outdoor_rh = self._state_float(opt.get(CONF_OUTDOOR_HUMIDITY))

        tariff_entity = opt.get(CONF_TARIFF_ENTITY)
        tariff_ok = True
        if tariff_entity:
            state = self.hass.states.get(tariff_entity)
            tariff_ok = state is not None and state.state == "on"

        holiday_active = bool(opt.get(CONF_HOLIDAY_ACTIVE, False))
        emergency_temp = opt.get(CONF_NUDZOVA_TEPLOTA, DEFAULT_EMERGENCY_TEMP)
        krb_threshold = opt.get(CONF_KRB_THRESHOLD, DEFAULT_FIREPLACE_THRESHOLD)
        fireplace_temp = self._state_float(opt.get(CONF_FIREPLACE_TEMP_ENTITY))
        krb_threshold = self._krb_effective_threshold(fireplace_temp, krb_threshold)
        pv_surplus = self._state_bool(opt.get(CONF_PV_SURPLUS_ENTITY), False)
        battery_soc = self._state_float(opt.get(CONF_BATTERY_SOC_ENTITY))

        now_t = dt_util.now().time()
        weekday = dt_util.now().weekday()  # 0=Po ... 6=Ne

        # Kaskada FVE: ktore zony smu prave teraz kurit z prebytku (podla priority)
        if self._pv_auto_enabled():
            tier = self._pv_engine_state()["tier"]
            participants = self._pv_participants()
            pv_surplus = tier >= 1 and bool(participants)
            pv_allowed = {z: t <= tier for z, t in participants.items()} if pv_surplus else {}
        else:
            pv_allowed = self._pv_cascade(pv_surplus)
        if self._pv_paused():
            # pauza: ziadna zona nekuri z prebytku, ciele sa vratia na bezne
            pv_surplus = False
            pv_allowed = {}
        krb_threshold = self._krb_after_pv(fireplace_temp, krb_threshold, bool(pv_surplus and any(pv_allowed.values())))

        self._eco_ctx = self._eco_context(tariff_ok)
        zones_data = {
            zone_id: self._compute_zone(
                zone_id, zone, tariff_ok, holiday_active, emergency_temp,
                # zona mimo kaskady (Vypnute, docasne vypnuta, bez FVE) z prebytku nekuri
                krb_threshold, fireplace_temp, pv_surplus and pv_allowed.get(zone_id, False),
                battery_soc, outdoor, now_t, weekday,
            )
            for zone_id, zone in self.zones.items()
        }
        for zone_id, zdata in zones_data.items():
            off_until = self._zone_off_until(zone_id)
            zdata["off_until"] = off_until.isoformat() if off_until else None
            if off_until and not zdata.get("emergency_active"):
                zdata["reason"] = self._t("reason_zone_off", time=dt_util.as_local(off_until).strftime("%H:%M"))
            zdata["pv_priority"] = self._pv_priority(zone_id)
            nb = self.next_schedule_block(zone_id)
            zdata["next_block"] = nb.isoformat() if nb else None
            # zona by chcela FVE, ale caka, kym sa nahreju vyssie priority
            zdata["pv_waiting"] = bool(pv_surplus) and pv_allowed.get(zone_id, True) is False

        prev_zones = self.data.get("zones", {}) if isinstance(self.data, dict) else {}
        for zone_id, zdata in zones_data.items():
            zdata["diag_static"] = self._diag_static(zone_id, self.zones[zone_id], zdata)
            # Poruchy z aplikovania (merace, pomaly nabeh) a skutocny stav zariadeni
            # pocita az _async_apply. Entity sa vsak zapisu uz teraz - bez prevzatia
            # poslednych hodnot by kazdy prepocet na chvilu zapisal "kuri" a "bez poruch"
            # (blikajuci v_chode, nafuknuta historia, poskakujuca karta).
            dynamic = self._rt(zone_id).get("diag_dynamic", [])
            zdata["problems"] = [m for _, m in zdata["diag_static"]] + [m for _, m in dynamic]
            prev = prev_zones.get(zone_id) or {}
            for key in ("actual_action", "heat_source", "src_cmd", "meter_problems"):
                if key in prev:
                    zdata.setdefault(key, prev[key])
            zdata["warmup_rate"], zdata["warmup_count"] = self._warmup_summary(zone_id)
            zdata.update(self._humidity_info(zone_id, self.zones[zone_id], zdata, outdoor, outdoor_rh))
            # hodnoty pre atributy entit - bez poskakovania (menej riadkov v recorderi)
            zdata["shown"] = {
                key: self._shown(zone_id, key, zdata.get(key), jump, trend=key == "current_temperature")
                for key, jump in (("current_temperature", 1.0), ("floor_temperature", FLOOR_SHOWN_JUMP),
                                  ("outdoor_temperature", 1.0), ("felt_temperature", 1.0),
                                  ("dew_point", 1.0), ("humidity", 5.0))
            }
            self._eco_adjust(zone_id, zdata, tariff_ok)

        self._process_global_notifications(tariff_ok, holiday_active, zones_data)

        return {
            "pv_engine": self._pv_snapshot(pv_surplus),
            "outdoor_temp": outdoor,
            "tariff_ok": tariff_ok,
            "holiday_active": holiday_active,
            "zones": zones_data,
        }

    def _pv_accumulation(self, zone_id: str, base, current) -> dict:
        """Ciel pri FVE prebytku. Akumulacia (prepinac fve_akumulacia): zacne na dennej
        teplote a vzdy, ked ju zona dosiahne (a odvtedy preslo aspon pv_acc_minutes),
        zvysi ciel o pv_acc_step - az po max. teplotu zony (fve_max_teplota), nikdy
        vyssie. Pri strate prebytku sa vynuluje (_compute_zone nastavi rt["pv_acc"] = None)."""
        rt = self._rt(zone_id)
        enabled = self._state_bool(switch_entity_id(zone_id, "fve_akumulacia"), True)
        max_t = self._state_float(number_entity_id(zone_id, "fve_max_teplota"), NUMBER_DEFS["fve_max_teplota"][4])
        base = base if base is not None else max_t
        # max. teplota plati vzdy - aj ked je denna teplota nastavena vyssie
        start = min(base, max_t) if max_t is not None else base
        if not enabled or max_t is None:
            rt["pv_acc"] = None
            return {"target": start, "max": max_t, "enabled": False}
        now = dt_util.now()
        acc = rt.get("pv_acc")
        step = self._pv_param("pv_acc_step")
        wait = timedelta(minutes=self._pv_param("pv_acc_minutes"))
        if acc is None or acc["target"] < start:
            acc = {"target": start, "since": now}
        elif (
            current is not None and current >= acc["target"] - 0.2
            and now - acc["since"] >= wait and acc["target"] < max_t
        ):
            acc = {"target": min(max_t, round(acc["target"] + step, 1)), "since": now}
        acc["target"] = min(acc["target"], max_t)
        rt["pv_acc"] = acc
        return {"target": acc["target"], "max": max_t, "enabled": True}

    def _humidity_info(self, zone_id: str, zone: dict, zdata: dict, outdoor, outdoor_rh) -> dict:
        """Vlhkost v zone - len sledovanie: pocitova teplota, rosny bod, ucinok
        vetrania a upozornenie na dlhodobo vysoku / nizku vlhkost."""
        rt = self._rt(zone_id)
        rh = self._state_float(zone.get(CONF_HUMIDITY_ENTITY)) if zone.get(CONF_HUMIDITY_ENTITY) else None
        if rh is not None and not 0 <= rh <= 100:
            rh = None
        temp = zdata.get("current_temperature")
        try:
            temp = float(temp) if temp is not None else None
        except (TypeError, ValueError):
            temp = None
        out = {"humidity": rh, "felt_temperature": None, "dew_point": None, "ventilation": None,
               "humidity_alert": None}
        if rh is None:
            rt["hum_since"] = {}
            rt["notif_hum_high"] = rt["notif_hum_low"] = False
            return out
        if temp is not None:
            out["felt_temperature"] = round(comfort.apparent_temperature(temp, rh), 1)
            out["dew_point"] = round(comfort.dew_point(temp, rh), 1)
            out["ventilation"] = comfort.ventilation_effect(temp, rh, outdoor, outdoor_rh)

        now = dt_util.now()
        since = rt.setdefault("hum_since", {})
        level = "high" if rh > HUMIDITY_HIGH else "low" if rh < HUMIDITY_LOW else None
        for key in ("high", "low"):
            if key != level:
                since.pop(key, None)
        if level:
            since.setdefault(level, now)
            if now - since[level] >= timedelta(minutes=HUMIDITY_ALERT_MINUTES):
                out["humidity_alert"] = level
        enabled = bool(self.entry.options.get(CONF_NOTIFY_HUMIDITY, False))
        name = zone.get(CONF_ZONE_NAME, zone_id)
        vent = {"helps": self._t("notif_vent_helps"), "worse": self._t("notif_vent_worse")}.get(out["ventilation"], "")
        self._notify_bool_transition(
            rt, "notif_hum_high", out["humidity_alert"] == "high", enabled,
            self._t("notif_humidity_high", zone=name, rh=round(rh)) + vent,
            self._t("notif_humidity_ok", zone=name, rh=round(rh)),
        )
        self._notify_bool_transition(
            rt, "notif_hum_low", out["humidity_alert"] == "low", enabled,
            self._t("notif_humidity_low", zone=name, rh=round(rh)),
            self._t("notif_humidity_ok", zone=name, rh=round(rh)),
        )
        return out

    def _floor_sensor_lost(self, zone_id: str, zone: dict, floor_temp) -> bool:
        """True, ked je senzor podlahy nastaveny, ale uz FLOOR_SENSOR_GRACE nedava
        platnu hodnotu (nedostupny / mimo DIAG_FLOOR_RANGE - napr. odpojene NTC)."""
        rt = self._rt(zone_id)
        if not zone.get(CONF_FLOOR_TEMP_ENTITY):
            rt["floor_lost_since"] = None
            return False
        ok = floor_temp is not None and DIAG_FLOOR_RANGE[0] <= floor_temp <= DIAG_FLOOR_RANGE[1]
        if ok:
            rt["floor_lost_since"] = None
            return False
        now = dt_util.now()
        if rt.get("floor_lost_since") is None:
            rt["floor_lost_since"] = now
        return now - rt["floor_lost_since"] >= FLOOR_SENSOR_GRACE

    def _resolve_season(self, zone_id: str, outdoor, vonkajsia_hranica_chladenie) -> str:
        state = self.hass.states.get(season_entity_id(zone_id))
        raw = state.state if state and state.state not in ("unknown", "unavailable") else SEASON_AUTO
        if raw != SEASON_AUTO:
            return raw
        if outdoor is not None and vonkajsia_hranica_chladenie is not None and outdoor >= vonkajsia_hranica_chladenie:
            return SEASON_CHLADENIE
        return SEASON_KURENIE

    def _compute_zone(
        self, zone_id, zone, tariff_ok, holiday_active, emergency_temp,
        krb_threshold, fireplace_temp, pv_surplus, battery_soc, outdoor, now_t, weekday,
    ) -> dict:
        climate_entity = zone[CONF_CLIMATE_ENTITY]
        climate_state = self.hass.states.get(climate_entity)
        external_temp_entity = zone.get(CONF_EXTERNAL_TEMP_ENTITY)
        if external_temp_entity:
            current_temp = self._state_float(external_temp_entity)
        else:
            current_temp = climate_state.attributes.get("current_temperature") if climate_state else None
        has_external_temp = bool(external_temp_entity)

        floor_temp = self._state_float(zone.get(CONF_FLOOR_TEMP_ENTITY))
        floor_min = self._state_float(number_entity_id(zone_id, "floor_min"), NUMBER_DEFS["floor_min"][4])
        floor_max = self._state_float(number_entity_id(zone_id, "floor_max"), NUMBER_DEFS["floor_max"][4])
        floor_hyst = self._state_float(
            number_entity_id(zone_id, "floor_hysterezia"), NUMBER_DEFS["floor_hysterezia"][4]
        ) or 0.0
        is_radiator = zone.get(CONF_ZONE_TYPE) == ZONE_TYPE_RADIATOR_FLOOR

        mode_state = self.hass.states.get(mode_entity_id(zone_id))
        mode = mode_state.state if mode_state and mode_state.state not in ("unknown", "unavailable") else MODE_AUTO

        # --- rozpoznanie prechodu do/z Vypnute (pre "posli off len raz, potom hands-off") ---
        rt = self._rt(zone_id)
        prev_raw_mode = rt.get("prev_raw_mode")
        # prev_raw_mode None = prvy prepocet po starte HA: zona vo Vypnute uz bola
        # pustena pred restartom - zariadenie (mozno rucne ovladane) nevypiname.
        release_control = mode == MODE_VYPNUTE and prev_raw_mode in (MODE_VYPNUTE, None)
        rt["prev_raw_mode"] = mode

        # --- docasne vypnutie zony (tlacidlo na karte): ako Vypnute, ale integracia
        # zariadenia drzi vypnute a po case sa vrati povodny rezim (napr. Auto).
        # Nudzova ochrana plati dalej (vyhodnocuje sa az po rezime).
        if self._zone_off_active(zone_id):
            mode = MODE_VYPNUTE
            release_control = False

        is_floor_ac = zone.get(CONF_ZONE_TYPE) == ZONE_TYPE_FLOOR_AC and zone.get(CONF_AC_ENTITY)

        # ================================================================= CHLADENIE
        if is_floor_ac:
            vonk_hranica_chl = self._state_float(
                number_entity_id(zone_id, "vonkajsia_hranica_chladenie"),
                COOLING_NUMBER_DEFS["vonkajsia_hranica_chladenie"][4],
            )
            season = self._resolve_season(zone_id, outdoor, vonk_hranica_chl)
        else:
            season = SEASON_KURENIE

        if season == SEASON_CHLADENIE:
            return self._compute_zone_cooling(
                zone_id, zone, mode, release_control, current_temp, has_external_temp,
                floor_temp, floor_min, floor_max, battery_soc, climate_entity,
            )

        # ================================================================= KURENIE (nezmenene)
        den = self._state_float(number_entity_id(zone_id, "teplota_den"), NUMBER_DEFS["teplota_den"][4])
        noc = self._state_float(number_entity_id(zone_id, "teplota_noc"), NUMBER_DEFS["teplota_noc"][4])
        min_temp = self._state_float(number_entity_id(zone_id, "teplota_min"), NUMBER_DEFS["teplota_min"][4])
        mraz = self._state_float(number_entity_id(zone_id, "teplota_mraz"), NUMBER_DEFS["teplota_mraz"][4])

        is_weekend = weekday >= 5  # 5=So, 6=Ne
        den_od_key = "den_od_vikend" if is_weekend else "den_od_tyzden"
        noc_od_key = "noc_od_vikend" if is_weekend else "noc_od_tyzden"
        den_od = self._state_time(time_entity_id(zone_id, den_od_key), TIME_DEFS[den_od_key][1])
        noc_od = self._state_time(time_entity_id(zone_id, noc_od_key), TIME_DEFS[noc_od_key][1])
        is_day = _time_in_range(now_t, den_od, noc_od)
        comfort_target = den if is_day else noc
        comfort_mode = MODE_DEN if is_day else MODE_NOC

        presence = any(
            self.hass.states.is_state(p, "home") for p in zone.get(CONF_PRESENCE_ENTITIES, [])
        ) or any(
            self.hass.states.is_state(p, "on") for p in zone.get(CONF_MANUAL_PRESENCE_ENTITIES, [])
        )

        # --- usporne funkcie (zapinaju sa globalne, zona ich moze vypnut prepinacom) ---
        ctx = self._eco_ctx or {}
        zone_eco = self._state_bool(switch_entity_id(zone_id, "usporne_funkcie"), True)
        eco_info: dict = {"povolene": zone_eco}
        arriving = False
        if zone_eco and self._eco_on("eco_prichod") and ctx.get("arriving") and not presence:
            persons = [p for p in zone.get(CONF_PRESENCE_ENTITIES, []) if not p.startswith("input_")]
            if not persons or set(persons) & ctx["arriving"]:
                presence = arriving = True
        coming_home = self._coming_home_active() and not presence
        if coming_home:
            presence = arriving = True
        eco_info["prichod"] = arriving
        house_away = bool(zone_eco and self._eco_on("eco_nepritomnost") and ctx.get("house_away") and not presence)
        eco_info["nepritomnost"] = house_away

        predkurenie_povolene = self._state_bool(switch_entity_id(zone_id, "predkurenie_povolene"), True)
        predkurenie_od = self._state_time(time_entity_id(zone_id, "predkurenie_od"), TIME_DEFS["predkurenie_od"][1])
        predkurenie_do = self._state_time(time_entity_id(zone_id, "predkurenie_do"), TIME_DEFS["predkurenie_do"][1])
        preheat_active = (
            predkurenie_povolene and weekday < 5 and _time_in_range(now_t, predkurenie_od, predkurenie_do)
        )
        # Dynamicke predkurenie: zaciatok dna (ked je niekto doma) a predkurenia pred prichodom
        # sa posunu skor o naucenu dobu nabehu - aby bolo teplo uz v case zaciatku.
        # predpoved mrazu: nabeh sa odhadne pre najnizsiu teplotu v najblizsich hodinach
        outdoor_pre = outdoor
        fc = ctx.get("forecast") or {}
        if zone_eco and self._eco_on("eco_mraz") and fc.get("min_temp") is not None and outdoor is not None:
            if fc["min_temp"] < outdoor:
                outdoor_pre = fc["min_temp"]
                eco_info["mraz_predpoved"] = fc["min_temp"]
        dyn = self._dynamic_preheat(
            zone_id, current_temp, den, outdoor_pre, den_od, predkurenie_od,
            predkurenie_povolene and weekday < 5 and not house_away, presence,
        )
        if dyn["day_early"] and not is_day:
            is_day, comfort_target, comfort_mode = True, den, MODE_DEN
        if dyn["preheat_early"]:
            preheat_active = True
        if house_away:
            preheat_active = False          # nikto doma dlhsie - predkurenie pre prazdny dom nie

        # optimalne vypnutie: denny komfort skonci skor, podlaha/izba dobehne do noci
        dobeh_until = None
        if zone_eco and self._eco_on("eco_dobeh") and mode == MODE_AUTO and is_day and not dyn["day_early"] and noc < den:
            rate = eco.cooling_rate(self._coast_records(zone_id), outdoor)
            max_min = self._eco_num("eco_dobeh_max")
            lead = eco.optimal_stop_lead(rate, self._eco_num("eco_dobeh_pokles"), max_min, max_min / 2)
            eco_info["dobeh_min"] = lead
            eco_info["chladnutie_c_h"] = round(rate, 2) if rate is not None else None
            now_dt = dt_util.now()
            noc_dt = now_dt.replace(hour=noc_od.hour, minute=noc_od.minute, second=0, microsecond=0)
            if noc_dt <= now_dt:
                noc_dt += timedelta(days=1)
            if 0 < (noc_dt - now_dt).total_seconds() / 60 <= lead:
                is_day, comfort_target, comfort_mode = False, noc, MODE_NOC
                dobeh_until = noc_dt
        eco_info["dobeh"] = dobeh_until is not None
        warmup_ctx = (
            "predkurenie" if preheat_active and not presence
            else "rano" if dyn["day_early"] or (is_day and 0 <= _minutes_since(now_t, den_od) < 180)
            else "ine"
        )

        vonkajsia_hranica = self._state_float(
            number_entity_id(zone_id, "vonkajsia_hranica"), NUMBER_DEFS["vonkajsia_hranica"][4]
        )
        cold_outdoor_active = (
            outdoor is not None and vonkajsia_hranica is not None and outdoor <= vonkajsia_hranica
        )
        if house_away:
            cold_outdoor_active = False     # mraz: prazdny dom drzi Min (nudzova ochrana plati dalej)
        cold_target = None
        if zone_eco and self._eco_on("eco_mraz_mierny"):
            cold_target = min(comfort_target, (min_temp or 0) + self._eco_num("eco_mraz_plus"))

        boost_until = rt.get("boost_until")
        boost_active = boost_until is not None and dt_util.now() < boost_until
        if boost_until is not None and not boost_active:
            rt["boost_until"] = None  # boost prave vyprsal
            rt.pop("boost_target", None)
            rt.pop("boost_override_tariff", None)
        # ciel boostu: zvolena teplota, inak denna (aj v noci - predohrev pri prichode)
        boost_target = rt.get("boost_target")
        if boost_target is None:
            boost_target = den

        # --- 4/5: manualny rezim / auto (bez bezpecnostnych vrstiev) ---
        target, heating_allowed, reason, effective_mode = self._resolve_target(
            mode, den, noc, min_temp, mraz, comfort_target, comfort_mode,
            presence, preheat_active, cold_outdoor_active, holiday_active, boost_active,
            cold_outdoor_target=cold_target,
        )
        if mode == MODE_AUTO and not boost_active and not holiday_active:
            if coming_home:
                reason = self._t("reason_coming_home", time=dt_util.as_local(self._coming_home_until).strftime("%H:%M"))
            elif arriving:
                reason = self._t("reason_eco_arrival")
            elif dobeh_until is not None and (presence or preheat_active):
                reason = self._t("reason_eco_dobeh", time=noc_od.strftime("%H:%M"))
            elif house_away and effective_mode == MODE_MIN:
                reason = self._t("reason_eco_away")
        if boost_active:
            target = boost_target
            effective_mode = MODE_DEN
            reason = self._t("reason_boost_until", temp=f"{boost_target:g}",
                             time=dt_util.as_local(boost_until).strftime("%H:%M"))

        if (dyn["day_early"] or dyn["preheat_early"]) and mode == MODE_AUTO and not boost_active and not holiday_active:
            reason = self._t(
                "reason_auto_dyn_preheat", lead=dyn["lead"],
                start=(den_od if dyn["day_early"] else predkurenie_od).strftime("%H:%M"),
            )

        # --- 1: TARIFA ---
        tariff_blocked = False
        if not tariff_ok and not (boost_active and rt.get("boost_override_tariff")):
            heating_allowed = False
            tariff_blocked = True
            reason = self._t("reason_tariff_blocked")

        # --- 2b: VYPADOK SENZORA PODLAHY (vyhodnoti sa pred ochranou max.) ---
        # Bez platnej teploty podlahy nefunguje ochrana max. podlahy. Po FLOOR_SENSOR_GRACE
        # sa podlahovka vypne: zona typu floor cela, floor_ac a radiator_floor len podlaha
        # (klima / radiator kuria dalej). Nudzova protimrazova ochrana ma prednost.
        floor_sensor_lost = self._floor_sensor_lost(zone_id, zone, floor_temp)
        floor_only_zone = not is_radiator and not is_floor_ac
        floor_lost_blocks_zone = floor_sensor_lost and floor_only_zone

        # --- 2: BEZPECNOST PODLAHY (s hysterezou) ---
        # Vypne na floor_max a znova povoli az pod floor_max - hystereza, aby rele
        # necvakalo dokola okolo jednej hodnoty.
        if floor_temp is not None and floor_max is not None:
            if floor_temp >= floor_max:
                rt["floor_blocked"] = True
            elif floor_temp <= floor_max - floor_hyst:
                rt["floor_blocked"] = False
        elif not zone.get(CONF_FLOOR_TEMP_ENTITY) or floor_sensor_lost:
            # bez senzora / po vyhodnoteni vypadku (ochranu preberie floor_sensor_lost)
            rt["floor_blocked"] = False
        # Kratky vypadok senzora (do FLOOR_SENSOR_GRACE): blokaciu z prehriatia si
        # pamatame - nevieme, ci podlaha uz vychladla.
        floor_override = bool(rt.get("floor_blocked"))
        # Pri radiator_floor blokuje prehriata podlaha len podlahu, radiator kuri dalej.
        # Pri floor_ac rovnako: klima kuri dalej, podlaha sa nezapne (_apply_floor_ac).
        floor_blocks_zone = floor_override and not is_radiator and not is_floor_ac
        if floor_blocks_zone:
            heating_allowed = False
            if floor_temp is None:
                reason = self._t("reason_floor_sensor_lost")
            elif floor_temp >= floor_max:
                reason = self._t("reason_floor_stop", floor_temp=floor_temp, floor_max=floor_max)
            else:
                reason = self._t(
                    "reason_floor_wait", floor_temp=floor_temp, resume=round(floor_max - floor_hyst, 1)
                )
        if floor_lost_blocks_zone:
            heating_allowed = False
            reason = self._t("reason_floor_sensor_lost")

        # --- 3: KRB ---
        krb_override = False
        use_krb = self._state_bool(switch_entity_id(zone_id, "reaguj_na_krb"), zone.get(CONF_USE_FIREPLACE_GUARD, False))
        if (
            use_krb and mode != MODE_VYPNUTE      # vypnuta zona nekuri aj tak - dovod ostane "Vypnute"
            and fireplace_temp is not None
            and krb_threshold is not None and fireplace_temp >= krb_threshold
        ):
            heating_allowed = False
            krb_override = True
            # krb_threshold je ucinna hranica (pocas krbu znizena o hysterezu);
            # v texte nastavena hranica, pri drzani hysterezou kedy sa kurenie vrati
            krb_set = self.entry.options.get(CONF_KRB_THRESHOLD, DEFAULT_FIREPLACE_THRESHOLD)
            if krb_set is not None and fireplace_temp < float(krb_set):
                reason = self._t("reason_krb_hold", fireplace_temp=f"{fireplace_temp:g}",
                                 krb_threshold=f"{float(krb_set):g}", resume=f"{krb_threshold:g}")
            else:
                reason = self._t("reason_krb_stop", fireplace_temp=f"{fireplace_temp:g}",
                                 krb_threshold=f"{float(krb_set if krb_set is not None else krb_threshold):g}")

        # --- 0.5: FVE PREBYTOK (preraza TARIFU aj KRB, nie ochranu podlahy) ---
        # Akumulacia: ciel sa pri trvajucom prebytku postupne zvysuje az do max. teploty
        # zony. Krb sa pocas kurenia z prebytku neberie do uvahy (teplota pri krbe nad
        # hranicou zonu nevypne) - energia z FVE je zadarmo. Klima aj podlaha kuria
        # normalne. Zony, ktore z prebytku nekuria, krb dalej vypina.
        pv_active = False
        pv_krb_ignored = False
        pv_acc = None
        use_fve = self._state_bool(switch_entity_id(zone_id, "vyuzi_fve_prebytok"), True)
        if (
            pv_surplus and use_fve and mode != MODE_VYPNUTE
            and not floor_blocks_zone and not floor_lost_blocks_zone
        ):
            heating_allowed = True
            pv_acc = self._pv_accumulation(zone_id, comfort_target, current_temp)
            target = pv_acc["target"]
            effective_mode = comfort_mode
            reason = (
                self._t("reason_pv_accumulate", target=f"{pv_acc['target']:g}", max=f"{pv_acc['max']:g}")
                if pv_acc["enabled"] else self._t("reason_pv_active")
            )
            pv_active = True
            if boost_active and boost_target > (target or 0):
                # boost na vyssiu teplotu nez akumulacia z FVE - plati boost
                target = boost_target
                reason = self._t("reason_boost_until", temp=f"{boost_target:g}",
                                 time=dt_util.as_local(boost_until).strftime("%H:%M"))
            if krb_override:
                krb_override = False
                pv_krb_ignored = True
                reason += self._t("reason_pv_krb_ignored")
        else:
            rt["pv_acc"] = None

        # --- 0: NUDZOVA OCHRANA (prerazi TARIFU, nie floor/krb) ---
        emergency_active = False
        if (
            current_temp is not None and emergency_temp is not None and current_temp < emergency_temp
            and not floor_blocks_zone and not krb_override
        ):
            heating_allowed = True
            target = max(target or 0, emergency_temp + 1)
            reason = self._t("reason_emergency", current_temp=current_temp, emergency_temp=emergency_temp)
            emergency_active = True

        # Vypnute inak zariadenie uplne pusti (release_control). Protimrazova ochrana
        # vsak plati aj tu: pocas nej zonu riadime a po jej skonceni raz posleme off,
        # az potom ju znova pustime.
        # Boost vo Vypnute zonu docasne riadi; po jeho skonceni sa raz posle off.
        if mode == MODE_VYPNUTE:
            if emergency_active or boost_active:
                release_control = False
                rt["off_emergency"] = True
            elif rt.pop("off_emergency", False):
                release_control = False

        self._maybe_notify(zone_id, zone[CONF_ZONE_NAME], mode, floor_override, floor_temp, preheat_active, cold_outdoor_active, presence)

        # --- MIN. TEPLOTA PODLAHY: podlaha nabehne pod floor_min aj ked je vzduch teply ---
        use_floor_min = self._state_bool(
            switch_entity_id(zone_id, "udrzat_min_podlahy"), zone.get(CONF_USE_FLOOR_MIN, is_radiator)
        )
        if (
            use_floor_min and heating_allowed and not floor_override and floor_temp is not None
            and floor_min is not None and effective_mode != MODE_MRAZ and not holiday_active
        ):
            if floor_temp < floor_min:
                rt["floor_guard"] = True
            elif floor_temp >= floor_min + floor_hyst:
                rt["floor_guard"] = False
        else:
            rt["floor_guard"] = False
        floor_guard = bool(rt.get("floor_guard"))

        device_mode = "heat" if heating_allowed else "off"

        return {
            "name": zone[CONF_ZONE_NAME],
            "zone_type": zone.get(CONF_ZONE_TYPE, "floor"),
            "season": SEASON_KURENIE,
            "floor_guard": floor_guard,
            "floor_hysterezia": floor_hyst,
            "pv_target": comfort_target,
            "dyn_preheat": dyn,
            "warmup_ctx": warmup_ctx,
            "radiator_entity": zone.get(CONF_RADIATOR_ENTITY),
            "mode": mode,
            "effective_mode": effective_mode,
            "current_temperature": current_temp,
            "has_external_temp": has_external_temp,
            "target_temperature": target,
            "device_mode": device_mode,
            "floor_temperature": floor_temp,
            "floor_min": floor_min,
            "floor_max": floor_max,
            "outdoor_temperature": outdoor,
            "cold_outdoor_active": cold_outdoor_active,
            "heating_allowed": heating_allowed,
            "floor_override": floor_override,
            "floor_sensor_lost": floor_sensor_lost,
            "pv_krb_ignored": pv_krb_ignored,
            "pv_acc_target": pv_acc["target"] if pv_acc and pv_acc["enabled"] else None,
            "pv_acc_since": rt["pv_acc"]["since"].isoformat() if pv_acc and pv_acc["enabled"] and rt.get("pv_acc") else None,
            "pv_acc_max": pv_acc["max"] if pv_acc else None,
            "krb_override": krb_override,
            "emergency_active": emergency_active,
            "pv_active": pv_active,
            "tariff_blocked": tariff_blocked,
            "boost_active": boost_active,
            "eco": eco_info,
            "min_temp": min_temp,
            "boost_until": boost_until.isoformat() if boost_active else None,
            "boost_target": boost_target if boost_active else None,
            "release_control": release_control,
            "reason": reason,
            "climate_entity": climate_entity,
            "ac_entity": zone.get(CONF_AC_ENTITY),
            "is_day": is_day,
        }

    @staticmethod
    def _min_switch(rt: dict, key: str, prev, want: bool) -> bool:
        """Ochrana kompresora klimy: teplomer s krokom 0,5 °C (alebo SOC baterky okolo
        hranice) skace a pri malej hystereze by klima zapinala/vypinala kazdu minutu.
        Prva decizia plati hned, kazda dalsia zmena az po AC_MIN_SWITCH_MIN minutach."""
        stamp = f"{key}_switched_at"
        if prev is None:
            rt[stamp] = dt_util.now()
        elif want != prev:
            since = rt.get(stamp)
            if since is not None and dt_util.now() - since < timedelta(minutes=AC_MIN_SWITCH_MIN):
                return prev
            rt[stamp] = dt_util.now()
        return want

    def _compute_zone_cooling(
        self, zone_id, zone, mode, release_control, current_temp, has_external_temp,
        floor_temp, floor_min, floor_max, battery_soc, climate_entity,
    ) -> dict:
        """Chladenie: baterka FVE musi byt nad hranicou (podmienka na to, ci sa smie
        vobec chladit) A ak ma zona externy teplomer, ten s hysterezou rozhoduje kedy
        AC realne bezi (rovnaky princip ako pri kureni - 'teplota_chladenie' sluzi
        zaroven ako ciel pre hysterezu aj ako fyzicky setpoint poslany do AC).
        Podlaha nikdy nebezi (nevie chladit)."""
        rt = self._rt(zone_id)

        if mode == MODE_VYPNUTE:
            cooling_allowed = False
            target = None
            reason = self._t("reason_off_mode")
            rt["cool_running"] = False
        else:
            threshold = self._state_float(
                number_entity_id(zone_id, "bateria_hranica_chladenie"),
                COOLING_NUMBER_DEFS["bateria_hranica_chladenie"][4],
            )
            cool_target = self._state_float(
                number_entity_id(zone_id, "teplota_chladenie"),
                COOLING_NUMBER_DEFS["teplota_chladenie"][4],
            )
            battery_ok = battery_soc is not None and threshold is not None and battery_soc >= threshold
            prev = rt.get("cool_running")
            if not battery_ok:
                # baterka ma prednost - vypne hned, ale opatovne zapnutie caka min. pauzu
                if prev:
                    rt["cool_switched_at"] = dt_util.now()
                cooling_allowed = rt["cool_running"] = False
                target = None
                if battery_soc is None:
                    reason = self._t("reason_cool_no_battery")
                else:
                    reason = self._t("reason_cool_battery_low", battery=battery_soc, threshold=threshold)
            elif has_external_temp and current_temp is not None and cool_target is not None:
                hysterezia = self._state_float(
                    number_entity_id(zone_id, "ac_hysterezia"), AC_NUMBER_DEFS["ac_hysterezia"][4]
                )
                want = True if prev is None else prev
                if current_temp <= cool_target - hysterezia:
                    want = False
                elif current_temp >= cool_target + hysterezia:
                    want = True
                # inak (v pasme hysterezie) - necha predchadzajuci stav bezo zmeny
                cooling_allowed = rt["cool_running"] = self._min_switch(rt, "cool", prev, want)
                target = cool_target
                if cooling_allowed:
                    reason = self._t(
                        "reason_cool_temp_active", current_temp=current_temp, target=cool_target, battery=battery_soc
                    )
                else:
                    reason = self._t("reason_cool_temp_satisfied", current_temp=current_temp, target=cool_target)
            else:
                cooling_allowed = rt["cool_running"] = self._min_switch(rt, "cool", prev, True)
                target = cool_target
                reason = self._t("reason_cool_battery_ok", battery=battery_soc, threshold=threshold)

        device_mode = "cool" if cooling_allowed else "off"
        self._maybe_notify_cooling(zone_id, zone[CONF_ZONE_NAME], cooling_allowed, battery_soc, target)

        return {
            "name": zone[CONF_ZONE_NAME],
            "zone_type": zone.get(CONF_ZONE_TYPE, "floor"),
            "season": SEASON_CHLADENIE,
            "mode": mode,
            "effective_mode": None,
            "current_temperature": current_temp,
            "has_external_temp": has_external_temp,
            "target_temperature": target,
            "device_mode": device_mode,
            "floor_temperature": floor_temp,
            "floor_min": floor_min,
            "floor_max": floor_max,
            "outdoor_temperature": None,
            "cold_outdoor_active": False,
            "heating_allowed": False,
            "floor_override": False,
            "krb_override": False,
            "emergency_active": False,
            "pv_active": False,
            "tariff_blocked": False,
            "boost_active": False,
            "release_control": release_control,
            "reason": reason,
            "climate_entity": climate_entity,
            "ac_entity": zone.get(CONF_AC_ENTITY),
            "is_day": None,
        }

    def _resolve_target(
        self, mode, den, noc, min_temp, mraz, comfort_target, comfort_mode,
        presence, preheat_active, cold_outdoor_active, holiday_active, boost_active,
        cold_outdoor_target=None,
    ):
        """Vrati (target, heating_allowed, reason, effective_mode) - BEZ tarify/floor/krb/emergency,
        tie sa aplikuju az v _compute_zone ako vrstvy nad vysledkom tejto funkcie."""
        if boost_active:
            return comfort_target, True, self._t("reason_boost"), comfort_mode

        if mode == MODE_VYPNUTE:
            return mraz, False, self._t("reason_off_mode"), MODE_VYPNUTE
        if mode == MODE_DEN:
            return den, True, self._t("reason_manual_day"), MODE_DEN
        if mode == MODE_NOC:
            return noc, True, self._t("reason_manual_night"), MODE_NOC
        if mode == MODE_MIN:
            return min_temp, True, self._t("reason_manual_min"), MODE_MIN
        if mode == MODE_MRAZ:
            return mraz, True, self._t("reason_manual_frost"), MODE_MRAZ

        # MODE_AUTO
        comfort_mode_label = self._t("mode_day") if comfort_mode == MODE_DEN else self._t("mode_night")
        if holiday_active:
            return min_temp, True, self._t("reason_auto_holiday"), MODE_MIN
        if presence:
            return comfort_target, True, self._t("reason_auto_presence", mode=comfort_mode_label), comfort_mode
        if preheat_active:
            return comfort_target, True, self._t("reason_auto_preheat", mode=comfort_mode_label), comfort_mode
        if cold_outdoor_active:
            if cold_outdoor_target is not None and cold_outdoor_target < comfort_target:
                # mierny utlm v mraze: Min + X namiesto plneho komfortu pre prazdnu izbu
                return cold_outdoor_target, True, self._t(
                    "reason_eco_cold_mild", t=f"{cold_outdoor_target:g}"), MODE_MIN
            return comfort_target, True, self._t("reason_auto_cold_outdoor", mode=comfort_mode_label), comfort_mode
        return min_temp, True, self._t("reason_auto_away"), MODE_MIN

    # ---------------------------------------------------------------- notifikacie

    def _notify_bool_transition(self, state_dict: dict, key: str, active: bool, enabled: bool, start_msg: str, stop_msg: str | None) -> None:
        """Generciky helper: posle start_msg pri prechode False->True a stop_msg
        (ak je zadana) pri prechode True->False. Pocas ochranneho okna po starte HA
        len ticho zaznamena zakladny stav, bez posielania."""
        if dt_util.now() - self._startup_time < NOTIFY_STARTUP_GRACE:
            state_dict[key] = active
            return
        prev = state_dict.get(key, False)
        if active != prev and enabled:
            msg = start_msg if active else stop_msg
            if msg:
                self.hass.async_create_task(self._notify(msg))
        state_dict[key] = active

    def _maybe_notify(
        self, zone_id: str, zone_name: str, mode: str,
        floor_override: bool, floor_temp, preheat_active: bool, cold_outdoor_active: bool, presence: bool,
    ) -> None:
        rt = self._rt(zone_id)
        opt = self.entry.options

        # Manualne Vypnute - podlaha/predkurenie/vonkajsia hranica su tu ocakavane
        # a nerelevantne (kurenie je aj tak vypnute z vlastnej vole).
        is_vypnute = mode == MODE_VYPNUTE

        floor_temp_str = f"{floor_temp}\u00b0C" if floor_temp is not None else "?"
        self._notify_bool_transition(
            rt, "notif_floor", floor_override and not is_vypnute, opt.get(CONF_NOTIFY_FLOOR, True),
            self._t("notif_floor_start", zone=zone_name, temp=floor_temp_str),
            self._t("notif_floor_stop", zone=zone_name),
        )
        # "Predkurenie ukoncene" ma zmysel len ak sa tym realne nieco meni (nikto nie
        # je doma -> kurenie sa stiahne na Min). Ak je niekto doma, dovod kurenia sa
        # len ticho zmenil na "pritomnost" - nema zmysel o tom notifikovat.
        preheat_stop_msg = None if presence else self._t("notif_preheat_stop", zone=zone_name)
        self._notify_bool_transition(
            rt, "notif_preheat", preheat_active and not is_vypnute, opt.get(CONF_NOTIFY_PREHEAT, True),
            self._t("notif_preheat_start", zone=zone_name),
            preheat_stop_msg,
        )
        self._notify_bool_transition(
            rt, "notif_cold_outdoor", cold_outdoor_active and not is_vypnute, opt.get(CONF_NOTIFY_COLD_OUTDOOR, True),
            self._t("notif_cold_outdoor_start", zone=zone_name),
            self._t("notif_cold_outdoor_stop", zone=zone_name),
        )

    def _maybe_notify_cooling(self, zone_id: str, zone_name: str, cooling_active: bool, battery_soc, target) -> None:
        rt = self._rt(zone_id)
        battery_str = f"{battery_soc}%" if battery_soc is not None else "?"
        target_str = f"{target}\u00b0C" if target is not None else "?"
        self._notify_bool_transition(
            rt, "notif_cooling", cooling_active, self.entry.options.get(CONF_NOTIFY_COOLING, True),
            self._t("notif_cooling_start", zone=zone_name, battery=battery_str, target=target_str),
            self._t("notif_cooling_stop", zone=zone_name),
        )

    def _maybe_notify_ac_backup(self, zone_id: str, zone_name: str, floor_engaged: bool) -> None:
        rt = self._rt(zone_id)
        self._notify_bool_transition(
            rt, "notif_ac_backup", floor_engaged, self.entry.options.get(CONF_NOTIFY_AC_BACKUP, True),
            self._t("notif_ac_backup_start", zone=zone_name),
            self._t("notif_ac_backup_stop", zone=zone_name),
        )

    def _process_global_notifications(self, tariff_ok: bool, holiday_active: bool, zones_data: dict) -> None:
        opt = self.entry.options
        grace = dt_util.now() - self._startup_time < NOTIFY_STARTUP_GRACE

        tariff_blocked = not tariff_ok
        if grace:
            self._global_rt["tariff_blocked"] = tariff_blocked
        elif tariff_blocked != self._global_rt["tariff_blocked"]:
            if opt.get(CONF_NOTIFY_TARIFF, True):
                msg = self._t("notif_tariff_start") if tariff_blocked else self._t("notif_tariff_stop")
                self.hass.async_create_task(self._notify(msg))
            self._global_rt["tariff_blocked"] = tariff_blocked

        if grace:
            self._global_rt["holiday_active"] = holiday_active
        elif holiday_active != self._global_rt["holiday_active"]:
            if opt.get(CONF_NOTIFY_HOLIDAY, True):
                msg = self._t("notif_holiday_start") if holiday_active else self._t("notif_holiday_stop")
                self.hass.async_create_task(self._notify(msg))
            self._global_rt["holiday_active"] = holiday_active

        krb_zones = {
            z["name"] for z in zones_data.values() if z.get("krb_override") and z.get("mode") != MODE_VYPNUTE
        }
        if grace:
            self._global_rt["krb_zones"] = krb_zones
        elif krb_zones != self._global_rt["krb_zones"]:
            if opt.get(CONF_NOTIFY_KRB, True):
                msg = (
                    self._t("notif_krb_start", zones=", ".join(sorted(krb_zones)))
                    if krb_zones else self._t("notif_krb_stop")
                )
                self.hass.async_create_task(self._notify(msg))
            self._global_rt["krb_zones"] = krb_zones

        emergency_zones = {z["name"] for z in zones_data.values() if z.get("emergency_active")}
        if grace:
            self._global_rt["emergency_zones"] = emergency_zones
        elif emergency_zones != self._global_rt["emergency_zones"]:
            if opt.get(CONF_NOTIFY_EMERGENCY, True):
                msg = (
                    self._t("notif_emergency_start", zones=", ".join(sorted(emergency_zones)))
                    if emergency_zones else self._t("notif_emergency_stop")
                )
                self.hass.async_create_task(self._notify(msg))
            self._global_rt["emergency_zones"] = emergency_zones

    async def _notify(self, message: str) -> None:
        """Posle spravu na vsetky ciele - kazdy zvlast a s cakanim na vysledok.

        Pri blocking=False by chyba (napr. vypnuta TV: Host is unreachable) vznikla
        az v ulohe sluzby, mimo nasho try/except, a plnila by log tracebackmi. Takto
        sa kazdy ciel vybavi zvlast a ostatne ciele spravu dostanu normalne.
        Nedostupny ciel (stav unavailable, vypnute zariadenie, chyba spojenia) je
        bezna situacia - preskoci sa len s debug zaznamom. Varovanie (najviac raz za
        hodinu na ciel) ostava len pre ine chyby, napr. zle nastaveny ciel."""
        entity_ids = self.entry.options.get(CONF_NOTIFY_ENTITY)
        if not entity_ids:
            return
        if isinstance(entity_ids, str):
            entity_ids = [entity_ids]
        await asyncio.gather(*(self._notify_one(e, message) for e in entity_ids))

    async def _notify_one(self, entity_id: str, message: str) -> None:
        state = self.hass.states.get(entity_id)
        if state is not None and state.state == STATE_UNAVAILABLE:
            _LOGGER.debug("Notifikacia na %s preskocena: ciel je nedostupny", entity_id)
            return
        try:
            async with asyncio.timeout(NOTIFY_TIMEOUT):
                await self.hass.services.async_call(
                    "notify", "send_message", {"entity_id": entity_id, "message": message}, blocking=True,
                )
        except Exception as err:  # noqa: BLE001 - ziadny ciel nesmie zhodit ostatne
            if _is_unreachable_error(err):
                _LOGGER.debug("Notifikacia na %s sa nedorucila, ciel je nedostupny: %s", entity_id, err or type(err).__name__)
                return
            self._log_notify_fail(entity_id, err)

    def _log_notify_fail(self, entity_id: str, err) -> None:
        now = dt_util.now()
        last = self._notify_fail_logged.get(entity_id)
        if last is None or now - last >= timedelta(hours=1):
            self._notify_fail_logged[entity_id] = now
            _LOGGER.warning("Notifikaciu sa nepodarilo dorucit na %s: %s", entity_id, err or type(err).__name__)

    # ---------------------------------------------------------------- aplikacia na zariadenia

    def _device_action(self, entity_id) -> str | None:
        """hvac_action, ktory hlasi samotne zariadenie (Daikin, termostat podlahy).
        None, ak ho zariadenie nehlasi - vtedy sa stav odvodi z nasho prikazu."""
        if not entity_id:
            return None
        state = self.hass.states.get(entity_id)
        if state is None:
            return None
        action = state.attributes.get("hvac_action")
        return str(action) if action else None

    def _resolve_action(self, entities: list, we_run_it: bool, running_value: str) -> str:
        """Skutocny stav zony: running_value ('heating'/'cooling') alebo 'idle'.

        Ak niektore zo zariadeni hlasi vlastny hvac_action, ma prednost (to je
        realita - napr. termostat uz dosiahol teplotu a rele je vypnute).
        Inak sa vychadza z toho, co integracia prave zariadeniu prikazala."""
        # 1) merac prikonu zdroja = najspolahlivejsi udaj (rele naozaj zopnute)
        measured = [m for m in (self._meter_on(self._device_meter(e)) for e in entities) if m is not None]
        if measured:
            return running_value if any(measured) else "idle"
        reported = [a for a in (self._device_action(e) for e in entities) if a]
        if reported:
            return running_value if running_value in reported else "idle"
        if not we_run_it:
            return "idle"
        # Zariadenie stav nehlasi - odhad z jeho vlastnej teploty a setpointu.
        # Termostat, ktory uz ma svoju teplotu, nekuri, aj ked je kurenie povolene.
        demands = [d for d in (self._device_demand(e, running_value) for e in entities) if d is not None]
        if demands:
            return running_value if any(demands) else "idle"
        return running_value

    def _device_demand(self, entity_id, running_value: str) -> bool | None:
        """True = zariadenie podla vlastnej teploty este pracuje, False = uz ma
        svoju teplotu, None = nevieme (chyba teplota alebo setpoint)."""
        state = self.hass.states.get(entity_id) if entity_id else None
        if state is None:
            return None
        try:
            cur = float(state.attributes.get("current_temperature"))
            tgt = float(state.attributes.get("temperature"))
        except (TypeError, ValueError):
            return None
        return cur > tgt if running_value == "cooling" else cur < tgt

    async def _async_apply(self) -> None:
        for zone_id, zdata in self.data["zones"].items():
            if zdata["release_control"]:
                zdata["actual_action"] = "off"
                zdata["src_cmd"] = {}      # zariadenie riadi pouzivatel - merace nekontrolujeme
                continue  # Vypnute uz dlhsie - nechavame zariadenie uplne na pokoji

            if zdata.get("emergency_active"):
                # protimrazova ochrana ma prednost pred rucnym prevzatim (aj rucne
                # nastavenych 5 °C na termostate by ju inak zablokovalo)
                self._clear_manual(zone_id)
            if self._manual_check(zone_id, zdata):
                continue  # pouzivatel zmenil zariadenie rucne - na chvilu mu nic neposielame

            if zdata["zone_type"] == ZONE_TYPE_FLOOR_AC and zdata.get("ac_entity"):
                if zdata["season"] == SEASON_CHLADENIE:
                    await self._apply_device(zdata["ac_entity"], zdata["device_mode"], zdata["target_temperature"])
                    await self._apply_device(zdata["climate_entity"], "off", None)  # podlaha nikdy nechladi
                    zdata["heat_source"] = (
                        self._t("source_ac") if zdata["device_mode"] == "cool" else self._t("source_none")
                    )
                    zdata["actual_action"] = self._resolve_action(
                        [zdata["ac_entity"]], zdata["device_mode"] == "cool", "cooling"
                    )
                    zdata["src_cmd"] = {"ac": zdata["device_mode"] == "cool", "floor": False}
                else:
                    await self._apply_floor_ac(zone_id, zdata)
            elif zdata["zone_type"] == ZONE_TYPE_RADIATOR_FLOOR:
                await self._apply_radiator_floor(zone_id, zdata)
            else:
                guard = bool(zdata.get("floor_guard")) and zdata["heating_allowed"]
                # Min. teplota podlahy: termostat dostane max. podlahy ako setpoint, aby
                # kuril aj ked je vzduch teply; hranice drzi nasa hystereza.
                setpoint = zdata.get("floor_max") if guard else zdata["target_temperature"]
                await self._apply_device(zdata["climate_entity"], zdata["device_mode"], setpoint)
                zdata["heat_source"] = (
                    self._t("source_floor_min") if guard
                    else self._t("source_floor") if zdata["heating_allowed"] else self._t("source_none")
                )
                zdata["actual_action"] = self._resolve_action(
                    [zdata["climate_entity"]], zdata["heating_allowed"], "heating"
                )
                zdata["src_cmd"] = {"floor": bool(zdata["heating_allowed"])}

        for zone_id, zdata in self.data["zones"].items():
            self._diag_dynamic_and_notify(zone_id, zdata)
            self._warmup_track(zone_id, zdata)
            self._coast_track(zone_id, zdata)

        # _apply_* vyssie MENI data (napr. heat_source), ktore uz boli raz oznamene
        # entitam pri poslednom self.async_set_updated_data(). Bez tohto volania by
        # sa tato zmena nikdy nedostala do stavu entit (napr. "Zdroj: ..." na karte)
        # az do dalsieho, uplne nesuvisieho prepoctu.
        self.async_update_listeners()

    async def _apply_device(self, entity_id: str, hvac_mode: str, target) -> None:
        state = self.hass.states.get(entity_id)
        # Nedostupne zariadenie prikaz aj tak nevykona - len by sa pri kazdom
        # prepocte (kazde 2 s pri zmenach) zapisovala chyba do logu.
        if state is None or state.state in ("unavailable", "unknown"):
            return
        sent = False
        if state.state != hvac_mode:
            await self.hass.services.async_call(
                "climate", "set_hvac_mode", {"entity_id": entity_id, "hvac_mode": hvac_mode}, blocking=False,
            )
            sent = True
        if hvac_mode != "off" and target is not None:
            # mimo rozsahu zariadenia by ho zariadenie orezalo a vyzeralo by to ako rucna zmena
            try:
                lo, hi = state.attributes.get("min_temp"), state.attributes.get("max_temp")
                if lo is not None:
                    target = max(float(lo), float(target))
                if hi is not None:
                    target = min(float(hi), float(target))
            except (TypeError, ValueError):
                pass
            # Zariadenie berie ciel len v svojom kroku (Daikin 1 °C, termostat 0,5 °C).
            # Bez zaokruhlenia by 21,5 °C na Daikine (ulozi 22) vyzeralo ako rozdiel
            # a prikaz by sa posielal pri kazdom prepocte dokola.
            try:
                step = float(state.attributes.get("target_temp_step") or 0)
            except (TypeError, ValueError):
                step = 0
            if step > 0:
                target = round(round(float(target) / step) * step, 2)
            current_target = state.attributes.get("temperature")
            try:
                same = current_target is not None and abs(float(current_target) - float(target)) < 0.01
            except (TypeError, ValueError):
                same = False
            if not same:
                await self.hass.services.async_call(
                    "climate", "set_temperature", {"entity_id": entity_id, "temperature": target}, blocking=False,
                )
                sent = True
        self._record_cmd(entity_id, hvac_mode, None if hvac_mode == "off" else target, sent)

    async def _apply_floor_ac(self, zone_id: str, zdata: dict) -> None:
        """KURENIE v zone typu floor_ac: AC je vzdy prioritny zdroj. Podlaha nastupi
        ako dokurovanie, ak AC nestiha dlhsie ako 'ac_priorita_minuty' o viac ako
        'ac_priorita_rozdiel' stupnov.

        Pevny AC setpoint + nasa vlastna hysterezia (namiesto spoliehania sa na
        regulaciu samotnej AC jednotky) sa pouzije, ak ma zona bud externy teplomer
        (vlastny senzor AC je nepresny), ALEBO ak je zapnuty prepinac
        'pouzit_pevny_ac_setpoint' (uzivatel chce pevny setpoint aj s vlastnym
        senzorom AC, napr. ked AC ignoruje svoj vlastny cielovy setpoint)."""
        ac_entity = zdata["ac_entity"]
        floor_entity = zdata["climate_entity"]
        heating_allowed = zdata["heating_allowed"]
        target = zdata["target_temperature"]
        current_temp = zdata["current_temperature"]
        rt = self._rt(zone_id)

        if not heating_allowed:
            await self._apply_device(ac_entity, "off", None)
            await self._apply_device(floor_entity, "off", None)
            rt["ac_running"] = False
            zdata["heat_source"] = self._t("source_none")
            zdata["actual_action"] = "idle"
            zdata["src_cmd"] = {"ac": False, "floor": False}
            return

        zone_conf = self.zones.get(zone_id, {})
        force_fixed_setpoint = self._state_bool(
            switch_entity_id(zone_id, "pouzit_pevny_ac_setpoint"),
            zone_conf.get(CONF_USE_FIXED_AC_SETPOINT, False),
        )
        use_fixed_setpoint = zdata["has_external_temp"] or force_fixed_setpoint

        if use_fixed_setpoint:
            ac_setpoint = self._state_float(
                number_entity_id(zone_id, "ac_setpoint_teplota"), AC_NUMBER_DEFS["ac_setpoint_teplota"][4]
            )
            hysterezia = self._state_float(
                number_entity_id(zone_id, "ac_hysterezia"), AC_NUMBER_DEFS["ac_hysterezia"][4]
            )
            if current_temp is not None and target is not None:
                prev = rt.get("ac_running")
                want = True if prev is None else prev
                if current_temp >= target + hysterezia:
                    want = False
                elif current_temp <= target - hysterezia:
                    want = True
                # inak (v pasme hysterezie) - necha predchadzajuci stav bezo zmeny
                rt["ac_running"] = self._min_switch(rt, "ac", prev, want)
            ac_running = rt.get("ac_running", True)  # bez udajov radsej bezpecnejsie zapnut
            if zdata.get("pv_active") and target is not None and ac_setpoint is not None:
                # akumulacia moze ist nad pevny setpoint - klima musi mat cielovu teplotu vyssie
                ac_setpoint = max(ac_setpoint, target + 1)
            await self._apply_device(ac_entity, "heat" if ac_running else "off", ac_setpoint if ac_running else None)
        else:
            rt["ac_running"] = True
            await self._apply_device(ac_entity, "heat", target)

        diff_limit = self._state_float(number_entity_id(zone_id, "ac_priorita_rozdiel"), AC_NUMBER_DEFS["ac_priorita_rozdiel"][4])
        minutes_limit = self._state_float(number_entity_id(zone_id, "ac_priorita_minuty"), AC_NUMBER_DEFS["ac_priorita_minuty"][4])

        deficit = current_temp is not None and target is not None and (target - current_temp) >= diff_limit
        # pri FVE akumulacii ide najprv klima (ciel rastie postupne) - podlaha ako "zaloha
        # za klimu" by sa zapinala zbytocne
        if zdata.get("pv_active"):
            deficit = False
        floor_engaged = False

        ac_rate = self._ac_warm_rate(zone_id, current_temp, rt.get("ac_running", True) and not rt.get("floor_backup"))
        zdata["ac_rate"] = round(ac_rate, 2) if ac_rate is not None else None
        zdata["ac_eta_min"] = None
        if deficit:
            if rt["ac_deficit_since"] is None:
                rt["ac_deficit_since"] = dt_util.now()
            elapsed = (dt_util.now() - rt["ac_deficit_since"]).total_seconds() / 60
            floor_engaged = elapsed >= minutes_limit
            smart = self._state_bool(switch_entity_id(zone_id, "podlaha_ked_klima_nestiha"), True)
            if floor_engaged and smart and not rt.get("floor_backup") and rt.get("ac_running", True):
                # klima realne hreje dost rychlo - dohreje sama, podlahu (drahsiu) netreba
                if ac_rate is not None and ac_rate > 0.05:
                    eta = (target - current_temp) / ac_rate * 60
                    zdata["ac_eta_min"] = round(eta)
                    if eta <= minutes_limit:
                        floor_engaged = False
            if floor_engaged:
                rt["floor_backup"] = True       # raz zapojena podlaha drzi do konca deficitu
        else:
            rt["ac_deficit_since"] = None
            rt["floor_backup"] = False
            floor_engaged = False

        guard = bool(zdata.get("floor_guard"))
        floor_on = (
            (floor_engaged or guard)
            and not zdata.get("floor_sensor_lost") and not zdata.get("floor_override")
        )
        floor_setpoint = zdata.get("floor_max") if guard else target
        await self._apply_device(floor_entity, "heat" if floor_on else "off", floor_setpoint if floor_on else None)
        self._maybe_notify_ac_backup(zone_id, zdata["name"], floor_engaged)
        zdata["heat_source"] = (
            self._t("source_ac_floor") if floor_on and rt.get("ac_running", True)
            else self._t("source_floor_min") if guard
            else (self._t("source_ac") if rt.get("ac_running", True) else self._t("source_none_waiting"))
        )
        if not floor_on and deficit and zdata.get("ac_eta_min") is not None and rt.get("ac_running", True):
            zdata["heat_source"] = self._t("source_ac_eta", m=zdata["ac_eta_min"])
        running = [e for e, on in ((ac_entity, rt.get("ac_running", True)), (floor_entity, floor_on)) if on]
        zdata["src_cmd"] = {"ac": bool(rt.get("ac_running", True)), "floor": bool(floor_on)}
        zdata["actual_action"] = self._resolve_action(running, bool(running), "heating") if running else "idle"

    # ------------------------------------------------------------- kaskada FVE

    def _pv_priority(self, zone_id: str) -> int:
        state = self.hass.states.get(pv_priority_entity_id(zone_id))
        try:
            return int(state.state) if state and state.state not in ("unknown", "unavailable") else 1
        except (TypeError, ValueError):
            return 1

    def _zone_current_temp(self, zone: dict):
        if zone.get(CONF_EXTERNAL_TEMP_ENTITY):
            return self._state_float(zone[CONF_EXTERNAL_TEMP_ENTITY])
        state = self.hass.states.get(zone[CONF_CLIMATE_ENTITY])
        try:
            value = state.attributes.get("current_temperature") if state else None
            return float(value) if value is not None else None
        except (TypeError, ValueError):
            return None

    def _pv_participants(self) -> dict[str, int]:
        """{zone_id: priorita} pre zony, ktore FVE prebytok vyuzivaju (nie Vypnute)."""
        tiers: dict[str, int] = {}
        for zone_id in self.zones:
            if not self._state_bool(switch_entity_id(zone_id, "vyuzi_fve_prebytok"), True):
                continue
            mode_state = self.hass.states.get(mode_entity_id(zone_id))
            if mode_state is not None and mode_state.state == MODE_VYPNUTE:
                continue
            if self._zone_off_active(zone_id):      # docasne vypnuta tlacidlom na karte
                continue
            tiers[zone_id] = self._pv_priority(zone_id)
        return tiers

    # --------------------------------------------- FVE prebytok podla vykonu

    def _pv_auto_enabled(self) -> bool:
        opt = self.entry.options
        return bool(opt.get(CONF_PV_AUTO)) and bool(
            opt.get(CONF_GRID_POWER_ENTITY) or opt.get(CONF_BATTERY_POWER_ENTITY)
        )

    def _pv_engine_state(self) -> dict:
        return self._global_rt.setdefault(
            "pv_engine", {"tier": 0, "add_since": None, "bad_since": None, "reason": None, "values": {}}
        )

    def _pv_param(self, key: str) -> float:
        """Globalny ciselny parameter z options (kaskada FVE, prahy meracov, predkurenie)."""
        defs = PV_ENGINE_NUMBERS if key in PV_ENGINE_NUMBERS else HUB_EXTRA_NUMBERS
        try:
            return float(self.entry.options.get(key, defs[key][4]))
        except (TypeError, ValueError):
            return float(defs[key][4])

    def _pv_engine_step(self) -> int:
        """Jeden krok kaskady podla vykonu. Vrati novu aktivnu prioritu (0 = nic).

        Pridanie: dostupny prebytok (export + nabijanie baterie nad pv_start_soc)
        >= pv_add_power nepretrzite pv_add_minutes -> dalsia priorita.
        Odobratie: vybijanie baterie alebo odber zo siete nad pv_shed_power, alebo
        vyroba pod pv_min_power, nepretrzite pv_shed_minutes -> najnizsia aktivna
        priorita sa odpoji; ak to trva dalej, po rovnakom case dalsia.
        Pod pv_stop_soc sa vypne vsetko hned."""
        opt = self.entry.options
        eng = self._pv_engine_state()
        now = dt_util.now()

        # vykony vo W (senzory v kW sa prepocitaju), rovnako ako energie domu
        pv = self._power_w(opt.get(CONF_PV_POWER_ENTITY))
        grid = self._power_w(opt.get(CONF_GRID_POWER_ENTITY))
        bat = self._power_w(opt.get(CONF_BATTERY_POWER_ENTITY))
        soc = self._state_float(opt.get(CONF_BATTERY_SOC_ENTITY))
        # normalizacia: grid + = odber, - = export; bateria + = nabijanie, - = vybijanie
        if grid is not None and not opt.get(CONF_GRID_EXPORT_NEGATIVE, True):
            grid = -grid
        if bat is not None and not opt.get(CONF_BATTERY_CHARGE_POSITIVE, True):
            bat = -bat
        export = max(0.0, -grid) if grid is not None else 0.0
        grid_import = max(0.0, grid) if grid is not None else 0.0
        charge = max(0.0, bat) if bat is not None else 0.0
        discharge = max(0.0, -bat) if bat is not None else 0.0
        charge_counts = soc is None or soc >= self._pv_param("pv_start_soc")
        available = export + (charge if charge_counts else 0.0)
        heat = self._heating_power_w()
        limit = self._pv_param("pv_max_heat_power")
        eng["values"] = {
            "pv": pv, "export": export, "import": grid_import, "battery": bat, "soc": soc, "available": available,
            "heat": heat,
        }

        if self._pv_paused():
            eng.update(tier=0, add_since=None, bad_since=None, reason="paused")
            return 0
        levels = sorted(set(self._pv_participants().values()))
        tier = eng["tier"]
        if tier and tier not in levels:
            lower = [lvl for lvl in levels if lvl < tier]
            tier = lower[-1] if lower else 0

        def reset():
            eng["add_since"] = None
            eng["bad_since"] = None

        if not levels:
            tier, eng["reason"] = 0, "no_zones"
            reset()
        elif soc is not None and soc < self._pv_param("pv_stop_soc"):
            tier, eng["reason"] = 0, "low_soc"
            reset()
        elif grid is None and bat is None:
            eng["reason"] = "no_data"          # bez dat nic nemenime
            reset()
        else:
            shed = self._pv_param("pv_shed_power")
            bad = []
            if discharge > shed:
                bad.append("battery")
            if grid_import > shed:
                bad.append("import")
            if pv is not None and pv < self._pv_param("pv_min_power"):
                bad.append("low_pv")
            # limit prikonu kurenia: nad limitom sa odobera, pri pridavani musi zostat
            # miesto aspon na dalsiu zonu (odhad = prah pridania)
            over_limit = bool(limit) and heat is not None and heat > limit
            if over_limit:
                bad.append("limit")
            room = not limit or heat is None or heat + self._pv_param("pv_add_power") <= limit
            nxt = next((lvl for lvl in levels if lvl > tier), None)
            if bad and tier > 0:
                eng["add_since"] = None
                eng["bad_since"] = eng["bad_since"] or now
                eng["reason"] = "shed:" + ",".join(bad)
                if now - eng["bad_since"] >= timedelta(minutes=self._pv_param("pv_shed_minutes")):
                    lower = [lvl for lvl in levels if lvl < tier]
                    tier = lower[-1] if lower else 0
                    eng["bad_since"] = now if tier else None   # dalsia priorita az po dalsom intervale
            elif not bad and nxt is not None and available >= self._pv_param("pv_add_power") and not room:
                eng["add_since"] = None
                eng["bad_since"] = None
                eng["reason"] = "limit_hold"
            elif not bad and nxt is not None and available >= self._pv_param("pv_add_power"):
                eng["bad_since"] = None
                eng["add_since"] = eng["add_since"] or now
                eng["reason"] = "add"
                if now - eng["add_since"] >= timedelta(minutes=self._pv_param("pv_add_minutes")):
                    tier = nxt
                    eng["add_since"] = now if next((lvl for lvl in levels if lvl > tier), None) else None
            else:
                eng["reason"] = "hold"
                reset()
        if tier != eng["tier"] or eng.get("tier_since") is None:
            eng["tier_since"] = now          # od kedy plati aktualna uroven (aj 0)
        eng["tier"] = tier
        return tier

    async def _pv_engine_tick(self, _now=None) -> None:
        if not self._pv_auto_enabled():
            return
        before = self._pv_engine_state()["tier"]
        after = self._pv_engine_step()
        if after != before:
            await self.async_recompute_and_apply()
        elif isinstance(self.data, dict):
            self.data["pv_engine"] = self._pv_snapshot(after >= 1)
            self.async_update_fast_listeners()

    def _pv_snapshot(self, pv_surplus) -> dict:
        snap = self._pv_snapshot_inner(pv_surplus)
        snap["paused_until"] = self._pv_pause_until.isoformat() if self._pv_paused() else None
        return snap

    def _pv_snapshot_inner(self, pv_surplus) -> dict:
        """Stav pre senzor sensor.smart_heating_fve_kaskada a prehladovu kartu."""
        if not self._pv_auto_enabled():
            tier = self._global_rt.get("pv_tier") if pv_surplus else 0
            return {"mode": "switch", "tier": tier or 0}
        eng = self._pv_engine_state()
        now = dt_util.now()

        def remaining(since, key):
            if since is None:
                return None
            left = self._pv_param(key) - (now - since).total_seconds() / 60
            return max(0, round(left, 1))

        since = eng.get("tier_since")
        return {
            "mode": "power",
            "tier": eng["tier"],
            "reason": eng.get("reason"),
            "add_in_min": remaining(eng.get("add_since"), "pv_add_minutes"),
            "shed_in_min": remaining(eng.get("bad_since"), "pv_shed_minutes"),
            "tier_since": since.isoformat() if since else None,
            "levels": sorted(set(self._pv_participants().values())),
            "params": {k: self._pv_param(k) for k in (
                "pv_add_power", "pv_add_minutes", "pv_shed_power", "pv_shed_minutes",
                "pv_min_power", "pv_start_soc", "pv_stop_soc", "pv_acc_step", "pv_acc_minutes", "pv_max_heat_power")},
            **{k: (round(v) if isinstance(v, float) else v) for k, v in eng.get("values", {}).items()},
        }

    def _pv_cascade(self, pv_surplus) -> dict[str, bool]:
        """Vrati {zone_id: smie_kurit_z_FVE} pre zony, ktore FVE vyuzivaju.

        Zony s prioritou 1 kuria z prebytku hned. Dalsia priorita sa prida, az ked
        su vsetky zony vyssich priorit nahriate (FVE ciel - PV_SATISFIED_MARGIN)
        aspon PV_CASCADE_DELAY. Ked niektora vyssia vychladne o viac ako
        PV_RELEASE_GAP, nizsie priority sa odpoja hned. Zona, ktora prebytok
        aktualne vyuzit nemoze (prehriata podlaha, krb, chladenie), sa berie ako
        nahriata, aby neblokovala ostatne."""
        grt = self._global_rt
        if not pv_surplus:
            grt["pv_tier"] = None
            grt["pv_sat_since"] = None
            return {}

        tiers = self._pv_participants()
        if not tiers:
            return {}

        levels = sorted(set(tiers.values()))
        active = grt.get("pv_tier")
        if active not in levels:
            active = levels[0]
        prev = self.data.get("zones", {}) if isinstance(self.data, dict) else {}

        def gap(zone_id):
            """FVE ciel - aktualna teplota (kladne = pod cielom); None = nevieme/nemoze."""
            z = prev.get(zone_id)
            if not z or z.get("season") != SEASON_KURENIE or z.get("floor_override") or z.get("krb_override"):
                return None
            target = z.get("pv_target")
            current = self._zone_current_temp(self.zones[zone_id])
            if target is None or current is None:
                return None
            return target - current

        # odpojenie: vyssia priorita vychladla -> zostan na nej
        for level in levels:
            if level >= active:
                break
            if any((g := gap(z)) is not None and g > PV_RELEASE_GAP for z, t in tiers.items() if t == level):
                active = level
                grt["pv_sat_since"] = None
                break

        # pridanie dalsej priority: vsetky doterajsie su nahriate dost dlho
        nxt = next((lvl for lvl in levels if lvl > active), None)
        satisfied = all(
            (g := gap(z)) is None or g <= PV_SATISFIED_MARGIN for z, t in tiers.items() if t <= active
        )
        now = dt_util.now()
        if nxt is not None and satisfied:
            since = grt.get("pv_sat_since") or now
            grt["pv_sat_since"] = since
            if now - since >= PV_CASCADE_DELAY:
                active = nxt
                grt["pv_sat_since"] = None
        else:
            grt["pv_sat_since"] = None

        grt["pv_tier"] = active
        return {z: t <= active for z, t in tiers.items()}

    # ------------------------------------------------------------- merace spotreby

    def _zone_sources(self, zone: dict) -> list[dict]:
        """Zdroje zony s meracmi: [{key, device, power[], energy[]}] + 'other' zo vseobecnych zoznamov."""
        devices = {"floor": zone.get(CONF_CLIMATE_ENTITY), "ac": zone.get(CONF_AC_ENTITY), "radiator": zone.get(CONF_RADIATOR_ENTITY)}
        out = []
        for key, (pk, ek) in SOURCE_METERS.items():
            power, energy = list(zone.get(pk) or []), list(zone.get(ek) or [])
            if power or energy:
                out.append({"key": key, "device": devices[key], "power": power, "energy": energy})
        if zone.get(CONF_POWER_ENTITIES) or zone.get("energy_entities"):
            out.append({"key": "other", "device": None,
                        "power": list(zone.get(CONF_POWER_ENTITIES) or []), "energy": list(zone.get("energy_entities") or [])})
        return out

    def _power_w(self, entity_id):
        state = self.hass.states.get(entity_id) if entity_id else None
        if state is None or state.state in ("unknown", "unavailable"):
            return None
        try:
            value = float(state.state)
        except (TypeError, ValueError):
            return None
        unit = str(state.attributes.get("unit_of_measurement") or "W").lower()
        return value * 1000 if unit == "kw" else value

    def _device_meter(self, device_entity):
        """Meracie entity prikonu pre zariadenie (termostat, klima, rele radiatora)."""
        if not device_entity:
            return None
        for zone in self.zones.values():
            for src in self._zone_sources(zone):
                if src["device"] == device_entity and src["power"]:
                    return src["power"]
        return None

    def _meter_source_key(self, power_entity) -> str | None:
        """Ku ktoremu zdroju (floor/ac/radiator/other) patri merac prikonu."""
        for zone in self.zones.values():
            for src in self._zone_sources(zone):
                if power_entity in src["power"]:
                    return src["key"]
        return None

    def _meter_thresholds(self, key) -> tuple[float, float]:
        """(bezi nad W, zaseknute nad W) pre zdroj. Klima ma vlastne prahy - v pohotovosti
        taha desiatky W (Daikin ~25 W), podlaha a radiator su pri vypnutom rele na nule."""
        if key == "ac":
            on_w = self._pv_param("meter_ac_on_w")
            return on_w, max(on_w, self._pv_param("meter_ac_stuck_w"))
        return float(METER_ON_W), float(METER_STUCK_W)

    def _meter_on(self, power_entities):
        """True/False podla prikonu (nad prahom zdroja), None ked merac nie je alebo nic nehlasi."""
        if not power_entities:
            return None
        values = [(e, w) for e, w in ((e, self._power_w(e)) for e in power_entities) if w is not None]
        if not values:
            return None
        return any(w > self._meter_thresholds(self._meter_source_key(e))[0] for e, w in values)

    def _meter_check(self, zone_id: str, zdata: dict) -> list[tuple[str, str]]:
        """Rozpor medzi zariadenim a meracom dlhsie ako 10 min: hlasi kurenie, ale taha 0 W
        (vypadnuty ohrev) / ma byt vypnute, ale taha (zaseknute rele)."""
        rt = self._rt(zone_id)
        since = rt.setdefault("meter_since", {})
        now = dt_util.now()
        cmd = zdata.get("src_cmd") or {}
        found: list[tuple[str, str]] = []
        active = set()
        for src in self._zone_sources(self.zones.get(zone_id, {})):
            key = src["key"]
            if key == "other" or not src["power"] or key not in cmd:
                continue
            values = [w for w in (self._power_w(e) for e in src["power"]) if w is not None]
            if not values:
                continue
            power = sum(values)
            on_w, stuck_w = self._meter_thresholds(key)
            reported = self._device_action(src["device"])
            if key == "radiator":
                expect_on = cmd[key]
            elif key == "ac":
                # Daikin hlasi "heating" po cely cas rezimu kurenia, aj ked kompresor stoji
                # (dosiahol teplotu) - merac je tu pravda, "nekuri" sa z toho hlasit neda.
                expect_on = None
            else:
                expect_on = reported in ("heating", "cooling") if reported else None
            issue = None
            if expect_on and power <= on_w:
                issue = ("nopower", self._t("diag_meter_no_power", source=self._t(f"src_{key}")))
            elif cmd[key] is False and power > stuck_w:
                issue = ("stuck", self._t("diag_meter_stuck", source=self._t(f"src_{key}"), power=round(power)))
            if issue:
                pkey = f"meter:{key}:{issue[0]}"
                active.add(pkey)
                since.setdefault(pkey, now)
                if now - since[pkey] >= METER_CHECK_AFTER:
                    found.append((pkey, issue[1]))
        for pkey in list(since):
            if pkey not in active:
                since.pop(pkey)
        return found

    async def _fast_tick(self, _now=None) -> None:
        """Kazdych 30 s: kaskada FVE, energia z FVE a prepocet len pri zmene stavu meracov."""
        await self._refresh_forecast()
        expired = [z for z in self.zones if self._rt(z).get("off_until") and not self._zone_off_active(z)]
        for zone_id in expired:
            self._rt(zone_id).pop("off_until", None)   # vypnutie skoncilo - spat na automatiku
        # boost skoncil - k rozvrhu hned, nie az v 5-min ticku
        boosted = [z for z in self.zones if self._rt(z).get("boost_until") and not self._boost_until(z)]
        expired += boosted
        if expired:
            await self.async_recompute_and_apply()
        if self._pv_pause_until is not None and not self._pv_paused():
            self._pv_pause_until = None           # pauza vyprsala
            await self.async_recompute_and_apply()
        await self._pv_engine_tick()
        self._accumulate_pv_energy()
        self._accumulate_house_energy()
        self._accumulate_standby()
        self._accumulate_heat_hours()
        meters = {}
        for zone in self.zones.values():
            for src in self._zone_sources(zone):
                for entity_id in src["power"]:
                    on = self._meter_on([entity_id])
                    if on is not None:
                        meters[entity_id] = on
        if meters != self._meter_cache:
            self._meter_cache = meters
            await self.async_recompute_and_apply()
        elif isinstance(self.data, dict):
            self.async_update_fast_listeners()

    def _accumulate_pv_energy(self) -> None:
        """Energia kurenia v case, ked zony kurili z FVE prebytku (pv_active), z prikonu.
        Zaklad pre 'podiel z FVE' v statistikach."""
        now = dt_util.now()
        last, self._pv_energy_at = self._pv_energy_at, now
        if last is None or not isinstance(self.data, dict):
            return
        hours = (now - last).total_seconds() / 3600
        if hours <= 0 or hours > 0.25:     # po vypadku neodhadujeme dlhe useky
            return
        watts = 0.0
        for zone_id, zdata in self.data.get("zones", {}).items():
            if not zdata.get("pv_active"):
                continue
            for src in self._zone_sources(self.zones.get(zone_id, {})):
                watts += sum(w for w in (self._power_w(e) for e in src["power"]) if w is not None)
        self._pv_energy_kwh += watts * hours / 1000

    def _accumulate_standby(self) -> None:
        """Energia klimy v pohotovosti (prikon pod prahom meter_ac_on_w) za dnesny den."""
        now = dt_util.now()
        last, self._standby_at = self._standby_at, now
        if last is None:
            return
        hours = (now - last).total_seconds() / 3600
        if hours <= 0 or hours > 0.25:
            return
        day = now.date().isoformat()
        on_w = self._meter_thresholds("ac")[0]
        changed = False
        for zone_id, zone in self.zones.items():
            for src in self._zone_sources(zone):
                if src["key"] != "ac" or not src["power"]:
                    continue
                values = [w for w in (self._power_w(e) for e in src["power"]) if w is not None]
                if not values:
                    continue
                rec = self._standby.get(zone_id)
                if not rec or rec.get("day") != day:
                    rec = self._standby[zone_id] = {"day": day, "kwh": 0.0}
                watts = sum(values)
                if watts <= on_w:
                    rec["kwh"] = round(rec["kwh"] + watts * hours / 1000, 5)
                    changed = True
        if changed:
            self._standby_store.async_delay_save(lambda: self._standby, 300)

    @staticmethod
    def _zone_heating(zdata: dict) -> bool:
        """Zona realne kuri - len potvrdeny stav zariadenia. Odhad z povoleneho rezimu
        (tesne po starte, kym nie je znamy skutocny stav) sa do hodin nerata - inak by
        kazdy restart pripocital kazdej zone kurenie."""
        return zdata.get("actual_action") == "heating"

    def _accumulate_heat_hours(self) -> None:
        """Kazdych 30 s pripocita cas kurenia kazdej zony a domu (aspon jedna zona)."""
        now = dt_util.utcnow()
        last, self._heat_hours_at = self._heat_hours_at, now
        if last is None or not isinstance(self.data, dict):
            return
        hours = (now - last).total_seconds() / 3600
        if hours <= 0 or hours > 0.25:     # po vypadku neodhadujeme dlhe useky
            return
        any_on = False
        for zone_id, zdata in self.data.get("zones", {}).items():
            if self._zone_heating(zdata):
                any_on = True
                self._heat_hours[zone_id] = self._heat_hours.get(zone_id, 0.0) + hours
        if any_on:
            self._heat_hours["_dom"] = self._heat_hours.get("_dom", 0.0) + hours

    def heat_hours(self, key: str) -> float:
        return self._heat_hours.get(key, 0.0)

    def restore_heat_hours(self, key: str, value) -> None:
        try:
            self._heat_hours[key] = max(self._heat_hours.get(key, 0.0), float(value))
        except (TypeError, ValueError):
            pass

    def standby_kwh_today(self, zone_id: str) -> float | None:
        rec = self._standby.get(zone_id)
        if not rec:
            return None
        return rec["kwh"] if rec.get("day") == dt_util.now().date().isoformat() else 0.0

    def _house_flows(self) -> dict | None:
        """Okamzite toky domu vo W: zdroje (FVE, odber zo siete, vybijanie baterie)
        a spotreba domu. None, ked chyba vyroba alebo siet."""
        opt = self.entry.options
        pv = self._power_w(opt.get(CONF_PV_POWER_ENTITY))
        grid = self._power_w(opt.get(CONF_GRID_POWER_ENTITY))
        if pv is None or grid is None:
            return None
        bat = self._power_w(opt.get(CONF_BATTERY_POWER_ENTITY)) if opt.get(CONF_BATTERY_POWER_ENTITY) else 0.0
        bat = bat or 0.0
        # normalizacia ako v kaskade: siet + = odber, bateria + = nabijanie
        if not opt.get(CONF_GRID_EXPORT_NEGATIVE, True):
            grid = -grid
        if not opt.get(CONF_BATTERY_CHARGE_POSITIVE, True):
            bat = -bat
        pv = max(0.0, pv)
        grid_import, export = max(0.0, grid), max(0.0, -grid)
        charge, discharge = max(0.0, bat), max(0.0, -bat)
        load = pv + grid_import + discharge - export - charge
        return {"fve": pv, "siet": grid_import, "bateria": discharge, "load": max(0.0, load)}

    def _heating_power_w(self) -> float | None:
        """Sucasny prikon kurenia vsetkych zon (W) z meracov prikonu; None = ziadny merac."""
        seen: set[str] = set()
        total, any_value = 0.0, False
        for zone in self.zones.values():
            for src in self._zone_sources(zone):
                for entity_id in src["power"]:
                    if entity_id in seen:
                        continue
                    seen.add(entity_id)
                    w = self._power_w(entity_id)
                    if w is not None:
                        total += max(0.0, w)
                        any_value = True
        return total if any_value else None

    def _accumulate_house_energy(self) -> None:
        """Spotreba domu rozdelena podla zdroja (proporcionalne: kazdy spotrebic
        dostane rovnaky mix ako cely dom). Karta z hodinovych statistik tychto
        senzorov rozdeli spotrebu kurenia na siet / FVE / bateriu."""
        now = dt_util.now()
        last, self._house_energy_at = self._house_energy_at, now
        flows = self._house_flows()
        if last is None or flows is None:
            return
        hours = (now - last).total_seconds() / 3600
        if hours <= 0 or hours > 0.25:     # po vypadku neodhadujeme dlhe useky
            return
        sources = flows["fve"] + flows["siet"] + flows["bateria"]
        if sources <= 0 or flows["load"] <= 0:
            return
        for key in ("fve", "siet", "bateria"):
            self._house_energy_kwh[key] += flows["load"] * (flows[key] / sources) * hours / 1000

    # ------------------------------------------------------------- radiator + podlaha

    async def _apply_switch(self, entity_id, on: bool) -> None:
        """Rele radiatora (switch / input_boolean / light) - prikaz len pri zmene."""
        if not entity_id:
            return
        state = self.hass.states.get(entity_id)
        if state is None or state.state in ("unavailable", "unknown"):
            return      # nedostupne rele - prikaz by len zlyhal a plnil log
        if state.state == ("on" if on else "off"):
            self._record_cmd(entity_id, "on" if on else "off", None, False)
            return
        await self.hass.services.async_call(
            "homeassistant", "turn_on" if on else "turn_off", {"entity_id": entity_id}, blocking=False,
        )
        self._record_cmd(entity_id, "on" if on else "off", None, True)

    async def _apply_radiator_floor(self, zone_id: str, zdata: dict) -> None:
        """Dve nezavisle regulacie v jednej zone (kupelna):
        - radiator (rele) drzi teplotu VZDUCHU: zapne pod cielom - hystereza, vypne na cieli,
        - podlaha drzi teplotu PODLAHY: nabehne pod floor_min (zdata['floor_guard']),
          aj ked je vzduch dost teply. Prehriata podlaha blokuje len podlahu."""
        rt = self._rt(zone_id)
        radiator = zdata.get("radiator_entity")
        floor_entity = zdata["climate_entity"]

        if not zdata["heating_allowed"]:
            rt["rad_on"] = False
            await self._apply_switch(radiator, False)
            await self._apply_device(floor_entity, "off", None)
            zdata["heat_source"] = self._t("source_none")
            zdata["actual_action"] = "idle"
            zdata["src_cmd"] = {"radiator": False, "floor": False}
            return

        hyst = self._state_float(
            number_entity_id(zone_id, "radiator_hysterezia"), RADIATOR_NUMBER_DEFS["radiator_hysterezia"][4]
        ) or 0.0
        cur, tgt = zdata["current_temperature"], zdata["target_temperature"]
        if cur is None or tgt is None:
            rt["rad_on"] = False  # bez teploty vzduchu rele naslepo nezapiname
        elif cur >= tgt:
            rt["rad_on"] = False
        elif cur <= tgt - hyst:
            rt["rad_on"] = True
        rad_on = bool(rt.get("rad_on"))
        floor_on = (
            bool(zdata.get("floor_guard")) and not zdata.get("floor_override")
            and not zdata.get("floor_sensor_lost")
        )

        await self._apply_switch(radiator, rad_on)
        await self._apply_device(
            floor_entity, "heat" if floor_on else "off", zdata.get("floor_max") if floor_on else None
        )

        if rad_on and floor_on:
            zdata["heat_source"] = self._t("source_radiator_floor")
        elif rad_on:
            zdata["heat_source"] = self._t("source_radiator")
        elif floor_on:
            zdata["heat_source"] = self._t("source_floor_min")
        else:
            zdata["heat_source"] = self._t("source_none")
        zdata["src_cmd"] = {"radiator": rad_on, "floor": floor_on}
        floor_action = self._resolve_action([floor_entity], floor_on, "heating") if floor_on else "idle"
        rad_meter = self._meter_on(self._device_meter(radiator))
        rad_running = rad_on if rad_meter is None else rad_meter
        zdata["actual_action"] = "heating" if rad_running or floor_action == "heating" else "idle"

    # ------------------------------------------------------------------ diagnostika

    def _friendly(self, entity_id: str) -> str:
        st = self.hass.states.get(entity_id)
        return (st.attributes.get("friendly_name") if st else None) or entity_id

    def _diag_static(self, zone_id: str, zone: dict, zdata: dict) -> list[tuple[str, str]]:
        """Nedostupne zariadenia/senzory a nezmyselne hodnoty. Vracia [(kluc, text)]."""
        rt = self._rt(zone_id)
        now = dt_util.now()
        since = rt.setdefault("unavail_since", {})
        problems: list[tuple[str, str]] = []
        keys = (CONF_CLIMATE_ENTITY, CONF_AC_ENTITY, CONF_RADIATOR_ENTITY, CONF_EXTERNAL_TEMP_ENTITY, CONF_FLOOR_TEMP_ENTITY)
        for entity_id in [zone.get(k) for k in keys if zone.get(k)]:
            state = self.hass.states.get(entity_id)
            bad = state is None or state.state in ("unknown", "unavailable")
            if bad:
                since.setdefault(entity_id, now)
                if now - since[entity_id] >= DIAG_UNAVAILABLE_AFTER:
                    problems.append((f"unavailable:{entity_id}", self._t("diag_unavailable", entity=self._friendly(entity_id))))
            else:
                since.pop(entity_id, None)

        def out_of(value, rng):
            try:
                v = float(value)
            except (TypeError, ValueError):
                return False
            return not (rng[0] <= v <= rng[1])

        if out_of(zdata.get("current_temperature"), DIAG_AIR_RANGE):
            problems.append(("implausible_air", self._t("diag_implausible_air", value=zdata["current_temperature"])))
        if out_of(zdata.get("floor_temperature"), DIAG_FLOOR_RANGE):
            problems.append(("implausible_floor", self._t("diag_implausible_floor", value=zdata["floor_temperature"])))
        return problems

    def _diag_dynamic_and_notify(self, zone_id: str, zdata: dict) -> None:
        """Doplni 'zona sa dlho nevie dohriat' a posle notifikacie pri vzniku/zaniku poruchy."""
        rt = self._rt(zone_id)
        now = dt_util.now()
        problems = list(zdata.get("diag_static", []))

        cur, tgt = zdata.get("current_temperature"), zdata.get("target_temperature")
        try:
            slow = (
                zdata.get("heating_allowed") and zdata.get("season") == SEASON_KURENIE
                and cur is not None and tgt is not None and float(cur) < float(tgt) - DIAG_SLOW_GAP
            )
        except (TypeError, ValueError):
            slow = False
        if slow:
            rt.setdefault("slow_since", now)
            if rt["slow_since"] is None:
                rt["slow_since"] = now
            if now - rt["slow_since"] >= DIAG_SLOW_AFTER:
                hours = int((now - rt["slow_since"]).total_seconds() // 3600)
                problems.append(("slow", self._t("diag_slow", hours=hours, current=cur, target=tgt)))
        else:
            rt["slow_since"] = None

        meter_problems = self._meter_check(zone_id, zdata)
        problems.extend(meter_problems)
        rt["diag_dynamic"] = problems[len(zdata.get("diag_static", [])):]
        zdata["meter_problems"] = [msg for _, msg in meter_problems]
        zdata["problems"] = [msg for _, msg in problems]

        current = dict(problems)
        notified: dict = rt.setdefault("diag_notified", {})
        if dt_util.now() - self._startup_time < NOTIFY_STARTUP_GRACE:
            rt["diag_notified"] = current  # po starte len ticho zaznamenat zaklad
            return
        enabled = self.entry.options.get(CONF_NOTIFY_DIAGNOSTICS, True)
        name = zdata.get("name", zone_id)
        for key, msg in current.items():
            if key not in notified:
                self._count_weekly_fault(name)
                if enabled:
                    self.hass.async_create_task(self._notify(self._t("notify_diag_problem", zone=name, problem=msg)))
        for key, msg in notified.items():
            if key not in current and enabled:
                self.hass.async_create_task(self._notify(self._t("notify_diag_ok", zone=name, problem=msg)))
        rt["diag_notified"] = current

    # ------------------------------------------------------- logovanie nabehov

    def _warmup_track(self, zone_id: str, zdata: dict) -> None:
        """Zaznamena nabeh: od zaciatku kurenia s aspon WARMUP_MIN_GAP °C deficitom
        po dosiahnutie ciela. Zaklad pre buduce adaptivne predkurenie."""
        rt = self._rt(zone_id)
        now = dt_util.now()
        cur, tgt = zdata.get("current_temperature"), zdata.get("target_temperature")
        try:
            cur = float(cur) if cur is not None else None
            tgt = float(tgt) if tgt is not None else None
        except (TypeError, ValueError):
            return
        run = rt.get("warmup")
        if run is None:
            if (
                zdata.get("actual_action") == "heating" and cur is not None and tgt is not None
                and tgt - cur >= WARMUP_MIN_GAP
                # kroky akumulacie FVE (+1 °C cez obed) nie su nabeh z vychladnutej izby
                and not zdata.get("pv_active")
            ):
                dyn = zdata.get("dyn_preheat") or {}
                rt["warmup"] = {
                    "start": now, "from": cur, "target": tgt, "kwh0": self._source_energy(zone_id),
                    "outdoor": zdata.get("outdoor_temperature"), "source": zdata.get("heat_source"),
                    "kind": zdata.get("warmup_ctx") or "ine",
                    "dyn": bool(dyn.get("day_early") or dyn.get("preheat_early")),
                }
            return
        if (
            tgt is None or abs(tgt - run["target"]) > 0.01 or not zdata.get("heating_allowed")
            or zdata.get("pv_active")
        ):
            rt["warmup"] = None  # zmena ciela, stop alebo prebytok FVE - nabeh sa nepocita
            return
        if cur is not None and cur >= run["target"]:
            minutes = (now - run["start"]).total_seconds() / 60
            if minutes >= WARMUP_MIN_MINUTES:
                record = {
                    "start": run["start"].isoformat(), "minutes": round(minutes, 1),
                    "from": run["from"], "to": run["target"],
                    "outdoor": run["outdoor"], "source": run["source"],
                    "kind": run.get("kind", "ine"), "dyn": run.get("dyn", False),
                }
                kwh = self._energy_delta(run.get("kwh0") or {}, self._source_energy(zone_id))
                if kwh:
                    record["kwh"] = kwh
                runs = self._warmup_data.setdefault(zone_id, [])
                runs.append(record)
                del runs[:-WARMUP_KEEP]
                self._warmup_store.async_delay_save(lambda: self._warmup_data, 60)
            rt["warmup"] = None

    def _source_energy(self, zone_id: str) -> dict:
        """Aktualne hodnoty meracov energie po zdrojoch (kWh) - na spotrebu pocas nabehu."""
        out = {}
        for src in self._zone_sources(self.zones.get(zone_id, {})):
            total = 0.0
            ok = False
            for entity_id in src["energy"]:
                state = self.hass.states.get(entity_id)
                try:
                    v = float(state.state)
                except (AttributeError, TypeError, ValueError):
                    continue
                unit = str(state.attributes.get("unit_of_measurement") or "kWh").lower()
                total += v / 1000 if unit == "wh" else v
                ok = True
            if ok:
                out[src["key"]] = total
        return out

    @staticmethod
    def _energy_delta(start: dict, end: dict) -> dict:
        out = {}
        for key, v0 in start.items():
            v1 = end.get(key)
            if v1 is not None and 0 <= v1 - v0 < 50:     # reset meraca / nezmysel sa neberie
                out[key] = round(v1 - v0, 3)
        return out

    def _warmup_efficiency(self, zone_id: str) -> dict:
        """Median kWh na 1 °C pre nabehy len klimou a nabehy s podlahou (zo zaznamov so spotrebou)."""
        ac, fl = [], []
        for r in self._warmup_data.get(zone_id, []):
            kwh = r.get("kwh") or {}
            delta = (r.get("to") or 0) - (r.get("from") or 0)
            if not kwh or delta < WARMUP_MIN_GAP:
                continue
            floor_kwh = kwh.get("floor", 0.0)
            total = sum(kwh.values())
            if "ac" in kwh and floor_kwh < 0.05:
                ac.append(total / delta)
            elif floor_kwh >= 0.05:
                fl.append(total / delta)
        med = self._median
        return {
            "klima": round(med(ac), 2) if ac else None, "klima_n": len(ac),
            "podlaha": round(med(fl), 2) if fl else None, "podlaha_n": len(fl),
        }

    @staticmethod
    def _median(values: list):
        if not values:
            return None
        v = sorted(values)
        mid = len(v) // 2
        return v[mid] if len(v) % 2 else (v[mid - 1] + v[mid]) / 2

    @staticmethod
    def _warmup_usable(r: dict) -> bool:
        """Nabeh vhodny na ucenie. Stare zaznamy (pred 0.25, bez 'kind') obsahuju aj kroky
        akumulacie FVE cez den - beru sa len tie, co zacali rano (4:00-8:59)."""
        delta = (r.get("to") or 0) - (r.get("from") or 0)
        if delta < WARMUP_MIN_GAP or not r.get("minutes"):
            return False
        kind = r.get("kind")
        if kind == "fve":
            return False
        if kind is None:
            start = dt_util.parse_datetime(str(r.get("start") or ""))
            return start is not None and 4 <= dt_util.as_local(start).hour <= 8
        return True

    def _warmup_rates(self, zone_id: str) -> list[tuple[float, float | None]]:
        """[(minut na 1 °C, vonkajsia teplota)] z pouzitelnych nabehov zony."""
        out = []
        for r in self._warmup_data.get(zone_id, []):
            if self._warmup_usable(r):
                out.append((r["minutes"] / (r["to"] - r["from"]), r.get("outdoor")))
        return out

    def _warmup_model(self, zone_id: str, outdoor) -> dict:
        """Naucena rychlost nabehu (min/°C) pre aktualnu vonkajsiu teplotu."""
        rates = self._warmup_rates(zone_id)
        basis = "all"
        pick = [x for x, _ in rates]
        if outdoor is not None:
            near = [x for x, o in rates if o is not None and abs(o - outdoor) <= WARMUP_NEAR_OUTDOOR]
            if len(near) >= WARMUP_NEAR_MIN:
                pick, basis = near, "near"
        rate = self._median(pick)
        return {
            "rate": round(rate, 1) if rate is not None else None,
            "n": len(pick), "usable": len(rates), "basis": basis,
            "ready": len(rates) >= WARMUP_READY and rate is not None,
        }

    def _warmup_summary(self, zone_id: str):
        """(median minut na 1 °C z pouzitelnych nabehov, pocet vsetkych zaznamov)."""
        rate = self._median([x for x, _ in self._warmup_rates(zone_id)])
        return (round(rate) if rate is not None else None), len(self._warmup_data.get(zone_id, []))

    def warmup_stats(self, zone_id: str, outdoor) -> dict:
        """Statistika nabehov pre kartu: pasma vonkajsej teploty, posledne nabehy, stav ucenia."""
        rates = self._warmup_rates(zone_id)
        bands = []
        for lo, hi in WARMUP_BANDS:
            sel = [x for x, o in rates if o is not None and (lo is None or o >= lo) and (hi is None or o < hi)]
            med = self._median(sel)
            bands.append({"od": lo, "do": hi, "n": len(sel), "min_na_c": round(med, 1) if med is not None else None})
        last = []
        for r in reversed(self._warmup_data.get(zone_id, [])[-8:]):
            last.append({
                "start": r.get("start"), "min": r.get("minutes"), "z": r.get("from"), "na": r.get("to"),
                "vonku": r.get("outdoor"), "typ": r.get("kind") or "stare", "dyn": bool(r.get("dyn")),
                "pouzity": self._warmup_usable(r),
            })
        model = self._warmup_model(zone_id, outdoor)
        return {
            "spolu": len(self._warmup_data.get(zone_id, [])), "pouzitelne": model["usable"],
            "potrebne": WARMUP_READY, "pripravene": model["ready"],
            "min_na_c": model["rate"], "zaklad": model["basis"], "zaklad_n": model["n"],
            "pasma": bands, "posledne": last,
            "ucinnost": self._warmup_efficiency(zone_id),
        }

    def _dynamic_preheat(
        self, zone_id: str, current, den, outdoor, den_od, preheat_od, preheat_allowed: bool, presence: bool,
    ) -> dict:
        """Posun zaciatku dna / predkurenia skor o odhad nabehu:
        predstih = (denna - aktualna) x naucene min/°C + rezerva, najviac preheat_max_lead.
        Ked raz zacne, drzi sa do riadneho zaciatku (inak by s rastucou teplotou
        predstih klesal a kurenie by preskakovalo)."""
        rt = self._rt(zone_id)
        enabled = self._state_bool(switch_entity_id(zone_id, "dynamicke_predkurenie"), False)
        model = self._warmup_model(zone_id, outdoor)
        info = {
            "enabled": enabled, "ready": model["ready"], "rate": model["rate"], "lead": None,
            "day_early": False, "preheat_early": False, "start_day": None, "start_preheat": None,
        }
        latch = rt.setdefault("dyn_latch", {})
        # predstih v okamihu spustenia: kym posun bezi, dovod ukazuje tento cas, nie
        # prepocet z aktualnej teploty (ten skakal 57/69/0 min pri kazdom vykyve o 0,5 °C)
        latch_lead = rt.setdefault("dyn_latch_lead", {})
        if not enabled or not model["ready"] or current is None or den is None:
            latch.clear()
            latch_lead.clear()
            return info
        deficit = den - current
        lead = 0
        if deficit >= WARMUP_MIN_GAP:
            lead = int(min(self._pv_param("preheat_max_lead"),
                           round(deficit * model["rate"] + self._pv_param("preheat_margin"))))
        info["lead"] = lead
        now = dt_util.now()
        today = now.date().isoformat()

        def early(kind: str, start_t, allowed: bool) -> bool:
            start = now.replace(hour=start_t.hour, minute=start_t.minute, second=0, microsecond=0)
            if lead:
                info[f"start_{kind}"] = (start - timedelta(minutes=lead)).strftime("%H:%M")
            if not allowed or now >= start:
                if latch.get(kind) == today and now >= start:
                    latch.pop(kind, None)
                    latch_lead.pop(kind, None)
                if not allowed:
                    latch.pop(kind, None)
                    latch_lead.pop(kind, None)
                return False
            if latch.get(kind) == today:
                fixed = latch_lead.get(kind)
                if fixed:
                    info["lead"] = fixed
                    info[f"start_{kind}"] = (start - timedelta(minutes=fixed)).strftime("%H:%M")
                return True
            if lead and start - timedelta(minutes=lead) <= now:
                latch[kind] = today
                latch_lead[kind] = lead
                return True
            return False

        info["day_early"] = early("day", den_od, presence)
        info["preheat_early"] = early("preheat", preheat_od, preheat_allowed and not presence)
        return info

    # ------------------------------------------------------- tyzdenny report

    @staticmethod
    def _week_id(now: datetime) -> str:
        year, week, _ = dt_util.as_local(now).isocalendar()
        return f"{year}-W{week:02d}"

    def _weekly_faults(self) -> dict[str, int]:
        if self._weekly.get("week") != self._week_id(dt_util.now()):
            self._weekly = {"week": self._week_id(dt_util.now()), "faults": {}}
        return self._weekly["faults"]

    def _count_weekly_fault(self, zone_name: str) -> None:
        faults = self._weekly_faults()
        faults[zone_name] = faults.get(zone_name, 0) + 1
        self._weekly_store.async_delay_save(lambda: self._weekly, 60)

    async def _weekly_tick(self, now: datetime) -> None:
        if dt_util.as_local(now).weekday() != 6:          # len v nedelu
            return
        if not self.entry.options.get(CONF_NOTIFY_WEEKLY, True):
            return
        await self.async_send_weekly_report(now)

    def _weekly_inputs(self):
        zones = []
        for zone_id, zone in self.zones.items():
            energy = [e for src in self._zone_sources(zone) for e in src["energy"]]
            zones.append({"name": zone.get(CONF_ZONE_NAME, zone_id), "energy": energy})
        house = {key: (f"sensor.smart_heating_{obj}" if self.hass.states.get(f"sensor.smart_heating_{obj}") else None)
                 for key, obj in (("siet", "energia_domu_zo_siete"), ("fve", "energia_domu_z_fve"),
                                  ("bateria", "energia_domu_z_baterie"))}
        return zones, self.entry.options.get(CONF_OUTDOOR_SENSOR), house

    async def async_build_weekly_report(self, now: datetime | None = None) -> str:
        now = now or dt_util.now()
        zones, outdoor, house = self._weekly_inputs()
        ids = {e for z in zones for e in z["energy"]} | {i for i in house.values() if i}
        if outdoor:
            ids.add(outdoor)
        start, end, pstart, pend = weekly.week_bounds(now)
        cur = await weekly.async_fetch(self.hass, ids, start, end)
        prev = await weekly.async_fetch(self.hass, ids, pstart, pend)
        data = weekly.compute_week(cur, prev, zones, outdoor, house)
        return weekly.format_report(self._lang, data, dict(self._weekly_faults()), start, end)

    async def async_send_weekly_report(self, now: datetime | None = None) -> None:
        try:
            message = await self.async_build_weekly_report(now)
        except Exception:  # noqa: BLE001 - report nesmie zhodit integraciu
            _LOGGER.warning("Tyzdenny report sa nepodarilo zostavit", exc_info=True)
            return
        await self._notify(message)

    def async_unsub(self) -> None:
        if self._unsub_weekly:
            self._unsub_weekly()
            self._unsub_weekly = None
        if self._unsub_tracking:
            self._unsub_tracking()
            self._unsub_tracking = None
        if self._unsub_interval:
            self._unsub_interval()
            self._unsub_interval = None
        if self._unsub_debounce:
            self._unsub_debounce()
            self._unsub_debounce = None
        if self._unsub_pv_engine:
            self._unsub_pv_engine()
            self._unsub_pv_engine = None
