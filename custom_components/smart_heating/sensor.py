"""Sensor platform - diagnosticky stav aktualneho rozhodnutia per zona."""
from __future__ import annotations

from datetime import timedelta

from homeassistant.components.sensor import RestoreSensor, SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfTemperature, UnitOfTime
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity import EntityCategory
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import dt as dt_util

from .const import (
    CONF_HUMIDITY_ENTITY,
    CONF_MANUAL_PRESENCE_ENTITIES,
    CONF_OUTDOOR_HUMIDITY,
    CONF_OUTDOOR_PRESSURE,
    CONF_OUTDOOR_SENSOR,
    CONF_PRESENCE_ENTITIES,
    CONF_PV_SURPLUS_ENTITY,
    CONF_FIREPLACE_TEMP_ENTITY,
    CONF_TARIFF_ENTITY,
    DOMAIN,
    OPT_ZONES,
)
from .coordinator import SmartHeatingCoordinator, shown

# Kumulativne energie sa pocitaju kazdych 30 s, ale do recorderu staci zapis raz za
# 5 minut (karta cita hodinove a 5-minutove statistiky). Predtym 4 senzory zapisovali
# ~11 500 riadkov denne, teraz ~1 150. Presna hodnota sa pri vypnuti HA ulozi vzdy
# (RestoreSensor cita native_value), takze sa nic nestrati.
ENERGY_WRITE_INTERVAL = timedelta(minutes=5)


class _FastUpdateMixin:
    """Entita sa obnovuje aj v 30 s ticku coordinatora (nie len pri prepocte)."""

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(self.coordinator.async_add_fast_listener(self._handle_coordinator_update))


class _ThrottledEnergyMixin(_FastUpdateMixin):
    """Zapis stavu kumulativnej energie najviac raz za ENERGY_WRITE_INTERVAL."""

    _last_written = None

    @callback
    def _handle_coordinator_update(self) -> None:
        now = dt_util.utcnow()
        if self._last_written is not None and now - self._last_written < ENERGY_WRITE_INTERVAL:
            return
        self._last_written = now
        self.async_write_ha_state()


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator: SmartHeatingCoordinator = hass.data[DOMAIN][entry.entry_id]
    entities = []
    for zone_id, zone in entry.options.get(OPT_ZONES, {}).items():
        entities.append(ZoneReasonSensor(coordinator, zone_id, zone["name"]))
        entities.append(ZoneTemperatureSensor(coordinator, zone_id, zone["name"]))
        entities.append(ZoneTargetSensor(coordinator, zone_id, zone["name"]))
        entities.append(HeatHoursSensor(coordinator, zone_id, zone["name"]))
    entities.append(PvCascadeSensor(coordinator))
    entities.append(PvEnergySensor(coordinator))
    entities.append(HeatHoursSensor(coordinator, None, None))
    for key in HOUSE_SOURCES:
        entities.append(HouseEnergySensor(coordinator, key))
    async_add_entities(entities)


