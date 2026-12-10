# Example configuration - a real house

This is the author's own, working Smart Heating setup (December 2026, version 2026.12). Use it as a reference for what to pick where - your entity names will differ.

- **6 rooms** with electric floor heating, the living room also with a **Daikin AC** (AC first, floor as backup)
- **Fireplace** in the living room (temperature from a Sonoff sensor in the living room)
- **Solax** inverter with a battery, two-rate tariff (HDO) as an `input_boolean`
- Aqara outdoor sensor, weather from `weather.*`, two people (`person.*`) and a guest switch

Settings that are not listed keep their defaults. Back to the [step-by-step guide](../README.md#getting-started-step-by-step).

## House-wide settings

Settings → Devices & services → Smart Heating → **Configure → Global settings** (most of them also in the overview card ⚙).

### Sensors and entities

| Setting | Value | Why |
|---|---|---|
| Outdoor temperature sensor | `sensor.outdoor_temperature_aqara_teplota` |  |
| Outdoor humidity sensor (optional, monitoring only) | `sensor.outdoor_temperature_aqara_vlhkost` |  |
| Outdoor pressure sensor (optional, monitoring only) | `sensor.outdoor_temperature_aqara_tlak` |  |
| Tariff / heating allowed entity (on = allowed) | `input_boolean.tarifa` | on = low tariff, heating allowed |
| Fireplace - temperature sensor (optional) | `sensor.sonoff_obyvacka_temperatur_teplota` |  |
| Savings: weather forecast entity (hourly forecast) | `weather.mt_home` | for the sunny-morning and frost forecast savings |
| Notification targets (you can select multiple) | `notify.iphone_tomas`<br>`notify.android_tv_notify` | phone + TV |

### Fireplace, protection, holiday

| Setting | Value | Why |
|---|---|---|
| Fireplace - threshold temperature (°C) above which heating turns off | 25 | rooms with React to fireplace stop at 25 °C near the fire |
| Fireplace - hysteresis (°C): zones return only below threshold minus this | 1 | rooms come back below 24 °C |
| Emergency frost protection (°C) - overrides tariff block | 8 | frost protection, overrides the tariff |
| Holiday / Away (all zones to Min) | off |  |
| Heating off button on the room card - for (min) | 60 | length of ⏻ Turn off on the room card |

### Solar surplus (cascade)

| Setting | Value | Why |
|---|---|---|
| Control solar surplus by power (replaces the surplus switch) | on | control by power, no extra surplus switch needed |
| Solar production power | `sensor.solax_inverter_pv_power_total` |  |
| Grid power | `sensor.solax_energy_dashboard_solax_grid_power` |  |
| Battery power | `sensor.solax_inverter_battery_power_charge` |  |
| Solar battery - state of charge (%) for simple cooling | `sensor.solax_inverter_battery_capacity` |  |
| Export to grid is a negative number | on | checked on the live values |
| Battery charging is a positive number | on | checked on the live values |
| Add a priority at surplus of at least (W) | 1000 |  |
| ...lasting (min) | 6 |  |
| Remove a priority at battery discharge / grid import over (W) | 500 |  |
| ...lasting (min), then the next one after the same time | 3 |  |
| Insufficient production below (W) | 2000 |  |
| Battery charging counts as surplus from SOC (%) | 95 | battery first, heating only when it is almost full |
| Switch everything off below battery SOC (%) | 90 |  |
| Solar storage: raise target by (°C) once reached | 1 |  |
| Solar storage: at most every (min) | 5 |  |
| Solar: max. heating power (W, reserve for the house; 0 = no limit) | 8500 | reserve for the rest of the house |
| Default solar heating pause (min) | 120 |  |

### Savings, pre-heating, manual takeover, meters

| Setting | Value | Why |
|---|---|---|
| Savings: optimal stop before night (room coasts, learned cooling rate) | on |  |
| Optimal stop: at most minutes earlier | 60 |  |
| Optimal stop: allowed drop by the start of night (°C) | 0.5 |  |
| Savings: pre-heat in low tariff before a high-tariff block (learned HDO times) | on |  |
| HDO pre-heat: minutes before high tariff | 60 |  |
| HDO pre-heat: raise target by (°C) | 1 |  |
| Savings: heat less in the morning when a sunny day is forecast | on |  |
| Sunny day: lower target by (°C) | 1 |  |
| Sunny day: until hour | 11 |  |
| Sunny day: max. cloud cover (%) | 40 |  |
| Dynamic pre-heat uses the coldest forecast temperature | on |  |
| Savings: nobody home for longer - no pre-heating, no comfort in frost | on |  |
| Nobody home: after minutes | 60 |  |
| Savings: start comfort when someone approaches home (GPS) | on |  |
| Coming home: distance (km) | 3 | close enough that the floor still helps |
| Savings: below outdoor threshold use Min + X instead of comfort | on |  |
| Mild setback in frost: Min + (°C) | 1 |  |
| Dynamic preheat: at most earlier by (min) | 120 |  |
| Dynamic preheat: margin (min) | 10 |  |
| Manual takeover - automation resumes after (min) | 30 |  |
| Manual takeover on switching a device on/off | on |  |
| Manual takeover on changing a device's temperature | on |  |
| AC meter: running above (W; below = standby) | 100 | Daikin draws ~25 W in standby |
| AC meter: stuck above (W, when it should be off) | 200 |  |

### Notifications

| Setting | Value | Why |
|---|---|---|
| Notification: floor engaged as AC backup | on |  |
| Notification: Boost activated | on |  |
| Notification: forced heating due to cold outdoor temperature | on |  |
| Notification: cooling started/stopped | on |  |
| Notification: faults (device unavailable, implausible value, zone not reaching target) | on |  |
| Notification: emergency frost protection | on |  |
| Notification: floor reached max temperature | on |  |
| Notification: Holiday mode activated/ended | on |  |
| Notify: high / low humidity in a room | on |  |
| Notification: fireplace turned off heating | on |  |
| Notify on manual takeover | off |  |
| Notification: pre-heating started/ended | on |  |
| Notification: tariff is blocking heating | off |  |
| Notification: weekly report (Sunday 8 pm - consumption, per degree-day, sources, faults) | on |  |

## Rooms

Zone basics: **Configure → Add zone / Edit zone**. Temperatures, times and switches: the gear on each room card (they are entities, e.g. `number.smart_heating_<id>_teplota_den`).

| | Obývačka | Chodba | Kúpelňa | Stelka | Alex | Spálňa |
|---|---|---|---|---|---|---|
| Zone type | **AC + floor** | floor | floor | floor | floor | floor |
| Floor thermostat | `climate.t_obyvacka` | `climate.t_chodba` | `climate.t_kupelna` | `climate.t_stelka` | `climate.t_alex` | `climate.t_spalna` |
| AC | `climate.daikin_comfora_5kw` | – | – | – | – | – |
| Floor sensor | `sensor.t_obyvacka_external_temperature` | `sensor.t_chodba_external_temperature` | `sensor.t_kupelna_external_temperature` | `sensor.t_stelka_external_temperature` | `sensor.t_alex_external_temperature` | `sensor.t_spalna_external_temperature` |
| People / guests | both people + `input_boolean.navsteva` | both people + `input_boolean.navsteva` | both people + `input_boolean.navsteva` | both people + `input_boolean.navsteva` | both people + `input_boolean.navsteva` | both people + `input_boolean.navsteva` |
| Meters (W / kWh) | floor + AC | floor | floor | floor | floor | floor |
| Day / Night / Min | 22.9 °C / 20 °C / 18 °C | 21 °C / 19 °C / 18 °C | 24 °C / 20 °C / 18 °C | 22.5 °C / 20 °C / 18 °C | 22.5 °C / 20 °C / 18 °C | 21 °C / 19.5 °C / 18 °C |
| Day from (weekday / weekend) | 05:00 / 06:45 | 05:00 / 06:45 | 05:00 / 06:45 | 05:00 / 06:45 | 05:00 / 06:45 | 05:00 / 06:45 |
| Night from (weekday / weekend) | 20:00 / 21:00 | 20:00 / 21:00 | 20:00 / 21:00 | 20:00 / 21:00 | 20:00 / 21:00 | 20:00 / 20:00 |
| Pre-heating window | 15:00–17:30 | 15:15–17:30 | 15:15–17:30 | 15:30–17:30 | 15:30–17:30 | 15:45–17:30 |
| Floor max / hysteresis | 28 °C / 1.5 | 30 °C / 1.5 | 30 °C / 2 | 30 °C / 1.5 | 30 °C / 1.5 | 30 °C / 1.5 |
| Use solar surplus / priority | on / P1 | on / P4 | on / P2 | on / P3 | on / P3 | on / P5 |
| Store heat from surplus / max | on / 26 °C | on / 25 °C | on / 26 °C | on / 25 °C | on / 25 °C | on / 25 °C |
| React to fireplace | on | on | off | off | off | off |
| Dynamic pre-heating | on | off | on | on | on | off |
| Savings | on | on | on | on | on | on |

### Living room: AC + floor

| Setting | Value | Why |
|---|---|---|
| AC setpoint when heating | 28 °C | the AC runs at a fixed 28 °C and the integration switches it on and off by the room temperature |
| AC on/off hysteresis | 0.1 °C |  |
| Floor joins below target by | 10 °C |  |
| …or when the AC needs longer than | 45 min |  |
| Cooling target | 25 °C |  |
| Cool only with battery at least | 50 % | cooling runs on solar energy |
| Auto season: cooling above | 30 °C |  |

Switches: *Use fixed AC setpoint* on, *Floor only when the AC can't keep up* on, season **Auto**.

## Dashboard

A dashboard of its own (*Settings → Dashboards*), **Sections** view: the overview card across all 4 columns, then one section per room.

```yaml
views:
  - title: Smart Heating
    path: kurenie
    type: sections
    max_columns: 4
    icon: mdi:radiator
    sections:
      - type: grid
        column_span: 4
        cards:
          - type: custom:smart-heating-overview
      - type: grid
        column_span: 1
        cards:
          - type: custom:smart-heating-card
            zone_id: "9b236916"   # Obývačka
      - type: grid
        column_span: 1
        cards:
          - type: custom:smart-heating-card
            zone_id: "de642f75"   # Chodba
      - type: grid
        column_span: 1
        cards:
          - type: custom:smart-heating-card
            zone_id: "a8796036"   # Kúpelňa
      - type: grid
        column_span: 1
        cards:
          - type: custom:smart-heating-card
            zone_id: "a4b35359"   # Stelka
      - type: grid
        column_span: 1
        cards:
          - type: custom:smart-heating-card
            zone_id: "039d64c8"   # Alex
      - type: grid
        column_span: 1
        cards:
          - type: custom:smart-heating-card
            zone_id: "d426f4ea"   # Spálňa
```

## Why it is set up this way

- **Battery first.** Solar heating starts only at 95 % battery and stops below 90 %, so the surplus never drains the battery.
- **Priorities: living room P1, bathroom P2, Stelka and Alex P3, hall P4, bedroom P5.** The living room also has the AC - a heat pump makes more heat from a kWh of surplus than the floor. All rooms store surplus heat up to 25-26 °C.
- **Only the living room and the hall react to the fireplace.** Switch it on only for the rooms the fire really warms.
- **Dynamic pre-heating** is on in four rooms. The hall is still collecting warm-ups, in the bedroom it is off.
- **Notifications** go to the phone and to the TV; manual takeover and tariff messages are off.