class ZoneReasonSensor(_FastUpdateMixin, CoordinatorEntity[SmartHeatingCoordinator], SensorEntity):
    _attr_icon = "mdi:information-outline"
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    # Konfiguracia (zoznamy entit) sa nemeni - netreba ju ukladat do historie pri
    # kazdej zmene dovodu. Karty ju citaju zo stavu, nie z historie.
    _unrecorded_attributes = frozenset({
        "zone_id", "config_entry_id", "zone_type", "radiator_entity", "floor_max",
        "power_entities", "energy_entities", "sources", "outdoor_entity", "tariff_entity", "fireplace_entity",
        "pv_surplus_entity", "presence_entities", "manual_presence_entities",
        "outdoor_humidity_entity", "outdoor_pressure_entity", "humidity_entity",
        "nabehy", "dynamicke_predkurenie", "next_block", "uspory",
        # menia sa casto (teplota podlahy skace aj 100x za hodinu) - historiu maju zdrojove senzory
        "floor_temperature", "outdoor_temperature", "felt_temperature", "humidity", "dew_point",
    })

    def __init__(self, coordinator: SmartHeatingCoordinator, zone_id: str, zone_name: str) -> None:
        super().__init__(coordinator)
        self._zone_id = zone_id
        self._attr_unique_id = f"{DOMAIN}_{zone_id}_stav"
        self.entity_id = f"sensor.smart_heating_{zone_id}_stav"
        self._attr_name = f"{zone_name} stav kurenia"

    def _all_meters(self, kind: str) -> list[str]:
        out: list[str] = []
        for src in self.coordinator._zone_sources(self.coordinator.zones.get(self._zone_id, {})):
            for entity_id in src[kind]:
                if entity_id not in out:
                    out.append(entity_id)
        return out

    @property
    def native_value(self):
        return self.coordinator.data["zones"][self._zone_id]["reason"]

    def _source_info(self, src: dict) -> dict:
        """Zdroj zony pre kartu: merace + ci podla prikonu bezi (klima: pod prahom = pohotovost)."""
        c = self.coordinator
        info = {"key": src["key"], "power": src["power"], "energy": src["energy"]}
        if src["power"] and src["key"] != "other":
            info["on"] = c._meter_on(src["power"])
            info["on_w"] = c._meter_thresholds(src["key"])[0]
        if src["key"] == "ac" and src["power"]:
            kwh = c.standby_kwh_today(self._zone_id)
            # 0,01 kWh = presnost zobrazenia na karte; jemnejsie hodnoty menili atribut
            # (a zapisovali riadok do recorderu) kazdych 30 s
            info["standby_kwh_dnes"] = round(kwh, 2) if kwh is not None else None
        return info

    @property
    def extra_state_attributes(self):
        z = self.coordinator.data["zones"][self._zone_id]
        zone_conf = self.coordinator.zones.get(self._zone_id, {})
        return {
            "zone_id": self._zone_id,
            "season": z["season"],
            "release_control": z["release_control"],
            "floor_temperature": shown(z, "floor_temperature"),
            "outdoor_temperature": shown(z, "outdoor_temperature"),
            "cold_outdoor_active": z["cold_outdoor_active"],
            "floor_override": z["floor_override"],
            "floor_sensor_lost": z.get("floor_sensor_lost", False),
            # FVE akumulacia: aktualny ciel a strop zony, krb -> akumuluje podlaha
            "fve_akumulacia_ciel": z.get("pv_acc_target"),
            "fve_akumulacia_max": z.get("pv_acc_max"),
            "fve_akumulacia_od": z.get("pv_acc_since"),     # posledny krok - karta ukaze cas do dalsieho
            "fve_krb_ignorovany": z.get("pv_krb_ignored", False),
            "krb_override": z["krb_override"],
            "tariff_blocked": z["tariff_blocked"],
            "emergency_active": z["emergency_active"],
            "pv_active": z["pv_active"],
            "boost_active": z["boost_active"],
            # boost / predohrev: do kedy a na aku teplotu; dalsia zmena rozvrhu (pre kartu)
            "boost_until": z.get("boost_until"),
            "boost_target": z.get("boost_target"),
            # usporne funkcie: co prave plati a co sa integracia naucila
            "uspory": z.get("eco"),
            "next_block": z.get("next_block"),
            "heating_allowed": z["heating_allowed"],
            "zdroj_kurenia": z.get("heat_source"),
            "zone_type": z.get("zone_type"),
            "floor_guard": z.get("floor_guard", False),
            # kaskada FVE: priorita zony a ci prave caka na nahriatie vyssich priorit
            "fve_priorita": z.get("pv_priority", 1),
            "fve_caka": z.get("pv_waiting", False),
            "floor_max": z.get("floor_max"),
            "radiator_entity": z.get("radiator_entity"),
            # diagnostika: zoznam aktualnych poruch (prazdny = v poriadku)
            "problemy": z.get("problems", []),
            # logovanie nabehov - median minut na 1 °C a pocet zaznamenanych nabehov
            "nabeh_min_na_stupen": z.get("warmup_rate"),
            "nabehy_pocet": z.get("warmup_count", 0),
            # statistika nabehov a dynamicke predkurenie (zalozka Nabehy na prehladovej karte)
            "nabehy": self.coordinator.warmup_stats(self._zone_id, z.get("outdoor_temperature")),
            "dynamicke_predkurenie": z.get("dyn_preheat"),
            # pre prehladovu kartu (nastavenia integracie cez options flow)
            "config_entry_id": self.coordinator.entry.entry_id,
            # zariadenia zony (karta ukazuje, co je na nich nastavene) a rucne prevzatie
            "devices": [
                {"key": key, "entity": ent}
                for key, ent in (
                    ("floor", self.coordinator.zones.get(self._zone_id, {}).get("climate_entity")),
                    ("ac", self.coordinator.zones.get(self._zone_id, {}).get("ac_entity")),
                    ("radiator", self.coordinator.zones.get(self._zone_id, {}).get("radiator_entity")),
                )
                if ent
            ],
            "manual_until": z.get("manual_until"),
            "off_until": z.get("off_until"),
            "ac_rychlost": z.get("ac_rate"),          # °C/h, kym hreje len klima
            "ac_dohreje_za_min": z.get("ac_eta_min"),
            "manual_device": z.get("manual_device"),
            # spotreba zony: karty z nich citaju prikon a statistiky energie
            # vsetky merace zony (zdroje + ostatne, bez duplicit) a rozpad po zdrojoch
            "power_entities": self._all_meters("power"),
            "energy_entities": self._all_meters("energy"),
            "sources": [self._source_info(src)
                        for src in self.coordinator._zone_sources(self.coordinator.zones.get(self._zone_id, {}))],
            "meter_problems": z.get("meter_problems", []),
            # pre prehladovu kartu - aby nepotrebovala vlastnu konfiguraciu
            "outdoor_entity": self.coordinator.entry.options.get(CONF_OUTDOOR_SENSOR),
            "outdoor_humidity_entity": self.coordinator.entry.options.get(CONF_OUTDOOR_HUMIDITY),
            "outdoor_pressure_entity": self.coordinator.entry.options.get(CONF_OUTDOOR_PRESSURE),
            # vlhkost - len sledovanie
            "humidity_entity": zone_conf.get(CONF_HUMIDITY_ENTITY),
            "humidity": shown(z, "humidity"),
            "felt_temperature": shown(z, "felt_temperature"),
            "dew_point": shown(z, "dew_point"),
            "ventilation": z.get("ventilation"),
            "humidity_alert": z.get("humidity_alert"),
            "tariff_entity": self.coordinator.entry.options.get(CONF_TARIFF_ENTITY),
            "fireplace_entity": self.coordinator.entry.options.get(CONF_FIREPLACE_TEMP_ENTITY),
            "prichod_tlacidlo_do": (self.coordinator._coming_home_until.isoformat()
                                    if self.coordinator._coming_home_active() else None),
            "pv_surplus_entity": self.coordinator.entry.options.get(CONF_PV_SURPLUS_ENTITY),
            "presence_entities": list(zone_conf.get(CONF_PRESENCE_ENTITIES, [])),
            "manual_presence_entities": list(zone_conf.get(CONF_MANUAL_PRESENCE_ENTITIES, [])),
        }


class ZoneTemperatureSensor(CoordinatorEntity[SmartHeatingCoordinator], SensorEntity):
    """Teplota v zone (ta ista, z ktorej integracia rozhoduje - externy teplomer
    alebo vstavany senzor termostatu).

    Vdaka state_class=measurement z nej Home Assistant sam pocita kratkodobe
    statistiky (priemer/min/max kazdych 5 minut). Karta z nich cita priemer za
    24 h a min/max za 48 h - lacny dotaz namiesto stahovania celej historie."""

    _attr_device_class = SensorDeviceClass.TEMPERATURE
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = UnitOfTemperature.CELSIUS
    _attr_suggested_display_precision = 1

    def __init__(self, coordinator: SmartHeatingCoordinator, zone_id: str, zone_name: str) -> None:
        super().__init__(coordinator)
        self._zone_id = zone_id
        self._attr_unique_id = f"{DOMAIN}_{zone_id}_teplota"
        self.entity_id = f"sensor.smart_heating_{zone_id}_teplota"
        self._attr_name = f"{zone_name} teplota"

    @property
    def native_value(self):
        value = self.coordinator.data["zones"][self._zone_id].get("current_temperature")
        try:
            return round(float(value), 2) if value is not None else None
        except (TypeError, ValueError):
            return None


class ZoneTargetSensor(ZoneTemperatureSensor):
    """Pozadovana teplota zony (ciel, ktory integracia prave drzi). Ma state_class
    measurement, takze karta z 5-min statistik nakresli v grafe 24 h, aky ciel
    platil v danom case - bez tazkeho dotazu na historiu atributov."""

    def __init__(self, coordinator: SmartHeatingCoordinator, zone_id: str, zone_name: str) -> None:
        super().__init__(coordinator, zone_id, zone_name)
        self._attr_unique_id = f"{DOMAIN}_{zone_id}_ciel"
        self.entity_id = f"sensor.smart_heating_{zone_id}_ciel"
        self._attr_name = f"{zone_name} požadovaná teplota"

    @property
    def native_value(self):
        value = self.coordinator.data["zones"][self._zone_id].get("target_temperature")
        try:
            return round(float(value), 2) if value is not None else None
        except (TypeError, ValueError):
            return None


class PvCascadeSensor(_FastUpdateMixin, CoordinatorEntity[SmartHeatingCoordinator], SensorEntity):
    """Kaskada FVE prebytku pre celu integraciu: stav = najnizsia priorita, ktora
    smie kurit z prebytku (0 = ziadna). Atributy ukazuju vykony a co sa chysta."""

    _attr_icon = "mdi:solar-power-variant"
    # Vykony a odpocty sa menia kazdych 30 s - v historii by len nafukovali databazu
    # (vykony FVE sa ukladaju aj tak v senzoroch stridaca).
    _unrecorded_attributes = frozenset({
        "pridanie_za_min", "odobratie_za_min", "vyroba_w", "export_w", "odber_w",
        "bateria_w", "soc", "prebytok_w", "urovne", "nastavenia", "kurenie_w",
    })

    def __init__(self, coordinator: SmartHeatingCoordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{DOMAIN}_{coordinator.entry.entry_id}_fve_kaskada"
        self.entity_id = "sensor.smart_heating_fve_kaskada"
        self._attr_name = "Smart Heating FVE kaskada"

    @property
    def _snap(self) -> dict:
        data = self.coordinator.data if isinstance(self.coordinator.data, dict) else {}
        return data.get("pv_engine") or {}

    @property
    def native_value(self):
        return self._snap.get("tier", 0)

    @property
    def extra_state_attributes(self):
        snap = self._snap
        return {
            "rezim": "vykon" if snap.get("mode") == "power" else "prepinac",
            "dovod": snap.get("reason"),
            "pridanie_za_min": snap.get("add_in_min"),
            "odobratie_za_min": snap.get("shed_in_min"),
            "vyroba_w": snap.get("pv"),
            "export_w": snap.get("export"),
            "odber_w": snap.get("import"),
            "bateria_w": snap.get("battery"),
            "soc": snap.get("soc"),
            "prebytok_w": snap.get("available"),
            "pauza_do": snap.get("paused_until"),
            "kurenie_w": snap.get("heat"),
            "uroven_od": snap.get("tier_since"),
            "urovne": snap.get("levels"),
            "nastavenia": snap.get("params"),
        }


class PvEnergySensor(_ThrottledEnergyMixin, CoordinatorEntity[SmartHeatingCoordinator], RestoreSensor):
    """Energia kurenia odobrata v case, ked zony kurili z FVE prebytku (z meracov
    prikonu, kazdych 30 s). Kumulativna - HA z nej pocita denne statistiky pre
    'podiel z FVE' v prehladovej karte."""

    _attr_device_class = SensorDeviceClass.ENERGY
    _attr_state_class = SensorStateClass.TOTAL_INCREASING
    _attr_native_unit_of_measurement = "kWh"
    _attr_suggested_display_precision = 2
    _attr_icon = "mdi:solar-power-variant"

    def __init__(self, coordinator: SmartHeatingCoordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{DOMAIN}_{coordinator.entry.entry_id}_energia_z_fve"
        self.entity_id = "sensor.smart_heating_energia_z_fve"
        self._attr_name = "Smart Heating energia z FVE"

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        last = await self.async_get_last_sensor_data()
        if last is not None and last.native_value is not None:
            try:
                self.coordinator._pv_energy_kwh = max(self.coordinator._pv_energy_kwh, float(last.native_value))
            except (TypeError, ValueError):
                pass

    @property
    def native_value(self):
        return round(self.coordinator._pv_energy_kwh, 3)


HOUSE_SOURCES = {
    # kluc: (entity_id suffix, nazov, ikona)
    "siet": ("energia_domu_zo_siete", "Smart Heating energia domu zo siete", "mdi:transmission-tower-import"),
    "fve": ("energia_domu_z_fve", "Smart Heating energia domu z FVE", "mdi:solar-power"),
    "bateria": ("energia_domu_z_baterie", "Smart Heating energia domu z batérie", "mdi:home-battery"),
}


class HouseEnergySensor(_ThrottledEnergyMixin, CoordinatorEntity[SmartHeatingCoordinator], RestoreSensor):
    """Spotreba domu podla zdroja (siet / FVE priamo / bateria), integrovana z
    okamzitych tokov kazdych 30 s. Prehladova karta z ich hodinovych statistik
    rozdeli spotrebu kurenia - funguje aj pre zdroje, ktore maju len merac energie
    (napr. klima bez meraca prikonu)."""

    _attr_device_class = SensorDeviceClass.ENERGY
    _attr_state_class = SensorStateClass.TOTAL_INCREASING
    _attr_native_unit_of_measurement = "kWh"
    _attr_suggested_display_precision = 2

    def __init__(self, coordinator: SmartHeatingCoordinator, key: str) -> None:
        super().__init__(coordinator)
        suffix, name, icon = HOUSE_SOURCES[key]
        self._key = key
        self._attr_unique_id = f"{DOMAIN}_{coordinator.entry.entry_id}_{suffix}"
        self.entity_id = f"sensor.smart_heating_{suffix}"
        self._attr_name = name
        self._attr_icon = icon

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        last = await self.async_get_last_sensor_data()
        if last is not None and last.native_value is not None:
            try:
                store = self.coordinator._house_energy_kwh
                store[self._key] = max(store[self._key], float(last.native_value))
            except (TypeError, ValueError):
                pass

    @property
    def native_value(self):
        return round(self.coordinator._house_energy_kwh[self._key], 3)


class HeatHoursSensor(_ThrottledEnergyMixin, CoordinatorEntity[SmartHeatingCoordinator], RestoreSensor):
    """Kumulativne hodiny kurenia zony (zone_id) alebo domu (None = aspon jedna zona
    kurila). Z hodinovych statistik (change) karta Audit pocita cas kurenia za 30 dni
    aj celu sezonu - historia stavov v_chode sa v recorderi drzi len ~10-15 dni."""

    _attr_device_class = SensorDeviceClass.DURATION
    _attr_state_class = SensorStateClass.TOTAL_INCREASING
    _attr_native_unit_of_measurement = UnitOfTime.HOURS
    _attr_suggested_display_precision = 1
    _attr_icon = "mdi:timer-outline"
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinator: SmartHeatingCoordinator, zone_id: str | None, zone_name: str | None) -> None:
        super().__init__(coordinator)
        self._key = zone_id or "_dom"
        if zone_id:
            self._attr_unique_id = f"{DOMAIN}_{zone_id}_hodiny_kurenia"
            self.entity_id = f"sensor.smart_heating_{zone_id}_hodiny_kurenia"
            self._attr_name = f"{zone_name} hodiny kúrenia"
        else:
            self._attr_unique_id = f"{DOMAIN}_{coordinator.entry.entry_id}_hodiny_kurenia_domu"
            self.entity_id = "sensor.smart_heating_hodiny_kurenia_domu"
            self._attr_name = "Smart Heating hodiny kúrenia domu"

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        last = await self.async_get_last_sensor_data()
        if last is not None and last.native_value is not None:
            self.coordinator.restore_heat_hours(self._key, last.native_value)

    @property
    def native_value(self):
        return round(self.coordinator.heat_hours(self._key), 2)
