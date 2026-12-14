/* Smart Heating Card
 * Standalone Lovelace cards for the Smart Heating integration.
 * No build step - pure JS web components.
 *
 * Zone card:
 *   type: custom:smart-heating-card
 *   zone_id: "287f437c"
 *   name: "Living room"   # optional, otherwise uses the climate entity's name
 *   language: auto        # optional: auto | en | sk  (auto = follow HA language)
 *
 * Audit card (7 / 30 days: comfort, heating time, consumption, recommendations):
 *   type: custom:smart-heating-audit
 *   days: 7                 # optional: 7 | 30
 *   zones: ["287f437c", ...] # optional, default = all zones
 *
 * Overview card (whole house):
 *   type: custom:smart-heating-overview
 *   outdoor_entity: sensor.outdoor_temperature   # optional, default = the integration's outdoor sensor
 *   zones: ["287f437c", ...]                     # optional, default = all zones
 *   tiles:                                       # optional, default = heating, presence, guests, pv, tariff, krb
 *     - heating
 *     - pv
 *     - entity: input_boolean.guests
 *       name: Guests
 *       icon: mdi:account-group
 *     - name: Home
 *       icon: mdi:home-account
 *       entities: [person.a, person.b]
 */

const CARD_VERSION = "2026.12.03b4";

const MODES = ["Auto", "Den", "Noc", "Min", "Mraz", "Vypnute"];
const QUICK_MODES = ["Auto", "Den", "Noc", "Min"];
const SEASONS = ["Kurenie", "Chladenie", "Auto"];

const MODE_LABELS = {
  Auto: { en: "Auto", sk: "Auto" },
  Den: { en: "Day", sk: "Deň" },
  Noc: { en: "Night", sk: "Noc" },
  Min: { en: "Min", sk: "Min" },
  Mraz: { en: "Frost", sk: "Mráz" },
  Vypnute: { en: "Off", sk: "Vypnuté" },
};
const SEASON_LABELS = {
  Kurenie: { en: "Heating", sk: "Kúrenie" },
  Chladenie: { en: "Cooling", sk: "Chladenie" },
  Auto: { en: "Auto", sk: "Auto" },
};

const I18N = {
  section_mode: { en: "Mode", sk: "Režim" },
  section_season: { en: "Season", sk: "Sezóna" },
  section_temps: { en: "Temperatures", sk: "Teploty" },
  section_cooling: { en: "Cooling", sk: "Chladenie" },
  section_times: { en: "Schedule", sk: "Časy" },
  section_toggles: { en: "Switches", sk: "Prepínače" },
  section_boost: { en: "Boost", sk: "Boost" },

  target: { en: "target", sk: "cieľ" },
  target_day: { en: "day", sk: "deň" },
  target_day_hint: { en: "Solar storage is running – this changes the normal day temperature", sk: "Beží akumulácia z FVE – mení sa normálna denná teplota" },
  floor: { en: "Floor", sk: "Podlaha" },
  source: { en: "Source", sk: "Zdroj" },
  h24: { en: "24 h", sk: "24 h" },
  delta_ok: { en: "on target", sk: "v cieli" },
  delta_above: { en: "above", sk: "nad" },
  delta_below: { en: "below", sk: "pod" },
  increase: { en: "Increase target", sk: "Zvýšiť cieľ" },
  decrease: { en: "Decrease target", sk: "Znížiť cieľ" },

  badge_emergency: { en: "Emergency protection", sk: "Núdzová ochrana" },
  badge_tariff: { en: "Blocked by tariff", sk: "Zablokované tarifou" },
  badge_floor: { en: "Floor at max", sk: "Podlaha na maxime" },
  badge_floor_sensor: { en: "Floor sensor lost", sk: "Senzor podlahy výpadok" },
  badge_krb: { en: "Fireplace", sk: "Krb" },
  badge_pv: { en: "Solar surplus", sk: "FVE prebytok" },
  badge_cold: { en: "Cold outside", sk: "Mráz vonku" },
  badge_boost: { en: "Boost", sk: "Boost" },

  temp_day: { en: "Day temperature", sk: "Teplota - deň" },
  temp_night: { en: "Night temperature", sk: "Teplota - noc" },
  temp_min: { en: "Min temperature (baseline)", sk: "Teplota - min (baseline)" },
  temp_frost: { en: "Frost protection temperature", sk: "Teplota - protimrazová" },
  temp_outdoor_threshold: { en: "Outdoor threshold (forces heating)", sk: "Vonkajšia hranica (vynúti kúrenie)" },
  temp_ac_setpoint: { en: "AC physical setpoint (when heating)", sk: "AC fyzický setpoint (keď kúri)" },
  temp_ac_hysteresis: { en: "AC hysteresis", sk: "AC hysterézia" },
  temp_ac_priority_diff: { en: "AC priority - temperature difference (floor kicks in)", sk: "AC priorita - rozdiel teploty (nástup podlahy)" },
  temp_ac_priority_minutes: { en: "AC priority - time before floor kicks in (min)", sk: "AC priorita - čas do nástupu podlahy (min)" },

  cool_target: { en: "Cooling target temperature", sk: "Cieľová teplota chladenia" },
  cool_battery: { en: "Solar battery - min. % for cooling", sk: "Batérka FVE - min. % pre chladenie" },
  cool_outdoor_threshold: { en: "Outdoor threshold for Auto season", sk: "Vonkajšia hranica pre Auto-sezónu" },

  times_workday: { en: "Weekday", sk: "Prac. deň" },
  times_weekend: { en: "Weekend", sk: "Víkend" },
  times_day_start: { en: "Day starts", sk: "Začiatok dňa" },
  times_night_start: { en: "Night starts", sk: "Začiatok noci" },
  times_preheat: { en: "Pre-heating", sk: "Predkúrenie" },
  times_start: { en: "Start", sk: "Začiatok" },
  times_end: { en: "End", sk: "Koniec" },

  toggle_preheat: { en: "Pre-heating allowed (Mon-Fri)", sk: "Predkúrenie povolené (Po-Pia)" },
  toggle_krb: { en: "React to fireplace", sk: "Reaguj na krb" },
  toggle_pv: { en: "Use solar surplus", sk: "Využi FVE prebytok" },
  toggle_pv_acc: { en: "Store heat from surplus", sk: "Akumulovať teplo z prebytku" },
  pv_acc_hint: { en: "raises the target step by step while there is surplus", sk: "pri prebytku postupne zvyšuje cieľ" },
  temp_pv_max: { en: "Max. temperature from surplus", sk: "Max. teplota z prebytku" },
  badge_pv_acc: { en: "Solar storage {t}° / max {m}°", sk: "FVE akumulácia {t}° / max {m}°" },
  toggle_ac_smart: { en: "Floor only when the AC can't keep up", sk: "Podlaha len keď klíma nestíha" },
  of_krb_hysterezia: { en: "Fireplace hysteresis", sk: "Hysterézia krbu" },
  wu_eff: { en: "Energy per 1 °C", sk: "Spotreba na 1 °C" },
  wu_eff_ac: { en: "AC {v} kWh ({n}×)", sk: "klíma {v} kWh ({n}×)" },
  wu_eff_floor: { en: "with floor {v} kWh ({n}×)", sk: "s podlahou {v} kWh ({n}×)" },
  toggle_fixed_ac_setpoint: { en: "Use fixed AC setpoint even without external thermometer", sk: "Použiť pevný AC setpoint aj bez externého teplomera" },

  boost_running: { en: "Boost running", sk: "Boost beží" },
  bst_btn: { en: "Heat now", sk: "Kúriť teraz" },
  bst_btn_title: { en: "Heat now to a chosen temperature (boost), then back to the schedule", sk: "Kúriť hneď na zvolenú teplotu (boost), potom späť na rozvrh" },
  bst_title: { en: "Heat now", sk: "Kúriť teraz" },
  bst_temp: { en: "Temperature", sk: "Teplota" },
  bst_dur: { en: "For", sk: "Doba" },
  bst_next: { en: "until {t}", sk: "do {t}" },
  bst_go: { en: "Start", sk: "Zapnúť" },
  bst_cancel: { en: "Cancel", sk: "Zrušiť" },
  bst_active: { en: "Boost {temp}°C until {t}", sk: "Boost {temp} °C do {t}" },
  bst_active_text: { en: "Back to the schedule in {m}.", sk: "Rozvrh sa vráti o {m}." },
  bst_add: { en: "+1 h", sk: "+1 h" },
  bst_stop: { en: "End boost", sk: "Ukončiť boost" },
  now: { en: "now", sk: "teraz" },
  tip_target: { en: "target {t}°", sk: "požadovaná {t}°" },
  lg_actual: { en: "actual", sk: "skutočná" },
  lg_target: { en: "target", sk: "požadovaná" },
  boost_start: { en: "Start Boost", sk: "Spustiť Boost" },

  settings: { en: "Settings", sk: "Nastavenia" },
  status_heating: { en: "Heating", sk: "Kúri" },
  status_manual: { en: "Manual", sk: "Ručne" },
  man_title: { en: "Changed manually on the device", sk: "Zmenené ručne na zariadení" },
  man_text: { en: "Automation sends nothing to this room. It resumes in {m} ({t}).", sk: "Automatika tejto izbe nič neposiela. Vráti sa o {m} ({t})." },
  man_resume: { en: "Resume automation now", sk: "Obnoviť automatiku teraz" },
  dev_on: { en: "on", sk: "zapnutý" },
  dev_off: { en: "off", sk: "vypnutý" },
  dev_heating: { en: "heating", sk: "kúri" },
  dev_cooling: { en: "cooling", sk: "chladí" },
  dev_idle: { en: "idle", sk: "nekúri" },
  dev_set: { en: "set {t}", sk: "nastavené {t}" },
  dev_meas: { en: "reads {t}", sk: "meria {t}" },
  dev_na: { en: "unavailable", sk: "nedostupné" },
  status_cooling: { en: "Cooling", sk: "Chladí" },
  status_idle_heat: { en: "Not heating", sk: "Nekúri" },
  status_idle_cool: { en: "Not cooling", sk: "Nechladí" },
  status_off: { en: "Off", sk: "Vypnuté" },

  select_zone_first: { en: "Select a zone in the card settings.", sk: "Vyber zónu v nastaveniach karty." },
  zone_not_found: { en: "Entities for zone '{zone}' were not found. Check zone_id in the card configuration.", sk: "Entity pre zónu '{zone}' sa nenašli. Skontroluj zone_id v konfigurácii karty." },
  no_zones: { en: "No Smart Heating zones found.", sk: "Nenašli sa žiadne zóny Smart Heating." },

  editor_zone: { en: "Zone", sk: "Zóna" },
  editor_zone_placeholder: { en: "-- select a zone --", sk: "-- vyber zónu --" },
  editor_name: { en: "Custom name (optional)", sk: "Vlastný názov (voliteľné)" },
  editor_language: { en: "Language", sk: "Jazyk" },
  editor_mode_buttons: { en: "Mode buttons (Day / Night / Min)", sk: "Tlačidlá režimov (Deň / Noc / Min)" },
  off_btn: { en: "Turn off", sk: "Vypnúť" },
  off_btn_title: { en: "Turn heating off for a while, then automation resumes", sk: "Vypnúť kúrenie na čas, potom sa vráti automatika" },
  on_btn: { en: "Turn on", sk: "Zapnúť" },
  off_title: { en: "Heating off", sk: "Kúrenie vypnuté" },
  off_text: { en: "Automation resumes in {m} ({t}).", sk: "Automatika sa vráti o {m} ({t})." },
  off_add: { en: "+1 h", sk: "+1 h" },
  off_resume: { en: "Turn on now", sk: "Zapnúť teraz" },

  ov_outside: { en: "outside", sk: "vonku" },
  ov_in3h: { en: "in 3 h", sk: "za 3 h" },
  ov_today: { en: "today", sk: "dnes" },
  ov_heating: { en: "Heating", sk: "Kúri sa" },
  ov_cooling: { en: "Cooling", sk: "Chladí sa" },
  ov_rooms: { en: "{n} of {m} rooms", sk: "{n} {z} {m} izieb" },
  ov_pv: { en: "Solar surplus", sk: "FVE prebytok" },
  ov_pv_on: { en: "In use", sk: "Využíva sa" },
  ov_tariff: { en: "Tariff", sk: "Tarifa" },
  ov_tariff_blocked: { en: "Blocks heating", sk: "Blokuje kúrenie" },
  ov_tariff_ok: { en: "Allowed", sk: "Povolená" },
  ov_tariff_active: { en: "Active", sk: "Aktívna" },
  ov_krb: { en: "Fireplace", sk: "Krb" },
  ov_krb_on: { en: "Stops {n} zones", sk: "Vypína zóny: {n}" },
  ov_krb_off: { en: "No effect", sk: "Bez vplyvu" },
  ov_come: { en: "Start heating", sk: "Začať kúriť" },
  ov_come_title: { en: "Rooms heat as if someone is coming home (until someone arrives, at most 2 h)", sk: "Izby kúria, akoby niekto prichádzal domov (kým niekto nepríde, najviac 2 h)" },
  ov_come_on: { en: "Coming home till {t} · Cancel", sk: "Príchod do {t} · Zrušiť" },
  ov_come_home: { en: "Someone is home", sk: "Niekto je doma" },
  ov_emergency: { en: "Emergency", sk: "Núdzová ochrana" },
  ov_boost: { en: "Boost", sk: "Boost" },
  ov_active_in: { en: "{n} zones", sk: "zóny: {n}" },
  ov_yes: { en: "Yes", sk: "Áno" },
  ov_no: { en: "No", sk: "Nie" },
  ov_nobody: { en: "Nobody", sk: "Nikto" },
  ov_home: { en: "Home", sk: "Doma" },
  ov_guests: { en: "Guests", sk: "Návšteva" },
  ov_on_target: { en: "On target", sk: "V cieli" },
  ov_above: { en: "Above target", sk: "Nad cieľom" },
  ov_below: { en: "Below target", sk: "Pod cieľom" },
  section_floor: { en: "Floor", sk: "Podlaha" },
  cons_today: { en: "today", sk: "dnes" },
  src_floor: { en: "Floor", sk: "Podlaha" },
  src_ac: { en: "AC", sk: "Klíma" },
  src_radiator: { en: "Radiator", sk: "Radiátor" },
  src_other: { en: "Other", sk: "Ostatné" },
  st_btn: { en: "Statistics", sk: "Štatistiky" },
  st_title: { en: "Heating statistics", sk: "Štatistiky kúrenia" },
  st_today: { en: "Today", sk: "Dnes" },
  st_7: { en: "7 days", sk: "7 dní" },
  st_30: { en: "30 days", sk: "30 dní" },
  st_total: { en: "Consumption", sk: "Spotreba" },
  st_fve: { en: "From solar", sk: "Z FVE" },
  st_fve_surplus: { en: "of which surplus {kwh}", sk: "z toho prebytok {kwh}" },
  st_bat: { en: "From battery", sk: "Z batérie" },
  st_unknown: { en: "unsplit {kwh} (before metering)", sk: "nerozdelené {kwh} (pred meraním)" },
  st_no_compare: { en: "not enough data to compare", sk: "málo dát na porovnanie" },
  st_leg_bat: { en: "battery", sk: "batéria" },
  st_leg_unknown: { en: "unsplit", sk: "nerozdelené" },
  st_hum: { en: "Humidity (average)", sk: "Vlhkosť (priemer)" },
  st_hum_out: { en: "Outside", sk: "Vonku" },
  st_tap_hint: { en: "Tap a bar for details", sk: "Ťuknite na stĺpec pre detail" },
  st_grid: { en: "From the grid", sk: "Zo siete" },
  st_eff: { en: "Per degree-day", sk: "Na 1 stupeňodeň" },
  st_better: { en: "{p} % better than the previous period", sk: "o {p} % lepšie ako predchádzajúce obdobie" },
  st_worse: { en: "{p} % worse than the previous period", sk: "o {p} % horšie ako predchádzajúce obdobie" },
  st_by_day: { en: "Consumption by day", sk: "Spotreba po dňoch" },
  st_by_hour: { en: "Consumption by hour", sk: "Spotreba po hodinách" },
  st_leg_fve: { en: "solar", sk: "FVE" },
  st_leg_grid: { en: "grid", sk: "sieť" },
  st_rank: { en: "Rooms", sk: "Poradie izieb" },
  st_meters: { en: "Meter check", sk: "Kontrola meračov" },
  st_meters_ok: { en: "All meters are fine", sk: "Všetky merače sú v poriadku" },
  st_standby: { en: "{zone}: AC standby today", sk: "{zone}: klíma v pohotovosti dnes" },
  st_no_meters: { en: "No energy meters are set for the zones (Edit zone).", sk: "Pri zónach nie sú nastavené merače energie (Upraviť zónu)." },
  st_error: { en: "Statistics could not be loaded.", sk: "Štatistiky sa nepodarilo načítať." },
  st_fve_note: { en: "Split by source: in every hour heating gets the same grid / solar / battery mix as the whole house. Surplus = energy used while the solar cascade was heating.", sk: "Rozdelenie podľa zdroja: v každej hodine má kúrenie rovnaký pomer sieť / FVE / batéria ako celý dom. Prebytok = energia, keď kúrila kaskáda FVE." },
  hum_felt: { en: "feels like", sk: "pocitovo" },
  hum_dew: { en: "dew point", sk: "rosný bod" },
  vent_helps: { en: "airing helps", sk: "vetranie pomôže" },
  vent_worse: { en: "airing won't help", sk: "vetranie nepomôže" },
  hum_alert_high: { en: "humid", sk: "vlhko" },
  hum_alert_low: { en: "dry air", sk: "suchý vzduch" },
  cons_power: { en: "Power", sk: "Príkon" },
  ov_power_now: { en: "Heating power", sk: "Príkon kúrenia" },
  ov_energy_today: { en: "Consumption today", sk: "Spotreba dnes" },
  pv_priority: { en: "Solar priority", sk: "Priorita FVE" },
  pv_priority_hint: { en: "1 = first; 2–5 join one by one while there is surplus", sk: "1 = prvá; 2–5 sa pridávajú postupne, kým je prebytok" },
  badge_pv_waiting: { en: "Solar – waiting for priority rooms", sk: "FVE – čaká na prioritné izby" },
  temp_floor_min: { en: "Min. floor temperature", sk: "Min. teplota podlahy" },
  temp_floor_max: { en: "Max. floor temperature", sk: "Max. teplota podlahy" },
  temp_floor_hyst: { en: "Floor hysteresis", sk: "Hysteréza podlahy" },
  temp_radiator_hyst: { en: "Radiator hysteresis", sk: "Hysteréza radiátora" },
  toggle_floor_min: { en: "Keep min. floor temperature", sk: "Udržiavať min. teplotu podlahy" },
  badge_floor_min: { en: "Floor – min. temp.", sk: "Podlaha – min. teplota" },
  badge_problem: { en: "Fault", sk: "Porucha" },
  ov_problems: { en: "Faults", sk: "Poruchy" },
  ov_settings: { en: "Integration settings", sk: "Nastavenia integrácie" },
  ov_settings_all: { en: "All settings", sk: "Všetky nastavenia" },
  ov_save: { en: "Save", sk: "Uložiť" },
  ov_cancel: { en: "Cancel", sk: "Zrušiť" },
  ov_saving: { en: "Saving…", sk: "Ukladám…" },
  ov_loading: { en: "Loading…", sk: "Načítavam…" },
  ov_saved: { en: "Saved – the integration is reloading.", sk: "Uložené – integrácia sa načíta nanovo." },
  ov_settings_error: { en: "Settings could not be loaded (administrator only).", sk: "Nastavenia sa nepodarilo načítať (len pre administrátora)." },
  ov_grp_general: { en: "General", sk: "Všeobecné" },
  ov_grp_notify: { en: "Notifications", sk: "Notifikácie" },
  of_holiday_active: { en: "Holiday", sk: "Dovolenka" },
  ov_grp_pv: { en: "Solar surplus", sk: "FVE prebytok" },
  ov_pv_prio: { en: "P1–{tier}", sk: "P1–{tier}" },
  pv_title: { en: "Solar cascade", sk: "Kaskáda FVE" },
  pv_state_paused: { en: "Paused", sk: "Pozastavená" },
  pv_paused_tile: { en: "Paused till {t}", sk: "Pauza do {t}" },
  pv_r_paused: { en: "Solar heating is paused until {t} ({m} left). Rooms heat to their normal temperatures.", sk: "Kúrenie z FVE je pozastavené do {t} (ešte {m}). Izby kúria na svoje bežné teploty." },
  pv_pause_lbl: { en: "Pause solar heating", sk: "Pozastaviť kúrenie z FVE" },
  pv_pause_midnight: { en: "Until midnight", sk: "Do polnoci" },
  pv_resume: { en: "Cancel pause", sk: "Zrušiť pauzu" },
  ov_grp_manual: { en: "Manual takeover", sk: "Ručné prevzatie" },
  of_pv_pause_minutes: { en: "Default pause", sk: "Predvolená pauza" },
  of_manual_minutes: { en: "Automation resumes after", sk: "Automatika sa vráti po" },
  of_manual_on_off: { en: "React to switching on/off", sk: "Reagovať na zapnutie/vypnutie" },
  of_manual_on_temp: { en: "React to temperature change", sk: "Reagovať na zmenu teploty" },
  of_notify_manual: { en: "Manual takeover", sk: "Ručné prevzatie" },
  help_btn: { en: "Guide", sk: "Návod" },
  help_title: { en: "Guide", sk: "Návod" },
  help_back: { en: "Back to settings", sk: "Späť na nastavenia" },
  help_github: { en: "Full guide on GitHub", sk: "Celý návod na GitHube" },
  pv_state_on: { en: "Active P1–{tier}", sk: "Aktívna P1–{tier}" },
  pv_state_p1: { en: "Active P1", sk: "Aktívna P1" },
  pv_state_off: { en: "Inactive", sk: "Neaktívna" },
  pv_since: { en: "since {t} ({d})", sk: "od {t} ({d})" },
  pv_f_pv: { en: "Production", sk: "Výroba" },
  pv_f_export: { en: "Export", sk: "Do siete" },
  pv_f_import: { en: "Import", sk: "Zo siete" },
  pv_f_bat: { en: "Battery", sk: "Batéria" },
  pv_f_avail: { en: "Surplus", sk: "Prebytok" },
  pv_f_add_at: { en: "adds from {w}", sk: "pridá od {w}" },
  pv_r_add: { en: "Surplus is enough – P{n} joins in {m}", sk: "Prebytok stačí – P{n} sa pridá o {m}" },
  pv_r_shed: { en: "{why} – P{n} is removed in {m}", sk: "{why} – P{n} sa odoberie o {m}" },
  pv_r_hold: { en: "Holding – surplus below {w} needed for the next priority", sk: "Drží sa – na ďalšiu prioritu treba prebytok aspoň {w}" },
  pv_r_hold_top: { en: "Holding – all priorities are on", sk: "Drží sa – všetky priority sú zapnuté" },
  pv_r_low_soc: { en: "Battery below {soc} % – everything off", sk: "Batéria pod {soc} % – všetko vypnuté" },
  pv_r_no_data: { en: "No data from the inverter", sk: "Žiadne dáta zo striedača" },
  pv_r_no_zones: { en: "No zone uses the solar surplus", sk: "Žiadna zóna nevyužíva FVE prebytok" },
  pv_why_battery: { en: "Battery discharging", sk: "Batéria sa vybíja" },
  pv_why_import: { en: "Drawing from the grid", sk: "Odber zo siete" },
  pv_why_low_pv: { en: "Low production", sk: "Nízka výroba" },
  pv_why_limit: { en: "Heating over the power limit", sk: "Kúrenie nad limitom príkonu" },
  pv_r_limit_hold: { en: "Holding – heating {w} of max {max}, no room for another priority", sk: "Drží sa – kúrenie {w} z max {max}, ďalšia priorita by limit prekročila" },
  pv_f_heat: { en: "Heating", sk: "Kúrenie" },
  pv_f_of_max: { en: "of max {max}", sk: "z max {max}" },
  pv_z_heating: { en: "heating", sk: "kúri" },
  pv_z_to: { en: "heating to {t}°", sk: "ohrieva na {t}°" },
  pv_z_acc: { en: "{t}° of max {m}° · next +{s}° in {in}", sk: "{t}° z max {m}° · ďalšie +{s}° o {in}" },
  pv_z_acc_ready: { en: "{t}° of max {m}° · next step soon", sk: "{t}° z max {m}° · ďalší krok čoskoro" },
  pv_z_max: { en: "at max {m}°", sk: "na maxime {m}°" },
  pv_z_target: { en: "at target", sk: "v cieli" },
  pv_z_wait_higher: { en: "waiting for higher priorities", sk: "čaká na vyššie priority" },
  pv_z_wait: { en: "waiting for surplus", sk: "čaká na prebytok" },
  pv_z_krb: { en: "blocked – fireplace", sk: "blokované – krb" },
  pv_z_floor: { en: "blocked – floor at max", sk: "blokované – podlaha na maxime" },
  pv_z_off: { en: "off", sk: "vypnutá" },
  pv_no_fve: { en: "Not using surplus", sk: "Nevyužívajú prebytok" },
  pv_today: { en: "Today", sk: "Dnes" },
  of_pv_auto: { en: "Control by power", sk: "Riadiť podľa výkonu" },
  of_grid_export_negative: { en: "Grid export is negative", sk: "Export do siete je záporný" },
  of_battery_charge_positive: { en: "Battery charging is positive", sk: "Nabíjanie batérie je kladné" },
  of_pv_add_power: { en: "Add priority at surplus", sk: "Pridať prioritu pri prebytku" },
  of_pv_add_minutes: { en: "…lasting", sk: "…trvajúcom" },
  of_pv_shed_power: { en: "Remove at discharge / import over", sk: "Odobrať pri vybíjaní / odbere nad" },
  of_pv_shed_minutes: { en: "…lasting (each next step)", sk: "…trvajúcom (aj každý ďalší krok)" },
  of_pv_min_power: { en: "Insufficient production below", sk: "Nedostatočná výroba pod" },
  of_pv_start_soc: { en: "Battery charge is surplus from", sk: "Nabíjanie batérie je prebytok od" },
  of_pv_stop_soc: { en: "Everything off below battery", sk: "Všetko vypnúť pri batérii pod" },
  of_pv_max_heat_power: { en: "Max. heating power", sk: "Max. príkon kúrenia" },
  of_pv_acc_step: { en: "Storage: raise target by", sk: "Akumulácia: zvýšiť cieľ o" },
  of_pv_acc_minutes: { en: "…at most every", sk: "…najskôr každých" },
  of_nudzova_teplota: { en: "Emergency temperature", sk: "Núdzová teplota" },
  of_krb_threshold: { en: "Fireplace threshold", sk: "Hranica krbu" },
  of_notify_tariff: { en: "Tariff", sk: "Tarifa" },
  of_notify_floor: { en: "Floor", sk: "Podlaha" },
  of_notify_krb: { en: "Fireplace", sk: "Krb" },
  of_notify_emergency: { en: "Emergency protection", sk: "Núdzová ochrana" },
  of_notify_boost: { en: "Boost", sk: "Boost" },
  of_notify_cooling: { en: "Cooling", sk: "Chladenie" },
  of_notify_holiday: { en: "Holiday", sk: "Dovolenka" },
  of_notify_preheat: { en: "Pre-heating", sk: "Predkúrenie" },
  of_notify_ac_backup: { en: "AC backup", sk: "AC záloha" },
  of_notify_cold_outdoor: { en: "Outdoor threshold", sk: "Vonkajšia hranica" },
  of_notify_diagnostics: { en: "Faults", sk: "Poruchy" },
  of_notify_humidity: { en: "Humidity in rooms", sk: "Vlhkosť v izbách" },
  ov_heated_today: { en: "Heating today", sk: "Kúrenie dnes" },
  of_meter_ac_on_w: { en: "AC running above", sk: "Klíma beží nad" },
  of_meter_ac_stuck_w: { en: "AC stuck above", sk: "Klíma zaseknutá nad" },
  of_preheat_max_lead: { en: "Dynamic preheat: at most", sk: "Dynamické predkúrenie: najviac" },
  of_preheat_margin: { en: "…margin", sk: "…rezerva" },
  ov_grp_meters: { en: "Meters", sk: "Merače" },
  ov_grp_preheat: { en: "Dynamic preheat", sk: "Dynamické predkúrenie" },
  ov_grp_eco: { en: "Savings", sk: "Úspory" },
  of_eco_dobeh: { en: "Optimal stop before night", sk: "Optimálne vypnutie pred nocou" },
  of_eco_dobeh_max: { en: "…at most earlier", sk: "…najviac skôr o" },
  of_eco_dobeh_pokles: { en: "…allowed drop by night", sk: "…dovolený pokles do noci" },
  of_eco_hdo: { en: "Pre-heat before high tariff (HDO)", sk: "Predhrev pred VT (HDO)" },
  of_eco_hdo_minuty: { en: "…minutes before", sk: "…minút pred VT" },
  of_eco_hdo_plus: { en: "…raise target by", sk: "…zvýšiť cieľ o" },
  of_eco_slnko: { en: "Heat less on a sunny morning", sk: "Ráno menej, keď bude slnečno" },
  of_eco_slnko_znizenie: { en: "…lower by", sk: "…znížiť o" },
  of_eco_slnko_do: { en: "…until hour", sk: "…do hodiny" },
  of_eco_slnko_oblacnost: { en: "…max. cloud cover", sk: "…max. oblačnosť" },
  of_eco_mraz: { en: "Pre-heat counts with forecast frost", sk: "Predkúrenie počíta s mrazom z predpovede" },
  of_eco_nepritomnost: { en: "Nobody home: no pre-heat", sk: "Nikto doma: bez predkúrenia" },
  of_eco_nepritomnost_minuty: { en: "…after", sk: "…po" },
  of_eco_prichod: { en: "Comfort when coming home (GPS)", sk: "Komfort pri príchode domov (GPS)" },
  of_eco_prichod_km: { en: "…distance", sk: "…vzdialenosť" },
  of_eco_mraz_mierny: { en: "Mild setback in frost (Min + X)", sk: "Mierny útlm v mraze (Min + X)" },
  of_eco_mraz_plus: { en: "…Min +", sk: "…Min +" },
  toggle_eco: { en: "Savings (global settings)", sk: "Úsporné funkcie (globálne nastavenia)" },
  eco_info_learning: { en: "learning: {n} of 3 coasts", sk: "učí sa: {n} z 3 dobehov" },
  eco_info_cool: { en: "cools {v}°/h", sk: "chladne {v}°/h" },
  eco_info_stop: { en: "optimal stop {m} min before night", sk: "vypnutie {m} min pred nocou" },
  eco_info_hdo: { en: "next high tariff {t}", sk: "ďalšia VT {t}" },
  badge_eco_arrival: { en: "Coming home", sk: "Príchod domov" },
  badge_eco_away: { en: "Nobody home", sk: "Nikto doma" },
  cons_standby: { en: "standby", sk: "pohot." },
  cons_standby_today: { en: "AC standby {kwh}", sk: "klíma v pohotovosti {kwh}" },
  wu_btn: { en: "Warm-ups", sk: "Nábehy" },
  wu_title: { en: "Warm-ups and dynamic preheat", sk: "Nábehy a dynamické predkúrenie" },
  wu_intro: { en: "The integration learns how fast each room warms up. With dynamic preheat on, the day start (when someone is home) and preheating before arrival begin earlier by the learned time, so the room is warm on time.",
    sk: "Integrácia sa učí, ako rýchlo sa každá izba nahreje. So zapnutým dynamickým predkúrením začne deň (keď je niekto doma) aj predkúrenie pred príchodom o naučený čas skôr, aby bolo teplo načas." },
  wu_switch: { en: "Dynamic preheat", sk: "Dynamické predkúrenie" },
  wu_ready: { en: "Ready", sk: "Pripravené" },
  wu_collecting: { en: "Collecting data {n}/{need}", sk: "Zbiera dáta {n}/{need}" },
  wu_rate: { en: "{v} min per 1 °C", sk: "{v} min na 1 °C" },
  wu_rate_none: { en: "not learned yet", sk: "zatiaľ nenaučené" },
  wu_basis_near: { en: "at similar outdoor temperature ({n} warm-ups)", sk: "pri podobnej vonkajšej teplote ({n} nábehov)" },
  wu_basis_all: { en: "median of all warm-ups ({n})", sk: "medián všetkých nábehov ({n})" },
  wu_plan_day: { en: "Day starts at {t} ({lead} min earlier)", sk: "Deň začne o {t} (o {lead} min skôr)" },
  wu_plan_preheat: { en: "Preheat starts at {t} ({lead} min earlier)", sk: "Predkúrenie začne o {t} (o {lead} min skôr)" },
  wu_plan_none: { en: "Room is warm – no earlier start needed", sk: "Izba je teplá – skorší štart netreba" },
  wu_active: { en: "Running now – started {lead} min earlier", sk: "Práve beží – začalo o {lead} min skôr" },
  wu_off_ready: { en: "Off – enough data, can be switched on", sk: "Vypnuté – dát je dosť, môžeš zapnúť" },
  wu_waiting: { en: "On – waits for enough data, until then fixed times apply", sk: "Zapnuté – čaká na dosť dát, dovtedy platia pevné časy" },
  wu_bands: { en: "By outdoor temperature", sk: "Podľa vonkajšej teploty" },
  wu_last: { en: "Latest warm-ups", sk: "Posledné nábehy" },
  wu_none: { en: "No warm-up recorded yet.", sk: "Zatiaľ žiadny zaznamenaný nábeh." },
  wu_kind_rano: { en: "morning", sk: "ráno" },
  wu_kind_predkurenie: { en: "preheat", sk: "predkúrenie" },
  wu_kind_ine: { en: "other", sk: "iné" },
  wu_kind_stare: { en: "older", sk: "staršie" },
  wu_unused: { en: "not used", sk: "nepoužité" },
  wu_dyn: { en: "dynamic", sk: "dynamicky" },
  wu_note: { en: "Measured by the thermostat sensor, so warm-ups may look faster than the real room. Solar surplus storage steps are not counted. Max. lead and margin are in Integration settings.",
    sk: "Meria sa senzor termostatu, nábehy preto môžu vyzerať rýchlejšie než v skutočnej izbe. Kroky akumulácie FVE sa nezapočítavajú. Max. predstih a rezerva sú v Nastaveniach integrácie." },
  ov_cooled_today: { en: "Cooling today", sk: "Chladenie dnes" },

  // karta Audit kurenia
  au_title: { en: "Heating audit", sk: "Audit kúrenia" },
  au_days: { en: "{n} days", sk: "{n} dní" },
  au_total: { en: "Consumption", sk: "Spotreba" },
  au_from_pv: { en: "{kwh} from solar", sk: "z FVE {kwh}" },
  au_comfort: { en: "Comfort", sk: "Komfort" },
  au_comfort_sub: { en: "time at or above target", sk: "času v cieli alebo nad" },
  au_heating: { en: "Heating", sk: "Kúrenie" },
  au_heating_sub: { en: "at least one room", sk: "aspoň jedna izba" },
  au_heating_hist: { en: "last {n} days (history kept)", sk: "za {n} dní (toľko drží história)" },
  au_eff: { en: "kWh / degree-day", sk: "kWh / stupeňodeň" },
  au_rooms: { en: "Rooms", sk: "Izby" },
  au_col_room: { en: "Room", sk: "Izba" },
  au_col_avg: { en: "Avg", sk: "Ø" },
  au_col_dev: { en: "vs target", sk: "vs cieľ" },
  au_col_below: { en: "below", sk: "pod" },
  au_col_heat: { en: "heats", sk: "kúri" },
  au_col_starts: { en: "starts/d", sk: "zap./deň" },
  au_col_kwh: { en: "kWh", sk: "kWh" },
  au_tip_below: { en: "Share of time more than 0.5 °C below target", sk: "Podiel času viac ako 0,5 °C pod cieľom" },
  au_tip_starts: { en: "Heating starts per day", sk: "Zapnutí kúrenia za deň" },
  au_by_day: { en: "Consumption by day", sk: "Spotreba po dňoch" },
  au_blockers: { en: "What held heating back", sk: "Čo brzdilo kúrenie" },
  au_blockers_sub: { en: "share of time, average of rooms", sk: "podiel času, priemer izieb" },
  au_cat_krb: { en: "Fireplace", sk: "Krb" },
  au_cat_tariff: { en: "Tariff", sk: "Tarifa" },
  au_cat_away: { en: "Nobody home", sk: "Nikto doma" },
  au_cat_floor: { en: "Floor limit", sk: "Limit podlahy" },
  au_cat_off: { en: "Off / manual", sk: "Vypnuté / ručne" },
  au_cat_normal: { en: "Normal", sk: "Normálne" },
  au_recs: { en: "Recommendations", sk: "Odporúčania" },
  au_rec_ok: { en: "Everything looks fine – rooms hold their targets.", sk: "Všetko vyzerá v poriadku – izby držia ciele." },
  au_rec_below_tariff: { en: "{zone} is {p} % of the time below target and the tariff blocks it {t} % of the time. Raise the pre-heat before the high tariff or lower the target.",
    sk: "{zone} je {p} % času pod cieľom a tarifa ju blokuje {t} % času. Zvýš predhrev pred VT alebo zníž cieľ." },
  au_rec_below: { en: "{zone} is {p} % of the time below target. Check the heating power, the target or the warm-up times.",
    sk: "{zone} je {p} % času pod cieľom. Skontroluj výkon kúrenia, cieľ alebo časy nábehu." },
  au_rec_warm: { en: "{zone} heats only {h} % of the time and is mostly over 1 °C above target – the heat comes from around it (fireplace, other rooms).",
    sk: "{zone} kúri len {h} % času a väčšinou je o viac ako 1 °C nad cieľom – teplo má z okolia (krb, susedné izby)." },
  au_rec_cycles: { en: "{zone} starts heating {n} times a day – short cycles. Check the thermostat hysteresis.",
    sk: "{zone} zapína kúrenie {n}-krát za deň – krátke cykly. Skontroluj hysteréziu termostatu." },
  au_rec_top: { en: "{zone} uses {p} % of the heating energy.", sk: "{zone} spotrebuje {p} % energie na kúrenie." },
  au_rec_problem: { en: "{zone}: {problem}", sk: "{zone}: {problem}" },
  au_tap_hint: { en: "Point at or tap a day for details. Tap a room to hide or show it.", sk: "Prejdi myšou alebo ťukni na deň pre detail. Ťuknutím na izbu ju skryješ alebo ukážeš." },
  au_toggle: { en: "Show or hide {zone} in the chart", sk: "Ukázať alebo skryť {zone} v grafe" },
  au_shown_sum: { en: "shown rooms", sk: "zobrazené izby" },
  au_season: { en: "Season", sk: "Sezóna" },
  au_heating_soon: { en: "collected from this version on", sk: "zbiera sa od tejto verzie" },
  au_vs_prev: { en: "vs previous {n} days", sk: "oproti predch. {n} dňom" },
  au_vs_season: { en: "vs last season", sk: "oproti minulej sezóne" },
  au_comfort_sub_day: { en: "only for 7 / 30 days", sk: "len pre 7 / 30 dní" },
  au_eff_sub: { en: "fair comparison across weather", sk: "porovnateľné pri inom počasí" },
  au_room_hint: { en: "tap a room for details", sk: "ťukni na izbu pre detail" },
  au_room_open: { en: "Show room details", sk: "Ukázať detail izby" },
  au_room_close: { en: "Close details", sk: "Zavrieť detail" },
  au_room_temp: { en: "avg temperature", sk: "priemerná teplota" },
  au_room_target: { en: "target", sk: "cieľ" },
  au_room_hours: { en: "Heating hours", sk: "Hodiny kúrenia" },
  au_share: { en: "share", sk: "podiel" },
  au_by_month: { en: "Consumption by month", sk: "Spotreba po mesiacoch" },
  au_outdoor: { en: "outdoor", sk: "vonku" },
  au_heatmap: { en: "When it heated", sk: "Kedy sa kúrilo" },
  au_heatmap_house: { en: "house", sk: "dom" },
  au_heatmap_sub: { en: "minutes of heating in each hour", sk: "minúty kúrenia v každej hodine" },
  au_tap_hint_month: { en: "Point at or tap a month for details. Tap a room to hide or show it.", sk: "Prejdi myšou alebo ťukni na mesiac pre detail. Ťuknutím na izbu ju skryješ alebo ukážeš." },
  au_rec_eff_worse: { en: "Heating needs {p} % more energy per degree-day than in the previous period – check what changed (targets, schedules, ventilation).",
    sk: "Kúrenie potrebuje o {p} % viac energie na stupeňodeň ako v predchádzajúcom období – skontroluj, čo sa zmenilo (ciele, rozvrhy, vetranie)." },
  au_note_season: { en: "From daily long-term statistics since 1 September; heating hours from the heating-hours sensors.",
    sk: "Z denných dlhodobých štatistík od 1. septembra; hodiny kúrenia zo senzorov hodín kúrenia." },
  au_no_zones: { en: "No Smart Heating zones found.", sk: "Nenašli sa žiadne zóny Smart Heating." },
  au_note: { en: "From long-term statistics (hourly) and the history of the heating and reason sensors. Refreshes every 15 min.",
    sk: "Z dlhodobých štatistík (po hodinách) a histórie senzorov v chode a dôvodu. Obnovuje sa každých 15 min." },
};

const STATS_REFRESH_MS = 15 * 60 * 1000;

/** Nahrada CSS container queries (@container). Safari / aplikacia HA na iPhone (WebKit)
 * pri kazdej zmene obsahu kontajnera s container-type urobi medzivypocet, v ktorom je
 * karta na okamih nizsia - na konci stranky potom posunie zobrazenie hore (skakanie pri
 * scrollovani a otvarani menu). Sirku preto sleduje ResizeObserver a nastavi triedy
 * cq-max<N> (sirka <= N) a cq-min<N> (sirka >= N) - rovnake prahy, rovnaka sirka
 * (content-box kontajnera) ako pri @container, takze rozlozenie ostava rovnake. */
function watchWidth(el, maxSteps, minSteps = [], onResize = null) {
  if (!el || !el.parentElement || typeof ResizeObserver === "undefined") return null;
  // Sleduje sa sonda s nulovou vyskou pred kontajnerom (jej sirka = sirka kontajnera
  // vratane paddingu): zmena tried meni len vysku obsahu, nie sondu, takze
  // ResizeObserver nehlasi "loop completed with undelivered notifications".
  const probe = document.createElement("div");
  probe.className = "cq-probe";
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "height:0;margin:0;padding:0;border:0;overflow:hidden;flex:none;";
  el.parentElement.insertBefore(probe, el);
  const apply = (w) => {
    if (!w) return;                                  // skryta karta - nechaj posledny stav
    const cs = getComputedStyle(el);
    const content = w - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
      - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0);
    for (const n of maxSteps) el.classList.toggle(`cq-max${n}`, content <= n);
    for (const n of minSteps) el.classList.toggle(`cq-min${n}`, content >= n);
    if (onResize && content !== lastW) onResize();
    lastW = content;
  };
  let lastW = null;
  const ro = new ResizeObserver((entries) => { for (const e of entries) apply(e.contentRect.width); });
  ro.observe(probe);
  return ro;
}

// --- Setrenie baterie na mobile -------------------------------------------------
// Ked je aplikacia / karta prehliadaca na pozadi, HA dalej posiela zmeny stavov.
// Karty ich vtedy nespracuvaju (ziadne prekreslovanie ani dotazy na historiu) -
// len si zapamataju posledny hass a spracuju ho raz, ked sa stranka znova zobrazi.
const HIDDEN_CARDS = new Set();

function pageHidden() {
  return typeof document !== "undefined" && document.visibilityState === "hidden";
}

/** true = stranka je skryta, hass sa odlozil na neskor (setter ma hned skoncit). */
function deferWhileHidden(card, hass) {
  if (!pageHidden()) return false;
  card._pendingHass = hass;
  HIDDEN_CARDS.add(card);
  return true;
}

if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("visibilitychange", () => {
    if (pageHidden()) return;
    for (const card of [...HIDDEN_CARDS]) {
      HIDDEN_CARDS.delete(card);
      const h = card._pendingHass;
      card._pendingHass = null;
      if (h) card.hass = h;
    }
  });
}

/** Rychlo sa meniace senzory (prikon) prekresluju svoj riadok najviac raz za `ms`;
 * posledna hodnota sa dokresli po uplynuti intervalu. */
function throttleRender(obj, key, ms, fn) {
  const now = Date.now();
  const last = obj[key] || 0;
  if (now - last >= ms) {
    obj[key] = now;
    fn();
    return;
  }
  if (obj[key + "Timer"]) return;
  obj[key + "Timer"] = setTimeout(() => {
    obj[key + "Timer"] = null;
    obj[key] = Date.now();
    fn();
  }, ms - (now - last));
}

const POWER_RENDER_MS = 10 * 1000;

const OVERVIEW_REFRESH_MS = 10 * 60 * 1000;
const DELTA_OK = 0.5;
const DAY_MS = 24 * 3600 * 1000;

// Material Design Icons (z @mdi/js) - vektorove ikony priamo v karte, bez emoji.
const MDI = {
  "chart-bar": "M22,21H2V3H4V19H6V10H10V19H12V6H16V19H18V14H22V21Z",
  "check": "M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z",
  "account-group": "M12,5.5A3.5,3.5 0 0,1 15.5,9A3.5,3.5 0 0,1 12,12.5A3.5,3.5 0 0,1 8.5,9A3.5,3.5 0 0,1 12,5.5M5,8C5.56,8 6.08,8.15 6.53,8.42C6.38,9.85 6.8,11.27 7.66,12.38C7.16,13.34 6.16,14 5,14A3,3 0 0,1 2,11A3,3 0 0,1 5,8M19,8A3,3 0 0,1 22,11A3,3 0 0,1 19,14C17.84,14 16.84,13.34 16.34,12.38C17.2,11.27 17.62,9.85 17.47,8.42C17.92,8.15 18.44,8 19,8M5.5,18.25C5.5,16.18 8.41,14.5 12,14.5C15.59,14.5 18.5,16.18 18.5,18.25V20H5.5V18.25M0,20V18.5C0,17.11 1.89,15.94 4.45,15.6C3.86,16.28 3.5,17.22 3.5,18.25V20H0M24,20H20.5V18.25C20.5,17.22 20.14,16.28 19.55,15.6C22.11,15.94 24,17.11 24,18.5V20Z",
  "account-multiple": "M16 17V19H2V17S2 13 9 13 16 17 16 17M12.5 7.5A3.5 3.5 0 1 0 9 11A3.5 3.5 0 0 0 12.5 7.5M15.94 13A5.32 5.32 0 0 1 18 17V19H22V17S22 13.37 15.94 13M15 4A3.39 3.39 0 0 0 13.07 4.59A5 5 0 0 1 13.07 10.41A3.39 3.39 0 0 0 15 11A3.5 3.5 0 0 0 15 4Z",
  "airplane": "M20.56 3.91C21.15 4.5 21.15 5.45 20.56 6.03L16.67 9.92L18.79 19.11L17.38 20.53L13.5 13.1L9.6 17L9.96 19.47L8.89 20.53L7.13 17.35L3.94 15.58L5 14.5L7.5 14.87L11.37 11L3.94 7.09L5.36 5.68L14.55 7.8L18.44 3.91C19 3.33 20 3.33 20.56 3.91Z",
  "alert": "M13 14H11V9H13M13 18H11V16H13M1 21H23L12 2L1 21Z",
  "alert-circle-outline": "M11,15H13V17H11V15M11,7H13V13H11V7M12,2C6.47,2 2,6.5 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20Z",
  "bell-outline": "M10 21H14C14 22.1 13.1 23 12 23S10 22.1 10 21M21 19V20H3V19L5 17V11C5 7.9 7 5.2 10 4.3V4C10 2.9 10.9 2 12 2S14 2.9 14 4V4.3C17 5.2 19 7.9 19 11V17L21 19M17 11C17 8.2 14.8 6 12 6S7 8.2 7 11V18H17V11Z",
  "clock-outline": "M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z",
  "cog": "M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z",
  "fireplace": "M22,22H2V20H22V22M22,6H2V3H22V6M20,7V19H17V11C17,11 14.5,10 12,10C9.5,10 7,11 7,11V19H4V7H20M14.5,14.67H14.47L14.81,15.22L14.87,15.34C15.29,16.35 15,17.5 14.21,18.24C13.5,18.9 12.5,19.07 11.58,18.95C10.71,18.84 9.9,18.29 9.45,17.53C9.3,17.3 9.19,17.03 9.13,16.77L9,16.11C8.96,15.15 9.34,14.14 10.06,13.54C9.73,14.26 9.81,15.16 10.3,15.79L10.36,15.87C10.44,15.94 10.55,15.97 10.64,15.92C10.73,15.89 10.8,15.8 10.8,15.7L10.76,15.56C10.23,14.17 10.68,12.55 11.79,11.63C12.1,11.38 12.5,11.15 12.87,11.05C12.46,11.87 12.61,12.93 13.25,13.57L14.14,14.3L14.5,14.67M13.11,17.44V17.44C13.37,17.2 13.53,16.8 13.5,16.44V16.25C13.38,15.65 12.85,15.46 12.5,15L12.26,14.55C12.13,14.85 12.12,15.13 12.17,15.46C12.23,15.8 12.37,16.09 12.29,16.44C12.2,16.83 11.9,17.22 11.37,17.35C11.67,17.64 12.15,17.87 12.64,17.71L13.11,17.44Z",
  "flash": "M7,2V13H10V22L17,10H13L17,2H7Z",
  "floor-plan": "M10,5V10H9V5H5V13H9V12H10V17H9V14H5V19H12V17H13V19H19V17H21V21H3V3H21V15H19V10H13V15H12V9H19V5H10Z",
  "heat-wave": "M8.5 4.5L5.4 9.5L8.5 14.7L5.2 20.5L3.4 19.6L6.1 14.7L3 9.5L6.7 3.6L8.5 4.5M14.7 4.4L11.6 9.5L14.7 14.5L11.4 20.3L9.6 19.4L12.3 14.5L9.2 9.5L12.9 3.5L14.7 4.4M21 4.4L17.9 9.5L21 14.5L17.7 20.3L15.9 19.4L18.6 14.5L15.5 9.5L19.2 3.5L21 4.4",
  "help-circle-outline": "M11,18H13V16H11V18M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,6A4,4 0 0,0 8,10H10A2,2 0 0,1 12,8A2,2 0 0,1 14,10C14,12 11,11.75 11,15H13C13,12.75 16,12.5 16,10A4,4 0 0,0 12,6Z",
  "home-account": "M12,3L2,12H5V20H19V12H22L12,3M12,8.75A2.25,2.25 0 0,1 14.25,11A2.25,2.25 0 0,1 12,13.25A2.25,2.25 0 0,1 9.75,11A2.25,2.25 0 0,1 12,8.75M12,15C13.5,15 16.5,15.75 16.5,17.25V18H7.5V17.25C7.5,15.75 10.5,15 12,15Z",
  "home-thermometer": "M17 15.13V5C17 3.34 15.66 2 14 2S11 3.34 11 5V15.13C9.79 16.04 9 17.43 9 19C9 21.76 11.24 24 14 24S19 21.76 19 19C19 17.43 18.21 16.04 17 15.13M14 4C14.55 4 15 4.45 15 5V8H13V5C13 4.45 13.45 4 14 4M0 10V20H7V18H2V11.28L6 8.06L8 9.67V7.07L6 5.4L0 10Z",
  "information-outline": "M11,9H13V7H11M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M11,17H13V11H11V17Z",
  "open-in-new": "M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z",
  "radiator": "M7.95,3L6.53,5.19L7.95,7.4H7.94L5.95,10.5L4.22,9.6L5.64,7.39L4.22,5.19L6.22,2.09L7.95,3M13.95,2.89L12.53,5.1L13.95,7.3L13.94,7.31L11.95,10.4L10.22,9.5L11.64,7.3L10.22,5.1L12.22,2L13.95,2.89M20,2.89L18.56,5.1L20,7.3V7.31L18,10.4L16.25,9.5L17.67,7.3L16.25,5.1L18.25,2L20,2.89M2,22V14A2,2 0 0,1 4,12H20A2,2 0 0,1 22,14V22H20V20H4V22H2M6,14A1,1 0 0,0 5,15V17A1,1 0 0,0 6,18A1,1 0 0,0 7,17V15A1,1 0 0,0 6,14M10,14A1,1 0 0,0 9,15V17A1,1 0 0,0 10,18A1,1 0 0,0 11,17V15A1,1 0 0,0 10,14M14,14A1,1 0 0,0 13,15V17A1,1 0 0,0 14,18A1,1 0 0,0 15,17V15A1,1 0 0,0 14,14M18,14A1,1 0 0,0 17,15V17A1,1 0 0,0 18,18A1,1 0 0,0 19,17V15A1,1 0 0,0 18,14Z",
  "rocket-launch": "M13.13 22.19L11.5 18.36C13.07 17.78 14.54 17 15.9 16.09L13.13 22.19M5.64 12.5L1.81 10.87L7.91 8.1C7 9.46 6.22 10.93 5.64 12.5M21.61 2.39C21.61 2.39 16.66 .269 11 5.93C8.81 8.12 7.5 10.53 6.65 12.64C6.37 13.39 6.56 14.21 7.11 14.77L9.24 16.89C9.79 17.45 10.61 17.63 11.36 17.35C13.5 16.53 15.88 15.19 18.07 13C23.73 7.34 21.61 2.39 21.61 2.39M14.54 9.46C13.76 8.68 13.76 7.41 14.54 6.63S16.59 5.85 17.37 6.63C18.14 7.41 18.15 8.68 17.37 9.46C16.59 10.24 15.32 10.24 14.54 9.46M8.88 16.53L7.47 15.12L8.88 16.53M6.24 22L9.88 18.36C9.54 18.27 9.21 18.12 8.91 17.91L4.83 22H6.24M2 22H3.41L8.18 17.24L6.76 15.83L2 20.59V22M2 19.17L6.09 15.09C5.88 14.79 5.73 14.47 5.64 14.12L2 17.76V19.17Z",
  "shield-alert-outline": "M21,11C21,16.55 17.16,21.74 12,23C6.84,21.74 3,16.55 3,11V5L12,1L21,5V11M12,21C15.75,20 19,15.54 19,11.22V6.3L12,3.18L5,6.3V11.22C5,15.54 8.25,20 12,21M11,7H13V13H11V7M11,15H13V17H11V15Z",
  "snowflake": "M20.79,13.95L18.46,14.57L16.46,13.44V10.56L18.46,9.43L20.79,10.05L21.31,8.12L19.54,7.65L20,5.88L18.07,5.36L17.45,7.69L15.45,8.82L13,7.38V5.12L14.71,3.41L13.29,2L12,3.29L10.71,2L9.29,3.41L11,5.12V7.38L8.5,8.82L6.5,7.69L5.92,5.36L4,5.88L4.47,7.65L2.7,8.12L3.22,10.05L5.55,9.43L7.55,10.56V13.45L5.55,14.58L3.22,13.96L2.7,15.89L4.47,16.36L4,18.12L5.93,18.64L6.55,16.31L8.55,15.18L11,16.62V18.88L9.29,20.59L10.71,22L12,20.71L13.29,22L14.7,20.59L13,18.88V16.62L15.5,15.17L17.5,16.3L18.12,18.63L20,18.12L19.53,16.35L21.3,15.88L20.79,13.95M9.5,10.56L12,9.11L14.5,10.56V13.44L12,14.89L9.5,13.44V10.56Z",
  "solar-power-variant": "M3.33 16H11V13H4L3.33 16M13 16H20.67L20 13H13V16M21.11 18H13V22H22L21.11 18M2 22H11V18H2.89L2 22M11 8H13V11H11V8M15.76 7.21L17.18 5.79L19.3 7.91L17.89 9.33L15.76 7.21M4.71 7.91L6.83 5.79L8.24 7.21L6.12 9.33L4.71 7.91M3 2H6V4H3V2M18 2H21V4H18V2M12 7C14.76 7 17 4.76 17 2H7C7 4.76 9.24 7 12 7Z",
  "sync": "M12,18A6,6 0 0,1 6,12C6,11 6.25,10.03 6.7,9.2L5.24,7.74C4.46,8.97 4,10.43 4,12A8,8 0 0,0 12,20V23L16,19L12,15M12,4V1L8,5L12,9V6A6,6 0 0,1 18,12C18,13 17.75,13.97 17.3,14.8L18.76,16.26C19.54,15.03 20,13.57 20,12A8,8 0 0,0 12,4Z",
  "thermometer": "M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z",
  "toggle-switch-outline": "M17 6H7C3.69 6 1 8.69 1 12S3.69 18 7 18H17C20.31 18 23 15.31 23 12S20.31 6 17 6M17 16H7C4.79 16 3 14.21 3 12S4.79 8 7 8H17C19.21 8 21 9.79 21 12S19.21 16 17 16M17 9C15.34 9 14 10.34 14 12S15.34 15 17 15 20 13.66 20 12 18.66 9 17 9Z",
  "tune": "M3,17V19H9V17H3M3,5V7H13V5H3M13,21V19H21V17H13V15H11V21H13M7,9V11H3V13H7V15H9V9H7M21,13V11H11V13H21M15,9H17V7H21V5H17V3H15V9Z",
};

function mdiSvg(icon) {
  const d = MDI[String(icon || "").replace(/^mdi:/, "")];
  return d ? `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>` : null;
}

// ---- spotreba: prikon zo stavov, energia za dnes zo statistik HA
function powerW(state) {
  if (!state) return null;
  const v = parseFloat(state.state);
  if (isNaN(v)) return null;
  const u = String((state.attributes && state.attributes.unit_of_measurement) || "W").toLowerCase();
  if (u === "kw") return v * 1000;
  if (u === "mw") return v / 1000;
  return v;
}

function sumPowerW(hass, ids) {
  let total = null;
  for (const id of ids || []) {
    const w = powerW(hass.states[id]);
    if (w != null) total = (total || 0) + w;
  }
  return total;
}

function fmtPower(w, lang) {
  if (w == null) return "–";
  if (Math.abs(w) < 1000) return `${Math.round(w)} W`;
  // Math.round namiesto toFixed: toFixed(1) by 1.45 zaokruhlilo na 1.4 (binarna presnost)
  return `${(Math.round(w / 100) / 10).toFixed(1).replace(".", lang === "sk" ? "," : ".")} kW`;
}

function fmtKwh(v, lang) {
  if (v == null) return "–";
  const dec = v < 10 ? 2 : 1;
  const f = 10 ** dec;
  return `${(Math.round(v * f) / f).toFixed(dec).replace(".", lang === "sk" ? "," : ".")} kWh`;
}

async function fetchEnergyToday(hass, ids) {
  // 5-minutove statistiky od polnoci, typ "change" = spotreba v kazdom useku;
  // funguje pre kumulativne merace aj denne utility_meter (reset o polnoci).
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const res = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: midnight.toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: ids,
    period: "5minute",
    types: ["change"],
    units: { energy: "kWh" },
  });
  let total = 0;
  let any = false;
  for (const id of ids) {
    for (const r of (res && res[id]) || []) {
      if (r.change != null && !isNaN(Number(r.change))) { total += Number(r.change); any = true; }
    }
  }
  return any ? total : null;
}

// ---- Navod k funkciam (nastavenia prehladovej karty) ----
const HELP_URL = {
  sk: "https://github.com/tomasbobala/smart_heating/blob/main/README.sk.md#ako-za%C4%8Da%C5%A5-krok-za-krokom",
  en: "https://github.com/tomasbobala/smart_heating/blob/main/README.md#getting-started-step-by-step",
};

const HELP = {
  sk: [
    { k: "start", t: "Ako to celé funguje", p: [
      "Smart Heating má tri časti: integráciu (všetka logika, beží v Home Assistante), kartu izby custom:smart-heating-card (jedna na každú izbu) a prehľadovú kartu custom:smart-heating-overview (jedna pre celý dom – tu sú aj tieto nastavenia). Karty sa zaregistrujú samy, nič netreba kopírovať.",
      "Odporúčame im dať samostatný dashboard: Nastavenia → Dashboardy → Pridať dashboard, zobrazenie Sekcie. Hore prehľadová karta na celú šírku, pod ňou karty izieb.",
      "Postup: najprv vo Všetkých nastaveniach (odkaz dole v nastaveniach) vyplň vonkajší teplomer, tarifu, krb, FVE a kam posielať notifikácie. Potom cez Konfigurovať → Pridať zónu pridaj každú izbu s jej termostatom, ľuďmi a meračmi. Zvyšok doladíš tu a na kartách izieb.",
      "Podrobný návod krok za krokom, ukážková konfigurácia zo skutočného domu a riešenie problémov sú na GitHube – tlačidlo dole.",
    ] },
    { k: "modes", t: "Režimy, predkúrenie a boost", p: [
      "Auto riadi teplotu podľa prítomnosti, času a vonkajšej teploty. Deň, Noc, Min a Mráz sú pevné ciele, Vypnuté izbu nechá tak.",
      "Predkúrenie začne vopred, aby bolo teplo, keď prídete (dynamicky podľa naučených nábehov – článok Dynamické predkúrenie).",
      "Tlačidlo 🚀 Kúriť teraz (boost) hneď zapne kúrenie na zvolenú teplotu na 1–3 h alebo do ďalšej zmeny rozvrhu, potom sa izba vráti k rozvrhu. Pre automatizácie: smart_heating.boost (zone_id, temperature, minutes / until_next_block) a smart_heating.boost_cancel.",
    ] },
    { k: "coming", t: "Začať kúriť (príchod domov)", p: [
      "Tlačidlo Začať kúriť v prehľadovej karte sa správa, akoby niekto prichádzal domov: všetky izby v režime Auto prejdú na komfort (Deň alebo Noc podľa času), aj keď nikto nie je doma. Platí, kým niekto naozaj nepríde, najviac 2 h. Kým beží, tlačidlo ukazuje Príchod do HH:MM · Zrušiť.",
      "Rešpektuje tarifu, ochranu podlahy a krb. Ak chceš kúriť hneď a aj cez vysokú tarifu, použi Boost. Pre automatizácie a mobil: smart_heating.coming_home (minutes) a smart_heating.coming_home_cancel.",
      "Automaticky to isté robí úspora Príchod domov (GPS) – článok Úspory.",
    ] },
    { k: "general", t: "Všeobecné: krb, núdzová teplota, dovolenka", p: [
      "Hranica krbu: keď teplota pri krbe (senzor krbu vo Všetkých nastaveniach) dosiahne túto hodnotu, izby so zapnutým Reaguj na krb prestanú kúriť. Ako sa vracajú, je v článku Krb a klíma s podlahou.",
      "Núdzová teplota: keď izba klesne pod ňu, kúri sa vždy – aj keď tarifa kúrenie blokuje alebo je izba v útlme. Chráni dom pred zamrznutím.",
      "Dovolenka: všetky izby v režime Auto prejdú na Min, kým ju nevypneš. Predkúrenie ani komfort počas nej neplatia.",
    ] },
    { k: "pv", t: "Kaskáda FVE a priority", p: [
      "Izby so zapnutým Využi FVE prebytok kúria z prebytku podľa priority (P1 prvá). Ďalšia priorita sa pridá, keď prebytok vydrží nad nastavenou hranicou. Pri vybíjaní batérie, odbere zo siete alebo slabej výrobe sa priority odoberajú od najnižšej. Pod nastaveným SOC batérie sa vypne všetko.",
      "Maximálny príkon kúrenia z FVE drží rezervu pre ostatné spotrebiče v dome.",
    ] },
    { k: "pv_pause", t: "Pauza kúrenia z FVE", p: [
      "Pauza zastaví kúrenie z prebytku FVE na zvolený čas (1 h, 2 h, 4 h alebo do polnoci – tlačidlá v paneli Kaskáda FVE, ktorý otvoríš klepnutím na dlaždicu FVE). Izby hneď prejdú na svoje bežné teploty, navýšenie z akumulácie sa zruší a prebytok ostane pre dom a batériu.",
      "Pauzu kedykoľvek zrušíš tlačidlom Zrušiť pauzu. Po jej skončení sa kaskáda rozbehne znova podľa aktuálneho prebytku.",
      "Pre automatizácie: switch.smart_heating_fve_pauza (zapnutie = pauza na predvolenú dĺžku) alebo služby smart_heating.pause_solar (minutes, until_midnight) a smart_heating.resume_solar.",
    ] },
    { k: "acc", t: "Akumulácia tepla z prebytku", p: [
      "Keď je prebytok a izba je už nahriata, cieľ sa postupne zvyšuje po krokoch až po maximálnu teplotu z FVE danej izby. Teplo sa tak uloží do podlahy a stien. Po skončení prebytku alebo počas pauzy sa cieľ vráti na bežnú teplotu.",
    ] },
    { k: "krb_ac", t: "Krb a klíma s podlahou", p: [
      "Krb vypne izby, keď teplota pri krbe dosiahne hranicu. Hysterézia krbu (predvolene 1 °C) zabráni preblikávaniu: izby sa vrátia, až keď teplota klesne pod hranicu mínus hysterézia.",
      "Izby, ktoré práve kúria z prebytku FVE, krb nevypína – energia zo slnka je zadarmo. Teplo zo slnka sa ani po skončení prebytku neráta ako horiaci krb: krb začne vypínať, až keď teplota stúpne o 1 °C nad najvyššiu hodnotu počas prebytku.",
      "V izbe s klímou a podlahou kúri najprv klíma. Podlaha sa pridá, len keď klíma nestíha: integrácia meria, ako rýchlo klíma izbu ohrieva, a podlahu zapne, ak by klíma cieľ nedosiahla do nastaveného času (prepínač „Podlaha len keď klíma nestíha“). Panel Nábehy ukazuje spotrebu na 1 °C s klímou a s podlahou.",
    ] },
    { k: "cooling", t: "Chladenie klímou", p: [
      "Platí len pre izby typu klíma + podlaha. Sezónu (Kúrenie / Chladenie / Auto) volíš v nastaveniach izby. Auto prepne na chladenie, keď je vonku teplejšie ako hranica izby.",
      "Chladí sa len vtedy, keď má batéria FVE aspoň nastavené percento. S externým teplomerom klíma chladí s hysterézou okolo cieľa chladenia a vždy beží aj stojí aspoň 10 minút, aby sa šetril kompresor. Podlaha pri chladení nikdy nekúri.",
    ] },
    { k: "floor", t: "Podlaha – max. a min. teplota", p: [
      "Max. teplota podlahy chráni krytinu: pri nej sa podlaha vypne a znova zapne, až keď klesne o hysterézu. Odporúčanie: drevo a vinyl 27 °C, dlažba 29 °C, kúpeľňa 30–32 °C.",
      "Min. teplota podlahy (prepínač Udržiavať min. teplotu podlahy) drží podlahu teplú, aj keď je vzduch v izbe teplý.",
    ] },
    { k: "manual", t: "Ručné prevzatie termostatu", p: [
      "Keď na termostate, klíme alebo relé niečo zmeníš rukou (vypneš alebo zmeníš teplotu), integrácia to spozná a na nastavený čas izbe nič neposiela. Potom sa automatika vráti sama, alebo skôr tlačidlom Obnoviť automatiku na karte izby.",
      "Zmeny, ktoré pošle sama integrácia, sa za ručné nepovažujú. Ignorujú sa aj zmeny teploty, keď termostat beží vo vlastnom programe.",
      "Na karte izby vidíš, čo je práve nastavené na zariadení: režim, nastavenú a nameranú teplotu. V Prepínačoch izby sa prevzatie dá pre izbu vypnúť.",
    ] },
    { k: "zone_off", t: "Vypnutie kúrenia izby", p: [
      "Tlačidlo ⏻ Vypnúť na karte izby vypne jej kúrenie na nastavený čas (predvolene 1 h, mení sa v nastaveniach integrácie). Integrácia drží termostat aj klímu vypnuté a po uplynutí času sa izba sama vráti do svojho režimu, napr. Auto.",
      "Počas vypnutia karta ukazuje odpočet, tlačidlo +1 h a Zapnúť teraz. Protimrazová ochrana platí ďalej. Pre automatizácie: služby smart_heating.zone_off (zone_id, minutes) a smart_heating.zone_resume.",
      "Karta ukazuje len aktuálny režim; režim sa mení v nastaveniach izby (koliesko). Tlačidlá režimov Deň, Noc a Min sa dajú zapnúť v nastaveniach karty.",
    ] },
    { k: "preheat", t: "Dynamické predkúrenie", p: [
      "Integrácia sa učí, koľko minút trvá izbe ohriatie o 1 °C (panel Nábehy). Keď pri izbe zapneš Dynamické predkúrenie (prepínač v paneli Nábehy), ranný komfort aj predkúrenie pred príchodom začnú o toľko skôr, aby bolo teplo načas.",
      "Predstih = (cieľ − aktuálna teplota) × naučené minúty na 1 °C + rezerva. Najviac je najväčší povolený predstih, rezerva sú minúty navyše. Kým sa izba nemá z čoho učiť (Zbiera dáta), začína v pôvodnom čase.",
    ] },
    { k: "eco", t: "Úspory", p: [
      "Úsporné funkcie sa zapínajú tu v skupine Úspory a platia v režime Auto. Každá izba ich môže vypnúť prepínačom Úsporné funkcie. Ochrana podlahy, krb a protimrazová ochrana platia vždy.",
      "Optimálne vypnutie: denný komfort skončí skôr (najviac o nastavené minúty), aby izba do začiatku noci vychladla najviac o dovolený pokles. Rýchlosť chladnutia sa učí z dobehov po vypnutí kúrenia; kým nie sú 3 dobehy, použije sa polovica maxima.",
      "Predhrev pred VT: integrácia si zapamätá, kedy tarifná entita prechádza z NT do VT (čas sa musí zopakovať aspoň v 2 dňoch). Pred ďalším blokom VT zvýši cieľ, aby podlaha nahriala zásobu za lacnú tarifu.",
      "Počasie (entitu počasia nastavíš vo Všetkých nastaveniach): pri slnečnej predpovedi ráno kúri menej, teplo dodá FVE. Dynamické predkúrenie počíta s najnižšou teplotou na najbližších 12 h.",
      "Nikto doma: keď sú všetky osoby z izieb preč dlhšie ako nastavený čas, neplatí predkúrenie ani komfort pri mraze (zostáva Min). Príchod domov (GPS): keď sa osoba blíži domov a je bližšie ako nastavená vzdialenosť, izby s touto osobou začnú kúriť na komfort.",
      "Mierny útlm v mraze: pri vonkajšej teplote pod hranicou drží prázdna izba Min + X namiesto plného komfortu.",
    ] },
    { k: "meters", t: "Merače, spotreba a štatistiky", p: [
      "Pri izbe nastav merače príkonu (W) a energie (kWh) po zdrojoch – podlaha, klíma, radiátor (Konfigurovať → Upraviť zónu). Karta potom ukazuje príkon a dnešnú spotrebu, tlačidlo Štatistiky prehľad za deň, týždeň a mesiac.",
      "Kontrola meračov upozorní, keď zdroj hlási kúrenie, ale ťahá 0 W, alebo ťahá, hoci má byť vypnutý. Hranice Klíma beží nad a Klíma zaseknutá nad sú v skupine Merače.",
    ] },
    { k: "notify", t: "Notifikácie", p: [
      "Kam sa posielajú, nastavíš vo Všetkých nastaveniach (Ciele notifikácií – aj viac telefónov naraz). Tu každú kategóriu zapneš alebo vypneš, napríklad tarifu, krb, núdzovú ochranu, boost, poruchy alebo vlhkosť.",
      "Po reštarte Home Assistanta sa 3 minúty nič neposiela, aby neprišli falošné upozornenia. Väčšina kategórií pošle aj správu, keď sa stav vráti do normálu.",
    ] },
  ],
  en: [
    { k: "start", t: "How it fits together", p: [
      "Smart Heating has three parts: the integration (all the logic, runs inside Home Assistant), the room card custom:smart-heating-card (one per room) and the overview card custom:smart-heating-overview (one for the whole house – these settings live here). The cards register themselves, nothing needs copying.",
      "We recommend a dashboard of their own: Settings → Dashboards → Add dashboard, Sections view. The overview card full-width at the top, the room cards below it.",
      "Order: first fill in the outdoor thermometer, tariff, fireplace, solar and notification targets in All settings (link at the bottom of the settings). Then add every room via Configure → Add zone with its thermostat, people and meters. Fine-tune the rest here and on the room cards.",
      "A step-by-step guide, an example configuration from a real house and troubleshooting are on GitHub – button below.",
    ] },
    { k: "modes", t: "Modes, pre-heating and boost", p: [
      "Auto follows presence, time and outdoor temperature. Day, Night, Min and Frost are fixed targets, Off leaves the room alone.",
      "Pre-heating starts early so it's warm when you arrive (dynamic from learned warm-ups – see Dynamic pre-heating).",
      "The 🚀 Heat now (boost) button switches heating on at once to a chosen temperature for 1–3 h or until the next schedule change, then the room returns to its schedule. For automations: smart_heating.boost (zone_id, temperature, minutes / until_next_block) and smart_heating.boost_cancel.",
    ] },
    { k: "coming", t: "Start heating (coming home)", p: [
      "The Start heating button in the overview card behaves as if someone were coming home: all rooms in Auto switch to comfort (Day or Night by time) even though nobody is home. It lasts until someone really arrives, at most 2 h. Meanwhile the button shows Coming home till HH:MM · Cancel.",
      "It respects the tariff, floor protection and the fireplace. To heat right away and through a high tariff, use Boost. For automations and the phone: smart_heating.coming_home (minutes) and smart_heating.coming_home_cancel.",
      "The Coming home (GPS) saving does the same automatically – see Savings.",
    ] },
    { k: "general", t: "General: fireplace, emergency temperature, holiday", p: [
      "Fireplace threshold: when the temperature near the fireplace (fireplace sensor in All settings) reaches this value, rooms with React to fireplace stop heating. How they come back is in Fireplace and AC with floor.",
      "Emergency temperature: when a room drops below it, it always heats – even when the tariff blocks heating or the room is set back. It protects the house from freezing.",
      "Holiday: all rooms in Auto switch to Min until you turn it off. Pre-heating and comfort don't apply meanwhile.",
    ] },
    { k: "pv", t: "Solar cascade and priorities", p: [
      "Rooms with Use solar surplus heat from the surplus by priority (P1 first). The next priority joins when the surplus stays above the set threshold. On battery discharge, grid import or low production priorities are removed from the lowest. Below the set battery SOC everything stops.",
      "The maximum solar heating power keeps a reserve for the other appliances in the house.",
    ] },
    { k: "pv_pause", t: "Solar heating pause", p: [
      "The pause stops heating from the solar surplus for a while (1 h, 2 h, 4 h or until midnight – buttons in the Solar cascade panel, opened by tapping the solar tile). Rooms switch to their normal temperatures at once, any accumulation boost is dropped and the surplus stays for the house and the battery.",
      "Cancel it any time with Cancel pause. Afterwards the cascade starts again based on the current surplus.",
      "For automations: switch.smart_heating_fve_pauza (on = pause for the default length) or the services smart_heating.pause_solar (minutes, until_midnight) and smart_heating.resume_solar.",
    ] },
    { k: "acc", t: "Heat accumulation from the surplus", p: [
      "With a surplus and a warm room, the target rises step by step up to the room's maximum solar temperature, storing heat in the floor and walls. When the surplus ends or during a pause, the target returns to normal.",
    ] },
    { k: "krb_ac", t: "Fireplace and AC with floor", p: [
      "The fireplace switches rooms off when the temperature near it reaches the threshold. The fireplace hysteresis (1 °C by default) prevents flapping: rooms return only once it drops below the threshold minus the hysteresis.",
      "Rooms heating from the solar surplus are not switched off by the fireplace – solar energy is free. Solar heat does not count as a burning fireplace after the surplus ends either: the fireplace stops rooms only once the temperature rises 1 °C above the highest value during the surplus.",
      "In a room with AC and floor the AC heats first. The floor joins only when the AC can't keep up: the integration measures how fast the AC warms the room and switches the floor on if the AC wouldn't reach the target within the set time (switch “Floor only when the AC can't keep up”). The Warm-ups panel shows energy per 1 °C with the AC and with the floor.",
    ] },
    { k: "cooling", t: "Cooling with the AC", p: [
      "Only for rooms of the AC + floor type. Pick the season (Heating / Cooling / Auto) in the room settings. Auto switches to cooling when it is warmer outside than the room's threshold.",
      "It cools only while the solar battery has at least the set percentage. With an external thermometer the AC cools with a hysteresis around the cooling target and always runs and pauses for at least 10 minutes to spare the compressor. The floor never heats while cooling.",
    ] },
    { k: "floor", t: "Floor – max and min temperature", p: [
      "The max floor temperature protects the covering: the floor switches off there and back on only after it drops by the hysteresis. Typical: wood and vinyl 27 °C, tiles 29 °C, bathroom 30–32 °C.",
      "The min floor temperature (switch Keep minimum floor temperature) keeps the floor warm even when the air in the room is warm.",
    ] },
    { k: "manual", t: "Manual takeover", p: [
      "When you change a thermostat, AC or relay by hand (switch it off or change the temperature), the integration notices and leaves the room alone for the set time. Then automation resumes on its own, or earlier with Resume automation on the room card.",
      "Changes sent by the integration itself don't count, nor do temperature changes while the thermostat runs its own program.",
      "The room card shows what is set on the device right now: mode, set and measured temperature. Takeover can be switched off per room in the room's switches.",
    ] },
    { k: "zone_off", t: "Switching a room's heating off", p: [
      "The ⏻ Turn off button on the room card switches its heating off for the set time (1 h by default, changed in the integration settings). The integration keeps the thermostat and AC off and afterwards the room returns to its mode, e.g. Auto.",
      "While off, the card shows a countdown, +1 h and Turn on now. Frost protection still applies. For automations: smart_heating.zone_off (zone_id, minutes) and smart_heating.zone_resume.",
      "The card shows only the current mode; change it in the room settings (gear). Day, Night and Min buttons can be enabled in the card settings.",
    ] },
    { k: "preheat", t: "Dynamic pre-heating", p: [
      "The integration learns how many minutes a room needs to warm by 1 °C (Warm-ups panel). When you switch on Dynamic pre-heating for a room (switch in the Warm-ups panel), the morning comfort and the pre-heating before arrival start that much earlier, so it's warm on time.",
      "Lead = (target − current temperature) × learned minutes per 1 °C + margin. At most is the largest allowed lead, margin is extra minutes. While a room has nothing to learn from yet (Collecting data), it starts at the usual time.",
    ] },
    { k: "eco", t: "Savings", p: [
      "Savings are switched on here in the Savings group and apply in Auto mode. Each room can opt out with its Savings switch. Floor protection, fireplace and frost protection always apply.",
      "Optimal stop: daytime comfort ends earlier (at most the set minutes) so the room cools by at most the allowed drop by the start of night. The cooling rate is learned from coasts after heating stops; until 3 coasts exist, half the maximum is used.",
      "Pre-heat before high tariff: the integration remembers when the tariff entity switches from low to high (the time must repeat on at least 2 days). Before the next high-tariff block it raises the target so the floor stores heat at the cheap rate.",
      "Weather (set the weather entity in All settings): with a sunny forecast it heats less in the morning, solar supplies the heat. Dynamic pre-heating counts with the lowest temperature in the next 12 h.",
      "Nobody home: when all people of the rooms are away longer than the set time, pre-heating and comfort in frost do not apply (Min stays). Coming home (GPS): when a person approaches and is closer than the set distance, rooms with that person start heating to comfort.",
      "Mild setback in frost: below the outdoor threshold an empty room keeps Min + X instead of full comfort.",
    ] },
    { k: "meters", t: "Meters, consumption and statistics", p: [
      "Set power (W) and energy (kWh) meters per source – floor, AC, radiator – for each room (Configure → Edit zone). The card then shows power and today's consumption, the Statistics button a day, week and month overview.",
      "The meter check warns when a source reports heating but draws 0 W, or draws power while it should be off. The AC running above and AC stuck above thresholds are in the Meters group.",
    ] },
    { k: "notify", t: "Notifications", p: [
      "Where they go is set in All settings (Notification targets – several phones at once are fine). Here you switch each category on or off, e.g. tariff, fireplace, emergency protection, boost, faults or humidity.",
      "For 3 minutes after a Home Assistant restart nothing is sent, so you don't get false alerts. Most categories also send a message when things are back to normal.",
    ] },
  ],
};

const POWER_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v9"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/></svg>';
const HAND_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V5a2 2 0 1 1 4 0v6"/><path d="M12 11V4a2 2 0 1 1 4 0v8"/><path d="M16 12V7a2 2 0 1 1 4 0v7a7 7 0 0 1-12.9 3.8L4.4 14a2 2 0 0 1 3.2-2.3L8 12"/></svg>';

const ENERGY_REFRESH_MS = 5 * 60 * 1000;

/** Agregacia statistik pre panel Statistiky (cista funkcia - testovatelna). */
function computeStats(res, o) {
  // Kazdy riadok statistiky moze mat vlastnu dlzku (dur = podiel dna): predchadzajuce
  // obdobie po dnoch, aktualne po hodinach, dnesok po 5 minutach.
  const keyOf = (ms) => {
    const d = new Date(ms);
    return o.hourly ? `${d.toDateString()} ${d.getHours()}` : d.toDateString();
  };
  const ts = (v) => (typeof v === "number" ? v : Date.parse(v));
  const house = o.houseIds || {};
  const houseOf = {};
  for (const [k, id] of Object.entries(house)) if (id) houseOf[id] = k;
  const energySet = new Set(o.energyIds);
  const humIds = (o.humidity || []).map((h) => h.id);
  const sumBy = {};      // id -> bucket -> kWh
  const tempBy = {};     // bucket -> [{t, dur}]
  const humBy = {};      // id -> {sum, dur} (len aktualne obdobie)
  const slots = {};      // start ms -> {h, siet, fve, bateria} (len aktualne obdobie)
  for (const id of Object.keys(res)) {
    for (const r of res[id] || []) {
      const t0 = ts(r.start);
      const k = keyOf(t0);
      const dur = r.dur != null ? r.dur : (o.hourly ? 1 / 24 : 1);   // podiel dna, ktory riadok pokryva
      if (id === o.outdoorId) {
        if (r.mean != null) (tempBy[k] = tempBy[k] || []).push({ t: Number(r.mean), dur });
      }
      if (humIds.includes(id)) {
        if (r.mean != null && t0 >= o.start) {
          const h = (humBy[id] = humBy[id] || { sum: 0, dur: 0 });
          h.sum += Number(r.mean) * dur; h.dur += dur;
        }
        continue;
      }
      if (id === o.outdoorId || r.change == null || isNaN(Number(r.change))) continue;
      const v = Number(r.change);
      sumBy[id] = sumBy[id] || {};
      sumBy[id][k] = (sumBy[id][k] || 0) + v;
      if (t0 >= o.start && (energySet.has(id) || houseOf[id])) {
        const sl = (slots[t0] = slots[t0] || { h: 0, siet: 0, fve: 0, bateria: 0 });
        if (energySet.has(id)) sl.h += v;
        if (houseOf[id]) sl[houseOf[id]] += Math.max(0, v);
      }
    }
  }
  const step = o.hourly ? 3600000 : 86400000;
  const keysFrom = (from, count) => {
    const out = [];
    for (let i = 0; i < count; i++) out.push(keyOf(from + i * step + (o.hourly ? 0 : 43200000)));
    return out;
  };
  const curKeys = o.hourly ? keysFrom(o.start, 24) : keysFrom(o.start, o.days);
  const prevKeys = o.hourly ? keysFrom(o.prevStart, 24) : keysFrom(o.prevStart, o.days);
  const total = (keys, ids) => ids.reduce((a, id) => a + keys.reduce((b, k) => b + ((sumBy[id] || {})[k] || 0), 0), 0);
  // stupnodni = suma (18 °C - priemer) * dlzka useku v dnoch, len za cas, ktory naozaj uplynul
  const hdd = (keys) => keys.reduce((a, k) => a + (tempBy[k] || []).reduce((b, x) => b + Math.max(0, HDD_BASE - x.t) * x.dur, 0), 0);
  const cur = total(curKeys, o.energyIds);
  const prev = total(prevKeys, o.energyIds);
  const hddCur = hdd(curKeys), hddPrev = hdd(prevKeys);
  const eff = hddCur >= 1 ? cur / hddCur : null;
  const effPrev = hddPrev >= 1 ? prev / hddPrev : null;
  // porovnanie len pri porovnatelnom obdobi: dost stupnodni a dat (inak napr. koniec
  // leta vs. kurenie v oktobri dava "o 167 % horsie")
  const prevCovered = prevKeys.filter((k) => o.energyIds.some((id) => (sumBy[id] || {})[k] != null)).length;
  const comparable = effPrev != null && hddPrev >= 0.3 * hddCur && prevCovered >= 0.8 * prevKeys.length;
  const surplus = o.fveId ? total(curKeys, [o.fveId]) : null;

  // rozdelenie kurenia podla zdroja v kazdom useku podla mixu celeho domu
  const split = {};      // bucket -> {siet, fve, bateria, unknown}
  const hasHouse = Object.keys(houseOf).length > 0;
  for (const [t0, sl] of Object.entries(slots)) {
    const k = keyOf(Number(t0));
    const b = (split[k] = split[k] || { siet: 0, fve: 0, bateria: 0, unknown: 0 });
    const src = sl.siet + sl.fve + sl.bateria;
    if (!hasHouse || src <= 0) { b.unknown += sl.h; continue; }
    for (const key of ["siet", "fve", "bateria"]) b[key] += sl.h * (sl[key] / src);
  }
  const sumSplit = (key) => curKeys.reduce((a, k) => a + ((split[k] || {})[key] || 0), 0);

  const wd = { sk: ["Ne", "Po", "Ut", "St", "Št", "Pi", "So"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
  const buckets = curKeys.map((k, i) => {
    const t = o.start + i * step;
    const d = new Date(t);
    const label = o.hourly ? String(d.getHours()) : (o.days <= 7 ? ((wd[o.lang] || wd.en)[d.getDay()]) : `${d.getDate()}.`);
    const sp = split[k] || { siet: 0, fve: 0, bateria: 0, unknown: 0 };
    const tot = total([k], o.energyIds);
    // rozdiel medzi suctom slotov a suctom bucketu (napr. zaokruhlenie) ide do "nerozdelene"
    const known = sp.siet + sp.fve + sp.bateria;
    return { t, label, total: tot, siet: sp.siet, fve: sp.fve, bateria: sp.bateria,
      unknown: Math.max(0, tot - known), surplus: o.fveId ? total([k], [o.fveId]) : 0 };
  });
  const ranking = o.zones.map((z) => {
    const parts = z.srcs.map((s) => ({ key: s.key, kwh: total(curKeys, s.energy) }));
    return { name: z.name, total: parts.reduce((a, p) => a + p.kwh, 0), parts };
  }).filter((r) => r.parts.length).sort((a, b) => b.total - a.total);
  const known = { siet: sumSplit("siet"), fve: sumSplit("fve"), bateria: sumSplit("bateria") };
  const humidity = (o.humidity || []).map((h) => ({ name: h.name, value: humBy[h.id] && humBy[h.id].dur > 0 ? humBy[h.id].sum / humBy[h.id].dur : null }))
    .filter((h) => h.value != null);
  return {
    total: cur, prevTotal: prev, eff, effPrev, comparable,
    effDelta: comparable && eff != null ? (eff - effPrev) / effPrev : null,
    surplus, fve: surplus,          // fve: spatna kompatibilita (prebytok z kaskady)
    split: hasHouse ? { ...known, unknown: Math.max(0, cur - known.siet - known.fve - known.bateria) } : null,
    buckets, ranking, zones: o.zones, hourly: o.hourly, humidity,
  };
}

/** "Pekny" krok osi: 1, 2, 2.5, 5 x 10^n tak, aby vyslo ~3-4 ciary. */
function niceStep(max) {
  const raw = Math.max(max, 0.1) / 3.5;
  const p = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}

const HDD_BASE = 18;

/** SVG graf spotreby po dnoch/hodinach: stlpce FVE / bateria / siet / nerozdelene,
 * mriezka s osou kWh a hodnota nad stlpcom, ked sa zmesti. Kreslene v skutocnej
 * sirke (bez preserveAspectRatio=none), takze text nie je natiahnuty. */
function statsChartSvg(st, W, lang) {
  const b = st.buckets;
  const H = 220, top = 22, base = H - 26, left = 40, right = 8;
  const n = Math.max(1, b.length);
  const slot = (W - left - right) / n;
  const bw = Math.max(3, Math.min(56, slot * 0.66));
  const max = Math.max(0.1, ...b.map((x) => x.total));
  const stepV = niceStep(max);
  let axisMax = Math.ceil(max / stepV) * stepV;
  if (axisMax - max < 0.1 * axisMax) axisMax += stepV;     // miesto na hodnotu nad najvyssim stlpcom
  const sc = (v) => (v / axisMax) * (base - top);
  const fmt = (v, d) => {
    const t = (Math.round(v * 10 ** d) / 10 ** d).toFixed(d);
    return lang === "sk" ? t.replace(".", ",") : t;
  };
  const stepDec = stepV < 1 ? (stepV < 0.5 ? 2 : 1) : 0;
  let g = "";
  for (let v = 0; v <= axisMax + 1e-9; v += stepV) {
    const y = base - sc(v);
    g += `<line x1="${left}" y1="${y.toFixed(1)}" x2="${W - right}" y2="${y.toFixed(1)}" class="${v === 0 ? "ax" : "gr"}"></line>`;
    g += `<text x="${left - 6}" y="${(y + 3.5).toFixed(1)}" class="yl">${fmt(v, stepDec)}</text>`;
  }
  g += `<text x="${left - 6}" y="${top - 10}" class="yl">kWh</text>`;
  // hodnoty nad vsetkymi stlpcami, ked je miesto; inak len maximum (detail tuknutim)
  const valDec = max < 10 ? 1 : 0;
  const labelAll = slot >= (max < 10 ? 26 : 22);
  const maxIdx = b.reduce((m, x, i) => (x.total > b[m].total ? i : m), 0);
  const order = st.split ? ["siet", "bateria", "fve", "unknown"] : ["unknown"];
  const every = Math.max(1, Math.ceil(28 / slot));
  b.forEach((x, i) => {
    const xx = left + i * slot + (slot - bw) / 2;
    let y = base;
    const parts = st.split ? x : { unknown: x.total };
    const segs = order.map((k) => [k, parts[k] || 0]).filter(([, v]) => v > 0);
    segs.forEach(([k, v], si) => {
      const h = sc(v);
      if (h < 0.4) return;
      y -= h;
      const r = si === segs.length - 1 ? 3 : 0;    // zaoblenie len navrchu
      g += `<rect x="${xx.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" class="${k}"></rect>`;
    });
    if (x.total > 0 && (labelAll || i === maxIdx)) {
      g += `<text x="${(xx + bw / 2).toFixed(1)}" y="${(base - sc(x.total) - 5).toFixed(1)}" class="vl">${fmt(x.total, valDec)}</text>`;
    }
    if (i % every === 0 || i === b.length - 1) {
      g += `<text x="${(xx + bw / 2).toFixed(1)}" y="${base + 16}" class="lb">${esc(x.label)}</text>`;
    }
    // neviditelna plocha cez cely stlpec - tuknutie / prejdenie mysou ukaze detail
    g += `<rect x="${(left + i * slot).toFixed(1)}" y="${top}" width="${slot.toFixed(1)}" height="${base - top}" class="hit" data-bi="${i}"><title>${esc(x.label)}: ${fmt(x.total, 1)} kWh</title></rect>`;
  });
  return `<svg class="sho-chart" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img">${g}</svg>`;
}



const ICONS = {
  drop: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5c-.3 0-.6.2-.8.4C9.6 5 5 10.6 5 14.5a7 7 0 0 0 14 0c0-3.9-4.6-9.5-6.2-11.6a1 1 0 0 0-.8-.4z"/></svg>`,
  flame: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c3 4 6 6.5 6 11a6 6 0 0 1-12 0c0-2.6 1.4-4.6 3-6 .2 1.6 1 2.6 2 3 .3-3 1.2-5.6 1-8z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>`,
  snow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M4.9 6l14.2 12M19.1 6 4.9 18M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/></svg>`,
  power: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v8M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>`,
  floor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 20h18M6 16c0-2 2-2 2-4s-2-2-2-4M12 16c0-2 2-2 2-4s-2-2-2-4M18 16c0-2 2-2 2-4s-2-2-2-4"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1A2 2 0 1 1 4.3 17l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1A2 2 0 1 1 7 4.3l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1A2 2 0 1 1 19.7 7l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
};

function eid(zoneId, domain, key) {
  return `${domain}.smart_heating_${zoneId}${key ? "_" + key : ""}`;
}

// Vysledok findZones pre kazdy objekt hass.states (HA ho pri zmene vymeni za novy).
// Prehladovka sa pyta na zony aj 10x pri jednej zmene stavu - bez cache by vzdy
// presla vsetky entity v HA (tisice) a na mobile by to zbytocne zralo bateriu.
const ZONES_CACHE = new WeakMap();

function findZones(hass) {
  const states = hass.states;
  const cached = states && typeof states === "object" ? ZONES_CACHE.get(states) : null;
  if (cached) return cached.map((z) => ({ ...z }));
  const zones = [];
  for (const entityId in states) {
    if (!entityId.startsWith("climate.smart_heating_")) continue;
    const m = entityId.match(/^climate\.smart_heating_([a-f0-9]+)$/);
    if (m) {
      const state = states[entityId];
      zones.push({ zone_id: m[1], name: state.attributes.friendly_name || m[1] });
    }
  }
  zones.sort((a, b) => a.name.localeCompare(b.name));
  if (states && typeof states === "object") ZONES_CACHE.set(states, zones.map((z) => ({ ...z })));
  return zones;
}

function resolveLang(hass, configLang) {
  if (configLang === "en" || configLang === "sk") return configLang;
  const hLang = (hass && hass.language) || (typeof navigator !== "undefined" ? navigator.language : "en") || "en";
  const l = hLang.toLowerCase();
  return l.startsWith("sk") || l.startsWith("cs") ? "sk" : "en";
}

function translate(lang, key, vars) {
  const entry = I18N[key];
  let text = entry ? entry[lang] || entry.en || key : key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(v);
  }
  return text;
}

const num = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
const tsOf = (v) => (typeof v === "number" ? (v < 1e11 ? v * 1000 : v) : Date.parse(v));

function fmtNum(v, lang, digits = 1) {
  if (v == null) return "–";
  const s = Number(v).toFixed(digits);
  return lang === "sk" ? s.replace(".", ",") : s;
}

/** 23 -> "23", 22.5 -> "22,5" */
function fmtShort(v, lang) {
  if (v == null) return "–";
  const n = Math.round(Number(v) * 10) / 10;
  return Number.isInteger(n) ? String(n) : fmtNum(n, lang, 1);
}

function fmtSigned(v, lang) {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return sign + fmtNum(Math.abs(v), lang, 1);
}

function fmtDuration(minutes, lang) {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  if (r === 0) return `${h} h`;
  return `${h} h ${r} min`;
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** "z" alebo "zo" pred cislom (zo 4, zo 6, zo 7, zo 14 ...) */
function skPrep(n) {
  const zo = new Set([4, 6, 7, 14, 16, 17]);
  if (zo.has(n)) return "zo";
  if (n >= 40 && /^[467]/.test(String(n))) return "zo";
  return "z";
}

function zoneDelta(current, target) {
  if (current == null || target == null) return null;
  return Math.round((Number(current) - Number(target)) * 10) / 10;
}

function deltaClass(d) {
  if (d == null) return "";
  if (Math.abs(d) <= DELTA_OK) return "ok";
  return d > 0 ? "up" : "dn";
}

function fireMoreInfo(node, entityId) {
  node.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
}

const SHARED_TOKENS = `
  --sh-heat: #ff8a3d;
  --sh-cool: #4fa3ff;
  --sh-ok: #4caf7d;
  --sh-warn: #e8a838;
  --sh-err: #e5484d;
  --sh-mode: #7c6cf0;
  --sh-fill: rgba(127, 127, 127, 0.12);
  --sh-fill-hover: rgba(127, 127, 127, 0.2);
  --sh-txt: var(--primary-text-color);
  --sh-sub: var(--secondary-text-color);
`;

// ============================================================== KARTA ZONY

class SmartHeatingCard extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._settingsOpen = false;
    this._stats = null;
    this._statsFetchedAt = 0;
    this._statsLoading = false;
    this._pendingTarget = null;
    this._targetTimer = null;
  }

  setConfig(config) {
    if (!config.zone_id) {
      throw new Error("smart-heating-card: missing required field 'zone_id'");
    }
    this._config = config;
    this._zoneId = config.zone_id;
    this._cachedEntityIds = null;
    this._built = false;
    if (this._hass) {
      this._buildSkeleton();
      this._built = true;
      this._updateContent();
    }
  }

  get _lang() {
    return resolveLang(this._hass, this._config.language);
  }

  _t(key, vars) {
    return translate(this._lang, key, vars);
  }

  _modeLabel(mode) {
    const entry = MODE_LABELS[mode];
    return entry ? entry[this._lang] || entry.en : mode;
  }

  _seasonLabel(season) {
    const entry = SEASON_LABELS[season];
    return entry ? entry[this._lang] || entry.en : season;
  }

  set hass(hass) {
    if (deferWhileHidden(this, hass)) return;
    const prevHass = this._hass;
    this._hass = hass;
    if (!this._built) {
      this._buildSkeleton();
      this._built = true;
    }
    if (prevHass && prevHass.language === hass.language) {
      const relevantChanged = this._entityIds().some((id) => hass.states[id] !== prevHass.states[id]);
      if (!relevantChanged) {
        // prikon sa meni casto - prekresli len riadok spotreby, nie celu kartu
        if (this._consIds("power_entities").some((id) => hass.states[id] !== prevHass.states[id])) {
          throttleRender(this, "_powerAt", POWER_RENDER_MS, () => this._renderConsumption());
        }
        // zariadenia (termostat, klima, rele) - prekresli len ich riadky
        if (this._devIds().some((id) => hass.states[id] !== prevHass.states[id])) this._renderDevices();
        this._maybeFetchEnergy();
        return;
      }
    }
    this._updateContent();
    this._renderConsumption();
    this._renderDevices();
    this._maybeFetchEnergy();
  }

  _consIds(key) {
    const st = this._hass && this._zoneId ? this._hass.states[eid(this._zoneId, "sensor", "stav")] : null;
    const ids = st && st.attributes ? st.attributes[key] : null;
    return Array.isArray(ids) ? ids : [];
  }

  _renderConsumption() {
    const wrap = this.querySelector(".sh-cons");
    if (!wrap) return;
    const pIds = this._consIds("power_entities");
    const eIds = this._consIds("energy_entities");
    if (!pIds.length && !eIds.length) { wrap.hidden = true; return; }
    wrap.hidden = false;
    const st = this._hass.states[eid(this._zoneId, "sensor", "stav")];
    const srcs = ((st && st.attributes && st.attributes.sources) || []).filter((x) => (x.power || []).length);
    const pEl = wrap.querySelector(".sh-cons-p");
    const lbl = wrap.querySelector(".sh-cons-lbl");
    if (srcs.length >= 2) {
      // viac zdrojov: rozpad, napr. Podlaha 0,8 kW · Klima 1,2 kW
      lbl.hidden = true;
      pEl.innerHTML = srcs.map((x) => {
        const w = sumPowerW(this._hass, x.power);
        const sbKwh = x.standby_kwh_dnes != null ? fmtKwh(x.standby_kwh_dnes, this._lang) : "–";
        const sb = x.key === "ac" && x.on === false && w > 0
          ? ` <em class="sh-sb" title="${esc(this._t("cons_standby_today", { kwh: sbKwh }))}">${esc(this._t("cons_standby"))}</em>` : "";
        return `<span class="sh-src"><i class="seg ${esc(x.key)}"></i>${esc(this._t("src_" + x.key))} <b>${esc(fmtPower(w, this._lang))}</b>${sb}</span>`;
      }).join("");
    } else {
      lbl.hidden = false;
      const w = pIds.length ? sumPowerW(this._hass, pIds) : null;
      const ac = srcs.length === 1 && srcs[0].key === "ac" && srcs[0].on === false && w > 0;
      pEl.textContent = pIds.length ? fmtPower(w, this._lang) + (ac ? ` · ${this._t("cons_standby")}` : "") : "";
    }
    const acSrc = srcs.find((x) => x.key === "ac" && x.standby_kwh_dnes != null);
    const eTxt = eIds.length && this._energyToday != null ? `${this._t("cons_today")} ${fmtKwh(this._energyToday, this._lang)}` : "";
    const sbTxt = acSrc && acSrc.standby_kwh_dnes > 0.005 ? this._t("cons_standby_today", { kwh: fmtKwh(acSrc.standby_kwh_dnes, this._lang) }) : "";
    const eEl = wrap.querySelector(".sh-cons-e");
    eEl.textContent = eTxt;
    eEl.title = sbTxt;
  }

  _maybeFetchEnergy() {
    const ids = this._consIds("energy_entities");
    const hass = this._hass;
    if (!ids.length || !hass || typeof hass.callWS !== "function" || this._energyLoading) return;
    const day = new Date().toDateString();
    if (this._energyDay === day && Date.now() - (this._energyAt || 0) < ENERGY_REFRESH_MS) return;
    this._energyLoading = true;
    fetchEnergyToday(hass, ids)
      .then((v) => { this._energyToday = v; this._energyDay = day; this._energyAt = Date.now(); this._renderConsumption(); })
      .catch(() => { this._energyAt = Date.now(); this._energyDay = day; })
      .finally(() => { this._energyLoading = false; });
  }

  _entityIds() {
    if (this._cachedEntityIds) return this._cachedEntityIds;
    const z = this._zoneId;
    this._cachedEntityIds = [
      eid(z, "climate"),
      eid(z, "select", "rezim"),
      eid(z, "select", "sezona"),
      eid(z, "sensor", "stav"),
      eid(z, "sensor", "teplota"),
      eid(z, "number", "teplota_den"),
      eid(z, "number", "teplota_noc"),
      eid(z, "number", "teplota_min"),
      eid(z, "number", "teplota_mraz"),
      eid(z, "number", "boost_hodiny"),
      eid(z, "number", "vonkajsia_hranica"),
      eid(z, "number", "vonkajsia_hranica_chladenie"),
      eid(z, "number", "teplota_chladenie"),
      eid(z, "number", "bateria_hranica_chladenie"),
      eid(z, "number", "ac_setpoint_teplota"),
      eid(z, "number", "ac_hysterezia"),
      eid(z, "number", "ac_priorita_rozdiel"),
      eid(z, "number", "ac_priorita_minuty"),
      eid(z, "time", "den_od_tyzden"),
      eid(z, "time", "den_od_vikend"),
      eid(z, "time", "noc_od_tyzden"),
      eid(z, "time", "noc_od_vikend"),
      eid(z, "time", "predkurenie_od"),
      eid(z, "time", "predkurenie_do"),
      eid(z, "switch", "predkurenie_povolene"),
      eid(z, "switch", "reaguj_na_krb"),
      eid(z, "switch", "vyuzi_fve_prebytok"),
      eid(z, "switch", "pouzit_pevny_ac_setpoint"),
      eid(z, "switch", "podlaha_ked_klima_nestiha"),
      eid(z, "switch", "udrzat_min_podlahy"),
      eid(z, "switch", "usporne_funkcie"),
      eid(z, "select", "fve_priorita"),
      eid(z, "switch", "fve_akumulacia"),
      eid(z, "number", "fve_max_teplota"),
      eid(z, "number", "floor_min"),
      eid(z, "number", "floor_max"),
      eid(z, "number", "floor_hysterezia"),
      eid(z, "number", "radiator_hysterezia"),
    ];
    return this._cachedEntityIds;
  }

  getCardSize() {
    return 5;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  static getConfigElement() {
    return document.createElement("smart-heating-card-editor");
  }

  static getStubConfig(hass) {
    const zones = findZones(hass);
    return { type: "custom:smart-heating-card", zone_id: zones[0]?.zone_id || "" };
  }

  // ------------------------------------------------------------------ DOM

  _buildSkeleton() {
    const section = (cls, icon, key, body, extra = "") =>
      `<details class="sh-section ${cls}" ${extra}>
         <summary class="sh-section-label"><span class="sh-icon">${icon}</span>${this._t(key)}<span class="sh-sum-val"></span></summary>
         ${body}
       </details>`;

    this.innerHTML = `
      <ha-card>
        <style>${this._styles()}</style>
        <div class="sh-root">
          <div class="sh-accent"></div>
          <div class="sh-hd">
            <div class="sh-hd-txt">
              <div class="sh-title"></div>
              <div class="sh-subtitle"></div>
            </div>
            <span class="sh-pill"></span>
          </div>

          <div class="sh-mid">
            <button class="sh-temp" type="button"></button>
            <div class="sh-chart">
              <div class="sh-spark-w">
                <svg class="sh-spark" viewBox="0 0 260 46" preserveAspectRatio="none" aria-hidden="true"></svg>
                <div class="sh-cur" hidden><i></i><b></b></div>
                <div class="sh-tip" hidden></div>
              </div>
              <div class="sh-lg"><span class="sh-lg-span">${this._t("h24")}</span><span class="sh-lg-v"></span></div>
            </div>
          </div>

          <div class="sh-feel" hidden></div>

          <div class="sh-row2">
            <span class="sh-delta"></span>
            <span class="sh-chip-floor"></span>
            <div class="sh-tgt">
              <button type="button" data-tgt="-1" aria-label="${this._t("decrease")}">−</button>
              <span class="sh-tgt-v" title="${this._t("target")}"><span class="lbl">${this._t("target")} </span><b></b></span>
              <button type="button" data-tgt="1" aria-label="${this._t("increase")}">+</button>
            </div>
          </div>

          <div class="sh-cons" hidden>
            <span class="sh-cons-i">${mdiSvg("flash")}</span>
            <span class="sh-cons-lbl">${this._t("cons_power")}</span>
            <span class="sh-cons-p"></span>
            <span class="sh-cons-e"></span>
          </div>

          <div class="sh-man" hidden></div>
          <div class="sh-man sh-bst" hidden></div>
          <div class="sh-dev"></div>

          <div class="sh-ft">
            <div class="sh-seg" role="group" aria-label="${this._t("section_mode")}"></div>
            <button class="sh-bstb" type="button" title="${this._t("bst_btn_title")}" aria-label="${this._t("bst_btn")}">${mdiSvg("rocket-launch")}</button>
            <button class="sh-off" type="button" title="${this._t("off_btn_title")}"></button>
            <button class="sh-gear" type="button" aria-expanded="false" aria-label="${this._t("settings")}" title="${this._t("settings")}">${ICONS.gear}</button>
          </div>
          <div class="sh-prob"></div>
          <div class="sh-why"><span class="sh-badges"></span><span class="sh-why-t"></span></div>

          <div class="sh-settings" hidden>
            ${section("sh-section--mode", mdiSvg("tune"), "section_mode", `<div class="sh-chips sh-mode-chips"></div>`)}
            ${section("sh-section--mode sh-season-section", mdiSvg("sync"), "section_season", `<div class="sh-chips sh-season-chips"></div>`, 'style="display:none"')}
            ${section("sh-section--temp", mdiSvg("thermometer"), "section_temps", `<div class="sh-temps"></div>`)}
            ${section("sh-section--floor", mdiSvg("heat-wave"), "section_floor", `<div class="sh-floor"></div>`)}
            ${section("sh-section--temp sh-cooling-section", mdiSvg("snowflake"), "section_cooling", `<div class="sh-cooling"></div>`, 'style="display:none"')}
            ${section("sh-section--time", mdiSvg("clock-outline"), "section_times", `<div class="sh-times"></div>`)}
            ${section("sh-section--toggle", mdiSvg("toggle-switch-outline"), "section_toggles", `<div class="sh-toggles"></div>`)}
            ${section("sh-section--boost", mdiSvg("rocket-launch"), "section_boost", `<div class="sh-boost"></div>`)}
          </div>
        </div>
      </ha-card>
    `;

    this._widthRO = watchWidth(this.querySelector(".sh-root"), [270, 300, 360], [480], () => this._fitRow2());

    const gear = this.querySelector(".sh-gear");
    gear.addEventListener("click", () => {
      this._settingsOpen = !this._settingsOpen;
      gear.setAttribute("aria-expanded", String(this._settingsOpen));
      this.querySelector(".sh-settings").hidden = !this._settingsOpen;
      if (this._settingsOpen) this._renderSettings();
    });

    this.querySelectorAll(".sh-tgt button").forEach((btn) => {
      btn.addEventListener("click", () => this._stepTarget(Number(btn.dataset.tgt)));
    });

    this.querySelector(".sh-bstb").addEventListener("click", () => {
      this._boostOpen = !this._boostOpen;
      this._boostSel = null;
      this._renderBoostPanel();
    });
    this._bindChartTip();

    this.querySelector(".sh-temp").addEventListener("click", () => {
      const id = this._hass && this._hass.states[eid(this._zoneId, "sensor", "teplota")]
        ? eid(this._zoneId, "sensor", "teplota")
        : eid(this._zoneId, "climate");
      fireMoreInfo(this, id);
    });
  }

  _styles() {
    return `
      smart-heating-card { display: block; height: 100%; }
      smart-heating-card > ha-card { height: 100%; display: flex; flex-direction: column; overflow: hidden; position: relative; }
      .sh-root { ${SHARED_TOKENS}
        position: relative; flex: 1; padding: 16px 18px 14px 20px; display: flex; flex-direction: column;
        color: var(--sh-txt); --sh-acc: rgba(127,127,127,0.35); }
      .sh-root.is-heat { --sh-acc: var(--sh-heat); background: linear-gradient(135deg, rgba(255,138,61,0.10), transparent 55%); }
      .sh-root.is-cool { --sh-acc: var(--sh-cool); background: linear-gradient(135deg, rgba(79,163,255,0.10), transparent 55%); }
      .sh-root.is-off { --sh-acc: rgba(127,127,127,0.18); }
      .sh-root.is-stale { opacity: .55; pointer-events: none; }
      .sh-accent { position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--sh-acc); transition: background .4s ease; }

      .sh-hd { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
      .sh-hd-txt { min-width: 0; }
      .sh-title { font-size: 18px; font-weight: 650; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sh-subtitle { font-size: 12px; color: var(--sh-sub); opacity: .85; margin-top: 1px; min-height: 1.3em;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

      .sh-pill { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 650; padding: 5px 10px;
        border-radius: 999px; white-space: nowrap; background: var(--sh-fill); color: var(--sh-sub); flex-shrink: 0; }
      .sh-pill svg { width: 13px; height: 13px; }
      .sh-pill.heat { background: rgba(255,138,61,0.16); color: var(--sh-heat); }
      .sh-pill.cool { background: rgba(79,163,255,0.16); color: var(--sh-cool); }
      .sh-pill.off { opacity: .7; }
      /* 3 pulzy po zmene stavu, nie nekonecne - nekonecna animacia na 6 kartach drzi
         mobil v neustalom prekreslovani a vybija bateriu */
      .sh-pill.heat svg, .sh-pill.cool svg { animation: sh-pulse 1.6s ease-in-out 3; }
      @keyframes sh-pulse { 50% { opacity: .35; } }

      .sh-mid { display: grid; grid-template-columns: auto 1fr; gap: 14px; align-items: center; margin: 12px 0 2px; }
      .sh-mid.no-chart { grid-template-columns: auto; }
      .sh-mid.no-chart .sh-chart { display: none; }
      .sh-temp { all: unset; cursor: pointer; font-size: 48px; font-weight: 700; letter-spacing: -0.03em; line-height: 1;
        font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--sh-txt); border-radius: 8px; }
      .sh-temp small { font-size: 22px; font-weight: 600; color: var(--sh-sub); margin-left: 1px; letter-spacing: 0; }
      .sh-temp:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 3px; }
      .sh-chart { min-width: 0; }
      .sh-spark { display: block; width: 100%; height: 46px; overflow: visible; color: var(--sh-sub); }
      /* tooltip grafu: mys aj prst (touch-action pan-y - zvisle posuvanie stranky ostava) */
      .sh-spark-w { position: relative; touch-action: pan-y; cursor: crosshair; -webkit-tap-highlight-color: transparent; }
      .sh-cur[hidden], .sh-tip[hidden] { display: none; }
      .sh-cur { position: absolute; top: 0; bottom: 0; width: 0; pointer-events: none; }
      .sh-cur i { position: absolute; top: 0; bottom: 0; left: 0; border-left: 1px dashed var(--sh-sub); opacity: .6; }
      .sh-cur b { position: absolute; left: -4.5px; width: 9px; height: 9px; border-radius: 50%; margin-top: -4.5px;
        background: var(--sh-txt); box-shadow: 0 0 0 2px var(--card-background-color, #1c1c1e); }
      .sh-tip { position: absolute; bottom: calc(100% + 6px); pointer-events: none; z-index: 3;
        padding: 5px 8px; border-radius: 8px; font-size: 11.5px; line-height: 1.35; white-space: nowrap; text-align: center;
        font-variant-numeric: tabular-nums; color: var(--sh-txt); background: var(--card-background-color, #1c1c1e);
        box-shadow: 0 2px 10px rgba(0,0,0,.35), inset 0 0 0 1px var(--divider-color, #3a3a3f); }
      .sh-tip b { font-size: 13px; }
      .sh-tip .sh-tip-s { color: var(--sh-sub); }
      .sh-tip .sh-tip-g { color: var(--sh-ok, #4caf7d); }
      .sh-root.is-heat .sh-spark { color: var(--sh-heat); }
      .sh-root.is-cool .sh-spark { color: var(--sh-cool); }
      .sh-lg { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--sh-sub); opacity: .8;
        font-variant-numeric: tabular-nums; margin-top: 3px; white-space: nowrap; }
      .sh-lg-v { overflow: hidden; text-overflow: ellipsis; display: inline-flex; align-items: center; gap: 4px; }
      .sh-lg-v i { display: inline-block; flex: none; width: 14px; height: 0; border-top: 2px solid currentColor; }
      .sh-lg-v i.sh-lg-a { color: var(--sh-heat); }
      .sh-root.is-cool .sh-lg-v i.sh-lg-a { color: var(--sh-cool); }
      .sh-lg-v i.sh-lg-t { border-top: 2px dashed var(--sh-ok); margin-left: 6px; }

      /* odchylka · podlaha · ciel: vzdy jeden riadok. Zalomenie podla dlzky textu (v cieli /
         -0,7° pod) menilo vysku karty o ~30 px pri kazdej zmene teploty a na desktope s nou
         poskakoval cely riadok kariet. Ked sa nezmesti, _fitRow2() postupne skrati popisy. */
      .sh-row2 { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; margin-top: 14px; min-width: 0; }
      .sh-row2 .sh-tgt { flex-shrink: 0; }
      .sh-row2.fit1 .sh-chip-floor .lbl { display: none; }
      .sh-row2.fit1 .sh-chip-floor svg { display: inline-block; }
      .sh-row2.fit2 .sh-tgt-v .lbl { display: none; }
      .sh-row2.fit2 .sh-tgt-v { min-width: 40px; }
      .sh-row2.fit3 .sh-delta .dw { display: none; }
      .sh-row2.fit4 .sh-delta, .sh-row2.fit4 .sh-chip-floor { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
      /* vlhkost: pevne jeden riadok (vyska karty sa nesmie menit) */
      .sh-feel { display: flex; align-items: center; gap: 6px; height: 18px; margin-top: 8px; font-size: 12px; color: var(--sh-sub);
        white-space: nowrap; overflow: hidden; font-variant-numeric: tabular-nums; }
      .sh-feel[hidden] { display: none; }
      .sh-feel svg { width: 14px; height: 14px; flex-shrink: 0; color: #4fa3ff; }
      .sh-feel b { color: var(--sh-txt); font-weight: 600; }
      .sh-feel .t { overflow: hidden; text-overflow: ellipsis; }
      .sh-feel.dry svg, .sh-feel .dry { color: var(--sh-warn, #e8a838); }
      .sh-feel.wet svg, .sh-feel .wet { color: var(--sh-err, #e5484d); }
      .sh-delta { font-size: 12px; font-weight: 650; padding: 4px 9px; border-radius: 8px; white-space: nowrap; }
      .sh-delta:empty, .sh-chip-floor:empty { display: none; }
      .sh-cons { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--sh-sub, var(--secondary-text-color)); margin: 2px 0 6px; }
      /* porucha na vlastnom riadku a zalomena, nie orezana */
      .sh-prob { margin-top: 8px; font-size: 11.5px; font-weight: 650; line-height: 1.4; color: var(--sh-err, #e5484d); }
      .sh-prob:empty { display: none; }
      .sh-prob div::before { content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: currentColor;
        margin-right: 5px; vertical-align: 1px; }
      .sh-cons[hidden] { display: none; }
      .sh-dev { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--sh-sub, var(--secondary-text-color)); margin: -2px 0 6px; }
      .sh-dev[hidden], .sh-man[hidden] { display: none; }
      /* riadok zariadenia: pevne jeden riadok (zalomenie podla dlzky textu menilo vysku karty) */
      .sh-devl { display: flex; align-items: baseline; gap: 6px; flex-wrap: nowrap; min-width: 0; white-space: nowrap; }
      .sh-devl b { flex-shrink: 0; }
      .sh-devl span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
      .sh-devl b { font-weight: 600; color: var(--sh-txt, var(--primary-text-color)); }
      .sh-devl i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; flex-shrink: 0; transform: translateY(-1px); background: #9a9aa2; }
      .sh-devl i.floor { background: #f0883e; } .sh-devl i.ac { background: #4fa3ff; } .sh-devl i.radiator { background: #2fa98a; }
      .sh-devl.man b { color: var(--sh-warn, #e8a838); }
      .sh-man { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border-radius: 12px; margin: 0 0 8px;
        background: rgba(232,168,56,0.10); box-shadow: inset 0 0 0 1px rgba(232,168,56,0.4); font-size: 12.5px; }
      .sh-man-h { display: flex; align-items: center; gap: 7px; font-size: 13.5px; color: var(--sh-txt, var(--primary-text-color)); }
      .sh-man-h svg { color: var(--sh-warn, #e8a838); flex-shrink: 0; }
      .sh-man-t { color: var(--sh-sub, var(--secondary-text-color)); line-height: 1.4; }
      .sh-man-btn { min-height: 40px; border-radius: 10px; border: 1px solid var(--primary-color, #7c6cf0); background: rgba(124,108,240,0.18);
        color: var(--sh-txt, var(--primary-text-color)); font: inherit; font-weight: 600; cursor: pointer; }
      .sh-pill.manual { background: rgba(232,168,56,0.16); color: var(--sh-warn, #e8a838); }
      .sh-seg.cur { background: none; padding: 0; }
      .sh-mode-cur { font-size: 12px; font-weight: 600; padding: 6px 12px; border-radius: 8px; background: var(--sh-mode); color: #fff; }
      .sh-mode-cur.special { background: rgba(127,127,127,0.45); }
      .sh-off { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px;
        margin-left: auto; margin-right: 8px; border-radius: 10px; font-size: 12.5px; font-weight: 600; cursor: pointer;
        color: var(--sh-txt, var(--primary-text-color)); background: var(--sh-fill); }
      .sh-off:hover { filter: brightness(1.15); }
      .sh-off:focus-visible { outline: 2px solid var(--primary-color); }
      .sh-off[hidden] { display: none; }
      .sh-off:not([hidden]) + .sh-gear { margin-left: 0; }
      .sh-bstb { all: unset; box-sizing: border-box; display: grid; place-items: center; width: 34px; height: 34px; flex-shrink: 0;
        margin-left: auto; border-radius: 10px; cursor: pointer; color: var(--sh-txt, var(--primary-text-color)); background: var(--sh-fill); }
      .sh-bstb svg { width: 17px; height: 17px; }
      .sh-bstb:hover { filter: brightness(1.15); }
      .sh-bstb:focus-visible { outline: 2px solid var(--primary-color); }
      .sh-bstb[hidden] { display: none; }
      .sh-bstb.on { background: rgba(255,138,61,0.20); color: var(--sh-heat); }
      .sh-bstb:not([hidden]) + .sh-off { margin-left: 0; }
      .sh-bstb:not([hidden]) ~ .sh-gear { margin-left: 0; }
      .sh-man.sh-bst { background: rgba(255,138,61,0.10); box-shadow: inset 0 0 0 1px rgba(255,138,61,0.45); }
      .sh-man.sh-bst .sh-man-h svg { color: var(--sh-heat); width: 16px; height: 16px; }
      .sh-bst-r { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .sh-bst-l { min-width: 52px; color: var(--sh-sub, var(--secondary-text-color)); }
      .sh-bst-st { display: inline-flex; align-items: center; gap: 4px; }
      .sh-bst-st button, .sh-bst-ch button { all: unset; box-sizing: border-box; min-height: 34px; min-width: 34px; padding: 0 10px; border-radius: 9px;
        text-align: center; cursor: pointer; background: var(--sh-fill); color: var(--sh-txt, var(--primary-text-color)); font-weight: 600; }
      .sh-bst-st b { min-width: 58px; text-align: center; font-size: 15px; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .sh-bst-ch { display: flex; gap: 5px; flex-wrap: wrap; }
      .sh-bst-ch button.a { background: var(--sh-heat); color: #fff; }
      .sh-bst-ch button:focus-visible, .sh-bst-st button:focus-visible { outline: 2px solid var(--primary-color); }
      .sh-man-btn.go { border-color: var(--sh-heat); background: rgba(255,138,61,0.22); }
      .sh-off.on { background: rgba(76,175,125,0.18); color: var(--sh-ok, #4caf7d); }
      .sh-man.off { background: rgba(127,127,127,0.12); box-shadow: inset 0 0 0 1px rgba(127,127,127,0.35); }
      .sh-man.off .sh-man-h svg { color: var(--sh-sub, var(--secondary-text-color)); }
      .sh-man-bs { display: grid; grid-template-columns: 1fr 2fr; gap: 6px; }
      .sh-man-btn.sec { border-color: var(--divider-color, #444); background: none; }
      .sh-pill.manual svg { width: 14px; height: 14px; }
      .sh-cons-i { display: inline-flex; color: var(--sh-warn, #e8a838); }
      .sh-cons-i svg { width: 15px; height: 15px; display: block; }
      .sh-cons-p { font-weight: 650; color: var(--sh-txt, var(--primary-text-color)); font-variant-numeric: tabular-nums;
        min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .sh-cons-e { font-variant-numeric: tabular-nums; flex-shrink: 0; white-space: nowrap; }
      .sh-cons { flex-wrap: nowrap; min-width: 0; }   /* vzdy 1 riadok - karta nemeni vysku */
      .sh-cons-i, .sh-cons-lbl { flex-shrink: 0; }
      .sh-sb { font-style: normal; font-size: 11.5px; opacity: .8; white-space: nowrap; }
      .sh-src { display: inline; margin-right: 8px; white-space: nowrap; font-weight: 400; color: var(--sh-sub, var(--secondary-text-color)); }
      .sh-src b { color: var(--sh-txt, var(--primary-text-color)); font-weight: 650; }
      .sh-src i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 4px; vertical-align: 1px; }
      .sh-src .seg.floor { background: #f0883e; } .sh-src .seg.ac { background: #4fa3ff; }
      .sh-src .seg.radiator { background: #2fa98a; } .sh-src .seg.other { background: #9a9aa2; }
      .sh-cons-e:not(:empty)::before { content: "·"; margin: 0 6px 0 2px; opacity: .6; }
      .sh-delta.up { color: var(--sh-warn); background: rgba(232,168,56,0.13); }
      .sh-delta.ok { color: var(--sh-ok); background: rgba(76,175,125,0.13); }
      .sh-delta.dn { color: var(--sh-cool); background: rgba(79,163,255,0.13); }
      .sh-chip-floor { font-size: 12px; padding: 4px 9px; border-radius: 8px; background: var(--sh-fill); color: var(--sh-sub); white-space: nowrap; }
      .sh-chip-floor b { color: var(--sh-txt); font-weight: 600; }
      .sh-chip-floor svg { display: none; width: 13px; height: 13px; vertical-align: -2px; margin-right: 4px; }
      .sh-tgt { margin-left: auto; display: flex; align-items: center; background: var(--sh-fill); border-radius: 12px; padding: 3px; }
      .sh-tgt button { all: unset; width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center;
        color: var(--sh-sub); font-size: 18px; cursor: pointer; user-select: none; }
      .sh-tgt button:hover { background: var(--sh-fill-hover); color: var(--sh-txt); }
      .sh-tgt button:focus-visible { outline: 2px solid var(--primary-color); }
      .sh-tgt button:disabled { opacity: .3; cursor: default; background: none; }
      .sh-tgt-v { min-width: 66px; text-align: center; font-size: 13px; color: var(--sh-sub); white-space: nowrap; }
      .sh-tgt-v b { color: var(--sh-txt); font-size: 16px; font-variant-numeric: tabular-nums; }
      .sh-tgt.pending .sh-tgt-v b { color: var(--primary-color); }

      .sh-ft { display: flex; gap: 6px; align-items: center; margin-top: auto; padding-top: 12px; border-top: 1px solid var(--divider-color); }
      .sh-row2 + .sh-ft { margin-top: 14px; }
      .sh-seg { display: flex; flex-wrap: wrap; background: var(--sh-fill); border-radius: 10px; padding: 3px; gap: 2px; }
      .sh-seg button { all: unset; font-size: 12px; padding: 5px 9px; border-radius: 8px; color: var(--sh-sub); cursor: pointer; user-select: none; }
      .sh-seg button:hover { color: var(--sh-txt); background: var(--sh-fill); }
      .sh-seg button:focus-visible { outline: 2px solid var(--primary-color); }
      .sh-seg button.a { background: var(--sh-mode); color: #fff; font-weight: 600; cursor: default; }
      .sh-seg button.a.special { background: rgba(127,127,127,0.45); }
      .sh-gear { all: unset; margin-left: auto; width: 30px; height: 30px; border-radius: 9px; background: var(--sh-fill);
        display: grid; place-items: center; color: var(--sh-sub); cursor: pointer; flex-shrink: 0; }
      .sh-gear svg { width: 15px; height: 15px; transition: transform .3s ease; }
      .sh-gear:hover { color: var(--sh-txt); background: var(--sh-fill-hover); }
      .sh-gear:focus-visible { outline: 2px solid var(--primary-color); }
      .sh-gear[aria-expanded="true"] { color: var(--sh-txt); background: var(--sh-fill-hover); }
      .sh-gear[aria-expanded="true"] svg { transform: rotate(60deg); }

      .sh-why { font-size: 11.5px; color: var(--sh-sub); opacity: .85; margin-top: 8px; line-height: 1.45; height: 2.9em; flex-shrink: 0;
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .sh-badges:empty { display: none; }
      .sh-badge { font-weight: 650; margin-right: 6px; white-space: nowrap; }
      .sh-badge::before { content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: currentColor;
        margin-right: 4px; vertical-align: 1px; }
      .sh-badge.warn { color: var(--sh-warn); }
      .sh-badge.err { color: var(--sh-err); }
      .sh-badge.ok { color: var(--sh-ok); }
      .sh-badge.info { color: var(--sh-cool); }

      /* sirka karty - triedy z watchWidth() namiesto @container (WebKit skakal) */
      .sh-root.cq-max360 .sh-chip-floor .lbl { display: none; }
      .sh-root.cq-max360 .sh-chip-floor svg { display: inline-block; }
      .sh-root.cq-max360 .sh-tgt button { width: 26px; height: 28px; }
      .sh-root.cq-max360 .sh-tgt-v { min-width: 52px; }
      .sh-root.cq-max300 .sh-tgt-v .lbl { display: none; }
      .sh-root.cq-max300 .sh-tgt-v { min-width: 40px; }
      .sh-root.cq-max270 .sh-temp { font-size: 40px; }
      .sh-root.cq-max270 .sh-temp small { font-size: 18px; }
      .sh-root.cq-max270 .sh-seg button { padding: 5px 7px; }
      @media (prefers-reduced-motion: reduce) {
        .sh-pill svg { animation: none !important; }
        .sh-gear svg, .sh-accent { transition: none; }
      }

      .sh-settings { display: grid; grid-template-columns: 1fr; gap: 10px; align-items: start; margin-top: 14px; }
      .sh-settings[hidden] { display: none; }
      .sh-root.cq-min480 .sh-settings { grid-template-columns: 1fr 1fr; }

      .sh-section { border-radius: 10px; }
      .sh-section-label { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; font-weight: 500;
        color: var(--primary-text-color); padding: 9px 12px; border-radius: 9px; background: var(--sh-fill); }
      .sh-icon { font-size: 0.95rem; line-height: 1; display: inline-flex; color: var(--sh-sub, var(--secondary-text-color)); }
      .sh-icon svg { width: 17px; height: 17px; display: block; }
      .sh-row-hint { font-size: 11.5px; color: var(--sh-sub, var(--secondary-text-color)); margin-top: 2px; }
      .sh-pv-prio .sh-chip { min-width: 34px; padding: 4px 10px; }
      .sh-sum-val { margin-left: auto; font-size: 0.78rem; font-weight: 400; color: var(--secondary-text-color); }
      details.sh-section > summary.sh-section-label { cursor: pointer; list-style: none; user-select: none; }
      details.sh-section > summary.sh-section-label::-webkit-details-marker { display: none; }
      details.sh-section > summary.sh-section-label::after { content: "\\25B8"; font-size: 0.7rem; margin-left: 10px;
        color: var(--secondary-text-color); transition: transform .15s ease; }
      details.sh-section[open] > summary.sh-section-label::after { transform: rotate(90deg); }
      details.sh-section > summary.sh-section-label:hover { background: var(--sh-fill-hover); }
      details.sh-section > summary:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
      details.sh-section > div { margin-top: 12px; padding: 0 2px; }

      .sh-chips { display: flex; flex-wrap: wrap; gap: 6px; }
      .sh-chip { font: inherit; font-size: 0.85rem; border: 1px solid var(--divider-color); border-radius: 999px; padding: 6px 14px;
        cursor: pointer; color: var(--primary-text-color); background: transparent; user-select: none; }
      .sh-chip.active { background: var(--sh-mode); border-color: var(--sh-mode); color: #fff; }
      .sh-temps, .sh-cooling { display: flex; flex-direction: column; gap: 10px; }
      .sh-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .sh-row-label { font-size: 0.88rem; color: var(--primary-text-color); flex: 1; }
      .sh-eco-i { font-size: 0.78rem; color: var(--secondary-text-color); margin-top: -4px; line-height: 1.4; }
      .sh-stepper { display: flex; align-items: center; gap: 8px; }
      .sh-stepper button { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--divider-color);
        background: var(--card-background-color); color: var(--primary-text-color); font-size: 1rem; cursor: pointer; line-height: 1; }
      .sh-stepper .sh-val { min-width: 52px; text-align: center; font-variant-numeric: tabular-nums; color: var(--primary-text-color); }
      .sh-time-input { border: 1px solid var(--divider-color); border-radius: 6px; background: var(--card-background-color);
        color: var(--primary-text-color); padding: 4px 6px; font-size: 0.85rem; width: 90px; }
      .sh-toggles { display: flex; flex-direction: column; gap: 10px; }
      .sh-switch { position: relative; width: 40px; height: 22px; border-radius: 999px; background: var(--divider-color); cursor: pointer; flex-shrink: 0; }
      .sh-switch.on { background: var(--sh-ok); }
      .sh-switch .knob { position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: left .15s ease; }
      .sh-switch.on .knob { left: 20px; }
      .sh-boost { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
      .sh-boost-btn { font: inherit; font-size: 0.88rem; border: none; border-radius: 8px; background: var(--sh-heat); color: #fff; padding: 8px 16px; cursor: pointer; }
      .sh-boost-btn:disabled { opacity: .5; cursor: default; }
      .sh-boost-status { font-size: 0.8rem; color: var(--secondary-text-color); }

      .sh-times-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; margin-bottom: 14px; }
      .sh-times-table:last-child { margin-bottom: 0; }
      .sh-times-table th { text-align: left; font-weight: 500; color: var(--secondary-text-color); font-size: 0.78rem; padding-bottom: 6px; }
      .sh-times-table td { padding: 4px 6px 4px 0; color: var(--primary-text-color); }
      .sh-times-table--predkurenie { max-width: 220px; }
      .sh-msg { padding: 16px; font-size: 0.9rem; color: var(--secondary-text-color); }
    `;
  }

  // ------------------------------------------------------------------ update

  _showMessage(text) {
    const root = this.querySelector(".sh-root");
    if (root) {
      root.className = "sh-root";
      root.innerHTML = `<div class="sh-msg">${esc(text)}</div>`;
    }
    this._built = false;
  }

  _updateContent() {
    if (!this._zoneId) {
      this._showMessage(this._t("select_zone_first"));
      return;
    }
    const hass = this._hass;
    const zoneId = this._zoneId;
    const climate = hass.states[eid(zoneId, "climate")];
    const stavSensor = hass.states[eid(zoneId, "sensor", "stav")];

    if (!climate || !stavSensor) {
      // Pri reloade integracie (napr. po ulozeni nastaveni) entity na chvilu zmiznu.
      // Keby sa karta zmenila na kratku spravu, stranka by poskocila - nechame
      // posledny obsah a len ho stlmime.
      const root = this.querySelector(".sh-root");
      if (this._rendered && root && this.querySelector(".sh-pill")) {
        root.classList.add("is-stale");
        return;
      }
      this._showMessage(this._t("zone_not_found", { zone: zoneId }));
      return;
    }
    this._rendered = true;
    if (!this.querySelector(".sh-pill")) {
      this._buildSkeleton();
      this._built = true;
    }

    const attrs = climate.attributes;
    const zAttrs = stavSensor.attributes;
    const current = num(attrs.current_temperature);
    const mode = attrs.rezim || "Auto";

    // Pocas akumulacie z FVE je ciel zony docasne zvyseny. −/+ na karte vtedy meni
    // normalnu dennu teplotu (nie zvyseny ciel) - inak by sa zvysena hodnota
    // zapisala do dennej teploty a po skonceni prebytku by sa kurilo dalej na nu.
    const accDay = this._accDayTemp(zAttrs);
    const ctlValue = accDay != null ? accDay : num(attrs.temperature);
    if (this._pendingTarget != null && ctlValue === this._pendingTarget && !this._targetTimer) {
      this._pendingTarget = null;
    }
    const target = num(attrs.temperature);
    this._ctlValue = this._pendingTarget != null ? this._pendingTarget : ctlValue;

    this.querySelector(".sh-title").textContent = this._config.name || attrs.friendly_name || zoneId;
    this.querySelector(".sh-subtitle").textContent = zAttrs.zdroj_kurenia ? `${this._t("source")}: ${zAttrs.zdroj_kurenia}` : "";

    const state = this._renderStatus(attrs, zAttrs);
    this.querySelector(".sh-root").className = `sh-root is-${state}`;

    this._renderTemp(current);
    this._renderRow2(current, target, zAttrs, mode);
    this._renderModeSeg(mode);
    this._renderBadges(zAttrs);
    this._renderHumidity(zAttrs);
    this.querySelector(".sh-why-t").textContent = stavSensor.state || "";

    const hasAc = !!hass.states[eid(zoneId, "select", "sezona")];
    this.querySelector(".sh-season-section").style.display = hasAc ? "" : "none";
    this.querySelector(".sh-cooling-section").style.display = hasAc ? "" : "none";
    this._renderSummaries(attrs, zAttrs, hasAc);
    if (this._settingsOpen) this._renderSettings();

    this._renderChart();
    this._maybeFetchStats();
  }

  _devIds() {
    const st = this._hass && this._zoneId ? this._hass.states[eid(this._zoneId, "sensor", "stav")] : null;
    const devs = st && st.attributes && Array.isArray(st.attributes.devices) ? st.attributes.devices : [];
    return devs.map((d) => d.entity).filter(Boolean);
  }

  /** Co je prave nastavene na zariadeniach zony + rucne prevzatie. */
  _renderDevices() {
    const box = this.querySelector(".sh-dev");
    const man = this.querySelector(".sh-man");
    if (!box || !man || !this._hass) return;
    const st = this._hass.states[eid(this._zoneId, "sensor", "stav")];
    const a = (st && st.attributes) || {};
    const L = this._lang;
    const deg = (v) => `${Number(v).toFixed(1).replace(".", L === "sk" ? "," : ".")}°`;
    const lines = (Array.isArray(a.devices) ? a.devices : []).map((d) => {
      const s = this._hass.states[d.entity];
      const name = (s && s.attributes && s.attributes.friendly_name) || d.entity;
      let parts = [];
      if (!s || s.state === "unavailable" || s.state === "unknown") parts = [this._t("dev_na")];
      else if (!String(d.entity).startsWith("climate.")) parts = [this._t(s.state === "on" ? "dev_on" : "dev_off")];
      else if (s.state === "off") {
        parts = [this._t("dev_off")];
        if (s.attributes.current_temperature != null) parts.push(this._t("dev_meas", { t: deg(s.attributes.current_temperature) }));
      } else {
        const act = s.attributes.hvac_action;
        if (act === "heating" || act === "cooling" || act === "idle") parts.push(this._t(`dev_${act}`));
        if (s.attributes.temperature != null) parts.push(this._t("dev_set", { t: deg(s.attributes.temperature) }));
        if (s.attributes.current_temperature != null) parts.push(this._t("dev_meas", { t: deg(s.attributes.current_temperature) }));
      }
      const hot = a.manual_device === d.entity && a.manual_until ? " man" : "";
      return `<div class="sh-devl${hot}" title="${esc(`${name}: ${parts.join(" · ")}`)}"><i class="seg ${esc(d.key)}"></i><b>${esc(name)}</b><span>${esc(parts.join(" · "))}</span></div>`;
    });
    box.innerHTML = lines.join("");
    box.hidden = !lines.length;

    const offUntil = this._offUntil();
    if (offUntil) {
      const d = new Date(offUntil);
      const t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
      const leftMin = Math.max(1, Math.round((offUntil - Date.now()) / 60000));
      man.hidden = false;
      man.classList.add("off");
      man.innerHTML = `<div class="sh-man-h">${POWER_SVG}<b>${esc(this._t("off_title"))}</b></div>
        <div class="sh-man-t">${esc(this._t("off_text", { m: fmtDuration(leftMin, this._lang).replace(/ /g, "\u00a0"), t }))}</div>
        <div class="sh-man-bs"><button type="button" class="sh-man-btn sec" data-off-add="1">${esc(this._t("off_add"))}</button>
        <button type="button" class="sh-man-btn" data-off-resume="1">${esc(this._t("off_resume"))}</button></div>`;
      man.querySelector("[data-off-add]").onclick = () => this._hass.callService("smart_heating", "zone_off", { zone_id: this._zoneId, minutes: 60, add: true });
      man.querySelector("[data-off-resume]").onclick = () => this._hass.callService("smart_heating", "zone_resume", { zone_id: this._zoneId });
      return;
    }
    man.classList.remove("off");
    const until = a.manual_until ? Date.parse(a.manual_until) : NaN;
    if (!isNaN(until) && until > Date.now()) {
      const d = new Date(until);
      const t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
      const left = Math.max(1, Math.round((until - Date.now()) / 60000));
      man.hidden = false;
      man.innerHTML = `<div class="sh-man-h">${HAND_SVG}<b>${esc(this._t("man_title"))}</b></div>
        <div class="sh-man-t">${esc(this._t("man_text", { m: `${left}\u00a0min`, t }))}</div>
        <button type="button" class="sh-man-btn">${esc(this._t("man_resume"))}</button>`;
      man.querySelector(".sh-man-btn").onclick = () => this._hass.callService("button", "press", {
        entity_id: `button.smart_heating_${this._zoneId}_obnovit_automatiku`,
      });
    } else {
      man.hidden = true;
      man.innerHTML = "";
    }
  }

  _renderStatus(attrs, zAttrs) {
    const action = attrs.hvac_action;
    const isCoolSeason = (zAttrs.season || attrs.sezona) === "Chladenie";
    let cls = "idle";
    let key = isCoolSeason ? "status_idle_cool" : "status_idle_heat";
    let icon = ICONS.pause;
    if ((attrs.rezim || "") === "Vypnute" || action === "off") { cls = "off"; key = "status_off"; icon = ICONS.power; }
    if (action === "heating") { cls = "heat"; key = "status_heating"; icon = ICONS.flame; }
    if (action === "cooling") { cls = "cool"; key = "status_cooling"; icon = ICONS.snow; }
    if (zAttrs.manual_until && Date.parse(zAttrs.manual_until) > Date.now()) { cls = "manual"; key = "status_manual"; icon = HAND_SVG; }
    if (zAttrs.off_until && Date.parse(zAttrs.off_until) > Date.now() && action !== "heating") { cls = "off"; key = "status_off"; icon = ICONS.power; }
    const el = this.querySelector(".sh-pill");
    el.className = `sh-pill ${cls}`;
    el.innerHTML = `${icon}<span>${this._t(key)}</span>`;
    return cls;
  }

  _renderTemp(current) {
    const el = this.querySelector(".sh-temp");
    if (current == null) {
      el.innerHTML = `--<small>°</small>`;
      return;
    }
    const [i, f] = Number(current).toFixed(1).split(".");
    const sep = this._lang === "sk" ? "," : ".";
    el.innerHTML = `${i.replace("-", "−")}<small>${sep}${f}°</small>`;
  }

  _renderRow2(current, target, zAttrs, mode) {
    const lang = this._lang;
    const d = zoneDelta(current, target);
    const dc = deltaClass(d);
    const deltaEl = this.querySelector(".sh-delta");
    deltaEl.className = `sh-delta ${dc}`;
    deltaEl.innerHTML = d == null || mode === "Vypnute" ? ""
      : dc === "ok" ? this._t("delta_ok")
      : `${fmtSigned(d, lang)}°<span class="dw"> ${esc(this._t(d > 0 ? "delta_above" : "delta_below"))}</span>`;

    const floor = num(zAttrs.floor_temperature);
    this.querySelector(".sh-chip-floor").innerHTML = floor == null ? ""
      : `${ICONS.floor}<span class="lbl">${this._t("floor")} </span><b>${fmtNum(floor, lang)}°</b>`;

    const tgt = this.querySelector(".sh-tgt");
    const acc = this._accDayTemp(zAttrs) != null;
    const shown = this._ctlValue != null ? this._ctlValue : target;
    tgt.querySelector("b").textContent = shown != null ? `${fmtShort(shown, lang)}°` : "–";
    const lbl = tgt.querySelector(".lbl");
    if (lbl) lbl.textContent = `${this._t(acc ? "target_day" : "target")} `;
    tgt.querySelector(".sh-tgt-v").title = acc ? this._t("target_day_hint") : this._t("target");
    tgt.classList.toggle("pending", this._pendingTarget != null);
    const disabled = mode === "Vypnute" || shown == null;
    tgt.querySelectorAll("button").forEach((b) => { b.disabled = disabled; });
    this._fitRow2();
  }

  /** Riadok odchylka · podlaha · ciel sa nikdy nezalomi (karta nemeni vysku). Ked sa
   * nezmesti, postupne: podlaha len ikonou, bez slova "Ciel", odchylka len cislom,
   * nakoniec trojbodka. Meria sa len pri zmene obsahu alebo sirky karty. */
  _fitRow2() {
    const row = this.querySelector(".sh-row2");
    if (!row || !row.isConnected) return;
    const fits = () => row.scrollWidth <= row.clientWidth + 1;
    row.classList.remove("fit1", "fit2", "fit3", "fit4");
    if (!row.clientWidth) return;               // skryta karta - zmeria sa pri zobrazeni
    for (const c of ["fit1", "fit2", "fit3", "fit4"]) {
      if (fits()) return;
      row.classList.add(c);
    }
  }

  /** Denna teplota zony, ked prave bezi akumulacia z FVE (inak null). */
  _accDayTemp(zAttrs) {
    if (!zAttrs || !zAttrs.pv_active || num(zAttrs.fve_akumulacia_ciel) == null) return null;
    const st = this._hass && this._hass.states[eid(this._zoneId, "number", "teplota_den")];
    return st ? num(st.state) : null;
  }

  _stepTarget(dir) {
    const climate = this._hass && this._hass.states[eid(this._zoneId, "climate")];
    if (!climate) return;
    const a = climate.attributes;
    const stav = this._hass.states[eid(this._zoneId, "sensor", "stav")];
    const accDay = this._accDayTemp(stav && stav.attributes);
    const dayNum = this._hass.states[eid(this._zoneId, "number", "teplota_den")];
    const base = this._pendingTarget != null ? this._pendingTarget : accDay != null ? accDay : num(a.temperature);
    if (base == null) return;
    const step = num(a.target_temp_step) || 0.5;
    let next = Math.round((base + dir * step) * 10) / 10;
    const lim = accDay != null && dayNum ? dayNum.attributes || {} : { min: a.min_temp, max: a.max_temp };
    if (num(lim.min) != null) next = Math.max(num(lim.min), next);
    if (num(lim.max) != null) next = Math.min(num(lim.max), next);
    this._pendingAcc = accDay != null;
    this._pendingTarget = next;
    clearTimeout(this._targetTimer);
    this._targetTimer = setTimeout(() => {
      this._targetTimer = null;
      const value = this._pendingTarget;
      Promise.resolve(this._pendingAcc
        ? this._hass.callService("number", "set_value", { entity_id: eid(this._zoneId, "number", "teplota_den"), value })
        : this._hass.callService("climate", "set_temperature", { entity_id: eid(this._zoneId, "climate"), temperature: value })
      ).catch(() => { this._pendingTarget = null; this._updateContent(); });
      setTimeout(() => {
        if (this._pendingTarget === value && !this._targetTimer) {
          this._pendingTarget = null;
          this._updateContent();
        }
      }, 6000);
    }, 700);
    this._updateContent();
  }

  _offUntil() {
    const st = this._hass && this._hass.states[eid(this._zoneId, "sensor", "stav")];
    const v = st && st.attributes ? st.attributes.off_until : null;
    const t = v ? Date.parse(v) : NaN;
    return !isNaN(t) && t > Date.now() ? t : null;
  }

  _renderOffBtn(mode) {
    const btn = this.querySelector(".sh-off");
    if (!btn) return;
    const off = this._offUntil();
    // trvalo Vypnute (rezim v nastaveniach) - tlacidlo nema zmysel
    btn.hidden = !off && mode === "Vypnute";
    const html = `${POWER_SVG}<span>${esc(this._t(off ? "on_btn" : "off_btn"))}</span>`;
    if (btn._shHtml !== html) { btn.innerHTML = html; btn._shHtml = html; }
    btn.classList.toggle("on", !!off);
    btn.setAttribute("aria-pressed", off ? "true" : "false");
    btn.onclick = () => this._hass.callService("smart_heating", off ? "zone_resume" : "zone_off", { zone_id: this._zoneId });
  }

  _renderModeSeg(mode) {
    const wrap = this.querySelector(".sh-seg");
    this._renderOffBtn(mode);
    this._renderBoostPanel();
    if (!(this._config && this._config.mode_buttons === true)) {
      // len aktualny rezim (meni sa v nastaveniach karty)
      const shown = this._offUntil() ? "Vypnute" : mode;
      const html = `<span class="sh-mode-cur a${QUICK_MODES.includes(shown) ? "" : " special"}">${esc(this._modeLabel(shown))}</span>`;
      if (wrap._shHtml !== html) { wrap.innerHTML = html; wrap._shHtml = html; }
      wrap.classList.add("cur");
      return;
    }
    wrap.classList.remove("cur");
    const list = QUICK_MODES.includes(mode) ? QUICK_MODES : [...QUICK_MODES, mode];
    const html = list.map((m) => {
      const active = m === mode;
      const special = active && !QUICK_MODES.includes(m);
      return `<button type="button" data-mode="${esc(m)}" class="${active ? "a" : ""}${special ? " special" : ""}" aria-pressed="${active}">${esc(this._modeLabel(m))}</button>`;
    }).join("");
    if (wrap._shHtml === html) return;
    wrap.innerHTML = html;
    wrap._shHtml = html;
    wrap.querySelectorAll("button").forEach((btn) => {
      btn.onclick = () => {
        if (btn.classList.contains("a")) return;
        wrap.querySelectorAll("button").forEach((b) => b.classList.remove("a"));
        btn.classList.add("a");
        this._hass.callService("select", "select_option", {
          entity_id: eid(this._zoneId, "select", "rezim"),
          option: btn.dataset.mode,
        });
      };
    });
  }

  /** Vlhkost v zone (len sledovanie): "💧 45 % · pocitovo 21,8° · rosný bod 11,1°".
   * Riadok sa ukaze, len ked ma zona nastaveny senzor vlhkosti (nemeni sa za behu). */
  _renderHumidity(zAttrs) {
    const el = this.querySelector(".sh-feel");
    if (!el) return;
    if (!zAttrs.humidity_entity) { el.hidden = true; return; }
    el.hidden = false;
    const lang = this._lang;
    const rh = num(zAttrs.humidity);
    const lvl = rh == null ? "" : rh < 35 ? "dry" : rh > 60 ? "wet" : "";
    el.className = `sh-feel ${lvl}`;
    const parts = [rh == null ? "<b>–</b>" : `<b>${Math.round(rh)} %</b>`];
    if (num(zAttrs.felt_temperature) != null) parts.push(`${esc(this._t("hum_felt"))} <b>${esc(fmtNum(zAttrs.felt_temperature, lang))}°</b>`);
    const alert = zAttrs.humidity_alert === "high" ? "hum_alert_high" : zAttrs.humidity_alert === "low" ? "hum_alert_low" : null;
    if (alert) {
      let txt = this._t(alert);
      if (zAttrs.humidity_alert === "high" && (zAttrs.ventilation === "helps" || zAttrs.ventilation === "worse")) {
        txt += `, ${this._t(zAttrs.ventilation === "helps" ? "vent_helps" : "vent_worse")}`;
      }
      parts.push(`<span class="${zAttrs.humidity_alert === "high" ? "wet" : "dry"}">${esc(txt)}</span>`);
    }
    // rosny bod az na konci - pri uzkej karte sa oreze ako prvy
    if (num(zAttrs.dew_point) != null) parts.push(`${esc(this._t("hum_dew"))} ${esc(fmtNum(zAttrs.dew_point, lang))}°`);
    const html = `${ICONS.drop}<span class="t">${parts.join(" · ")}</span>`;
    // porovnat s poslednym zapisanym textom, nie s el.innerHTML: prehliadac SVG ikonu zapise inak
    // (<path/> -> <path></path>), takze riadok sa prestaval pri kazdej aktualizacii a na iPhone
    // (WebKit) to posuvalo stranku hore, ked bola odscrollovana uplne dole
    if (el._shHtml !== html) { el.innerHTML = html; el._shHtml = html; }
    el.title = el.textContent;
  }

  _renderBadges(zAttrs) {
    const badges = [];
    if (zAttrs.emergency_active) badges.push(["err", this._t("badge_emergency")]);
    if (zAttrs.tariff_blocked) badges.push(["warn", this._t("badge_tariff")]);
    if (zAttrs.floor_override) badges.push(["err", this._t("badge_floor")]);
    if (zAttrs.floor_sensor_lost) badges.push(["err", this._t("badge_floor_sensor")]);
    if (zAttrs.krb_override) badges.push(["warn", this._t("badge_krb")]);
    const reasonLc = String((this._hass.states[eid(this._zoneId, "sensor", "stav")] || {}).state || "").toLowerCase();
    // dovod akumulacie uz obsahuje ciel aj max - odznak by ho len opakoval
    if (zAttrs.pv_active && !(reasonLc.includes("akumul") || reasonLc.includes("storing heat"))) {
      badges.push(num(zAttrs.fve_akumulacia_ciel) != null && num(zAttrs.fve_akumulacia_max) != null
        ? ["ok", this._t("badge_pv_acc", { t: fmtShort(zAttrs.fve_akumulacia_ciel, this._lang), m: fmtShort(zAttrs.fve_akumulacia_max, this._lang) })]
        : ["ok", this._t("badge_pv")]);
    }
    if (zAttrs.cold_outdoor_active) badges.push(["info", this._t("badge_cold")]);
    if (zAttrs.boost_active) badges.push(["info", this._t("badge_boost")]);
    if (zAttrs.floor_guard) badges.push(["info", this._t("badge_floor_min")]);
    if (zAttrs.fve_caka) badges.push(["info", this._t("badge_pv_waiting")]);
    const eco = zAttrs.uspory || {};
    if (eco.prichod) badges.push(["ok", this._t("badge_eco_arrival")]);
    if (eco.nepritomnost) badges.push(["ok", this._t("badge_eco_away")]);
    const problems = Array.isArray(zAttrs.problemy) ? zAttrs.problemy : [];
    const reason = String((this._hass.states[eid(this._zoneId, "sensor", "stav")] || {}).state || "").toLowerCase();
    this.querySelector(".sh-badges").innerHTML = badges
      .filter(([, label]) => !reason.includes(label.toLowerCase()))
      .map(([cls, label]) => `<span class="sh-badge ${cls}">${esc(label)}</span>`).join("");
    // poruchy na vlastnom riadku (riadok dovodu je orezany na 2 riadky)
    const prob = this.querySelector(".sh-prob");
    if (prob) prob.innerHTML = problems.map((p) => `<div>${esc(this._t("badge_problem"))}: ${esc(p)}</div>`).join("");
  }

  _renderSummaries(attrs, zAttrs, hasAc) {
    const set = (cls, text) => {
      const el = this.querySelector(`${cls} .sh-sum-val`);
      if (el) el.textContent = text;
    };
    set(".sh-section--mode:not(.sh-season-section)", this._modeLabel(attrs.rezim || "Auto"));
    if (hasAc) set(".sh-season-section", this._seasonLabel(zAttrs.sezona || zAttrs.season || "Auto"));
    const durState = this._hass.states[eid(this._zoneId, "number", "boost_hodiny")];
    set(".sh-section--boost", zAttrs.boost_active
      ? this._t("boost_running")
      : (durState ? `${fmtNum(parseFloat(durState.state), this._lang)} h` : ""));
  }

  _renderSettings() {
    const hass = this._hass;
    const climate = hass.states[eid(this._zoneId, "climate")];
    const stavSensor = hass.states[eid(this._zoneId, "sensor", "stav")];
    if (!climate || !stavSensor) return;
    const attrs = climate.attributes;
    const zAttrs = stavSensor.attributes;
    const hasAc = !!hass.states[eid(this._zoneId, "select", "sezona")];

    this._renderModeChips(attrs.rezim || "Auto");
    if (hasAc) {
      const seasonState = hass.states[eid(this._zoneId, "select", "sezona")];
      this._renderSeasonChips((seasonState && seasonState.state) || zAttrs.sezona || "Auto");
      this._renderCooling();
    }
    this._renderTemps();
    this._renderFloor();
    this._renderTimes();
    this._renderToggles();
    this._renderBoost(zAttrs);
  }

  // ------------------------------------------------------------------ graf 24 h

  _statId() {
    return eid(this._zoneId, "sensor", "teplota");
  }

  _targetStatId() {
    return eid(this._zoneId, "sensor", "ciel");
  }

  _maybeFetchStats() {
    const hass = this._hass;
    if (!hass || typeof hass.callWS !== "function" || this._statsLoading) return;
    if (!hass.states[this._statId()]) return;
    if (Date.now() - this._statsFetchedAt < STATS_REFRESH_MS) return;
    this._statsLoading = true;
    const now = Date.now();
    const statId = this._statId();
    const tgtId = this._targetStatId();
    hass
      .callWS({
        type: "recorder/statistics_during_period",
        start_time: new Date(now - DAY_MS).toISOString(),
        end_time: new Date(now).toISOString(),
        statistic_ids: [statId, tgtId],
        period: "5minute",
        types: ["mean"],
      })
      .then((res) => {
        const series = (id) => {
          const out = [];
          for (const r of (res && res[id]) || []) {
            const t = tsOf(r.start);
            const v = num(r.mean);
            if (v != null && !isNaN(t)) out.push([t, Math.round(v * 10) / 10]);
          }
          return out;
        };
        this._stats = { points: series(statId), targets: series(tgtId), at: now };
        this._statsFetchedAt = Date.now();
        this._renderChart();
      })
      .catch(() => { this._statsFetchedAt = Date.now(); })
      .finally(() => { this._statsLoading = false; });
  }

  _renderChart() {
    const mid = this.querySelector(".sh-mid");
    if (!mid) return;
    const hasSensor = !!(this._hass && this._hass.states[this._statId()]);
    mid.classList.toggle("no-chart", !hasSensor);
    if (!hasSensor) return;

    const lang = this._lang;
    const climate = this._hass.states[eid(this._zoneId, "climate")];
    const current = num(climate && climate.attributes.current_temperature);
    const target = this._pendingTarget != null && !this._pendingAcc ? this._pendingTarget : num(climate && climate.attributes.temperature);
    const st = this._stats || {};

    const lg = this.querySelector(".sh-lg-v");
    const lgHtml = `<i class="sh-lg-a"></i>${esc(this._t("lg_actual"))} <i class="sh-lg-t"></i>${esc(this._t("lg_target"))}`;
    if (lg._shHtml !== lgHtml) { lg.innerHTML = lgHtml; lg._shHtml = lgHtml; }

    // Kym sa statistiky nenazbieraju za cely den (napr. hned po instalacii),
    // graf sa roztiahne na dostupny usek a popis ukaze jeho skutocnu dlzku.
    const now = Date.now();
    const pts = (st.points || []).filter(([t]) => t >= now - DAY_MS);
    let t0 = now - DAY_MS;
    if (pts.length >= 2 && pts[0][0] > t0 + 3600 * 1000) t0 = pts[0][0];
    const hours = Math.max(1, Math.round((now - t0) / 3600000));
    this.querySelector(".sh-lg-span").textContent = hours >= 23 ? this._t("h24") : `${hours} h`;
    if (current != null) pts.push([now, current]);
    // pozadovana teplota v case (schody); posledny usek konci aktualnym cielom
    const tgts = (st.targets || []).filter(([t]) => t >= t0);
    if (target != null) tgts.push([now, target]);
    this.querySelector(".sh-spark").innerHTML = sparkSvg(pts, tgts, t0, now);
    // pre tooltip: 5-min body, k nim ciel platny v tom case, aktualna hodnota a mierka grafu
    const raw = pts.map(([t, v], k) => ({ t, v, tg: targetAt(tgts, t), now: k === pts.length - 1 && current != null }));
    this._spark = { raw, t0, t1: now, scale: sparkScale(pts, tgts) };
    if (this._tipFrac != null) this._showTip(this._tipFrac);
  }

  /** Tooltip grafu 24 h: mys (hover) aj dotyk (tuknutie / posun prstom). */
  _bindChartTip() {
    const w = this.querySelector(".sh-spark-w");
    if (!w) return;
    const frac = (e) => {
      const r = w.getBoundingClientRect();
      return r.width > 0 ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : null;
    };
    const show = (e) => {
      const f = frac(e);
      if (f == null) return;
      clearTimeout(this._tipTimer);
      this._tipFrac = f;
      this._showTip(f);
    };
    const hide = () => { this._tipFrac = null; this._hideTip(); };
    w.addEventListener("pointermove", show);
    w.addEventListener("pointerdown", show);
    w.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
    // na dotyk ostane tooltip chvilu po zdvihnuti prsta
    w.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse") return;
      clearTimeout(this._tipTimer);
      this._tipTimer = setTimeout(hide, 2500);
    });
    w.addEventListener("pointercancel", hide);
  }

  _hideTip() {
    const tip = this.querySelector(".sh-tip");
    const cur = this.querySelector(".sh-cur");
    if (tip) tip.hidden = true;
    if (cur) cur.hidden = true;
  }

  _showTip(f) {
    const sp = this._spark;
    const tip = this.querySelector(".sh-tip");
    const cur = this.querySelector(".sh-cur");
    if (!sp || !tip || !cur) return;
    const p = nearestPoint(sp.raw, sp.t0 + f * (sp.t1 - sp.t0));
    if (!p) { this._hideTip(); return; }
    const lang = this._lang;
    const fx = (p.t - sp.t0) / (sp.t1 - sp.t0);
    const d = new Date(p.t);
    const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
    let html = `<span class="sh-tip-s">${esc(p.now ? this._t("now") : time)}</span> <b>${esc(fmtNum(p.v, lang))}°</b>`;
    if (p.tg != null) html += `<br><span class="sh-tip-g">${esc(this._t("tip_target", { t: fmtNum(p.tg, lang) }))}</span>`;
    if (tip._shHtml !== html) { tip.innerHTML = html; tip._shHtml = html; }
    const pct = Math.min(100, Math.max(0, fx * 100));
    cur.style.left = `${pct}%`;
    const sc = sp.scale;
    cur.querySelector("b").style.top = sc ? `${(sc.y(p.v) / sc.H) * 100}%` : "50%";
    tip.hidden = false;
    cur.hidden = false;
    // tooltip nevytrca z grafu (karta ho inak oreze): pri krajoch sa zarovna k okraju
    const cw = tip.parentElement ? tip.parentElement.clientWidth : 0;
    const tw = tip.offsetWidth;
    if (cw > 0 && tw > 0) {
      const l = Math.max(Math.min(0, cw - tw), Math.min(cw - tw, fx * cw - tw / 2));
      tip.style.left = `${l.toFixed(1)}px`;
    } else {
      tip.style.left = `${pct}%`;
    }
  }

  // ------------------------------------------------------------------ nastavenia

  _renderModeChips(current) {
    const wrap = this.querySelector(".sh-mode-chips");
    wrap.innerHTML = MODES.map(
      (m) => `<button class="sh-chip ${m === current ? "active" : ""}" data-mode="${m}">${this._modeLabel(m)}</button>`
    ).join("");
    wrap.querySelectorAll(".sh-chip").forEach((btn) => {
      btn.onclick = () => {
        this._hass.callService("select", "select_option", {
          entity_id: eid(this._zoneId, "select", "rezim"),
          option: btn.dataset.mode,
        });
      };
    });
  }

  _renderSeasonChips(current) {
    const wrap = this.querySelector(".sh-season-chips");
    wrap.innerHTML = SEASONS.map(
      (s) => `<button class="sh-chip ${s === current ? "active" : ""}" data-season="${s}">${this._seasonLabel(s)}</button>`
    ).join("");
    wrap.querySelectorAll(".sh-chip").forEach((btn) => {
      btn.onclick = () => {
        this._hass.callService("select", "select_option", {
          entity_id: eid(this._zoneId, "select", "sezona"),
          option: btn.dataset.season,
        });
      };
    });
  }

  _numberRow(label, key, step, unit) {
    const state = this._hass.states[eid(this._zoneId, "number", key)];
    const val = state ? parseFloat(state.state) : NaN;
    return `
      <div class="sh-row" data-number-row="${key}">
        <div class="sh-row-label">${label}</div>
        <div class="sh-stepper">
          <button data-act="dec" data-key="${key}" data-step="${step}">-</button>
          <span class="sh-val">${isNaN(val) ? "--" : fmtNum(val, this._lang) + (unit || "")}</span>
          <button data-act="inc" data-key="${key}" data-step="${step}">+</button>
        </div>
      </div>`;
  }

  _wireNumberRows(wrap) {
    wrap.querySelectorAll("button[data-act]").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.key;
        const state = this._hass.states[eid(this._zoneId, "number", key)];
        if (!state) return;
        const step = num(state.attributes.step) || parseFloat(btn.dataset.step);
        const current = parseFloat(state.state);
        const delta = btn.dataset.act === "inc" ? step : -step;
        let next = Math.round((current + delta) * 10) / 10;
        if (state.attributes.min != null) next = Math.max(state.attributes.min, next);
        if (state.attributes.max != null) next = Math.min(state.attributes.max, next);
        this._hass.callService("number", "set_value", { entity_id: eid(this._zoneId, "number", key), value: next });
      };
    });
  }

  _renderTemps() {
    const wrap = this.querySelector(".sh-temps");
    const hasAc = !!this._hass.states[eid(this._zoneId, "select", "sezona")];
    wrap.innerHTML =
      this._numberRow(this._t("temp_day"), "teplota_den", 0.5, "°C") +
      this._numberRow(this._t("temp_night"), "teplota_noc", 0.5, "°C") +
      this._numberRow(this._t("temp_min"), "teplota_min", 0.5, "°C") +
      this._numberRow(this._t("temp_frost"), "teplota_mraz", 0.5, "°C") +
      this._numberRow(this._t("temp_outdoor_threshold"), "vonkajsia_hranica", 0.5, "°C") +
      (hasAc
        ? this._numberRow(this._t("temp_ac_priority_diff"), "ac_priorita_rozdiel", 0.5, "°C") +
          this._numberRow(this._t("temp_ac_priority_minutes"), "ac_priorita_minuty", 0.5, " min") +
          this._numberRow(this._t("temp_ac_setpoint"), "ac_setpoint_teplota", 0.5, "°C") +
          this._numberRow(this._t("temp_ac_hysteresis"), "ac_hysterezia", 0.5, "°C")
        : "");
    this._wireNumberRows(wrap);
  }

  _renderFloor() {
    const wrap = this.querySelector(".sh-floor");
    if (!wrap) return;
    const has = (key) => !!this._hass.states[eid(this._zoneId, "number", key)];
    const row = (label, key) => (has(key) ? this._numberRow(this._t(label), key, 0.5, "°C") : "");
    wrap.innerHTML =
      row("temp_floor_min", "floor_min") +
      row("temp_floor_max", "floor_max") +
      row("temp_floor_hyst", "floor_hysterezia") +
      (has("radiator_hysterezia") ? this._numberRow(this._t("temp_radiator_hyst"), "radiator_hysterezia", 0.1, "°C") : "");
    this._wireNumberRows(wrap);
  }

  _renderCooling() {
    const wrap = this.querySelector(".sh-cooling");
    wrap.innerHTML =
      this._numberRow(this._t("cool_target"), "teplota_chladenie", 0.5, "°C") +
      this._numberRow(this._t("cool_battery"), "bateria_hranica_chladenie", 0.5, "%") +
      this._numberRow(this._t("cool_outdoor_threshold"), "vonkajsia_hranica_chladenie", 0.5, "°C");
    this._wireNumberRows(wrap);
  }

  _timeVal(key) {
    const state = this._hass.states[eid(this._zoneId, "time", key)];
    return state ? state.state.slice(0, 5) : "";
  }

  _renderTimes() {
    const wrap = this.querySelector(".sh-times");
    if (wrap.contains(document.activeElement)) return;
    const input = (key) =>
      `<input class="sh-time-input" type="time" value="${this._timeVal(key)}" data-time-key="${key}" />`;
    wrap.innerHTML = `
      <table class="sh-times-table">
        <tr><th></th><th>${this._t("times_workday")}</th><th>${this._t("times_weekend")}</th></tr>
        <tr><td>${this._t("times_day_start")}</td><td>${input("den_od_tyzden")}</td><td>${input("den_od_vikend")}</td></tr>
        <tr><td>${this._t("times_night_start")}</td><td>${input("noc_od_tyzden")}</td><td>${input("noc_od_vikend")}</td></tr>
      </table>
      <table class="sh-times-table sh-times-table--predkurenie">
        <tr><th colspan="2">${this._t("times_preheat")}</th></tr>
        <tr><td>${this._t("times_start")}</td><td>${input("predkurenie_od")}</td></tr>
        <tr><td>${this._t("times_end")}</td><td>${input("predkurenie_do")}</td></tr>
      </table>
    `;
    wrap.querySelectorAll("input[data-time-key]").forEach((el) => {
      el.onchange = () => {
        if (!el.value) return;
        this._hass.callService("time", "set_value", {
          entity_id: eid(this._zoneId, "time", el.dataset.timeKey),
          time: el.value.length === 5 ? el.value + ":00" : el.value,
        });
      };
    });
  }

  _switchRow(label, key) {
    const state = this._hass.states[eid(this._zoneId, "switch", key)];
    const on = !!state && state.state === "on";
    return `
      <div class="sh-row">
        <div class="sh-row-label">${label}</div>
        <div class="sh-switch ${on ? "on" : ""}" data-switch-key="${key}" role="switch" aria-checked="${on}" tabindex="0"><div class="knob"></div></div>
      </div>`;
  }

  /** Co sa usporne funkcie naucili pre tuto izbu (chladnutie, dalsia VT). */
  _ecoInfoRow() {
    const st = this._hass.states[eid(this._zoneId, "sensor", "stav")];
    const u = (st && st.attributes && st.attributes.uspory) || null;
    if (!u) return "";
    const lang = this._lang;
    const parts = [];
    if (u.chladnutie_c_h != null) parts.push(this._t("eco_info_cool", { v: fmtNum(u.chladnutie_c_h, lang, 2) }));
    else parts.push(this._t("eco_info_learning", { n: Math.min(3, u.dobehy || 0) }));
    if (u.dobeh_min != null) parts.push(this._t("eco_info_stop", { m: u.dobeh_min }));
    if (u.hdo_dalsi_vt) {
      const d = new Date(u.hdo_dalsi_vt);
      if (!isNaN(d)) parts.push(this._t("eco_info_hdo", { t: `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}` }));
    }
    return `<div class="sh-eco-i">${esc(parts.join(" · "))}</div>`;
  }

  _renderToggles() {
    const wrap = this.querySelector(".sh-toggles");
    const hasAc = !!this._hass.states[eid(this._zoneId, "select", "sezona")];
    wrap.innerHTML =
      this._switchRow(this._t("toggle_preheat"), "predkurenie_povolene") +
      this._switchRow(this._t("toggle_krb"), "reaguj_na_krb") +
      this._switchRow(this._t("toggle_pv"), "vyuzi_fve_prebytok") +
      this._pvPriorityRow() +
      this._pvAccRows() +
      (this._hass.states[eid(this._zoneId, "switch", "udrzat_min_podlahy")]
        ? this._switchRow(this._t("toggle_floor_min"), "udrzat_min_podlahy") : "") +
      (hasAc ? this._switchRow(this._t("toggle_fixed_ac_setpoint"), "pouzit_pevny_ac_setpoint") : "") +
      (this._hass.states[eid(this._zoneId, "switch", "podlaha_ked_klima_nestiha")]
        ? this._switchRow(this._t("toggle_ac_smart"), "podlaha_ked_klima_nestiha") : "") +
      (this._hass.states[eid(this._zoneId, "switch", "usporne_funkcie")]
        ? this._switchRow(this._t("toggle_eco"), "usporne_funkcie") + this._ecoInfoRow() : "");
    this._wireNumberRows(wrap);
    wrap.querySelectorAll(".sh-switch").forEach((el) => {
      const toggle = () => {
        const isOn = el.classList.contains("on");
        this._hass.callService("switch", isOn ? "turn_off" : "turn_on", {
          entity_id: eid(this._zoneId, "switch", el.dataset.switchKey),
        });
      };
      el.onclick = toggle;
      el.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); } };
    });
    wrap.querySelectorAll("[data-pv-prio]").forEach((el) => {
      el.onclick = () => this._hass.callService("select", "select_option", {
        entity_id: eid(this._zoneId, "select", "fve_priorita"), option: el.dataset.pvPrio,
      });
    });
  }

  /** Akumulacia z prebytku FVE: prepinac + max. teplota (len ked zona FVE vyuziva). */
  _pvAccRows() {
    const sw = this._hass.states[eid(this._zoneId, "switch", "vyuzi_fve_prebytok")];
    const acc = this._hass.states[eid(this._zoneId, "switch", "fve_akumulacia")];
    if (!acc || (sw && sw.state !== "on")) return "";
    const on = acc.state === "on";
    return `<div class="sh-row"><div class="sh-row-label">${esc(this._t("toggle_pv_acc"))}
        <div class="sh-row-hint">${esc(this._t("pv_acc_hint"))}</div></div>
        <div class="sh-switch ${on ? "on" : ""}" data-switch-key="fve_akumulacia" role="switch" aria-checked="${on}" tabindex="0"><div class="knob"></div></div></div>` +
      (on && this._hass.states[eid(this._zoneId, "number", "fve_max_teplota")]
        ? this._numberRow(this._t("temp_pv_max"), "fve_max_teplota", 0.5, "°C") : "");
  }

  _pvPriorityRow() {
    const sel = this._hass.states[eid(this._zoneId, "select", "fve_priorita")];
    const sw = this._hass.states[eid(this._zoneId, "switch", "vyuzi_fve_prebytok")];
    if (!sel || (sw && sw.state !== "on")) return "";   // len ked zona FVE vyuziva
    const opts = (sel.attributes && sel.attributes.options) || ["1", "2", "3"];
    return `<div class="sh-row sh-pv-prio"><div class="sh-row-label">${esc(this._t("pv_priority"))}
        <div class="sh-row-hint">${esc(this._t("pv_priority_hint"))}</div></div>
      <div class="sh-chips">${opts.map((o) =>
        `<button type="button" class="sh-chip ${sel.state === o ? "active" : ""}" data-pv-prio="${esc(o)}">${esc(o)}</button>`).join("")}</div></div>`;
  }

  /** Kuriť teraz (boost / predohrev): tlacidlo v paticke otvori vyber teploty a doby;
   * pocas boostu panel ukaze ciel, koniec, +1 h a Ukoncit. */
  _renderBoostPanel() {
    const box = this.querySelector(".sh-bst");
    const btn = this.querySelector(".sh-bstb");
    if (!box || !btn || !this._hass) return;
    const st = this._hass.states[eid(this._zoneId, "sensor", "stav")];
    const a = (st && st.attributes) || {};
    const lang = this._lang;
    const cooling = (a.season || "") === "Chladenie";
    const until = a.boost_until ? Date.parse(a.boost_until) : NaN;
    const active = !!a.boost_active && !isNaN(until) && until > Date.now();
    btn.hidden = cooling && !active;
    btn.classList.toggle("on", active || !!this._boostOpen);
    btn.setAttribute("aria-expanded", String(!!this._boostOpen));
    const hhmm = (ms) => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
    const zid = this._zoneId;
    const call = (svc, data) => this._hass.callService("smart_heating", svc, Object.assign({ zone_id: zid }, data || {}));

    if (active) {
      const left = Math.max(1, Math.round((until - Date.now()) / 60000));
      const temp = num(a.boost_target);
      const html = `<div class="sh-man-h">${mdiSvg("rocket-launch")}<b>${esc(this._t("bst_active", { temp: temp == null ? "–" : fmtNum(temp, lang), t: hhmm(until) }))}</b></div>
        <div class="sh-man-t">${esc(this._t("bst_active_text", { m: fmtDuration(left, lang).replace(/ /g, "\u00a0") }))}</div>
        <div class="sh-man-bs"><button type="button" class="sh-man-btn sec" data-bst="add">${esc(this._t("bst_add"))}</button>
        <button type="button" class="sh-man-btn" data-bst="stop">${esc(this._t("bst_stop"))}</button></div>`;
      if (box._shHtml !== html) {
        box.innerHTML = html;
        box._shHtml = html;
        box.querySelector('[data-bst="add"]').onclick = () => call("boost", { minutes: 60, add: true, temperature: temp == null ? undefined : temp });
        box.querySelector('[data-bst="stop"]').onclick = () => { this._boostOpen = false; call("boost_cancel"); };
      }
      box.hidden = false;
      return;
    }
    if (!this._boostOpen) {
      box.hidden = true;
      box.innerHTML = "";
      box._shHtml = "";
      return;
    }
    // vyber: teplota (predvolene denna), doba 1/2/3 h alebo do dalsej zmeny rozvrhu
    const den = num(this._hass.states[eid(zid, "number", "teplota_den")] && this._hass.states[eid(zid, "number", "teplota_den")].state);
    if (this._boostTemp == null) this._boostTemp = den != null ? den : 21;
    const durSt = this._hass.states[eid(zid, "number", "boost_hodiny")];
    const defH = durSt ? parseFloat(durSt.state) : 2;
    const next = a.next_block ? Date.parse(a.next_block) : NaN;
    const opts = [1, 2, 3].map((h) => ({ k: `h${h}`, label: `${h} h`, min: h * 60 }));
    if (!isNaN(next) && next > Date.now()) opts.push({ k: "next", label: this._t("bst_next", { t: hhmm(next) }) });
    if (!this._boostSel || !opts.some((o) => o.k === this._boostSel)) {
      const def = opts.find((o) => o.min === Math.round(defH * 60));
      this._boostSel = def ? def.k : "h2";
    }
    const html = `<div class="sh-man-h">${mdiSvg("rocket-launch")}<b>${esc(this._t("bst_title"))}</b></div>
      <div class="sh-bst-r"><span class="sh-bst-l">${esc(this._t("bst_temp"))}</span>
        <span class="sh-bst-st"><button type="button" data-bt="-" aria-label="${esc(this._t("decrease"))}">−</button>
        <b>${esc(fmtNum(this._boostTemp, lang))} °C</b>
        <button type="button" data-bt="+" aria-label="${esc(this._t("increase"))}">+</button></span></div>
      <div class="sh-bst-r"><span class="sh-bst-l">${esc(this._t("bst_dur"))}</span>
        <span class="sh-bst-ch">${opts.map((o) => `<button type="button" data-bd="${o.k}" class="${o.k === this._boostSel ? "a" : ""}" aria-pressed="${o.k === this._boostSel}">${esc(o.label)}</button>`).join("")}</span></div>
      <div class="sh-man-bs"><button type="button" class="sh-man-btn sec" data-bst="close">${esc(this._t("bst_cancel"))}</button>
      <button type="button" class="sh-man-btn go" data-bst="go">${esc(this._t("bst_go"))}</button></div>`;
    box.hidden = false;
    if (box._shHtml === html) return;
    box.innerHTML = html;
    box._shHtml = html;
    box.querySelectorAll("[data-bt]").forEach((b) => {
      b.onclick = () => {
        const v = this._boostTemp + (b.dataset.bt === "+" ? 0.5 : -0.5);
        this._boostTemp = Math.min(30, Math.max(5, Math.round(v * 2) / 2));
        this._renderBoostPanel();
      };
    });
    box.querySelectorAll("[data-bd]").forEach((b) => {
      b.onclick = () => { this._boostSel = b.dataset.bd; this._renderBoostPanel(); };
    });
    box.querySelector('[data-bst="close"]').onclick = () => { this._boostOpen = false; this._renderBoostPanel(); };
    box.querySelector('[data-bst="go"]').onclick = () => {
      const o = opts.find((x) => x.k === this._boostSel) || opts[1];
      const data = { temperature: this._boostTemp };
      if (o.k === "next") data.until_next_block = true;
      else data.minutes = o.min;
      this._boostOpen = false;
      this._boostTemp = null;
      call("boost", data);
      this._renderBoostPanel();
    };
  }

  _renderBoost(zAttrs) {
    const durState = this._hass.states[eid(this._zoneId, "number", "boost_hodiny")];
    const dur = durState ? parseFloat(durState.state) : 2;
    const active = !!zAttrs.boost_active;
    const wrap = this.querySelector(".sh-boost");
    wrap.innerHTML = `
      <div class="sh-stepper">
        <button data-boost-act="dec">-</button>
        <span class="sh-val">${fmtNum(dur, this._lang)} h</span>
        <button data-boost-act="inc">+</button>
      </div>
      <div class="sh-boost-status">${active ? this._t("boost_running") : ""}</div>
      <button class="sh-boost-btn" ${active ? "disabled" : ""}>${this._t("boost_start")}</button>
    `;
    const setDur = (v) =>
      this._hass.callService("number", "set_value", { entity_id: eid(this._zoneId, "number", "boost_hodiny"), value: v });
    wrap.querySelector('[data-boost-act="dec"]').onclick = () => setDur(Math.max(0.5, Math.round((dur - 0.5) * 10) / 10));
    wrap.querySelector('[data-boost-act="inc"]').onclick = () => setDur(Math.round((dur + 0.5) * 10) / 10);
    wrap.querySelector(".sh-boost-btn").onclick = () =>
      this._hass.callService("button", "press", { entity_id: eid(this._zoneId, "button", "boost") });
  }
}

/** Mierka osi Y grafu 24 h (spolocna pre kreslenie aj kurzor tooltipu). */
function sparkScale(points, targets) {
  const H = 46;
  const values = points.map((p) => p[1]).concat((targets || []).map((p) => p[1]));
  if (!values.length) return null;
  let lo = Math.min(...values) - 0.3;
  let hi = Math.max(...values) + 0.3;
  if (hi - lo < 2) {
    const c = (hi + lo) / 2;
    lo = c - 1;
    hi = c + 1;
  }
  return { H, lo, hi, y: (v) => H - 3 - ((v - lo) / (hi - lo)) * (H - 6) };
}

/** Pozadovana teplota platna v case t (posledny bod pred t; pole [t, v] zoradene). */
function targetAt(targets, t) {
  let v = null;
  for (const [tt, tv] of targets || []) {
    if (tt > t) break;
    v = tv;
  }
  return v;
}

/** Bod najblizsie k casu t (pole {t, v, ...} zoradene podla casu). */
function nearestPoint(points, t) {
  if (!points || !points.length) return null;
  let best = points[0];
  for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
  return best;
}

/** Graf 24 h: skutocna teplota (plna ciara) a pozadovana teplota v case (prerusovane schody). */
function sparkSvg(points, targets, t0, t1) {
  const W = 260;
  const H = 46;
  const sc = sparkScale(points, targets);
  if (!sc) return "";
  const x = (t) => ((t - t0) / (t1 - t0)) * W;
  const y = sc.y;
  let out = "";
  const tg = targets || [];
  if (tg.length) {
    // jediny bod (senzor pozadovanej teploty este nema historiu): len aktualny ciel
    let d = tg.length === 1
      ? `M0 ${y(tg[0][1]).toFixed(1)} L${W} ${y(tg[0][1]).toFixed(1)}`
      : `M${x(tg[0][0]).toFixed(1)} ${y(tg[0][1]).toFixed(1)}`;
    for (let k = 1; k < tg.length; k++) {
      d += ` H${x(tg[k][0]).toFixed(1)} V${y(tg[k][1]).toFixed(1)}`;
    }
    out += `<path class="sh-spark-t" d="${d}" fill="none" stroke="var(--sh-ok)" stroke-width="1.4" stroke-dasharray="3 3" opacity=".9" vector-effect="non-scaling-stroke"/>`;
  }
  if (points.length >= 2) {
    const d = points.map(([t, v], k) => `${k ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
    const first = x(points[0][0]).toFixed(1);
    const last = x(points[points.length - 1][0]).toFixed(1);
    out += `<path d="${d} L${last} ${H} L${first} ${H} Z" fill="currentColor" opacity=".10"/>`;
    out += `<path class="sh-spark-a" d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  }
  if (points.length) {
    const [lt, lv] = points[points.length - 1];
    const cx = x(lt).toFixed(1);
    const cy = y(lv).toFixed(1);
    out += `<path d="M${cx} ${cy} L${cx} ${cy}" stroke="var(--sh-txt)" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  }
  return out;
}

// ============================================================== PREHLAD DOMU

const DEFAULT_TILES = ["heating", "presence", "guests", "pv", "tariff", "krb"];
const TOGGLE_DOMAINS = ["input_boolean", "switch", "light", "fan"];
const ON_STATES = new Set(["on", "home", "true", "open", "heat", "heating", "active", "detected"]);

class SmartHeatingOverview extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._outdoorHist = null;
    this._outdoorFetchedAt = 0;
    this._runtime = null;
    this._runtimeFetchedAt = 0;
    this._loading = false;
  }

  setConfig(config) {
    if (config.tiles != null && !Array.isArray(config.tiles)) {
      throw new Error("smart-heating-overview: 'tiles' must be a list");
    }
    if (config.zones != null && !Array.isArray(config.zones)) {
      throw new Error("smart-heating-overview: 'zones' must be a list of zone_id");
    }
    this._config = config || {};
    this._outdoorFetchedAt = 0;
    this._runtimeFetchedAt = 0;
    if (this._hass) this._render();
  }

  get _lang() {
    return resolveLang(this._hass, this._config.language);
  }

  _t(key, vars) {
    return translate(this._lang, key, vars);
  }

  set hass(hass) {
    if (deferWhileHidden(this, hass)) return;
    const prev = this._hass;
    this._hass = hass;
    if (prev && prev.language === hass.language) {
      const changed = this._watched().some((id) => hass.states[id] !== prev.states[id]);
      if (!changed) {
        // prikon sa meni casto - prekresli len suhrn
        if (this._allCons("power_entities").some((id) => hass.states[id] !== prev.states[id]) && this.querySelector(".sho-sum")) {
          throttleRender(this, "_powerAt", POWER_RENDER_MS, () => {
            if (this.querySelector(".sho-sum")) this._renderSummary(this._zoneData());
          });
        }
        // vonkajsia vlhkost / tlak - prekresli len blok Vonku
        const outIds = [...this._zoneEntities("outdoor_humidity_entity"), ...this._zoneEntities("outdoor_pressure_entity")];
        if (outIds.some((id) => hass.states[id] !== prev.states[id]) && this.querySelector(".sho-out")) {
          this._renderOutdoor(this._zoneData());
        }
        this._maybeFetchEnergyAll();
        return;
      }
    }
    this._render();
    this._maybeFetchEnergyAll();
  }

  _allCons(key) {
    const out = [];
    for (const z of this._zones()) {
      const st = this._hass.states[eid(z, "sensor", "stav")];
      const ids = st && st.attributes ? st.attributes[key] : null;
      if (Array.isArray(ids)) out.push(...ids);
    }
    return out;
  }

  _maybeFetchEnergyAll() {
    const ids = this._allCons("energy_entities");
    const hass = this._hass;
    if (!ids.length || !hass || typeof hass.callWS !== "function" || this._energyLoading) return;
    const day = new Date().toDateString();
    if (this._energyDay === day && Date.now() - (this._energyAt || 0) < ENERGY_REFRESH_MS) return;
    this._energyLoading = true;
    fetchEnergyToday(hass, ids)
      .then((v) => {
        this._energyToday = v; this._energyDay = day; this._energyAt = Date.now();
        if (this.querySelector(".sho-sum")) this._renderSummary(this._zoneData());
      })
      .catch(() => { this._energyAt = Date.now(); this._energyDay = day; })
      .finally(() => { this._energyLoading = false; });
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: "full", min_columns: 6 };
  }

  static getStubConfig() {
    return { type: "custom:smart-heating-overview" };
  }

  _zones() {
    const all = findZones(this._hass).map((z) => z.zone_id);
    return Array.isArray(this._config.zones) && this._config.zones.length
      ? this._config.zones.filter((z) => all.includes(String(z))).map(String)
      : all;
  }

  /** Entity z konfiguracie integracie (atributy senzora stav), zjednotene cez zony. */
  _zoneEntities(attr) {
    const out = [];
    for (const z of this._zones()) {
      const s = this._hass.states[eid(z, "sensor", "stav")];
      const v = s && s.attributes[attr];
      for (const e of Array.isArray(v) ? v : v ? [v] : []) if (!out.includes(e)) out.push(e);
    }
    return out;
  }

  _outdoorEntity() {
    return this._config.outdoor_entity || this._zoneEntities("outdoor_entity")[0] || null;
  }

  _watched() {
    const ids = [];
    for (const z of this._zones()) ids.push(eid(z, "climate"), eid(z, "sensor", "stav"), eid(z, "switch", "dynamicke_predkurenie"));
    const outdoor = this._outdoorEntity();
    if (outdoor) ids.push(outdoor);
    ids.push("sensor.smart_heating_fve_kaskada");
    ids.push(
      ...this._zoneEntities("presence_entities"),
      ...this._zoneEntities("manual_presence_entities"),
      ...this._zoneEntities("tariff_entity"),
      ...this._zoneEntities("pv_surplus_entity"),
      ...this._zoneEntities("fireplace_entity"),
    );
    for (const tile of this._config.tiles || []) {
      if (tile && typeof tile === "object") {
        if (tile.entity) ids.push(tile.entity);
        for (const e of tile.entities || []) ids.push(e);
      }
    }
    return ids;
  }

  _zoneData() {
    const out = [];
    for (const z of this._zones()) {
      const c = this._hass.states[eid(z, "climate")];
      const s = this._hass.states[eid(z, "sensor", "stav")];
      if (!c || !s) continue;
      out.push({ id: z, name: c.attributes.friendly_name || z, c: c.attributes, s: s.attributes });
    }
    return out;
  }

  _styles() {
    return `
      smart-heating-overview { display: block; }
      smart-heating-overview > ha-card { background: none; border: none; box-shadow: none; overflow: visible; }
      .sho-root { ${SHARED_TOKENS}
        color: var(--sh-txt);
        display: grid; grid-template-columns: minmax(180px, auto) 1fr minmax(200px, auto); gap: 14px; align-items: stretch; }
      .sho-blk { background: var(--ha-card-background, var(--card-background-color, #1c1d20));
        border-radius: var(--ha-card-border-radius, 12px);
        border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, transparent));
        box-shadow: var(--ha-card-box-shadow, none); padding: 14px 18px; min-width: 0; }
      .sho-out { display: flex; flex-direction: column; justify-content: center; cursor: pointer; }
      .sho-out .v { font-size: 34px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.05; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .sho-out .l { font-size: 12.5px; color: var(--sh-sub); margin-top: 2px; }
      .sho-out .tr { font-size: 12.5px; color: var(--sh-sub); margin-top: 8px; font-variant-numeric: tabular-nums; }
      .sho-out .tr:empty, .sho-out .hp:empty { display: none; }
      .sho-out .hp { font-size: 12.5px; color: var(--sh-sub); margin-top: 4px; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .sho-blk .i svg, .sho-tile .i svg { width: 20px; height: 20px; display: block; }
      .sho-gear { display: inline-flex; align-items: center; gap: 6px; margin-top: 8px; padding: 4px 0; border: 0; background: none;
        color: var(--sh-sub); font: inherit; font-size: 12.5px; cursor: pointer; }
      .sho-gear svg { width: 15px; height: 15px; }
      .sho-gear:hover { color: var(--sh-txt); }
      .sho-set { grid-column: 1 / -1; }
      .sho-statsbtn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; margin-top: 10px; min-height: 40px;
        border-radius: 10px; border: 1px solid var(--divider-color, #333); background: none; color: var(--sh-txt); font: inherit; font-size: 13.5px;
        font-weight: 600; cursor: pointer; width: 100%; }
      .sho-statsbtn svg { width: 17px; height: 17px; }
      .sho-statsbtn[aria-expanded="true"] { background: rgba(124,108,240,.22); border-color: var(--primary-color, #7c6cf0); }
      .sho-stats { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 18px; }
      .sho-comebtn { display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 10px; min-height: 40px; width: 100%;
        border-radius: 10px; border: 1px solid rgba(255,138,61,.55); background: rgba(255,138,61,.14); color: var(--sh-txt); font: inherit;
        font-size: 13.5px; font-weight: 600; cursor: pointer; }
      .sho-comebtn svg { width: 17px; height: 17px; color: var(--sh-heat); }
      .sho-comebtn.on { background: rgba(255,138,61,.30); border-color: var(--sh-heat); }
      .sho-comebtn:disabled { opacity: .45; cursor: default; background: none; border-color: var(--divider-color, #333); }
      .sho-comebtn span { text-align: center; line-height: 1.25; padding: 4px 0; }
      .sho-btnrow { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
      .sho-btnrow .sho-statsbtn { margin-top: 0; }
      .sho-wubtn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px;
        border-radius: 10px; border: 1px solid var(--divider-color, #333); background: none; color: var(--sh-txt); font: inherit; font-size: 13.5px;
        font-weight: 600; cursor: pointer; width: 100%; }
      .sho-wubtn svg { width: 17px; height: 17px; }
      .sho-wubtn[aria-expanded="true"] { background: rgba(124,108,240,.22); border-color: var(--primary-color, #7c6cf0); }
      .sho-wu { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 14px; }
      .sho-wu[hidden] { display: none; }
      .sho-wu-h { display: flex; align-items: center; gap: 8px; font-weight: 650; font-size: 15px; }
      .sho-wu-h svg { width: 18px; height: 18px; }
      .sho-wu-intro, .sho-wu-note { font-size: 12.5px; color: var(--sh-sub); line-height: 1.45; }
      .sho-wu-zs { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 10px; }
      .sho-wuz { border: 1px solid var(--divider-color, #333); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
      .sho-wuz-t { display: flex; align-items: center; gap: 8px; }
      .sho-wuz-t b { font-size: 14.5px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .sho-wuchip { font-size: 11.5px; padding: 2px 8px; border-radius: 999px; white-space: nowrap; background: rgba(245,166,35,.16); color: var(--sh-warn, #f5a623); }
      .sho-wuchip.ok { background: rgba(48,164,108,.16); color: var(--sh-ok, #30a46c); }
      .sho-wuz-sw { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 13px; }
      .sho-wuz-r { font-size: 13px; }
      .sho-wuz-r b { font-size: 16px; font-variant-numeric: tabular-nums; }
      .sho-wuz-s { font-size: 12px; color: var(--sh-sub); }
      .sho-wuz-plan { font-size: 12.5px; padding: 6px 8px; border-radius: 8px; background: rgba(124,108,240,.10); }
      .sho-wuz-plan.run { background: rgba(48,164,108,.14); }
      .sho-wub { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
      .sho-wub div { text-align: center; padding: 4px 2px; border-radius: 6px; background: rgba(127,127,127,.08); font-size: 11px; color: var(--sh-sub); font-variant-numeric: tabular-nums; }
      .sho-wub div b { display: block; font-size: 12.5px; color: var(--sh-txt); }
      .sho-wub div.cur { outline: 1px solid var(--primary-color, #7c6cf0); }
      .sho-wul { display: flex; flex-direction: column; gap: 2px; font-size: 11.5px; color: var(--sh-sub); font-variant-numeric: tabular-nums; }
      .sho-wul span.x { opacity: .55; text-decoration: line-through; }
      .sho-wuk { font-size: 11px; color: var(--sh-sub); text-transform: uppercase; letter-spacing: .04em; }
      .sho-pv { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 14px; }
      .sho-pv[hidden] { display: none; }
      .sho-pvpause { display: flex; flex-direction: column; gap: 6px; }
      .sho-pvpause .l { font-size: 12.5px; color: var(--sh-sub); }
      .sho-pvpause .bs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
      .sho-pvp-b { min-height: 40px; border-radius: 10px; border: 1px solid var(--divider-color, #333); background: rgba(127,127,127,.08);
        color: var(--sh-txt); font: inherit; font-size: 13.5px; cursor: pointer; }
      .sho-pvp-b.res { border-color: var(--primary-color, #7c6cf0); background: rgba(124,108,240,.18); font-weight: 600; }
      .sho-pvst { display: flex; align-items: baseline; gap: 10px; font-size: 13px; color: var(--sh-sub); flex-wrap: wrap; }
      .sho-pvst b { font-size: 14px; color: var(--sh-txt); padding: 4px 10px; border-radius: 999px; background: rgba(127,127,127,.14); }
      .sho-pvst.on b { background: rgba(242,184,75,.18); color: #f2b84b; }
      .sho-pvfs { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; }
      .sho-pvf { background: rgba(127,127,127,.08); border-radius: 12px; padding: 10px 14px; }
      .sho-pvf .l { font-size: 12px; color: var(--sh-sub); }
      .sho-pvf .v { font-size: 20px; font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; margin-top: 2px; }
      .sho-pvf .s { font-size: 11.5px; color: var(--sh-sub); margin-top: 2px; }
      .sho-pvf.pv .v, .sho-pvf.av .v { color: #f2b84b; }
      .sho-pvf.bad .v { color: var(--sh-warn, #e8a838); }
      /* triedy s prefixom: karta nema shadow DOM a HA sekcia ma vlastne .add (prerusovany ramik, order) */
      .sho-pvmsg { font-size: 13.5px; color: var(--sh-txt); }
      .sho-pvmsg.is-add { color: var(--sh-ok, #4caf7d); } .sho-pvmsg.is-shed { color: var(--sh-warn, #e8a838); }
      .sho-pvbar { height: 6px; border-radius: 3px; background: rgba(127,127,127,.15); overflow: hidden; margin-top: -6px; }
      .sho-pvbar.is-empty { visibility: hidden; }
      .sho-pvbar i { display: block; height: 100%; background: var(--sh-ok, #4caf7d); border-radius: 3px; }
      .sho-pvbar.is-shed i { background: var(--sh-warn, #e8a838); }
      .sho-pvls { display: flex; flex-direction: column; gap: 8px; }
      .sho-pvl { display: flex; gap: 10px; align-items: flex-start; }
      .sho-pvl .p { flex: 0 0 34px; text-align: center; font-weight: 700; font-size: 12.5px; padding: 6px 0; border-radius: 8px;
        background: rgba(127,127,127,.12); color: var(--sh-sub); }
      .sho-pvl.on .p { background: rgba(242,184,75,.22); color: #f2b84b; }
      .sho-pvl .zs { display: flex; flex-wrap: wrap; gap: 6px; flex: 1; min-width: 0; }
      .sho-pvz { display: inline-flex; flex-direction: column; padding: 5px 10px; border-radius: 9px; background: rgba(127,127,127,.08);
        border-left: 3px solid rgba(127,127,127,.4); font-size: 12px; color: var(--sh-sub); }
      .sho-pvz b { color: var(--sh-txt); font-size: 12.5px; font-weight: 600; }
      .sho-pvz.heat { border-left-color: var(--sh-heat, #ff8a3d); } .sho-pvz.acc { border-left-color: #f2b84b; }
      .sho-pvz.max, .sho-pvz.ok { border-left-color: var(--sh-ok, #4caf7d); } .sho-pvz.block { border-left-color: var(--sh-err, #e5484d); }
      .sho-pvz.wait { border-left-color: var(--sh-cool, #4fa3ff); } .sho-pvz.off { opacity: .7; }
      .sho-pvtl .tl { width: 100%; height: 34px; display: block; border-radius: 6px; overflow: hidden; }
      .sho-pvtl .bg { fill: rgba(127,127,127,.08); } .sho-pvtl .lv { fill: #f2b84b; opacity: .85; }
      .sho-pvtl .now { stroke: var(--sh-txt); stroke-width: 2; opacity: .5; }
      .sho-pvtl .ticks { position: relative; height: 14px; font-size: 10.5px; color: var(--sh-sub); }
      .sho-pvtl .ticks span { position: absolute; transform: translateX(-50%); top: 2px; }
      .sho-pvtl .ticks span:first-child { transform: none; } .sho-pvtl .ticks span:last-child { transform: translateX(-100%); }
      .sho-stats[hidden] { display: none; }
      .sho-st-h { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
      .sho-st-h h2 { margin: 0; font-size: 18px; font-weight: 650; display: flex; align-items: center; gap: 8px; }
      .sho-st-h h2 svg { width: 20px; height: 20px; color: var(--sh-sub); }
      .sho-pers { display: flex; gap: 2px; padding: 3px; border-radius: 10px; background: rgba(127,127,127,.12); }
      .sho-per { min-height: 34px; padding: 0 14px; border: 0; border-radius: 8px; background: none; color: var(--sh-sub); font: inherit; font-size: 13.5px; cursor: pointer; }
      .sho-per.on { background: var(--primary-color, #7c6cf0); color: var(--text-primary-color, #fff); font-weight: 600; }
      .sho-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
      .sho-kpi { background: rgba(127,127,127,.08); border-radius: 12px; padding: 14px 16px; }
      .sho-kpi .l { font-size: 12.5px; color: var(--sh-sub); }
      .sho-kpi .v { font-size: 26px; font-weight: 650; margin-top: 2px; font-variant-numeric: tabular-nums; }
      .sho-kpi .v span { font-size: 14px; font-weight: 500; color: var(--sh-sub); }
      .sho-kpi .v.fve { color: #f2b84b; }
      .sho-kpi .s { font-size: 12.5px; color: var(--sh-sub); margin-top: 2px; }
      .sho-kpi .good { color: var(--sh-ok, #4caf7d); } .sho-kpi .bad { color: var(--sh-warn, #e8a838); }
      .sho-leg { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 16px; font-size: 12.5px; color: var(--sh-sub); margin-bottom: 8px; }
      .sho-leg b { color: var(--sh-txt); font-size: 13px; }
      .sho-leg span { display: inline-flex; align-items: center; gap: 6px; }
      .sho-leg i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
      .sho-leg i.fve, .sho-chart .fve { background: #f2b84b; fill: #f2b84b; }
      .sho-leg i.bateria, .sho-chart .bateria { background: #3fb68b; fill: #3fb68b; }
      .sho-leg i.siet, .sho-chart .siet { background: #6b6f7a; fill: #6b6f7a; }
      .sho-leg i.unknown { background: transparent; border: 1px dashed rgba(127,127,127,.8); box-sizing: border-box; }
      .sho-chart .unknown { fill: rgba(127,127,127,.12); stroke: rgba(127,127,127,.75); stroke-width: 1; stroke-dasharray: 3 3; }
      .sho-chart { width: 100%; height: 220px; display: block; overflow: visible; }
      .sho-chart .ax { stroke: var(--divider-color, #3a3a3f); }
      .sho-chart .gr { stroke: var(--divider-color, #3a3a3f); stroke-dasharray: 3 4; opacity: .7; }
      .sho-chart .yl { fill: var(--sh-sub); font-size: 10.5px; text-anchor: end; font-variant-numeric: tabular-nums; }
      .sho-chart .lb { fill: var(--sh-sub); font-size: 11px; text-anchor: middle; }
      .sho-chart .vl { fill: var(--sh-txt); font-size: 11px; font-weight: 600; text-anchor: middle; font-variant-numeric: tabular-nums; }
      .sho-chart .hit { fill: transparent; cursor: pointer; }
      .sho-chart .hit:hover, .sho-chart .hit.on { fill: rgba(127,127,127,.10); }
      .sho-st-sel { font-size: 12.5px; color: var(--sh-sub); min-height: 1.5em; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sho-st-sel b { color: var(--sh-txt); font-weight: 600; }
      .sho-kpi .v.bat { color: #3fb68b; }
      .sho-hum-h { margin-top: 14px; }
      .sho-hum { display: flex; justify-content: space-between; font-size: 13px; padding: 3px 0; color: var(--sh-sub); }
      .sho-hum b { color: var(--sh-txt); font-weight: 600; font-variant-numeric: tabular-nums; }
      .sho-st-low { display: grid; grid-template-columns: 1.3fr 1fr; gap: 24px; }
      ha-card.cq-max700 .sho-st-low { grid-template-columns: 1fr; }
      .sho-rk { display: grid; grid-template-columns: 96px 1fr 76px; align-items: center; gap: 12px; font-size: 13.5px; padding: 5px 0; }
      .sho-rk .bar { display: flex; height: 12px; border-radius: 6px; overflow: hidden; background: rgba(127,127,127,.12); }
      .sho-rk b { text-align: right; font-variant-numeric: tabular-nums; }
      .seg.floor { background: #f0883e; } .seg.ac { background: #4fa3ff; } .seg.radiator { background: #2fa98a; } .seg.other { background: #9a9aa2; }
      .sho-mt { display: flex; gap: 10px; align-items: flex-start; font-size: 13px; padding: 9px 12px; border-radius: 10px; }
      .sho-mt svg { width: 18px; height: 18px; flex-shrink: 0; }
      .sho-mt.warn { background: rgba(242,184,75,.12); color: var(--sh-txt); } .sho-mt.warn svg { color: #f2b84b; }
      .sho-mt.ok { color: var(--sh-sub); } .sho-mt.ok svg { color: var(--sh-ok, #4caf7d); }
      .sho-note { font-size: 11.5px; color: var(--sh-sub); margin-top: 12px; }
      .sho-set[hidden] { display: none; }
      .sho-set-h { display: flex; align-items: center; gap: 8px; font-weight: 600; margin-bottom: 12px; }
      .sho-set-h svg { width: 18px; height: 18px; color: var(--sh-sub); }
      .sho-grps { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px 28px; }
      .sho-grp .h { font-size: 12px; color: var(--sh-sub); margin: 4px 0 6px; }
      .sho-f { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; font-size: 13.5px; }
      .sho-sw { position: relative; width: 36px; height: 20px; border-radius: 999px; border: 0; padding: 0; cursor: pointer;
        background: var(--divider-color, #444); flex-shrink: 0; }
      .sho-sw i { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; }
      .sho-sw.on { background: var(--sh-ok, #4caf7d); }
      .sho-sw.on i { left: 18px; }
      .sho-num { display: inline-flex; align-items: center; gap: 8px; font-variant-numeric: tabular-nums; flex-shrink: 0; }
      .sho-num b { white-space: nowrap; min-width: 52px; text-align: center; }
      .sho-num button { width: 26px; height: 26px; border-radius: 50%; border: 1px solid var(--divider-color, #444); background: none; color: var(--sh-txt); cursor: pointer; font: inherit; }
      .sho-set-f { display: flex; align-items: center; gap: 10px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--divider-color, #333); }
      .sho-set-f .sp { flex: 1; }
      .sho-all { display: inline-flex; align-items: center; gap: 6px; color: var(--sh-sub); font-size: 12.5px; text-decoration: none; }
      .sho-all svg { width: 14px; height: 14px; }
      .sho-btn { font: inherit; font-size: 13px; padding: 6px 14px; border-radius: 8px; border: 1px solid var(--divider-color, #444);
        background: none; color: var(--sh-txt); cursor: pointer; }
      .sho-btn.pri { background: var(--primary-color, #03a9f4); border-color: transparent; color: var(--text-primary-color, #fff); }
      .sho-btn:disabled { opacity: .45; cursor: default; }
      .sho-tiles { display: grid; grid-template-columns: repeat(var(--sho-cols, 3), minmax(0, 1fr)); gap: 10px; padding: 12px; }
      .sho-tile { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 12px; background: var(--sh-fill); min-width: 0; }
      .sho-tile.click { cursor: pointer; }
      .sho-tile.click:hover { filter: brightness(1.15); }
      .sho-tile.click:active { transform: scale(0.98); }
      .sho-tile.click:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
      .sho-tile.busy { opacity: .6; }
      .sho-tile .i { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; flex-shrink: 0;
        background: var(--sh-fill); color: var(--sh-sub); --mdc-icon-size: 18px; }
      .sho-tile .tx { min-width: 0; }
      .sho-tile .k { font-size: 11.5px; color: var(--sh-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sho-tile .s { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sho-tile.on { background: rgba(76,175,125,0.12); box-shadow: inset 0 0 0 1px rgba(76,175,125,0.45); }
      .sho-tile.on .i { background: rgba(76,175,125,0.25); color: var(--sh-ok); }
      .sho-tile.hot { background: rgba(255,138,61,0.10); box-shadow: inset 0 0 0 1px rgba(255,138,61,0.4); }
      .sho-tile.hot .i { background: rgba(255,138,61,0.22); color: var(--sh-heat); }
      .sho-tile.cold { background: rgba(79,163,255,0.10); box-shadow: inset 0 0 0 1px rgba(79,163,255,0.4); }
      .sho-tile.cold .i { background: rgba(79,163,255,0.22); color: var(--sh-cool); }
      .sho-tile.warn { background: rgba(232,168,56,0.10); box-shadow: inset 0 0 0 1px rgba(232,168,56,0.45); }
      .sho-q { margin-left: 6px; width: 22px; height: 22px; border-radius: 50%; border: 1px solid var(--divider-color, #444); background: none;
        color: var(--sh-sub); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; line-height: 1; }
      .sho-helpbtn { margin-left: auto; min-height: 34px; padding: 0 14px; border-radius: 9px; border: 1px solid var(--divider-color, #444);
        background: none; color: var(--sh-txt); font: inherit; font-size: 13px; cursor: pointer; }
      .sho-hlps { display: flex; flex-direction: column; gap: 8px; }
      .sho-hlp { border-radius: 12px; background: rgba(127,127,127,.08); padding: 0 14px; }
      .sho-hlp summary { min-height: 46px; display: flex; align-items: center; font-weight: 600; cursor: pointer; }
      .sho-hlp p { margin: 0 0 10px; font-size: 13.5px; line-height: 1.5; color: var(--sh-sub); }
      .sho-tile.warn .i { background: rgba(232,168,56,0.22); color: var(--sh-warn); }
      .sho-tile.err { background: rgba(229,72,77,0.10); box-shadow: inset 0 0 0 1px rgba(229,72,77,0.5); }
      .sho-tile.err .i { background: rgba(229,72,77,0.22); color: var(--sh-err); }
      .sho-sum { display: flex; flex-direction: column; justify-content: center; gap: 6px; }
      .sho-sum .r { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; font-size: 13px; color: var(--sh-sub); }
      /* stitok sa radsej zalomi, nez aby sa orezal ("Kúrenie d…" na mobile); hodnota ostava na riadku */
      .sho-sum .r > span { min-width: 0; overflow-wrap: break-word; }
      .sho-sum .r b { color: var(--sh-txt); font-variant-numeric: tabular-nums; white-space: nowrap; }
      .sho-sum .r .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 7px; vertical-align: 1px; }
      .sho-msg { padding: 16px; color: var(--sh-sub); }
      /* sirka karty - triedy z watchWidth() namiesto @container (WebKit skakal) */
      ha-card.cq-max760 .sho-root { grid-template-columns: 1fr 1fr; }
      ha-card.cq-max760 .sho-tiles { grid-column: 1 / -1; order: 3; }
      ha-card.cq-max760 .sho-set, ha-card.cq-max760 .sho-stats,
      ha-card.cq-max760 .sho-pv, ha-card.cq-max760 .sho-wu { order: 4; }   /* panely pod dlazdicami (FVE panel sa otvara z dlazdice) */
      ha-card.cq-max560 .sho-tiles { grid-template-columns: 1fr 1fr; }
      ha-card.cq-max560 .sho-btnrow { grid-template-columns: 1fr; }
      ha-card.cq-max420 .sho-sum .r { gap: 10px; }
      ha-card.cq-max420 .sho-tiles { padding: 10px; gap: 8px; }
      ha-card.cq-max420 .sho-tile { padding: 7px 9px; gap: 8px; }
    `;
  }

  _render() {
    if (!this._hass) return;
    if (!this.querySelector(".sho-root")) {
      this.innerHTML = `<ha-card><style>${this._styles()}</style><div class="sho-root">
        <div class="sho-blk sho-out"><div class="v"></div><div class="l">${this._t("ov_outside")}</div><div class="tr"></div><div class="hp"></div></div>
        <div class="sho-blk sho-tiles"></div>
        <div class="sho-blk sho-sum"></div>
        <div class="sho-blk sho-set" hidden></div>
        <div class="sho-blk sho-stats" hidden></div>
        <div class="sho-blk sho-pv" hidden></div>
        <div class="sho-blk sho-wu" hidden></div>
      </div></ha-card>`;
      this._widthRO = watchWidth(this.querySelector("ha-card"), [420, 560, 700, 760]);
      this.querySelector(".sho-sum").addEventListener("click", (e) => {
        if (e.target.closest(".sho-gear")) { if (this._statsOpen) this._toggleStats(); if (this._pvOpen) this._togglePv(); if (this._wuOpen) this._toggleWu(); this._toggleSettings(); }
        if (e.target.closest(".sho-statsbtn")) { if (this._pvOpen) this._togglePv(); if (this._wuOpen) this._toggleWu(); this._toggleStats(); }
        if (e.target.closest(".sho-wubtn")) this._toggleWu();
        const come = e.target.closest(".sho-comebtn");
        if (come && !come.disabled) {
          this._hass.callService("smart_heating", come.dataset.on === "1" ? "coming_home_cancel" : "coming_home", {});
        }
      });
      this.querySelector(".sho-wu").addEventListener("click", (e) => {
        const sw = e.target.closest("[data-wu-sw]");
        if (sw) this._toggleDynPreheat(sw);
      });
      this.querySelector(".sho-set").addEventListener("click", (e) => this._onSettingsClick(e));
      this.querySelector(".sho-pv").addEventListener("click", (e) => this._onPvClick(e));
      this.querySelector(".sho-stats").addEventListener("click", (e) => {
        const b = e.target.closest("[data-days]");
        if (b) this._loadStats(Number(b.dataset.days));
        const bar = e.target.closest("[data-bi]");
        if (bar && this._stats) {
          const i = Number(bar.getAttribute("data-bi"));
          this._statSel = this._statSel === i ? null : i;
          const sel = this.querySelector(".sho-st-sel");
          if (sel) sel.innerHTML = this._statSelText();
          this.querySelectorAll(".sho-chart .hit").forEach((h) => h.classList.toggle("on", Number(h.getAttribute("data-bi")) === this._statSel));
        }
      });
      this.querySelector(".sho-out").addEventListener("click", () => {
        const outdoor = this._outdoorEntity();
        if (outdoor) fireMoreInfo(this, outdoor);
      });
      const tiles = this.querySelector(".sho-tiles");
      const activate = (tile) => {
        const entityId = tile.dataset.entity;
        if (tile.dataset.tap === "pv-panel") { this._togglePv(); return; }
        if (tile.dataset.tap !== "toggle") {
          fireMoreInfo(this, entityId);
          return;
        }
        const domain = entityId.split(".")[0];
        tile.classList.add("busy");
        Promise.resolve(
          this._hass.callService(TOGGLE_DOMAINS.includes(domain) ? domain : "homeassistant", "toggle", { entity_id: entityId })
        ).catch(() => {}).finally(() => setTimeout(() => tile.classList.remove("busy"), 3000));
      };
      tiles.addEventListener("click", (e) => {
        const tile = e.target.closest(".sho-tile[data-entity]");
        if (tile) activate(tile);
      });
      tiles.addEventListener("keydown", (e) => {
        const tile = e.target.closest(".sho-tile[data-entity]");
        if (tile && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); activate(tile); }
      });
    }
    const zones = this._zoneData();
    this._renderOutdoor(zones);
    this._renderTiles(zones);
    this._renderSummary(zones);
    if (this._wuOpen) this._renderWu(zones);
    this._maybeFetch(zones);
    if (this._pvOpen) this._renderPv();
  }

  // ------------------------------------------------------------------ vonku

  _outdoorNow(zones) {
    const e = this._outdoorEntity();
    if (e && this._hass.states[e]) return num(this._hass.states[e].state);
    for (const z of zones) {
      const v = num(z.s.outdoor_temperature ?? z.c.vonkajsia_teplota);
      if (v != null) return v;
    }
    return null;
  }

  _renderOutdoor(zones) {
    const lang = this._lang;
    const v = this._outdoorNow(zones);
    this.querySelector(".sho-out .v").textContent = v == null ? "– °C" : `${fmtNum(v, lang)} °C`;
    const h = this._outdoorHist;
    let tr = "";
    if (h && v != null) {
      const parts = [];
      if (h.ago3h != null) {
        const d = Math.round((v - h.ago3h) * 10) / 10;
        const arrow = d > 0.1 ? "▲" : d < -0.1 ? "▼" : "▶";
        parts.push(`${arrow} ${fmtNum(Math.abs(d), lang)}° ${this._t("ov_in3h")}`);
      }
      if (h.min != null && h.max != null) {
        parts.push(`${this._t("ov_today")} ${fmtNum(Math.min(h.min, v), lang)}–${fmtNum(Math.max(h.max, v), lang)}°`);
      }
      tr = parts.join(" · ");
    }
    this.querySelector(".sho-out .tr").textContent = tr;

    // vonkajsia vlhkost a tlak (len ked su nastavene - riadok sa za behu neobjavuje/nestraca)
    const hp = [];
    const rhId = this._zoneEntities("outdoor_humidity_entity")[0];
    const pId = this._zoneEntities("outdoor_pressure_entity")[0];
    const val = (id) => (id && this._hass.states[id] ? num(this._hass.states[id].state) : null);
    if (rhId) {
      const rh = val(rhId);
      hp.push(`💧 ${rh == null ? "–" : Math.round(rh)} %`);
    }
    if (pId) {
      const p = val(pId);
      let txt = `${p == null ? "–" : Math.round(p)} hPa`;
      if (p != null && h && h.p3h != null) {
        const d = Math.round(p - h.p3h);
        txt += ` ${d >= 1 ? "▲" : d <= -1 ? "▼" : "▶"}${d ? " " + Math.abs(d) : ""}`;
      }
      hp.push(txt);
    }
    this.querySelector(".sho-out .hp").textContent = hp.join(" · ");
  }

  // ------------------------------------------------------------------ dlazdice

  _builtinTile(key, zones) {
    const lang = this._lang;
    const n = (pred) => zones.filter(pred).length;
    switch (key) {
      case "heating": {
        const active = zones.filter((z) => z.c.rezim !== "Vypnute");
        const cooling = n((z) => z.c.hvac_action === "cooling");
        const heating = n((z) => z.c.hvac_action === "heating");
        const isCool = cooling > 0 && heating === 0;
        const cnt = isCool ? cooling : heating;
        const m = active.length;
        return {
          icon: isCool ? "mdi:snowflake" : "mdi:radiator",
          label: this._t(isCool ? "ov_cooling" : "ov_heating"),
          value: this._t("ov_rooms", { n: cnt, m, z: skPrep(m) }),
          cls: cnt ? (isCool ? "cold" : "hot") : "",
        };
      }
      case "pv": {
        // pv_active = zona ma kvoli prebytku zvyseny ciel; "vyuziva sa" je to,
        // az ked takato zona naozaj kuri (v cieli uz prebytok nespotrebuva).
        const boosted = n((z) => z.s.pv_active);
        const used = n((z) => z.s.pv_active && z.c.hvac_action === "heating");
        const casc = this._hass.states["sensor.smart_heating_fve_kaskada"];
        const pausedUntil = casc && casc.attributes && casc.attributes.pauza_do ? Date.parse(casc.attributes.pauza_do) : NaN;
        if (!isNaN(pausedUntil) && pausedUntil > Date.now()) {
          const d = new Date(pausedUntil);
          return {
            icon: "mdi:solar-power-variant",
            label: this._t("ov_pv"),
            value: this._t("pv_paused_tile", { t: `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}` }),
            cls: "warn",
            entity: "sensor.smart_heating_fve_kaskada",
            tap: "pv-panel",
          };
        }
        if (casc && casc.attributes && casc.attributes.rezim === "vykon") {
          // FVE riadena podla vykonu: aktivne priority + dostupny prebytok
          const tier = Number(casc.state) || 0;
          const kw = Number(casc.attributes.prebytok_w || 0) / 1000;
          const kwTxt = `${kw.toFixed(1).replace(".", this._lang === "sk" ? "," : ".")} kW`;
          return {
            icon: "mdi:solar-power-variant",
            label: this._t("ov_pv"),
            value: tier ? `${tier === 1 ? "P1" : this._t("ov_pv_prio", { tier })} · ${kwTxt}` : `${this._t("ov_no")} · ${kwTxt}`,
            cls: used ? "on" : "",
            entity: "sensor.smart_heating_fve_kaskada",
            tap: "pv-panel",
          };
        }
        const ent = this._zoneEntities("pv_surplus_entity")[0];
        const surplus = ent ? this._isOn(ent) : boosted > 0;
        return {
          icon: "mdi:solar-power-variant",
          label: this._t("ov_pv"),
          value: used ? this._t("ov_pv_on") : surplus ? this._t("ov_yes") : this._t("ov_no"),
          cls: used ? "on" : "",
          entity: ent,
          tap: "more-info",
        };
      }
      case "tariff": {
        const blocked = n((z) => z.s.tariff_blocked);
        const ent = this._zoneEntities("tariff_entity")[0];
        if (ent) {
          const on = this._isOn(ent);
          return {
            icon: "mdi:flash",
            label: this._t("ov_tariff"),
            value: this._t(on ? "ov_tariff_active" : "ov_tariff_blocked"),
            cls: on ? "on" : "warn",
            entity: ent,
            tap: "more-info",
          };
        }
        return { icon: "mdi:flash", label: this._t("ov_tariff"), value: this._t(blocked ? "ov_tariff_blocked" : "ov_tariff_ok"), cls: blocked ? "warn" : "" };
      }
      case "presence": {
        const ents = this._zoneEntities("presence_entities");
        if (!ents.length) return null;
        return this._entityTile({ name: this._t("ov_home"), icon: "mdi:home-account", entities: ents });
      }
      case "guests": {
        const ents = this._zoneEntities("manual_presence_entities");
        if (!ents.length) return null;
        const on = ents.some((e) => this._isOn(e));
        return {
          icon: "mdi:account-group",
          label: this._t("ov_guests"),
          value: this._t(on ? "ov_yes" : "ov_no"),
          cls: on ? "on" : "",
          entity: ents[0],
          tap: TOGGLE_DOMAINS.includes(ents[0].split(".")[0]) ? "toggle" : "more-info",
        };
      }
      case "krb": {
        const c = n((z) => z.s.krb_override);
        const status = c ? this._t("ov_krb_on", { n: c }) : this._t("ov_krb_off");
        const ent = this._zoneEntities("fireplace_entity")[0];
        const st = ent && this._hass.states[ent];
        const t = st ? num(st.state) : null;
        return {
          icon: "mdi:fireplace",
          label: this._t("ov_krb"),
          value: t != null ? `${fmtNum(t, this._lang)} °C · ${status}` : status,
          cls: c ? "hot" : "",
          entity: ent || undefined,
          tap: ent ? "more-info" : "none",
        };
      }
      case "emergency": {
        const c = n((z) => z.s.emergency_active);
        return { icon: "mdi:alert", label: this._t("ov_emergency"), value: c ? this._t("ov_active_in", { n: c }) : this._t("ov_no"), cls: c ? "err" : "" };
      }
      case "boost": {
        const c = n((z) => z.s.boost_active);
        return { icon: "mdi:rocket-launch", label: this._t("ov_boost"), value: c ? this._t("ov_active_in", { n: c }) : this._t("ov_no"), cls: c ? "hot" : "" };
      }
      default:
        return null;
    }
  }

  _isOn(entityId) {
    const st = this._hass.states[entityId];
    return !!st && ON_STATES.has(String(st.state).toLowerCase());
  }

  _entityTile(tile) {
    const hass = this._hass;
    const color = tile.color || "on";
    if (Array.isArray(tile.entities)) {
      const states = tile.entities.map((e) => hass.states[e]).filter(Boolean);
      const on = states.filter((s) => ON_STATES.has(String(s.state).toLowerCase()));
      const names = on.map((s) => String(s.attributes.friendly_name || s.entity_id).split(" ")[0]);
      return {
        icon: tile.icon || "mdi:account-multiple",
        label: tile.name || "",
        value: on.length ? names.join(", ") : tile.off_text || this._t("ov_nobody"),
        cls: on.length ? color : "",
        entity: tile.entities[0],
        tap: tile.tap_action || "more-info",
      };
    }
    const st = hass.states[tile.entity];
    if (!st) {
      return { icon: tile.icon || "mdi:help-circle-outline", label: tile.name || tile.entity, value: "–", cls: "", entity: tile.entity };
    }
    const domain = tile.entity.split(".")[0];
    const isOn = ON_STATES.has(String(st.state).toLowerCase());
    const binary = ["input_boolean", "binary_sensor", "switch", "light", "fan"].includes(domain);
    let value;
    if (binary) {
      value = isOn ? tile.on_text || this._t("ov_yes") : tile.off_text || this._t("ov_no");
    } else if (typeof hass.formatEntityState === "function") {
      value = hass.formatEntityState(st);
    } else {
      value = `${st.state}${st.attributes.unit_of_measurement ? " " + st.attributes.unit_of_measurement : ""}`;
    }
    return {
      icon: tile.icon || st.attributes.icon || "mdi:information-outline",
      label: tile.name || st.attributes.friendly_name || tile.entity,
      value,
      cls: isOn ? color : "",
      entity: tile.entity,
      tap: tile.tap_action || (TOGGLE_DOMAINS.includes(domain) ? "toggle" : "more-info"),
    };
  }

  _renderTiles(zones) {
    const list = Array.isArray(this._config.tiles) && this._config.tiles.length ? this._config.tiles : DEFAULT_TILES;
    const tiles = [];
    for (const item of list) {
      const t = typeof item === "string" ? this._builtinTile(item, zones) : item && this._entityTile(item);
      if (t) tiles.push(t);
    }
    const keys = list.filter((x) => typeof x === "string");
    if (!keys.includes("emergency") && zones.some((z) => z.s.emergency_active)) tiles.unshift(this._builtinTile("emergency", zones));
    if (!keys.includes("boost") && zones.some((z) => z.s.boost_active)) tiles.push(this._builtinTile("boost", zones));

    const html = tiles.map((t) => `
      <div class="sho-tile ${t.cls}${t.entity && t.tap !== "none" ? " click" : ""}"${t.entity && t.tap !== "none" ? ` data-entity="${esc(t.entity)}" data-tap="${esc(t.tap || "more-info")}" role="button" tabindex="0"` : ""}>
        <div class="i">${mdiSvg(t.icon) || `<ha-icon icon="${esc(t.icon)}"></ha-icon>`}</div>
        <div class="tx"><div class="k">${esc(t.label)}</div><div class="s">${esc(t.value)}</div></div>
      </div>`).join("");
    const wrap = this.querySelector(".sho-tiles");
    wrap.style.setProperty("--sho-cols", String(tiles.length > 4 ? Math.ceil(tiles.length / 2) : Math.max(1, tiles.length)));
    if (wrap._html !== html) {
      wrap.innerHTML = html;
      wrap._html = html;
    }
  }

  // ------------------------------------------------------------------ suhrn

  _renderSummary(zones) {
    const wrap = this.querySelector(".sho-sum");
    if (!zones.length) {
      if (this._hadZones) return; // reload integracie - nemen vysku karty
      wrap.innerHTML = `<div class="sho-msg">${this._t("no_zones")}</div>`;
      return;
    }
    this._hadZones = true;
    let ok = 0;
    let up = 0;
    let dn = 0;
    for (const z of zones) {
      if (z.c.rezim === "Vypnute") continue;
      const c = deltaClass(zoneDelta(num(z.c.current_temperature), num(z.c.temperature)));
      if (c === "ok") ok += 1;
      else if (c === "up") up += 1;
      else if (c === "dn") dn += 1;
    }
    const cooling = zones.some((z) => (z.s.season || z.c.sezona) === "Chladenie");
    const rt = this._runtime;
    const runtime = rt == null ? "–" : fmtDuration(cooling ? rt.cool : rt.heat, this._lang);
    const row = (color, label, val) =>
      `<div class="r"><span>${color ? `<span class="dot" style="background:${color}"></span>` : ""}${esc(label)}</span><b>${esc(val)}</b></div>`;
    const faulty = zones.filter((z) => Array.isArray(z.s.problemy) && z.s.problemy.length).length;
    wrap.innerHTML =
      row("var(--sh-ok)", this._t("ov_on_target"), ok) +
      row("var(--sh-warn)", this._t("ov_above"), up) +
      row("var(--sh-cool)", this._t("ov_below"), dn) +
      row(faulty ? "var(--sh-err, #e5484d)" : "", this._t("ov_problems"), faulty) +
      row("", this._t(cooling ? "ov_cooled_today" : "ov_heated_today"), runtime) +
      (this._allCons("power_entities").length
        ? row("", this._t("ov_power_now"), fmtPower(sumPowerW(this._hass, this._allCons("power_entities")), this._lang)) : "") +
      (this._allCons("energy_entities").length
        ? row("", this._t("ov_energy_today"), fmtKwh(this._energyToday, this._lang)) : "") +
      this._comeBtn(zones) +
      `<div class="sho-btnrow"><button type="button" class="sho-statsbtn" aria-expanded="${this._statsOpen ? "true" : "false"}">${mdiSvg("chart-bar")}<span>${esc(this._t("st_btn"))}</span></button>` +
      `<button type="button" class="sho-wubtn" aria-expanded="${this._wuOpen ? "true" : "false"}">${mdiSvg("home-thermometer")}<span>${esc(this._t("wu_btn"))}</span></button></div>` +
      `<button type="button" class="sho-gear" aria-expanded="${this._setOpen ? "true" : "false"}">${mdiSvg("cog")}<span>${esc(this._t("ov_settings"))}</span></button>`;
  }

  /** Tlacidlo "Zacat kurit": izby v Auto kuria, akoby niekto prichadzal domov. */
  _comeBtn(zones) {
    const until = zones.map((z) => z.s.prichod_tlacidlo_do).find(Boolean);
    const d = until ? new Date(until) : null;
    if (d && !isNaN(d) && d.getTime() > Date.now()) {
      const t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
      return `<button type="button" class="sho-comebtn on" data-on="1">${mdiSvg("home-thermometer")}<span>${esc(this._t("ov_come_on", { t }))}</span></button>`;
    }
    const persons = [...this._zoneEntities("presence_entities"), ...this._zoneEntities("manual_presence_entities")];
    const home = persons.some((e) => this._isOn(e));
    return `<button type="button" class="sho-comebtn" data-on="0"${home ? " disabled" : ""} title="${esc(this._t("ov_come_title"))}">${mdiSvg("home-thermometer")}<span>${esc(this._t(home ? "ov_come_home" : "ov_come"))}</span></button>`;
  }

  // -------------------------------------------------- nastavenia integracie (options flow)


  // -------------------------------------------------- statistiky (spotreba, FVE, stupnodni, poradie)

  // -------------------------------------------------- panel kaskady FVE

  // -------------------------------------------------- nabehy a dynamicke predkurenie

  /** Otvoreny panel (kaskada FVE, nabehy, statistiky) sa pri aktualizacii nesmie zmensit:
   * na konci stranky by prehliadac posunul zobrazenie hore (text sa raz zalomi, raz nie,
   * pasik odpoctu sa objavi a zmizne...). Panel si drzi najvacsiu vysku od otvorenia;
   * pri zmene sirky (otocenie mobilu, okno) sa zacne odznova. */
  _holdHeight(panel) {
    if (!panel || panel.hidden) return;
    const w = panel.clientWidth;
    if (panel._holdW !== w) { panel._holdW = w; panel.style.minHeight = ""; }
    panel.style.boxSizing = "border-box";      // min-height = cela vyska vratane paddingu
    const h = panel.offsetHeight;
    if (h && h > (parseFloat(panel.style.minHeight) || 0)) panel.style.minHeight = `${h}px`;
  }

  _releaseHeight(panel) {
    if (!panel) return;
    panel.style.minHeight = "";
    panel._holdW = null;
  }

  _toggleWu() {
    const panel = this.querySelector(".sho-wu");
    if (!panel) return;
    this._wuOpen = !this._wuOpen;
    if (!this._wuOpen) { panel.hidden = true; panel.innerHTML = ""; panel._html = ""; this._releaseHeight(panel); this._renderSummary(this._zoneData()); return; }
    if (this._statsOpen) this._toggleStats();
    if (this._setOpen) this._closeSettings(true);
    if (this._pvOpen) this._togglePv();
    panel.hidden = false;
    this._renderSummary(this._zoneData());
    this._renderWu(this._zoneData());
  }

  _toggleDynPreheat(el) {
    const id = el.dataset.wuSw;
    if (!this._hass || !id) return;
    const on = el.getAttribute("aria-checked") === "true";
    el.classList.toggle("on", !on);
    el.setAttribute("aria-checked", String(!on));
    Promise.resolve(this._hass.callService("switch", on ? "turn_off" : "turn_on", { entity_id: id })).catch(() => {});
  }

  _wuZoneHtml(z) {
    const st = z.s.nabehy || {};
    const dyn = z.s.dynamicke_predkurenie || {};
    const swId = eid(z.id, "switch", "dynamicke_predkurenie");
    const sw = this._hass.states[swId];
    const on = sw ? sw.state === "on" : !!dyn.enabled;
    const dec = (v) => (v == null ? "–" : String(Math.round(Number(v) * 10) / 10).replace(".", this._lang === "sk" ? "," : "."));
    const ready = !!st.pripravene;
    const chip = ready
      ? `<span class="sho-wuchip ok">${esc(this._t("wu_ready"))}</span>`
      : `<span class="sho-wuchip">${esc(this._t("wu_collecting", { n: st.pouzitelne || 0, need: st.potrebne || 6 }))}</span>`;
    const rate = st.min_na_c != null
      ? `<div class="sho-wuz-r"><b>${esc(this._t("wu_rate", { v: dec(st.min_na_c) }))}</b></div>
         <div class="sho-wuz-s">${esc(this._t(st.zaklad === "near" ? "wu_basis_near" : "wu_basis_all", { n: st.zaklad_n || 0 }))}</div>`
      : `<div class="sho-wuz-r"><b>${esc(this._t("wu_rate_none"))}</b></div>`;
    let plan = "";
    if (on && ready) {
      if (dyn.day_early || dyn.preheat_early) {
        plan = `<div class="sho-wuz-plan run">${esc(this._t("wu_active", { lead: dyn.lead || 0 }))}</div>`;
      } else if (dyn.lead) {
        const rows = [];
        if (dyn.start_day) rows.push(this._t("wu_plan_day", { t: dyn.start_day, lead: dyn.lead }));
        if (dyn.start_preheat) rows.push(this._t("wu_plan_preheat", { t: dyn.start_preheat, lead: dyn.lead }));
        plan = rows.length ? `<div class="sho-wuz-plan">${rows.map(esc).join("<br>")}</div>` : "";
      } else {
        plan = `<div class="sho-wuz-plan">${esc(this._t("wu_plan_none"))}</div>`;
      }
    } else if (on) {
      plan = `<div class="sho-wuz-plan">${esc(this._t("wu_waiting"))}</div>`;
    } else if (ready) {
      plan = `<div class="sho-wuz-s">${esc(this._t("wu_off_ready"))}</div>`;
    }
    const out = num(z.s.outdoor_temperature);
    const bands = (st.pasma || []).map((b) => {
      const lbl = b.od == null ? `< ${b.do}°` : b.do == null ? `≥ ${b.od}°` : `${b.od}–${b.do}°`;
      const cur = out != null && (b.od == null || out >= b.od) && (b.do == null || out < b.do);
      return `<div class="${cur ? "cur" : ""}"><b>${b.min_na_c != null ? esc(dec(b.min_na_c)) : "–"}</b>${esc(lbl)}<br>${b.n}×</div>`;
    }).join("");
    const last = (st.posledne || []).slice(0, 4).map((r) => {
      const d = new Date(r.start);
      const when = isNaN(d) ? "" : `${d.getDate()}. ${d.getMonth() + 1}. ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      const kind = this._t(`wu_kind_${r.typ || "ine"}`);
      const txt = `${when} · ${dec(r.z)}→${dec(r.na)}° · ${Math.round(Number(r.min) || 0)} min · ${r.vonku != null ? `${dec(r.vonku)}° ` : ""}· ${kind}${r.dyn ? ` · ${this._t("wu_dyn")}` : ""}${r.pouzity ? "" : ` · ${this._t("wu_unused")}`}`;
      return `<span class="${r.pouzity ? "" : "x"}">${esc(txt)}</span>`;
    }).join("");
    // spotreba na 1 °C podla zdroja (len zony s meracmi energie a nabehmi so spotrebou)
    const eff = st.ucinnost || {};
    const effParts = [];
    if (eff.klima != null) effParts.push(this._t("wu_eff_ac", { v: dec(eff.klima), n: eff.klima_n }));
    if (eff.podlaha != null) effParts.push(this._t("wu_eff_floor", { v: dec(eff.podlaha), n: eff.podlaha_n }));
    const effHtml = effParts.length
      ? `<div class="sho-wuk">${esc(this._t("wu_eff"))}</div><div class="sho-wuz-s">${esc(effParts.join(" · "))}</div>` : "";
    return `<div class="sho-wuz">
      <div class="sho-wuz-t"><b>${esc(z.name)}</b>${chip}</div>
      <div class="sho-wuz-sw"><span>${esc(this._t("wu_switch"))}</span>
        <button type="button" class="sho-sw ${on ? "on" : ""}" role="switch" aria-checked="${on}" data-wu-sw="${esc(swId)}"${sw ? "" : " disabled"}><i></i></button></div>
      ${rate}${plan}
      ${bands ? `<div class="sho-wuk">${esc(this._t("wu_bands"))}</div><div class="sho-wub">${bands}</div>` : ""}
      ${effHtml}
      <div class="sho-wuk">${esc(this._t("wu_last"))}</div>
      <div class="sho-wul">${last || esc(this._t("wu_none"))}</div>
    </div>`;
  }

  _renderWu(zones) {
    const panel = this.querySelector(".sho-wu");
    if (!panel || panel.hidden) return;
    const heating = zones.filter((z) => (z.s.season || z.c.sezona) !== "Chladenie" || z.s.nabehy);
    const html = `<div class="sho-wu-h">${mdiSvg("home-thermometer")}<span>${esc(this._t("wu_title"))}</span></div>
      <div class="sho-wu-intro">${esc(this._t("wu_intro"))}</div>
      <div class="sho-wu-zs">${heating.map((z) => this._wuZoneHtml(z)).join("")}</div>
      <div class="sho-wu-note">${esc(this._t("wu_note"))}</div>`;
    if (panel._html !== html) { panel.innerHTML = html; panel._html = html; }
    this._holdHeight(panel);
  }

  _pvPauseHtml(paused) {
    if (paused) return `<div class="sho-pvpause"><button type="button" class="sho-pvp-b res" data-resume="1">${esc(this._t("pv_resume"))}</button></div>`;
    const b = (v, label) => `<button type="button" class="sho-pvp-b" data-pause="${v}">${esc(label)}</button>`;
    return `<div class="sho-pvpause"><div class="l">${esc(this._t("pv_pause_lbl"))}</div>
      <div class="bs">${b(60, "1 h")}${b(120, "2 h")}${b(240, "4 h")}${b("midnight", this._t("pv_pause_midnight"))}</div></div>`;
  }

  _onPvClick(e) {
    const p = e.target.closest("[data-pause]");
    if (p) {
      const v = p.dataset.pause;
      this._hass.callService("smart_heating", "pause_solar", v === "midnight" ? { until_midnight: true } : { minutes: Number(v) });
      return;
    }
    if (e.target.closest("[data-resume]")) this._hass.callService("smart_heating", "resume_solar", {});
  }

  _togglePv() {
    const panel = this.querySelector(".sho-pv");
    if (!panel) return;
    this._pvOpen = !this._pvOpen;
    if (!this._pvOpen) { panel.hidden = true; panel.innerHTML = ""; this._releaseHeight(panel); return; }
    if (this._statsOpen) this._toggleStats();
    if (this._setOpen) this._closeSettings(true);
    if (this._wuOpen) this._toggleWu();
    panel.hidden = false;
    this._renderPv();
    this._fetchPvHistory();
  }

  /** Priebeh urovne kaskady dnes (historia stavu bez atributov - lacny dotaz). */
  _fetchPvHistory() {
    const hass = this._hass;
    if (!hass || typeof hass.callWS !== "function") return;
    if (this._pvHistAt && Date.now() - this._pvHistAt < OVERVIEW_REFRESH_MS) return;
    this._pvHistAt = Date.now();
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const id = "sensor.smart_heating_fve_kaskada";
    hass.callWS({
      type: "history/history_during_period", start_time: midnight.toISOString(), end_time: new Date().toISOString(),
      entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false,
    }).then((res) => {
      this._pvHist = ((res && res[id]) || [])
        .map((r) => [tsOf(r.lu ?? r.last_updated ?? r.lc ?? r.last_changed), Number(r.s ?? r.state)])
        .filter(([t, v]) => !isNaN(t) && !isNaN(v));
      if (this._pvOpen) this._renderPv();
    }).catch(() => { this._pvHistAt = 0; });
  }

  /** Stav zony v kaskade: [trieda, text]. */
  _pvZoneStatus(z, tier, acc) {
    const s = z.s, L = this._lang;
    const n = (v) => fmtShort(v, L);
    const useSw = this._hass.states[eid(z.id, "switch", "vyuzi_fve_prebytok")];
    if (z.c.rezim === "Vypnute") return ["off", this._t("pv_z_off")];
    if (useSw && useSw.state === "off") return ["off", this._t("pv_z_off")];
    if (s.pv_active) {
      const cur = num(z.c.current_temperature);
      const t = num(s.fve_akumulacia_ciel), m = num(s.fve_akumulacia_max);
      if (t != null && m != null) {
        if (t >= m && cur != null && cur >= m - 0.2) return ["max", this._t("pv_z_max", { m: n(m) })];
        if (cur != null && cur < t - 0.2) return ["heat", this._t("pv_z_to", { t: n(t) })];
        const since = s.fve_akumulacia_od ? Date.parse(s.fve_akumulacia_od) : NaN;
        const left = isNaN(since) ? null : (since + (acc.minutes || 15) * 60000 - Date.now()) / 60000;
        return ["acc", left != null && left > 0.5
          ? this._t("pv_z_acc", { t: n(t), m: n(m), s: n(acc.step || 1), in: fmtDuration(left, L) })
          : this._t("pv_z_acc_ready", { t: n(t), m: n(m) })];
      }
      return z.c.hvac_action === "heating" ? ["heat", this._t("pv_z_heating")] : ["ok", this._t("pv_z_target")];
    }
    if (s.krb_override) return ["block", this._t("pv_z_krb")];
    if (s.floor_override) return ["block", this._t("pv_z_floor")];
    if (s.fve_caka) return ["wait", this._t("pv_z_wait_higher")];
    return ["wait", this._t("pv_z_wait")];
  }

  _renderPv() {
    const panel = this.querySelector(".sho-pv");
    if (!panel || !this._hass) return;
    const L = this._lang;
    const casc = this._hass.states["sensor.smart_heating_fve_kaskada"];
    const a = (casc && casc.attributes) || {};
    const tier = Number(casc && casc.state) || 0;
    const prm = a.nastavenia || {};
    const acc = { step: prm.pv_acc_step, minutes: prm.pv_acc_minutes };
    const kw = (w) => (w == null ? "–" : Math.abs(w) >= 1000 ? `${fmtNum(w / 1000, L)} kW` : `${Math.round(w)} W`);
    const zones = this._zoneData();
    const prioOf = (z) => Number((this._hass.states[eid(z.id, "select", "fve_priorita")] || {}).state) || Number(z.s.fve_priorita) || 1;
    const levels = Array.isArray(a.urovne) && a.urovne.length ? a.urovne
      : [...new Set(zones.map(prioOf))].sort((x, y) => x - y);
    const maxLevel = levels.length ? levels[levels.length - 1] : 0;
    const next = levels.find((l) => l > tier);

    // hlavicka: stav + od kedy
    let since = "";
    if (a.uroven_od) {
      const t0 = Date.parse(a.uroven_od);
      if (!isNaN(t0)) {
        const d = new Date(t0);
        since = this._t("pv_since", { t: `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`, d: fmtDuration((Date.now() - t0) / 60000, L) });
      }
    }
    const pUntil = a.pauza_do ? Date.parse(a.pauza_do) : NaN;
    const paused = !isNaN(pUntil) && pUntil > Date.now();
    const state = paused ? this._t("pv_state_paused")
      : tier ? (tier === 1 ? this._t("pv_state_p1") : this._t("pv_state_on", { tier })) : this._t("pv_state_off");

    // toky
    const bat = num(a.bateria_w);
    const batTxt = bat == null ? "–" : `${bat > 0 ? "+" : bat < 0 ? "−" : ""}${kw(Math.abs(bat))}${a.soc != null ? ` · ${Math.round(a.soc)} %` : ""}`;
    const flow = (k, v, cls = "") => `<div class="sho-pvf ${cls}"><div class="l">${esc(this._t(k))}</div><div class="v">${esc(v)}</div></div>`;
    const flows = flow("pv_f_pv", kw(num(a.vyroba_w)), "pv") + flow("pv_f_export", kw(num(a.export_w))) +
      flow("pv_f_import", kw(num(a.odber_w)), num(a.odber_w) > 50 ? "bad" : "") + flow("pv_f_bat", batTxt) +
      (a.kurenie_w != null || prm.pv_max_heat_power
        ? `<div class="sho-pvf ${prm.pv_max_heat_power && num(a.kurenie_w) > prm.pv_max_heat_power ? "bad" : ""}"><div class="l">${esc(this._t("pv_f_heat"))}</div><div class="v">${esc(kw(num(a.kurenie_w)))}</div>
            <div class="s">${prm.pv_max_heat_power ? esc(this._t("pv_f_of_max", { max: kw(prm.pv_max_heat_power) })) : ""}</div></div>` : "") +
      `<div class="sho-pvf av"><div class="l">${esc(this._t("pv_f_avail"))}</div><div class="v">${esc(kw(num(a.prebytok_w)))}</div>
        <div class="s">${prm.pv_add_power != null ? esc(this._t("pv_f_add_at", { w: kw(prm.pv_add_power) })) : ""}</div></div>`;

    // dovod + odpocet
    const reason = String(a.dovod || "");
    let msg = "", prog = null, cls = "";
    const left = (v) => (Number(v) < 1 ? "< 1 min" : fmtDuration(Number(v), L));
    if (reason === "add" && next != null && a.pridanie_za_min != null) {
      msg = this._t("pv_r_add", { n: next, m: left(a.pridanie_za_min) });
      prog = 1 - Number(a.pridanie_za_min) / (prm.pv_add_minutes || 5); cls = "is-add";
    } else if (reason.startsWith("shed") && a.odobratie_za_min != null) {
      const why = reason.split(":")[1] || "";
      const whyTxt = why.split(",").map((w) => this._t(`pv_why_${w}`)).join(", ");
      msg = this._t("pv_r_shed", { why: whyTxt, n: tier, m: left(a.odobratie_za_min) });
      prog = 1 - Number(a.odobratie_za_min) / (prm.pv_shed_minutes || 10); cls = "is-shed";
    } else if (reason === "low_soc") {
      msg = this._t("pv_r_low_soc", { soc: prm.pv_stop_soc != null ? Math.round(prm.pv_stop_soc) : "–" }); cls = "is-shed";
    } else if (reason === "limit_hold") {
      msg = this._t("pv_r_limit_hold", { w: kw(num(a.kurenie_w)), max: kw(prm.pv_max_heat_power) }); cls = "is-shed";
    } else if (reason === "no_data") msg = this._t("pv_r_no_data");
    else if (reason === "no_zones") msg = this._t("pv_r_no_zones");
    else if (tier && tier >= maxLevel) msg = this._t("pv_r_hold_top");
    else msg = this._t("pv_r_hold", { w: kw(prm.pv_add_power) });
    if (paused) {
      const d = new Date(pUntil);
      msg = this._t("pv_r_paused", { t: `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`,
        m: fmtDuration((pUntil - Date.now()) / 60000, L) });
      cls = "is-shed"; prog = null;
    }
    // pasik ma miesto vzdy (bez odpoctu je neviditelny) - panel nemeni vysku
    const progHtml = prog == null
      ? `<div class="sho-pvbar is-empty" aria-hidden="true"></div>`
      : `<div class="sho-pvbar ${cls}"><i style="width:${Math.max(0, Math.min(100, prog * 100)).toFixed(0)}%"></i></div>`;

    // priority a zony
    const useFve = (z) => { const sw = this._hass.states[eid(z.id, "switch", "vyuzi_fve_prebytok")]; return !sw || sw.state !== "off"; };
    const rows = levels.map((lvl) => {
      const zs = zones.filter((z) => useFve(z) && prioOf(z) === lvl);
      const on = tier >= lvl;
      const chips = zs.map((z) => {
        const [c, txt] = this._pvZoneStatus(z, tier, acc);
        return `<span class="sho-pvz ${c}"><b>${esc(z.name)}</b><span>${esc(txt)}</span></span>`;
      }).join("") || `<span class="sho-pvz off"><span>–</span></span>`;
      return `<div class="sho-pvl${on ? " on" : ""}"><span class="p">P${lvl}</span><div class="zs">${chips}</div></div>`;
    }).join("");
    const noFve = zones.filter((z) => !useFve(z));
    const noFveHtml = noFve.length ? `<div class="sho-pvl none"><span class="p">–</span><div class="zs"><span class="sho-pvz off"><b>${esc(this._t("pv_no_fve"))}</b><span>${esc(noFve.map((z) => z.name).join(", "))}</span></span></div></div>` : "";

    panel.innerHTML = `<div class="sho-st-h"><h2>${mdiSvg("solar-power-variant") || ""}${esc(this._t("pv_title"))}</h2>
        <div class="sho-pvst${tier ? " on" : ""}"><b>${esc(state)}</b>${since ? `<span>${esc(since)}</span>` : ""}</div></div>
      <div class="sho-pvfs">${flows}</div>
      <div class="sho-pvmsg ${cls}">${esc(msg)}</div>${progHtml}
      ${this._pvPauseHtml(paused)}
      <div class="sho-pvls">${rows}${noFveHtml}</div>
      ${this._pvTimeline(maxLevel || 1)}`;
    this._holdHeight(panel);
  }

  /** Casova os dnes: vyska/farba = aktivna uroven kaskady. */
  _pvTimeline(maxLevel) {
    const hist = this._pvHist;
    if (!hist || !hist.length) return "";
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const t0 = midnight.getTime(), now = Date.now(), span = 86400000;
    const W = 1000, H = 34;
    let g = "";
    for (let i = 0; i < hist.length; i++) {
      const [t, v] = hist[i];
      const start = Math.max(t0, t), end = i + 1 < hist.length ? hist[i + 1][0] : now;
      if (!v || end <= start) continue;
      const x = ((start - t0) / span) * W, w = Math.max(1, ((end - start) / span) * W);
      const h = Math.max(4, (v / Math.max(1, maxLevel)) * (H - 4));
      g += `<rect x="${x.toFixed(1)}" y="${(H - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" class="lv"><title>P1–${v}</title></rect>`;
    }
    const nx = ((now - t0) / span) * W;
    g += `<line x1="${nx.toFixed(1)}" y1="0" x2="${nx.toFixed(1)}" y2="${H}" class="now"></line>`;
    const ticks = [0, 6, 12, 18, 24].map((h) => `<span style="left:${(h / 24) * 100}%">${h}</span>`).join("");
    return `<div class="sho-pvtl"><div class="sho-leg"><b>${esc(this._t("pv_today"))}</b></div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="tl"><rect x="0" y="0" width="${W}" height="${H}" class="bg"></rect>${g}</svg>
      <div class="ticks">${ticks}</div></div>`;
  }

  _toggleStats() {
    const panel = this.querySelector(".sho-stats");
    if (!panel) return;
    if (this._statsOpen) {
      this._statsOpen = false;
      panel.hidden = true;
      panel.innerHTML = "";
      this._releaseHeight(panel);
      this._renderSummary(this._zoneData());
      return;
    }
    if (this._setOpen) this._closeSettings(true);
    if (this._pvOpen) this._togglePv();
    if (this._wuOpen) this._toggleWu();
    this._statsOpen = true;
    panel.hidden = false;
    this._renderSummary(this._zoneData());
    this._loadStats(1);                       // vzdy zacne na "Dnes"
  }

  async _loadStats(days) {
    this._statsDays = days;
    const panel = this.querySelector(".sho-stats");
    const zones = this._zoneData();
    const zoneIds = zones.map((z) => {
      const srcs = Array.isArray(z.s.sources) && z.s.sources.length
        ? z.s.sources
        : [{ key: "other", energy: z.s.energy_entities || [] }];
      return { id: z.id, name: z.name, problems: z.s.meter_problems || [], srcs: srcs.filter((x) => (x.energy || []).length) };
    });
    const energyIds = [...new Set(zoneIds.flatMap((z) => z.srcs.flatMap((x) => x.energy)))];
    if (!energyIds.length) {
      panel.innerHTML = this._statsHead() + `<div class="sho-msg">${esc(this._t("st_no_meters"))}</div>`;
      return;
    }
    panel.innerHTML = this._statsHead() + `<div class="sho-msg">${esc(this._t("ov_loading"))}</div>`;
    this._holdHeight(panel);
    const has = (id) => (this._hass.states[id] ? id : null);
    const fveId = has("sensor.smart_heating_energia_z_fve");
    const houseIds = {
      siet: has("sensor.smart_heating_energia_domu_zo_siete"),
      fve: has("sensor.smart_heating_energia_domu_z_fve"),
      bateria: has("sensor.smart_heating_energia_domu_z_baterie"),
    };
    const outdoorId = this._outdoorEntity();
    const humidity = zones.filter((z) => z.s.humidity_entity && this._hass.states[z.s.humidity_entity])
      .map((z) => ({ name: z.name, id: z.s.humidity_entity }));
    const outHum = this._zoneEntities("outdoor_humidity_entity")[0];
    if (outHum && this._hass.states[outHum]) humidity.push({ name: this._t("st_hum_out"), id: outHum });
    const hourly = days === 1;
    const DAY = 86400000;
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const start = midnight.getTime() - (days - 1) * DAY;
    const prevStart = start - days * DAY;
    try {
      // Dlhodobe statistiky (hodina/den) vznikaju az po skonceni obdobia, preto
      // dokoncene useky citame z nich a dnesok z 5-minutovych (tie su aktualne -
      // rovnako ako riadok "Spotreba dnes" v suhrne). Aktualne obdobie ide po
      // hodinach: rozdelenie sieť / FVE / batéria sa robi v kazdej hodine zvlast.
      const ids = [...energyIds, ...(fveId ? [fveId] : []), ...Object.values(houseIds).filter(Boolean),
        ...(outdoorId ? [outdoorId] : []), ...humidity.map((h) => h.id)];
      const req = {
        type: "recorder/statistics_during_period",
        statistic_ids: [...new Set(ids)],
        types: ["change", "mean"],
        units: { energy: "kWh", temperature: "°C" },
      };
      const iso = (t) => new Date(t).toISOString();
      const jobs = [
        // predchadzajuce obdobie (porovnanie): vcera po hodinach, inak po dnoch
        this._hass.callWS({ ...req, start_time: iso(prevStart), end_time: iso(start), period: hourly ? "hour" : "day" }),
        this._hass.callWS({ ...req, start_time: midnight.toISOString(), end_time: new Date().toISOString(), period: "5minute" }),
      ];
      if (!hourly) {
        jobs.push(this._hass.callWS({ ...req, start_time: iso(start), end_time: midnight.toISOString(), period: "hour" }));
      }
      const [prev, today, curPast] = await Promise.all(jobs);
      const res = {};
      const add = (src, dur) => {
        for (const [id, rows] of Object.entries(src || {})) {
          for (const r of rows || []) (res[id] = res[id] || []).push({ ...r, dur });
        }
      };
      add(prev, hourly ? 1 / 24 : 1);
      add(curPast, 1 / 24);
      add(today, 1 / 288);
      if (this._statsDays !== days || !this._statsOpen) return;   // medzicasom prepnute
      this._stats = computeStats(res, {
        zones: zoneIds, energyIds, fveId, houseIds, outdoorId, humidity, start, prevStart, hourly, days, lang: this._lang,
      });
      this._statSel = null;
      this._renderStats();
    } catch (err) {
      panel.innerHTML = this._statsHead() + `<div class="sho-msg">${esc(this._t("st_error"))}</div>`;
    }
  }

  _statsHead() {
    const d = this._statsDays || 7;
    const btn = (n, key) => `<button type="button" class="sho-per${d === n ? " on" : ""}" data-days="${n}" aria-pressed="${d === n}">${esc(this._t(key))}</button>`;
    return `<div class="sho-st-h"><h2>${mdiSvg("chart-bar") || ""}${esc(this._t("st_title"))}</h2>
      <div class="sho-pers" role="group">${btn(1, "st_today")}${btn(7, "st_7")}${btn(30, "st_30")}</div></div>`;
  }

  _renderStats() {
    const st = this._stats;
    const panel = this.querySelector(".sho-stats");
    if (!st || !panel) return;
    const L = this._lang;
    const num = (v, dec = 1) => (v == null ? "–" : (Math.round(v * 10 ** dec) / 10 ** dec).toFixed(dec).replace(".", L === "sk" ? "," : "."));
    const kwh = (v) => `${num(v)} kWh`;
    // podiel z rozdelenej casti (nerozdelene obdobie pred meranim by podiely skreslilo)
    const knownTotal = st.split ? st.split.fve + st.split.bateria + st.split.siet : 0;
    const pct = (v) => (knownTotal > 0 && v != null ? `${Math.round((v / knownTotal) * 100)} %` : "");
    const kpi = (label, val, unit, sub, cls = "") =>
      `<div class="sho-kpi"><div class="l">${esc(label)}</div><div class="v ${cls}">${val}${unit ? ` <span>${esc(unit)}</span>` : ""}</div>${sub ? `<div class="s">${sub}</div>` : ""}</div>`;
    let effSub = "";
    if (st.effDelta != null) {
      const p = Math.round(Math.abs(st.effDelta) * 100);
      effSub = st.effDelta <= 0
        ? `<span class="good">${esc(this._t("st_better", { p }))}</span>`
        : `<span class="bad">${esc(this._t("st_worse", { p }))}</span>`;
    } else if (st.eff != null) {
      effSub = esc(this._t("st_no_compare"));
    }
    const sp = st.split;
    const unknownSub = sp && sp.unknown > 0.05 ? esc(this._t("st_unknown", { kwh: kwh(sp.unknown) })) : "";
    const surplusSub = st.surplus != null && st.surplus > 0.005 ? esc(this._t("st_fve_surplus", { kwh: kwh(st.surplus) })) : "";
    const part = (v) => (sp ? num(v) : "–");
    const kpis = kpi(this._t("st_total"), num(st.total), "kWh", unknownSub) +
      kpi(this._t("st_fve"), part(sp && sp.fve), sp ? "kWh" : "", [pct(sp && sp.fve), surplusSub].filter(Boolean).join(" · "), "fve") +
      kpi(this._t("st_bat"), part(sp && sp.bateria), sp ? "kWh" : "", pct(sp && sp.bateria), "bat") +
      kpi(this._t("st_grid"), part(sp && sp.siet), sp ? "kWh" : "", pct(sp && sp.siet)) +
      kpi(this._t("st_eff"), num(st.eff, 2), st.eff == null ? "" : "kWh", effSub);

    // graf: skutocna sirka panela (bez deformacie textu), mriezka, hodnoty nad stlpcami
    const chartEl = panel.querySelector(".sho-st-chart");
    const W = Math.max(280, Math.round((chartEl && chartEl.clientWidth) || panel.clientWidth || 900));
    this._chartW = W;
    const legKeys = sp ? ["fve", "bateria", "siet", ...(sp.unknown > 0.05 ? ["unknown"] : [])] : ["unknown"];
    const legName = { fve: "st_leg_fve", bateria: "st_leg_bat", siet: "st_leg_grid", unknown: "st_leg_unknown" };
    const chart = `<div class="sho-leg"><b>${esc(this._t(st.hourly ? "st_by_hour" : "st_by_day"))}</b>
        ${legKeys.map((k) => `<span><i class="${k}"></i>${esc(this._t(legName[k]))}</span>`).join("")}</div>
      ${statsChartSvg(st, W, L)}
      <div class="sho-st-sel">${this._statSelText()}</div>`;

    // poradie izieb
    const maxZone = Math.max(0.01, ...st.ranking.map((r) => r.total));
    const rank = st.ranking.map((r) => {
      const segs = r.parts.filter((p) => p.kwh > 0).map((p) =>
        `<span class="seg ${p.key}" style="width:${((p.kwh / maxZone) * 100).toFixed(1)}%" title="${esc(this._t("src_" + p.key))} ${num(p.kwh)} kWh"></span>`).join("");
      return `<div class="sho-rk"><span>${esc(r.name)}</span><span class="bar">${segs}</span><b>${num(r.total)} kWh</b></div>`;
    }).join("");
    const usedKeys = [...new Set(st.ranking.flatMap((r) => r.parts.filter((p) => p.kwh > 0).map((p) => p.key)))];
    const rankLeg = usedKeys.map((k) => `<span><i class="seg ${k}"></i>${esc(this._t("src_" + k))}</span>`).join("");

    // kontrola meracov
    const issues = st.zones.flatMap((z) => z.problems.map((p) => ({ zone: z.name, p })));
    const meters = issues.length
      ? issues.map((x) => `<div class="sho-mt warn">${mdiSvg("alert") || ""}<span><b>${esc(x.zone)}</b><br>${esc(x.p)}</span></div>`).join("")
      : `<div class="sho-mt ok">${mdiSvg("check") || "✓"}<span>${esc(this._t("st_meters_ok"))}</span></div>`;
    const standby = this._zoneData().map((z) => {
      const ac = (z.s.sources || []).find((x) => x.key === "ac" && x.standby_kwh_dnes != null);
      return ac ? `<div class="sho-hum"><span>${esc(this._t("st_standby", { zone: z.name }))}</span><b>${esc(fmtKwh(ac.standby_kwh_dnes, this._lang))}</b></div>` : "";
    }).join("");
    const hum = (st.humidity || []).length
      ? `<div class="sho-leg sho-hum-h"><b>${esc(this._t("st_hum"))}</b></div>` +
        st.humidity.map((h) => `<div class="sho-hum"><span>${esc(h.name)}</span><b>${Math.round(h.value)} %</b></div>`).join("")
      : "";

    panel.innerHTML = this._statsHead() +
      `<div class="sho-kpis">${kpis}</div>
       <div class="sho-st-chart">${chart}</div>
       <div class="sho-st-low">
         <div><div class="sho-leg"><b>${esc(this._t("st_rank"))}</b>${rankLeg}</div>${rank}</div>
         <div><div class="sho-leg"><b>${esc(this._t("st_meters"))}</b></div>${meters}${standby}${hum}
           <div class="sho-note">${esc(this._t("st_fve_note"))}</div></div>
       </div>`;
    this._holdHeight(panel);
    this._watchChartWidth();
  }

  /** Text pod grafom: detail zvoleneho stlpca (tuknutie) alebo napoveda. */
  _statSelText() {
    const st = this._stats;
    const b = st && this._statSel != null ? st.buckets[this._statSel] : null;
    if (!b) return esc(this._t("st_tap_hint"));
    const L = this._lang;
    const n = (v) => fmtNum(v, L);
    const d = new Date(b.t);
    const when = st.hourly ? `${d.getHours()}:00–${d.getHours() + 1}:00` : `${d.getDate()}. ${d.getMonth() + 1}.`;
    const parts = [];
    if (st.split) {
      for (const [k, key] of [["fve", "st_leg_fve"], ["bateria", "st_leg_bat"], ["siet", "st_leg_grid"], ["unknown", "st_leg_unknown"]]) {
        if (b[k] > 0.005) parts.push(`${esc(this._t(key))} ${n(b[k])}`);
      }
    }
    return `<b>${esc(when)}: ${n(b.total)} kWh</b>${parts.length ? ` · ${parts.join(" · ")}` : ""}`;
  }

  /** Pri zmene sirky (otocenie mobilu, okno) graf prekresli v novej sirke. */
  _watchChartWidth() {
    if (this._chartRO || typeof ResizeObserver === "undefined") return;
    this._chartRO = new ResizeObserver(() => {
      const el = this.querySelector(".sho-st-chart");
      if (!el || !this._statsOpen || !this._stats) return;
      if (Math.abs(el.clientWidth - (this._chartW || 0)) > 40) this._renderStats();
    });
    const panel = this.querySelector(".sho-stats");
    if (panel) this._chartRO.observe(panel);
  }

  _entryId() {
    const z = this._zoneData().find((x) => x.s.config_entry_id);
    return z ? z.s.config_entry_id : null;
  }

  async _toggleSettings() {
    const panel = this.querySelector(".sho-set");
    if (this._setOpen) return this._closeSettings(true);
    this._setOpen = true;
    panel.hidden = false;
    this._renderSummary(this._zoneData());
    panel.innerHTML = `<div class="sho-msg">${esc(this._t("ov_loading"))}</div>`;
    try {
      const entryId = this._entryId();
      if (!entryId) throw new Error("no entry");
      let step = await this._hass.callApi("POST", "config/config_entries/options/flow", { handler: entryId, show_advanced_options: false });
      if (step.type === "menu") {
        step = await this._hass.callApi("POST", `config/config_entries/options/flow/${step.flow_id}`, { next_step_id: "global" });
      }
      if (step.type !== "form") throw new Error("unexpected step");
      this._flow = step;
      this._changes = {};
      this._renderSettingsPanel();
    } catch (err) {
      this._flow = null;
      panel.innerHTML = `<div class="sho-msg">${esc(this._t("ov_settings_error"))}</div>${this._settingsFooter(false)}`;
    }
  }

  _settingsFields() {
    const fields = (this._flow && this._flow.data_schema) || [];
    const out = [];
    for (const f of fields) {
      const label = I18N[`of_${f.name}`];
      if (!label) continue;                       // len polia, ktorym karta rozumie
      const sel = f.selector || {};
      if (sel.boolean || f.type === "boolean") out.push({ ...f, kind: "bool" });
      else if (sel.number || f.type === "float" || f.type === "integer") {
        const n = sel.number || {};
        out.push({ ...f, kind: "num", step: n.step && n.step !== "any" ? Number(n.step) : 0.5, min: n.min, max: n.max,
          unit: n.unit_of_measurement || "°" });
      }
    }
    return out;
  }

  _fieldValue(f) {
    return Object.prototype.hasOwnProperty.call(this._changes, f.name) ? this._changes[f.name] : f.default;
  }

  _fmtNum(v, f) {
    const dec = f.step && f.step < 1 ? 1 : 0;
    const txt = Number(v).toFixed(dec).replace(".", this._lang === "sk" ? "," : ".");
    const unit = f.unit || "°";
    if (unit === "°" || unit === "°C") return `${txt}°`;
    return `${txt} ${unit}`;
  }

  _renderHelp() {
    const panel = this.querySelector(".sho-set");
    const lang = this._helpLang || (this._lang === "sk" ? "sk" : "en");
    const open = this._helpOpen;
    const items = (HELP[lang] || HELP.en).map((h) => `<details class="sho-hlp" ${h.k === open ? "open" : ""}>
        <summary>${esc(h.t)}</summary>${h.p.map((x) => `<p>${esc(x)}</p>`).join("")}</details>`).join("");
    const lb = (l) => `<button type="button" class="sho-per${lang === l ? " on" : ""}" data-help-lang="${l}" aria-pressed="${lang === l}">${l.toUpperCase()}</button>`;
    panel.innerHTML = `<div class="sho-st-h"><h2>${esc(this._t("help_title"))}</h2><div class="sho-pers" role="group">${lb("sk")}${lb("en")}</div></div>
      <div class="sho-hlps">${items}</div>
      <div class="sho-set-f"><a class="sho-all sho-gh" href="${HELP_URL[lang] || HELP_URL.en}" target="_blank" rel="noopener noreferrer">${mdiSvg("open-in-new")}${esc(this._t("help_github"))}</a>
        <span class="sp"></span><button type="button" class="sho-btn sho-help-back">${esc(this._t("help_back"))}</button></div>`;
  }

  _renderSettingsPanel() {
    if (this._helpOpen) { this._renderHelp(); return; }
    const panel = this.querySelector(".sho-set");
    const fields = this._settingsFields();
    const isPv = (f) => f.name.startsWith("pv_") || f.name === "grid_export_negative" || f.name === "battery_charge_positive";
    const meters = fields.filter((f) => f.name.startsWith("meter_"));
    const preheat = fields.filter((f) => f.name.startsWith("preheat_"));
    const manual = fields.filter((f) => f.name.startsWith("manual_"));
    const ecoF = fields.filter((f) => f.name.startsWith("eco_"));
    const general = fields.filter((f) => !f.name.startsWith("notify_") && !isPv(f) && !f.name.startsWith("meter_") && !f.name.startsWith("preheat_") && !f.name.startsWith("manual_") && !f.name.startsWith("eco_"));
    const notify = fields.filter((f) => f.name.startsWith("notify_"));
    const pv = fields.filter(isPv);
    const fieldHtml = (f) => {
      const label = esc(this._t(`of_${f.name}`));
      if (f.kind === "bool") {
        const on = !!this._fieldValue(f);
        return `<label class="sho-f"><span>${label}</span><button type="button" class="sho-sw ${on ? "on" : ""}" role="switch" aria-checked="${on}" data-f="${esc(f.name)}"><i></i></button></label>`;
      }
      const v = this._fieldValue(f);
      return `<div class="sho-f"><span>${label}</span><span class="sho-num">
        <button type="button" data-f="${esc(f.name)}" data-d="-1">−</button><b>${v == null ? "–" : esc(this._fmtNum(v, f))}</b>
        <button type="button" data-f="${esc(f.name)}" data-d="1">+</button></span></div>`;
    };
    const q = (k) => (k ? `<button type="button" class="sho-q" data-help="${k}" aria-label="${esc(this._t("help_btn"))}">?</button>` : "");
    const group = (title, list, help) => (list.length ? `<div class="sho-grp"><div class="h">${esc(this._t(title))}${q(help)}</div>${list.map(fieldHtml).join("")}</div>` : "");
    panel.innerHTML = `<div class="sho-set-h">${mdiSvg("cog")}<span>${esc(this._t("ov_settings"))}</span>
        <button type="button" class="sho-helpbtn" data-help="start">${esc(this._t("help_btn"))}</button></div>
      <div class="sho-grps">${group("ov_grp_general", general, "general")}${group("ov_grp_pv", pv, "pv_pause")}${group("ov_grp_manual", manual, "manual")}${group("ov_grp_meters", meters, "meters")}${group("ov_grp_preheat", preheat, "preheat")}${group("ov_grp_eco", ecoF, "eco")}${group("ov_grp_notify", notify, "notify")}</div>
      ${this._settingsFooter(true)}`;
  }

  _settingsFooter(canSave) {
    const dirty = this._changes && Object.keys(this._changes).length > 0;
    return `<div class="sho-set-f">
      <a href="#" class="sho-all">${mdiSvg("open-in-new")}${esc(this._t("ov_settings_all"))}</a>
      <span class="sp"></span>
      <button type="button" class="sho-btn sho-cancel">${esc(this._t("ov_cancel"))}</button>
      ${canSave ? `<button type="button" class="sho-btn pri sho-save" ${dirty ? "" : "disabled"}>${esc(this._t("ov_save"))}</button>` : ""}
    </div>`;
  }

  _onSettingsClick(e) {
    const t = e.target;
    const hq = t.closest("[data-help]");
    if (hq) { this._helpOpen = hq.dataset.help; this._renderHelp(); return; }
    const hl = t.closest("[data-help-lang]");
    if (hl) { this._helpLang = hl.dataset.helpLang; this._renderHelp(); return; }
    if (t.closest(".sho-help-back")) { this._helpOpen = null; this._renderSettingsPanel(); return; }
    if (t.closest(".sho-gh")) return;
    if (t.closest(".sho-all")) {
      e.preventDefault();
      this._closeSettings(true);
      history.pushState(null, "", "/config/integrations/integration/smart_heating");
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      return;
    }
    if (t.closest(".sho-cancel")) return this._closeSettings(true);
    if (t.closest(".sho-save")) return this._saveSettings();
    const ctl = t.closest("[data-f]");
    if (!ctl || !this._flow) return;
    const f = this._settingsFields().find((x) => x.name === ctl.dataset.f);
    if (!f) return;
    if (f.kind === "bool") this._changes[f.name] = !this._fieldValue(f);
    else {
      let v = Number(this._fieldValue(f) || 0) + Number(ctl.dataset.d) * f.step;
      if (f.min != null) v = Math.max(Number(f.min), v);
      if (f.max != null) v = Math.min(Number(f.max), v);
      this._changes[f.name] = Math.round(v * 100) / 100;
    }
    this._renderSettingsPanel();
  }

  async _saveSettings() {
    if (!this._flow) return;
    const payload = {};
    // vsetky polia s aktualnou hodnotou (default = sucasne nastavenie) + zmeny
    for (const f of this._flow.data_schema || []) {
      if (Object.prototype.hasOwnProperty.call(f, "default")) payload[f.name] = f.default;
    }
    Object.assign(payload, this._changes);
    const panel = this.querySelector(".sho-set");
    const btn = panel.querySelector(".sho-save");
    if (btn) { btn.disabled = true; btn.textContent = this._t("ov_saving"); }
    try {
      await this._hass.callApi("POST", `config/config_entries/options/flow/${this._flow.flow_id}`, payload);
      this._flow = null;
      panel.innerHTML = `<div class="sho-msg">${esc(this._t("ov_saved"))}</div>`;
      setTimeout(() => this._closeSettings(false), 2500);
    } catch (err) {
      panel.innerHTML = `<div class="sho-msg">${esc(this._t("ov_settings_error"))}</div>${this._settingsFooter(false)}`;
    }
  }

  _closeSettings(abort) {
    const flow = this._flow;
    this._flow = null;
    this._changes = {};
    this._setOpen = false;
    const panel = this.querySelector(".sho-set");
    if (panel) { panel.hidden = true; panel.innerHTML = ""; }
    if (abort && flow && this._hass) {
      Promise.resolve(this._hass.callApi("DELETE", `config/config_entries/options/flow/${flow.flow_id}`)).catch(() => {});
    }
    this._renderSummary(this._zoneData());
  }

  // ------------------------------------------------------------------ historia

  _maybeFetch(zones) {
    const hass = this._hass;
    if (!hass || typeof hass.callWS !== "function" || this._loading) return;
    const now = Date.now();
    const jobs = [];
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);

    const outdoor = this._outdoorEntity();
    const pressure = this._zoneEntities("outdoor_pressure_entity")[0];
    if (outdoor && hass.states[outdoor] && now - this._outdoorFetchedAt > OVERVIEW_REFRESH_MS) {
      const start = Math.min(midnight.getTime(), now - 3 * 3600 * 1000);
      const histIds = [outdoor, ...(pressure && hass.states[pressure] ? [pressure] : [])];
      jobs.push(
        hass.callWS({
          type: "history/history_during_period",
          start_time: new Date(start).toISOString(),
          end_time: new Date(now).toISOString(),
          entity_ids: histIds,
          minimal_response: true,
          no_attributes: true,
          significant_changes_only: false,
        }).then((res) => {
          const rows = (res && res[outdoor]) || [];
          const series = rows
            .map((r) => [tsOf(r.lu ?? r.last_updated ?? r.lc ?? r.last_changed), num(r.s ?? r.state)])
            .filter(([t, v]) => !isNaN(t) && v != null);
          const today = series.filter(([t]) => t >= midnight.getTime()).map(([, v]) => v);
          if (series.length && series[0][0] < midnight.getTime()) today.push(lastBefore(series, midnight.getTime()));
          const pRows = (pressure && res && res[pressure]) || [];
          const pSeries = pRows
            .map((r) => [tsOf(r.lu ?? r.last_updated ?? r.lc ?? r.last_changed), num(r.s ?? r.state)])
            .filter(([t, v]) => !isNaN(t) && v != null);
          this._outdoorHist = {
            p3h: pSeries.length ? lastBefore(pSeries, now - 3 * 3600 * 1000) : null,
            ago3h: lastBefore(series, now - 3 * 3600 * 1000),
            min: today.length ? Math.min(...today) : null,
            max: today.length ? Math.max(...today) : null,
          };
          this._outdoorOk = true;
        }).catch(() => { this._outdoorOk = false; })
          .finally(() => { this._outdoorFetchedAt = retryAt(this._outdoorOk); })
      );
    }

    if (zones.length && now - this._runtimeFetchedAt > OVERVIEW_REFRESH_MS) {
      // Od 0.16.2 ma kazda zona binary_sensor ..._v_chode - jeho historia je bez
      // atributov a drobna. Starsie verzie: historia climate s atributmi.
      const useBinary = zones.every((z) => hass.states[eid(z.id, "binary_sensor", "v_chode")]);
      const ids = zones.map((z) => (useBinary ? eid(z.id, "binary_sensor", "v_chode") : eid(z.id, "climate")));
      const onAction = {};
      zones.forEach((z, i) => { onAction[ids[i]] = (z.s.season || z.c.sezona) === "Chladenie" ? "cooling" : "heating"; });
      jobs.push(
        hass.callWS({
          type: "history/history_during_period",
          start_time: midnight.toISOString(),
          end_time: new Date(now).toISOString(),
          entity_ids: ids,
          minimal_response: useBinary,
          no_attributes: useBinary,
          significant_changes_only: false,
        }).then((res) => {
          this._runtime = runtimeUnion(res || {}, ids, midnight.getTime(), now, useBinary ? onAction : null);
          this._runtimeOk = true;
        }).catch(() => { this._runtimeOk = false; })
          .finally(() => { this._runtimeFetchedAt = retryAt(this._runtimeOk); })
      );
    }

    if (!jobs.length) return;
    this._loading = true;
    Promise.allSettled(jobs).then(() => {
      this._loading = false;
      const z = this._zoneData();
      this._renderOutdoor(z);
      this._renderSummary(z);
    });
  }
}

/** Po chybe skusi znova o 2 minuty, inak az o OVERVIEW_REFRESH_MS. */
function retryAt(ok) {
  return ok ? Date.now() : Date.now() - OVERVIEW_REFRESH_MS + 2 * 60 * 1000;
}

function lastBefore(series, t) {
  let v = null;
  for (const [ts, val] of series) {
    if (ts <= t) v = val;
    else break;
  }
  return v;
}

/** Minuty dnes, ked aspon jedna zona kurila / chladila (zjednotenie, nie sucet). */
function runtimeUnion(res, ids, t0, t1, onAction) {
  const minutes = Math.max(1, Math.ceil((t1 - t0) / 60000));
  const heat = new Uint8Array(minutes);
  const cool = new Uint8Array(minutes);
  for (const id of ids) {
    const rows = res[id] || [];
    let action = null;
    let since = null;
    const mark = (arr, a, b) => {
      const i0 = Math.max(0, Math.round((a - t0) / 60000));
      const i1 = Math.min(minutes, Math.round((b - t0) / 60000));
      for (let i = i0; i < i1; i++) arr[i] = 1;
    };
    const flush = (until) => {
      if (since == null) return;
      if (action === "heating") mark(heat, since, until);
      if (action === "cooling") mark(cool, since, until);
    };
    for (const r of rows) {
      const t = Math.max(t0, tsOf(r.lu ?? r.last_updated ?? r.lc ?? r.last_changed));
      if (isNaN(t)) continue;
      let next = action;
      if (onAction) {
        const s = r.s ?? r.state;
        next = s === "on" ? onAction[id] : "idle";
      } else {
        const attrs = r.a || r.attributes;
        if (attrs && "hvac_action" in attrs) next = attrs.hvac_action;
      }
      if (next !== action) {
        flush(t);
        action = next;
        since = t;
      } else if (since == null) {
        since = t;
      }
    }
    flush(t1);
  }
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  return { heat: sum(heat), cool: sum(cool) };
}

// ============================================================== KARTA AUDIT KURENIA

const AUDIT_COLORS = ["#4fa3ff", "#ff8a3d", "#2fbf9b", "#f2b84b", "#ee7fac", "#9887ef", "#e5484d", "#8bc34a"];
const AUDIT_CATS = ["krb", "tariff", "away", "floor", "off"];

/** Kategoria dovodu (text stavu zony v SK alebo EN) - co brzdilo kurenie. */
function auditReasonCat(text) {
  const s = String(text || "");
  if (/krb|fireplace/i.test(s)) return "krb";
  if (/tarif/i.test(s)) return "tariff";
  if (/podlah|floor/i.test(s) && /STOP|chladne|cooling down/i.test(s)) return "floor";
  if (/nikto doma|nobody home|dovolenka|holiday/i.test(s)) return "away";
  if (/Vypnut|Off mode|off until|ručne|manually/i.test(s)) return "off";
  return "normal";
}

/** Useky historie [od, do, stav] orezane na <t0, t1>. */
function auditSegments(rows, t0, t1) {
  const out = [];
  let cur = null, since = null;
  for (const r of rows || []) {
    const t = Math.max(t0, tsOf(r.lu ?? r.last_updated ?? r.lc ?? r.last_changed));
    if (isNaN(t) || t > t1) continue;
    const s = r.s ?? r.state;
    if (since != null && s !== cur) { if (t > since) out.push([since, t, cur]); since = t; cur = s; }
    else if (since == null) { since = t; cur = s; }
  }
  if (since != null && t1 > since) out.push([since, t1, cur]);
  return out;
}

/** Datum sezony: 1. september (kurenarska sezona sep - maj). */
function auditSeasonStart(now = new Date()) {
  const y = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;   // od augusta nova sezona
  return new Date(y, 8, 1).getTime();
}

/** Usek [a, b) rozdeli po hodinach a zavola fn(hodina_start, ms). */
function auditSplitHours(a, b, fn) {
  let t = a;
  while (t < b) {
    const h = new Date(t); h.setMinutes(0, 0, 0);
    const next = Math.min(b, h.getTime() + 3600000);
    fn(h.getTime(), next - t);
    t = next;
  }
}

/** Zlucenie intervalov [a, b] (kurenie domu = aspon jedna izba). */
function auditMerge(spans) {
  const s = spans.slice().sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [a, b] of s) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Vypocet auditu (cista funkcia - testovatelna).
 * stats: recorder/statistics_during_period (o.period "hour" pre 7/30 dni, "day" pre sezonu),
 * hist: history bez atributov (moze chybat - sezona), prevStats: denne statistiky
 * predchadzajuceho obdobia (o.prevStart - o.prevEnd).
 * o.zones: [{id, name, energy: [...], tempId, targetId, onId, reasonId, hoursId, problems}]
 * o.bucket: "day" (stlpec = den) alebo "month" (stlpec = mesiac). */
function computeAudit(stats, hist, o) {
  const DAY = 86400000;
  const t0 = o.start, t1 = o.end;
  const month = o.bucket === "month";
  const rowDays = o.period === "day" ? 1 : 1 / 24;        // dlzka jedneho riadku statistik v dnoch
  const rowsOf = (id) => (id && stats && stats[id]) || [];
  const inRange = (r) => { const t = tsOf(r.start); return t >= t0 && t < t1; };
  const d0 = new Date(t0);
  const bIdx = (t) => {
    const d = new Date(t);
    if (month) return (d.getFullYear() - d0.getFullYear()) * 12 + d.getMonth() - d0.getMonth();
    d.setHours(0, 0, 0, 0);
    return Math.round((d.getTime() - t0) / DAY);
  };
  const days = [];
  const nB = month ? bIdx(t1 - 1) + 1 : o.days;
  for (let i = 0; i < nB; i++) {
    const t = month ? new Date(d0.getFullYear(), d0.getMonth() + i, 15, 12).getTime() : t0 + i * DAY + 43200000;
    days.push({ t, byZone: {}, total: 0, outSum: 0, outN: 0, out: null, hdd: 0 });
  }
  // vonku: priemer stlpca a stupnodni
  let hdd = 0;
  for (const r of rowsOf(o.outdoorId)) {
    if (!inRange(r) || r.mean == null) continue;
    const v = Number(r.mean);
    const h = Math.max(0, HDD_BASE - v) * rowDays;
    hdd += h;
    const b = days[bIdx(tsOf(r.start))];
    if (b) { b.outSum += v; b.outN++; b.hdd += h; }
  }
  for (const b of days) b.out = b.outN ? b.outSum / b.outN : null;
  const fve = o.fveId ? rowsOf(o.fveId).filter(inRange).reduce((a, r) => a + Math.max(0, Number(r.change) || 0), 0) : null;

  // Cas kurenia: zo statistik senzorov hodiny_kurenia (drzia sa dlhodobo) alebo z historie
  // stavov v_chode (len ~10-15 dni). Berie sa zdroj, ktory pokryva dlhsie obdobie.
  let h0 = t1;
  if (hist) {
    for (const z of o.zones) {
      const r = (hist[z.onId] || [])[0];
      const t = r ? tsOf(r.lu ?? r.last_updated ?? r.lc ?? r.last_changed) : NaN;
      if (!isNaN(t)) h0 = Math.min(h0, Math.max(t0, t));
    }
  }
  let s0 = t1;
  for (const id of [o.houseHoursId, ...o.zones.map((z) => z.hoursId)]) {
    for (const r of rowsOf(id)) if (inRange(r) && r.change != null) { s0 = Math.min(s0, tsOf(r.start)); break; }
  }
  const useStats = s0 < t1 && (t1 - s0) >= (t1 - h0) - 3600000;
  const c0 = useStats ? s0 : (h0 < t1 ? h0 : t0);      // zaciatok pokrytia casu kurenia
  const coverMs = Math.max(3600000, t1 - c0);
  const coverDays = coverMs / DAY;
  const noHeat = !hist && !useStats;                   // sezona pred prvymi statistikami hodin kurenia
  // mapa kurenia (den x hodina, minuty) - len pre dni; null = bez dat
  const mapOf = () => (month ? null : days.map(() => new Array(24).fill(null)));
  const mapAdd = (m, hourT, ms) => {
    if (!m || hourT < t0 || hourT >= t1) return;
    const row = m[bIdx(hourT)];
    if (!row) return;
    const h = new Date(hourT).getHours();
    row[h] = (row[h] || 0) + ms / 60000;
  };
  const mapZero = (m, a, b) => {               // pokryte hodiny bez kurenia = 0 (nie "bez dat")
    if (!m) return;
    auditSplitHours(Math.max(a, t0), Math.min(b, t1), (ht) => {
      const row = m[bIdx(ht)];
      if (row && row[new Date(ht).getHours()] == null) row[new Date(ht).getHours()] = 0;
    });
  };
  const fromStats = (id, perBucket, m) => {
    let sum = 0;
    for (const r of rowsOf(id)) {
      if (!inRange(r) || r.change == null) continue;
      const v = Math.max(0, Number(r.change) || 0);
      sum += v;
      const st = tsOf(r.start);
      if (perBucket && perBucket[bIdx(st)] != null) perBucket[bIdx(st)] += v;
      if (m && o.period !== "day") { mapZero(m, st, st + 3600000); mapAdd(m, st, v * 3600000); }
    }
    return sum;
  };
  const fromSpans = (spans, perBucket, m) => {
    let ms = 0;
    mapZero(m, h0, t1);
    for (const [a, b] of spans) {
      ms += b - a;
      auditSplitHours(a, b, (ht, part) => {
        if (perBucket && perBucket[bIdx(ht)] != null) perBucket[bIdx(ht)] += part / 3600000;
        mapAdd(m, ht, part);
      });
    }
    return ms / 3600000;
  };
  const onSpans = {};
  for (const z of o.zones) {
    onSpans[z.id] = hist ? auditSegments(hist[z.onId], t0, t1).filter(([, , s]) => s === "on").map(([a, b]) => [a, b]) : [];
  }

  let total = 0, comfortOk = 0, comfortN = 0;
  const heatMaps = {};
  const rows = o.zones.map((z, zi) => {
    const daily = days.map(() => ({ kwh: 0, tSum: 0, tN: 0, cSum: 0, cN: 0, heatH: 0 }));
    let kwh = 0;
    for (const id of z.energy || []) {
      for (const r of rowsOf(id)) {
        if (!inRange(r) || r.change == null) continue;
        const v = Number(r.change);
        if (isNaN(v)) continue;
        kwh += v;
        const bi = bIdx(tsOf(r.start));
        if (days[bi]) {
          days[bi].byZone[z.id] = (days[bi].byZone[z.id] || 0) + v; days[bi].total += v;
          daily[bi].kwh += v;
        }
      }
    }
    total += kwh;
    // teplota vs ciel (hodinove / denne priemery)
    const target = {};
    for (const r of rowsOf(z.targetId)) {
      if (!inRange(r) || r.mean == null) continue;
      target[tsOf(r.start)] = Number(r.mean);
      const d = daily[bIdx(tsOf(r.start))];
      if (d) { d.cSum += Number(r.mean); d.cN++; }
    }
    let n = 0, sum = 0, dev = 0, below = 0, above1 = 0, nT = 0;
    for (const r of rowsOf(z.tempId)) {
      if (!inRange(r) || r.mean == null) continue;
      const t = Number(r.mean);
      n++; sum += t;
      const d = daily[bIdx(tsOf(r.start))];
      if (d) { d.tSum += t; d.tN++; }
      const c = target[tsOf(r.start)];
      if (c == null) continue;
      nT++; dev += t - c;
      if (t < c - DELTA_OK) below++;
      if (t > c + 1) above1++;
    }
    // z dennych priemerov by komfort klamal (priemer skryje ranne poklesy) - len pri hodinovych
    if (o.period === "day") { below = 0; above1 = 0; } else { comfortOk += nT - below; comfortN += nT; }
    const hourly = o.period !== "day";
    // cas kurenia a zapnutia
    const perB = days.map(() => 0);
    const m = mapOf();
    const heatH = useStats ? fromStats(z.hoursId, perB, m) : fromSpans(onSpans[z.id], perB, m);
    perB.forEach((v, i) => { daily[i].heatH = v; });
    heatMaps[z.id] = m;
    let starts = null;
    if (hist) {
      starts = 0;
      let prev = null;
      for (const [, , s] of auditSegments(hist[z.onId], t0, t1)) {
        if (s === "on" && prev !== null && prev !== "on") starts++;
        prev = s;
      }
    }
    const histCover = Math.max(3600000, t1 - (h0 < t1 ? h0 : t0)) / DAY;
    // co brzdilo kurenie (cas podla kategorie dovodu)
    const cats = {};
    let catMs = 0;
    if (hist) {
      for (const [a, b, s] of auditSegments(hist[z.reasonId], t0, t1)) {
        if (s == null || s === "unavailable" || s === "unknown") continue;
        const k = auditReasonCat(s);
        cats[k] = (cats[k] || 0) + (b - a);
        catMs += b - a;
      }
    }
    const share = {};
    for (const k of [...AUDIT_CATS, "normal"]) share[k] = catMs > 0 ? (cats[k] || 0) / catMs : 0;
    return {
      id: z.id, name: z.name, color: AUDIT_COLORS[zi % AUDIT_COLORS.length], kwh,
      avg: n ? sum / n : null, dev: nT ? dev / nT : null,
      below: nT && hourly ? below / nT : null, above1: nT && hourly ? above1 / nT : null,
      heatH: noHeat ? null : heatH, heatShare: noHeat ? null : heatH * 3600000 / coverMs,
      startsPerDay: starts == null ? null : starts / histCover,
      cats: share, catKnown: catMs > 0, problems: z.problems || [],
      daily: daily.map((d) => ({ kwh: d.kwh, temp: d.tN ? d.tSum / d.tN : null, target: d.cN ? d.cSum / d.cN : null, heatH: d.heatH })),
    };
  });
  for (const r of rows) r.share = total > 0 ? r.kwh / total : 0;
  const withCats = rows.filter((r) => r.catKnown);
  const blockers = {};
  for (const k of [...AUDIT_CATS, "normal"]) {
    blockers[k] = withCats.length ? withCats.reduce((a, r) => a + r.cats[k], 0) / withCats.length : 0;
  }
  // dom = aspon jedna izba kurila
  const houseB = days.map(() => 0);
  const houseMap = mapOf();
  const heatHouse = useStats && rowsOf(o.houseHoursId).length
    ? fromStats(o.houseHoursId, houseB, houseMap)
    : fromSpans(auditMerge(Object.values(onSpans).flat()), houseB, houseMap);
  heatMaps._dom = houseMap;
  days.forEach((d, i) => { d.heatH = houseB[i]; });
  // predchadzajuce obdobie (denne statistiky): spotreba a kWh / stupnoden
  let prev = null;
  if (o.prevStats) {
    const pIn = (r) => { const t = tsOf(r.start); return t >= o.prevStart && t < o.prevEnd; };
    const prow = (id) => (o.prevStats[id] || []).filter((r) => pIn(r));
    let pTotal = 0;
    const seen = new Set();
    for (const z of o.zones) {
      for (const id of z.energy || []) {
        for (const r of prow(id)) {
          if (r.change == null) continue;
          pTotal += Number(r.change) || 0;
          seen.add(new Date(tsOf(r.start)).toDateString());
        }
      }
    }
    let pHdd = 0;
    for (const r of prow(o.outdoorId)) if (r.mean != null) pHdd += Math.max(0, HDD_BASE - Number(r.mean));
    const span = Math.round((o.prevEnd - o.prevStart) / DAY);
    // porovnanie len ked predchadzajuce obdobie ma data aspon za 80 % dni
    if (span > 0 && seen.size >= span * 0.8) {
      prev = { total: pTotal, hdd: pHdd, eff: pHdd >= 1 ? pTotal / pHdd : null };
    }
  }
  // odporucania
  const recs = [];
  for (const r of rows) for (const p of r.problems) recs.push({ level: "warn", key: "au_rec_problem", vars: { zone: r.name, problem: p } });
  for (const r of rows) {
    if (r.below != null && Math.round(r.below * 100) >= 10) {     // rovnako ako zobrazene percento
      const t = r.cats.tariff || 0;
      recs.push(t >= 0.1
        ? { level: "warn", key: "au_rec_below_tariff", vars: { zone: r.name, p: Math.round(r.below * 100), t: Math.round(t * 100) } }
        : { level: "warn", key: "au_rec_below", vars: { zone: r.name, p: Math.round(r.below * 100) } });
    }
  }
  for (const r of rows) {
    if (r.above1 != null && r.above1 >= 0.5 && r.heatShare != null && r.heatShare < 0.05) {
      const h = Math.round(r.heatShare * 100);
      recs.push({ level: "info", key: "au_rec_warm", vars: { zone: r.name, h: h < 1 ? "<1" : h } });
    }
    if (r.startsPerDay != null && r.startsPerDay > 30) recs.push({ level: "info", key: "au_rec_cycles", vars: { zone: r.name, n: Math.round(r.startsPerDay) } });
  }
  const eff = hdd >= 1 ? total / hdd : null;
  if (prev && prev.eff != null && eff != null && eff > prev.eff * 1.15) {
    recs.push({ level: "info", key: "au_rec_eff_worse", vars: { p: Math.round((eff / prev.eff - 1) * 100) } });
  }
  const top = rows.slice().sort((a, b) => b.share - a.share)[0];
  if (top && rows.length > 2 && top.share >= 0.35) recs.push({ level: "info", key: "au_rec_top", vars: { zone: top.name, p: Math.round(top.share * 100) } });
  if (!recs.length) recs.push({ level: "ok", key: "au_rec_ok", vars: {} });
  return {
    bucket: month ? "month" : "day", period: o.period || "hour",
    total, fve, hdd, eff, prev,
    comfort: comfortN ? comfortOk / comfortN : null,
    heatH: noHeat ? null : heatHouse, heatSrc: useStats ? "stats" : hist ? "hist" : null,
    histDays: c0 > t0 + 3600000 ? Math.max(1, Math.round(coverDays)) : null,
    rows, blockers, days, recs, heatMaps,
  };
}

/** Popis stlpca: den v tyzdni (7 dni), datum (30 dni) alebo mesiac (sezona). */
function auditLabel(au, i, lang, long) {
  const dt = new Date(au.days[i].t);
  if (au.bucket === "month") {
    const mo = lang === "sk" ? ["jan", "feb", "mar", "apr", "máj", "jún", "júl", "aug", "sep", "okt", "nov", "dec"]
      : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return long ? `${mo[dt.getMonth()]} ${dt.getFullYear()}` : mo[dt.getMonth()];
  }
  const wd = lang === "sk" ? ["Ne", "Po", "Ut", "St", "Št", "Pi", "So"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  if (long) return `${wd[dt.getDay()]} ${dt.getDate()}. ${dt.getMonth() + 1}.`;
  return au.days.length <= 7 ? wd[dt.getDay()] : `${dt.getDate()}.${dt.getMonth() + 1}.`;
}

/** Spolocny ramec grafu: osi, mriezka, popisy stlpcov, ciara vonkajsej/izbovej teploty. */
function auditFrame(au, W, H, lang, sel, max, opts = {}) {
  const padL = 34, padB = 20, padT = 8, padR = opts.line ? 30 : 0;
  const step = niceStep(Math.max(0.1, max));
  const top = Math.ceil(Math.max(0.1, max) / step) * step;
  const n = au.days.length;
  const slot = (W - padL - padR) / n;
  const bw = Math.max(3, Math.min(au.bucket === "month" ? 40 : 22, slot * 0.66));
  const y = (v) => padT + (H - padT - padB) * (1 - v / top);
  let g = "";
  for (let v = 0; v <= top + 1e-9; v += step) {
    g += `<line x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="gl"/>` +
      `<text x="${padL - 4}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" class="ax">${esc(opts.fmt ? opts.fmt(v) : fmtShort(v, lang))}</text>`;
  }
  const every = n <= 10 ? 1 : Math.ceil(n / 8);
  const xOf = (i) => padL + i * slot + (slot - bw) / 2;
  let labels = "", hits = "";
  for (let i = 0; i < n; i++) {
    if ((n - 1 - i) % every === 0) {          // od posledneho stlpca, aby sa popisy neprekryvali
      labels += `<text x="${(xOf(i) + bw / 2).toFixed(1)}" y="${H - 5}" text-anchor="middle" class="ax${sel === i ? " on" : ""}">${esc(auditLabel(au, i, lang))}</text>`;
    }
    hits += `<rect x="${(padL + i * slot).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}" class="hit${sel === i ? " on" : ""}" data-i="${i}"/>`;
  }
  // ciary teplot (prava os v °C): [{values, cls}]
  let lines = "";
  if (opts.line) {
    const all = opts.line.flatMap((l) => l.values).filter((v) => v != null);
    if (all.length) {
      let lo = Math.floor(Math.min(...all)), hi = Math.ceil(Math.max(...all));
      if (hi - lo < 4) { const mid = (hi + lo) / 2; lo = Math.floor(mid - 2); hi = Math.ceil(mid + 2); }
      const yl = (v) => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));
      for (const l of opts.line) {
        let d = "", pen = false;
        l.values.forEach((v, i) => {
          if (v == null) { pen = false; return; }
          d += `${pen ? "L" : "M"}${(xOf(i) + bw / 2).toFixed(1)},${yl(v).toFixed(1)}`;
          pen = true;
        });
        if (d) lines += `<path d="${d}" class="${l.cls}" fill="none"/>`;
        l.values.forEach((v, i) => { if (v != null && n <= 12) lines += `<circle cx="${(xOf(i) + bw / 2).toFixed(1)}" cy="${yl(v).toFixed(1)}" r="2.2" class="${l.cls}-dot"/>`; });
      }
      lines += `<text x="${W - padR + 4}" y="${(yl(hi) + 3.5).toFixed(1)}" class="ax">${esc(fmtNum(hi, lang, 0))}°</text>` +
        `<text x="${W - padR + 4}" y="${(yl(lo) + 3.5).toFixed(1)}" class="ax">${esc(fmtNum(lo, lang, 0))}°</text>`;
    }
  }
  return { y, xOf, bw, grid: g, labels, hits, lines };
}

/** SVG graf spotreby, stlpce poskladane z izieb, ciara = priemerna vonkajsia teplota. */
function auditChartSvg(au, W, lang, sel, hidden) {
  const H = 160;
  const rows = au.rows.filter((r) => !(hidden && hidden.has(r.id)));
  const sum = (d) => rows.reduce((a, r) => a + (d.byZone[r.id] || 0), 0);
  const outs = au.days.map((d) => d.out);
  const hasOut = outs.some((v) => v != null);
  const f = auditFrame(au, W, H, lang, sel, Math.max(...au.days.map(sum)),
    hasOut ? { line: [{ values: outs, cls: "out" }] } : {});
  let bars = "";
  au.days.forEach((d, i) => {
    let acc = 0;
    for (const r of rows) {
      const v = d.byZone[r.id] || 0;
      if (v <= 0) continue;
      const y1 = f.y(acc + v), y0 = f.y(acc);
      bars += `<rect x="${f.xOf(i).toFixed(1)}" y="${y1.toFixed(1)}" width="${f.bw.toFixed(1)}" height="${Math.max(0.5, y0 - y1 - 1).toFixed(1)}" fill="${r.color}" rx="1.5"/>`;
      acc += v;
    }
  });
  return `<svg class="sha-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">${f.grid}${bars}${f.lines}${f.labels}${f.hits}</svg>`;
}

/** Detail izby: kWh po stlpcoch + priemerna teplota a ciel (prava os). */
function auditRoomSvg(au, r, W, lang, sel) {
  const H = 150;
  const f = auditFrame(au, W, H, lang, sel, Math.max(...r.daily.map((d) => d.kwh)), {
    line: [{ values: r.daily.map((d) => d.target), cls: "tgt" }, { values: r.daily.map((d) => d.temp), cls: "tmp" }],
  });
  let bars = "";
  r.daily.forEach((d, i) => {
    if (d.kwh <= 0) return;
    const y1 = f.y(d.kwh);
    bars += `<rect x="${f.xOf(i).toFixed(1)}" y="${y1.toFixed(1)}" width="${f.bw.toFixed(1)}" height="${Math.max(0.5, f.y(0) - y1).toFixed(1)}" fill="${r.color}" opacity=".75" rx="1.5"/>`;
  });
  return `<svg class="sha-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">${f.grid}${bars}${f.lines}${f.labels}${f.hits}</svg>`;
}

/** Hodiny kurenia po stlpcoch (izba alebo dom). */
function auditHoursSvg(au, values, color, W, lang, sel) {
  const H = 110;
  const f = auditFrame(au, W, H, lang, sel, Math.max(...values), { fmt: (v) => `${fmtShort(v, lang)} h` });
  let bars = "";
  values.forEach((v, i) => {
    if (v <= 0) return;
    const y1 = f.y(v);
    bars += `<rect x="${f.xOf(i).toFixed(1)}" y="${y1.toFixed(1)}" width="${f.bw.toFixed(1)}" height="${Math.max(0.5, f.y(0) - y1).toFixed(1)}" fill="${color}" rx="1.5"/>`;
  });
  return `<svg class="sha-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">${f.grid}${bars}${f.labels}${f.hits}</svg>`;
}

/** Mapa kurenia: riadok = den, stlpec = hodina, sytost = minuty kurenia v hodine. */
function auditHeatmapSvg(au, map, W, lang) {
  if (!map) return "";
  const n = map.length;
  const padL = n <= 7 ? 68 : 40, padT = 14;          // 7 dni: "Po 7. 12.", 30 dni: "7.12."
  const ch = n <= 7 ? 16 : 9;
  const cw = (W - padL) / 24;
  const H = padT + n * ch + 2;
  let s = "";
  for (let h = 0; h < 24; h += 3) {
    s += `<text x="${(padL + h * cw + cw / 2).toFixed(1)}" y="10" text-anchor="middle" class="ax">${h}</text>`;
  }
  const every = n <= 10 ? 1 : 3;
  map.forEach((row, i) => {
    const y = padT + i * ch;
    if ((n - 1 - i) % every === 0) {
      s += `<text x="${padL - 4}" y="${(y + ch / 2 + 3.5).toFixed(1)}" text-anchor="end" class="ax">${esc(auditLabel(au, i, lang, n <= 7))}</text>`;
    }
    row.forEach((m, h) => {
      const x = padL + h * cw;
      if (m == null) {
        s += `<rect x="${(x + 0.5).toFixed(1)}" y="${(y + 0.5).toFixed(1)}" width="${(cw - 1).toFixed(1)}" height="${(ch - 1).toFixed(1)}" class="hm-na" rx="1.5"/>`;
        return;
      }
      const a = Math.min(1, m / 60);
      const tip = `${auditLabel(au, i, lang, true)} ${String(h).padStart(2, "0")}:00 – ${Math.round(m)} min`;
      s += `<rect x="${(x + 0.5).toFixed(1)}" y="${(y + 0.5).toFixed(1)}" width="${(cw - 1).toFixed(1)}" height="${(ch - 1).toFixed(1)}" rx="1.5" ` +
        `class="hm" fill-opacity="${a < 0.02 ? 0 : (0.15 + 0.85 * a).toFixed(2)}"><title>${esc(tip)}</title></rect>`;
    });
  });
  return `<svg class="sha-hm" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">${s}</svg>`;
}

class SmartHeatingAudit extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._data = null;
    this._fetchedAt = 0;
    this._loading = false;
    this._sel = null;
    this._room = null;
    // skryte izby v grafe (pamata sa v prehliadaci)
    let hidden = [];
    try { hidden = JSON.parse(localStorage.getItem("smart-heating-audit-hidden") || "[]"); } catch (_) { hidden = []; }
    this._hidden = new Set(Array.isArray(hidden) ? hidden : []);
  }

  setConfig(config) {
    if (config.zones != null && !Array.isArray(config.zones)) {
      throw new Error("smart-heating-audit: 'zones' must be a list of zone_id");
    }
    this._config = config || {};
    const d = this._config.days;
    this._days = d === "season" ? "season" : [7, 30].includes(Number(d)) ? Number(d) : 7;
    this._fetchedAt = 0;
    if (this._hass) this._render();
  }

  get _lang() {
    return resolveLang(this._hass, this._config.language);
  }

  _t(key, vars) {
    return translate(this._lang, key, vars);
  }

  set hass(hass) {
    if (deferWhileHidden(this, hass)) return;
    const first = !this._hass;
    this._hass = hass;
    if (first || !this.querySelector(".sha-root")) this._render();
    this._maybeFetch();
  }

  getCardSize() { return 10; }

  getGridOptions() { return { columns: "full", min_columns: 6 }; }

  static getStubConfig() { return { type: "custom:smart-heating-audit" }; }

  _zones() {
    const all = findZones(this._hass);
    const want = Array.isArray(this._config.zones) && this._config.zones.length ? this._config.zones.map(String) : null;
    return (want ? all.filter((z) => want.includes(z.zone_id)) : all).map((z) => {
      const s = this._hass.states[eid(z.zone_id, "sensor", "stav")];
      const a = (s && s.attributes) || {};
      const srcs = Array.isArray(a.sources) && a.sources.length ? a.sources : [{ energy: a.energy_entities || [] }];
      return {
        id: z.zone_id, name: z.name,
        energy: [...new Set(srcs.flatMap((x) => x.energy || []))],
        tempId: eid(z.zone_id, "sensor", "teplota"), targetId: eid(z.zone_id, "sensor", "ciel"),
        onId: eid(z.zone_id, "binary_sensor", "v_chode"), reasonId: eid(z.zone_id, "sensor", "stav"),
        hoursId: eid(z.zone_id, "sensor", "hodiny_kurenia"),
        problems: [...(a.problemy || []), ...(a.meter_problems || [])],
        outdoor: a.outdoor_entity,
      };
    });
  }

  _maybeFetch(force) {
    const hass = this._hass;
    if (!hass || typeof hass.callWS !== "function" || this._loading) return;
    if (!force && Date.now() - this._fetchedAt < STATS_REFRESH_MS) return;
    const zones = this._zones();
    if (!zones.length) return;
    this._loading = true;
    this._fetchedAt = Date.now();
    const mode = this._days;
    const season = mode === "season";
    const DAY = 86400000;
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const start = season ? auditSeasonStart() : midnight.getTime() - (mode - 1) * DAY;
    const end = Date.now();
    // predchadzajuce obdobie: rovnako dlhe pred nim (sezona: ta ista cast minulej sezony)
    const prevStart = season ? new Date(new Date(start).setFullYear(new Date(start).getFullYear() - 1)).getTime() : start - mode * DAY;
    const prevEnd = season ? (() => { const d = midnight; return new Date(new Date(d).setFullYear(d.getFullYear() - 1)).getTime(); })() : start;
    const outdoorId = this._config.outdoor_entity || zones.map((z) => z.outdoor).find(Boolean) || null;
    const fveId = hass.states["sensor.smart_heating_energia_z_fve"] ? "sensor.smart_heating_energia_z_fve" : null;
    const houseHoursId = "sensor.smart_heating_hodiny_kurenia_domu";
    const statIds = [...new Set([
      ...zones.flatMap((z) => [z.tempId, z.targetId, z.hoursId, ...z.energy]),
      houseHoursId, ...(outdoorId ? [outdoorId] : []), ...(fveId ? [fveId] : []),
    ])];
    const prevIds = [...new Set([...zones.flatMap((z) => z.energy), ...(outdoorId ? [outdoorId] : [])])];
    const iso = (t) => new Date(t).toISOString();
    const period = season ? "day" : "hour";
    Promise.all([
      hass.callWS({
        type: "recorder/statistics_during_period", start_time: iso(start), end_time: iso(end),
        statistic_ids: statIds, period, types: ["mean", "change"],
        units: { energy: "kWh", temperature: "°C" },
      }),
      // len stavy bez atributov - lahky dotaz aj pri velkej databaze; sezona historiu nepotrebuje
      season ? Promise.resolve(null) : hass.callWS({
        type: "history/history_during_period", start_time: iso(start), end_time: iso(end),
        entity_ids: zones.flatMap((z) => [z.onId, z.reasonId]),
        minimal_response: true, no_attributes: true, significant_changes_only: false,
      }),
      hass.callWS({
        type: "recorder/statistics_during_period", start_time: iso(prevStart), end_time: iso(prevEnd),
        statistic_ids: prevIds, period: "day", types: ["mean", "change"],
        units: { energy: "kWh", temperature: "°C" },
      }).catch(() => null),
    ]).then(([stats, hist, prevStats]) => {
      if (mode !== this._days) return;
      this._data = computeAudit(stats || {}, hist, {
        zones, start, end, days: season ? 0 : mode, bucket: season ? "month" : "day", period,
        outdoorId, fveId, houseHoursId, prevStats, prevStart, prevEnd,
      });
      if (this._room && !this._data.rows.some((r) => r.id === this._room)) this._room = null;
      this._error = false;
      this._render();
    }).catch(() => {
      this._error = true;
      this._fetchedAt = retryAt(false);
      this._render();
    }).finally(() => { this._loading = false; });
  }

  _styles() {
    return `
      smart-heating-audit { display: block; }
      .sha-root { ${SHARED_TOKENS} color: var(--sh-txt); padding: 16px 18px; }
      .sha-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
      .sha-h h2 { margin: 0; font-size: 17px; font-weight: 600; display: flex; align-items: center; gap: 8px; }
      .sha-h h2 svg { width: 20px; height: 20px; fill: var(--sh-heat); }
      .sha-pers { display: flex; gap: 4px; }
      .sha-per { font: inherit; font-size: 13px; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--divider-color, rgba(127,127,127,.3));
        background: none; color: var(--sh-txt); cursor: pointer; }
      .sha-per.on { background: var(--sh-heat); border-color: var(--sh-heat); color: #fff; }
      .sha-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 16px; }
      .sha-root.cq-max520 .sha-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .sha-kpi { background: var(--sh-fill); border-radius: 12px; padding: 10px 12px; min-width: 0; }
      .sha-kpi .l { font-size: 12px; color: var(--sh-sub); }
      .sha-kpi .v { font-size: 22px; font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .sha-kpi .v span { font-size: 13px; font-weight: 500; color: var(--sh-sub); }
      .sha-kpi .s { font-size: 11.5px; color: var(--sh-sub); }
      .sha-kpi .d { font-size: 11.5px; font-weight: 600; }
      .sha-kpi .d.good { color: var(--sh-ok); } .sha-kpi .d.bad { color: var(--sh-warn); }
      .sha-sec { font-size: 12.5px; color: var(--sh-sub); margin: 14px 0 6px; display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; }
      .sha-sec b { color: var(--sh-txt); font-weight: 600; }
      .sha-tbl { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; table-layout: auto; }
      .sha-tbl th { font-weight: 500; color: var(--sh-sub); font-size: 12px; text-align: right; padding: 3px 4px; }
      .sha-tbl td { text-align: right; padding: 5px 4px; border-top: 1px solid rgba(127,127,127,.15); white-space: nowrap; }
      .sha-tbl th:first-child, .sha-tbl td:first-child { text-align: left; }
      .sha-tbl td:first-child { overflow: hidden; text-overflow: ellipsis; max-width: 140px; }
      .sha-tbl tbody tr { cursor: pointer; }
      .sha-tbl tbody tr:hover td { background: rgba(127,127,127,.07); }
      .sha-tbl tbody tr.on td { background: rgba(127,127,127,.14); }
      .sha-tbl i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 6px; }
      .sha-tbl .warn { color: var(--sh-warn); font-weight: 600; }
      .sha-tbl .hot { color: var(--sh-heat); }
      .sha-root.cq-max520 .sha-tbl .opt { display: none; }
      .sha-room { background: var(--sh-fill); border-radius: 12px; padding: 10px 12px; margin-top: 10px; }
      .sha-room-h { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .sha-room-h b { font-size: 14px; display: flex; align-items: center; gap: 6px; }
      .sha-room-h i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; }
      .sha-x { font: inherit; background: none; border: none; color: var(--sh-sub); cursor: pointer; font-size: 18px; line-height: 1; padding: 2px 6px; }
      .sha-room-k { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 12.5px; color: var(--sh-sub); margin: 4px 0 8px; }
      .sha-room-k b { color: var(--sh-txt); font-weight: 600; }
      .sha-room .sha-chart { margin-top: 4px; }
      .sha-chart { display: block; overflow: visible; }
      .sha-chart .gl { stroke: rgba(127,127,127,.18); stroke-width: 1; }
      .sha-chart .ax, .sha-hm .ax { fill: var(--sh-sub); font-size: 10.5px; }
      .sha-chart .ax.on { fill: var(--sh-txt); font-weight: 600; }
      .sha-chart .hit { fill: transparent; cursor: pointer; }
      .sha-chart .hit.on, .sha-chart .hit:hover { fill: rgba(127,127,127,.12); }
      .sha-chart .out { stroke: var(--sh-cool, #4fa3ff); stroke-width: 1.6; stroke-dasharray: 4 3; opacity: .9; }
      .sha-chart .out-dot { fill: var(--sh-cool, #4fa3ff); }
      .sha-chart .tmp { stroke: var(--sh-heat); stroke-width: 2; }
      .sha-chart .tmp-dot { fill: var(--sh-heat); }
      .sha-chart .tgt { stroke: var(--sh-sub); stroke-width: 1.4; stroke-dasharray: 3 3; }
      .sha-chart .tgt-dot { fill: var(--sh-sub); }
      .sha-hm { display: block; }
      .sha-hm .hm { fill: var(--sh-heat); }
      .sha-hm .hm-na { fill: rgba(127,127,127,.06); }
      .sha-cw { position: relative; }
      .sha-tip { position: absolute; top: 4px; z-index: 2; min-width: 140px; pointer-events: none; padding: 7px 9px; border-radius: 8px; font-size: 12px; line-height: 1.5;
        background: var(--card-background-color, #1c1c1c); color: var(--sh-txt); border: 1px solid rgba(127,127,127,.3); box-shadow: 0 4px 14px rgba(0,0,0,.25); }
      .sha-tip .t { font-weight: 600; margin-bottom: 2px; }
      .sha-tip .r { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
      .sha-tip .r span { flex: 1; color: var(--sh-sub); }
      .sha-tip .r.sum { border-top: 1px solid rgba(127,127,127,.25); margin-top: 3px; padding-top: 3px; }
      .sha-tip i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; }
      .sha-zt { font: inherit; font-size: 12px; color: var(--sh-txt); background: var(--sh-fill); border: 1px solid transparent; border-radius: 999px; padding: 3px 10px 3px 8px; cursor: pointer; display: inline-flex; align-items: center; }
      .sha-zt.off { color: var(--sh-sub); background: transparent; border-color: rgba(127,127,127,.3); text-decoration: line-through; }
      .sha-zt.off i { opacity: .3; }
      .sha-leg .sha-zt i { margin-right: 6px; }
      .sha-sel { font-size: 12.5px; color: var(--sh-sub); min-height: 18px; margin-top: 4px; }
      .sha-sel b { color: var(--sh-txt); }
      .sha-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 12px; color: var(--sh-sub); align-items: center; }
      .sha-leg i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 5px; }
      .sha-leg .ln { display: inline-block; width: 14px; height: 0; border-top: 2px dashed var(--sh-cool, #4fa3ff); margin-right: 5px; vertical-align: middle; }
      .sha-leg .ln.tmp { border-top: 2px solid var(--sh-heat); }
      .sha-leg .ln.tgt { border-top: 2px dashed var(--sh-sub); }
      .sha-bar { display: flex; height: 14px; border-radius: 4px; overflow: hidden; background: var(--sh-fill); margin-bottom: 6px; }
      .sha-bar span { height: 100%; }
      .c-krb { background: #e5484d; } .c-tariff { background: #4fa3ff; } .c-away { background: #9887ef; }
      .c-floor { background: #f2b84b; } .c-off { background: #888780; } .c-normal { background: rgba(127,127,127,.25); }
      .sha-rec { display: flex; gap: 8px; align-items: flex-start; border-radius: 10px; padding: 8px 10px; margin-bottom: 6px; font-size: 13px; line-height: 1.4; background: var(--sh-fill); }
      .sha-rec svg { width: 18px; height: 18px; flex: none; fill: var(--sh-sub); }
      .sha-rec.warn { background: rgba(232,168,56,.14); }
      .sha-rec.warn svg { fill: var(--sh-warn); }
      .sha-rec.ok svg { fill: var(--sh-ok); }
      .sha-msg { color: var(--sh-sub); font-size: 13px; padding: 12px 0; }
      .sha-note { color: var(--sh-sub); font-size: 11.5px; margin-top: 10px; }
    `;
  }

  /** Zmena oproti predchadzajucemu obdobiu: mensia spotreba = dobre. */
  _delta(cur, prev) {
    if (cur == null || prev == null || prev <= 0) return "";
    const p = Math.round((cur / prev - 1) * 100);
    const cls = p <= -3 ? "good" : p >= 3 ? "bad" : "";
    const arrow = p < 0 ? "▼" : p > 0 ? "▲" : "=";
    const what = this._days === "season" ? this._t("au_vs_season") : this._t("au_vs_prev", { n: this._days });
    return `<div class="d ${cls}">${arrow} ${Math.abs(p)} % ${esc(what)}</div>`;
  }

  _render() {
    if (!this._hass) return;
    if (!this.querySelector(".sha-root")) {
      this.innerHTML = `<style>${this._styles()}</style><ha-card><div class="sha-root"></div></ha-card>`;
      const root = this.querySelector(".sha-root");
      root.addEventListener("click", (e) => this._onClick(e));
      // popiska pri prejdeni mysou (na dotykovych displejoch staci tuknutie - riadok pod grafom)
      if (window.matchMedia && window.matchMedia("(hover: hover)").matches) {
        root.addEventListener("mouseover", (e) => this._onHover(e));
        root.addEventListener("mouseleave", (e) => this._onHover(e));
      }
      // zmena sirky (otocenie mobilu, okno) - graf sa prekresli v novej sirke
      this._ro = watchWidth(root, [520], [], () => {
        if (this._data && Math.abs((root.clientWidth || 0) - 36 - (this._chartW || 0)) > 30) this._render();
      });
    }
    const root = this.querySelector(".sha-root");
    const L = this._lang;
    const pers = [7, 30, "season"];
    const head = `<div class="sha-h"><h2>${mdiSvg("chart-bar") || ""}${esc(this._t("au_title"))}</h2>
      <div class="sha-pers" role="group">${pers.map((n) =>
        `<button type="button" class="sha-per${this._days === n ? " on" : ""}" data-days="${n}" aria-pressed="${this._days === n}">${esc(n === "season" ? this._t("au_season") : this._t("au_days", { n }))}</button>`).join("")}</div></div>`;
    if (!findZones(this._hass).length) { root.innerHTML = head + `<div class="sha-msg">${esc(this._t("au_no_zones"))}</div>`; return; }
    const au = this._data;
    if (!au) {
      root.innerHTML = head + `<div class="sha-msg">${esc(this._t(this._error ? "st_error" : "ov_loading"))}</div>`;
      return;
    }
    const season = au.bucket === "month";
    const n1 = (v, d = 1) => fmtNum(v, L, d);
    const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)} %`);
    const kpi = (l, v, unit, sub, delta = "") => `<div class="sha-kpi"><div class="l">${esc(l)}</div><div class="v">${v}${unit ? ` <span>${esc(unit)}</span>` : ""}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ""}${delta}</div>`;
    const heatSub = au.heatH == null ? this._t("au_heating_soon") : au.histDays ? this._t("au_heating_hist", { n: au.histDays }) : this._t("au_heating_sub");
    const kpis = kpi(this._t("au_total"), n1(au.total, 0), "kWh", au.fve != null && au.fve > 0.05 ? this._t("au_from_pv", { kwh: `${n1(au.fve, 0)} kWh` }) : "",
      au.prev ? this._delta(au.total, au.prev.total) : "") +
      kpi(this._t("au_comfort"), au.comfort == null ? "–" : Math.round(au.comfort * 100), au.comfort == null ? "" : "%",
        this._t(season ? "au_comfort_sub_day" : "au_comfort_sub")) +
      kpi(this._t("au_heating"), au.heatH == null ? "–" : n1(au.heatH, 0), au.heatH == null ? "" : "h", heatSub) +
      kpi(this._t("au_eff"), au.eff == null ? "–" : n1(au.eff, 2), "", this._t("au_eff_sub"),
        au.prev && au.prev.eff != null ? this._delta(au.eff, au.prev.eff) : "");
    const rows = au.rows.slice().sort((a, b) => b.kwh - a.kwh).map((r) => `<tr data-zone="${esc(r.id)}" class="${this._room === r.id ? "on" : ""}" title="${esc(this._t("au_room_open"))}">
        <td title="${esc(r.name)}"><i style="background:${r.color}"></i>${esc(r.name)}</td>
        <td>${r.avg == null ? "–" : `${n1(r.avg)}°`}</td>
        <td class="${r.dev != null && r.dev > 1 ? "hot" : ""}">${r.dev == null ? "–" : fmtSigned(r.dev, L)}</td>
        <td class="${r.below != null && r.below >= 0.1 ? "warn" : ""}">${pct(r.below)}</td>
        <td class="opt">${r.heatH == null ? "–" : `${n1(r.heatH, 0)} h`}</td>
        <td class="opt${r.startsPerDay != null && r.startsPerDay > 30 ? " warn" : ""}">${r.startsPerDay == null ? "–" : Math.round(r.startsPerDay)}</td>
        <td>${n1(r.kwh, 0)}</td></tr>`).join("");
    const table = `<table class="sha-tbl"><thead><tr><th>${esc(this._t("au_col_room"))}</th><th>${esc(this._t("au_col_avg"))}</th>
      <th>${esc(this._t("au_col_dev"))}</th><th title="${esc(this._t("au_tip_below"))}">${esc(this._t("au_col_below"))}</th>
      <th class="opt">${esc(this._t("au_col_heat"))}</th><th class="opt" title="${esc(this._t("au_tip_starts"))}">${esc(this._t("au_col_starts"))}</th>
      <th>${esc(this._t("au_col_kwh"))}</th></tr></thead><tbody>${rows}</tbody></table>`;
    // sirka obsahu (bez paddingu), inak by graf presahoval okraj karty
    const cs = root.clientWidth ? getComputedStyle(root) : null;
    const pad = cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 0;
    const W = Math.max(260, Math.round((root.clientWidth || 600) - pad));
    this._chartW = W;
    const room = this._room ? au.rows.find((r) => r.id === this._room) : null;
    const roomHtml = room ? this._roomHtml(au, room, W - 24) : "";
    const hasOut = au.days.some((d) => d.out != null);
    const chart = `<div class="sha-sec"><b>${esc(this._t(season ? "au_by_month" : "au_by_day"))}</b></div>
      <div class="sha-leg">${au.rows.map((r) => {
        const off = this._hidden.has(r.id);
        return `<button type="button" class="sha-zt${off ? " off" : ""}" data-zone="${esc(r.id)}" aria-pressed="${!off}" title="${esc(this._t("au_toggle", { zone: r.name }))}"><i style="background:${r.color}"></i>${esc(r.name)}</button>`;
      }).join("")}${hasOut ? `<span><span class="ln"></span>${esc(this._t("au_outdoor"))}</span>` : ""}</div>
      <div class="sha-cw">${auditChartSvg(au, W, L, this._sel, this._hidden)}<div class="sha-tip" hidden></div></div>
      <div class="sha-sel">${this._selText()}</div>`;
    // mapa kurenia (len dni): dom alebo vybrana izba
    const map = au.heatMaps && au.heatMaps[room ? room.id : "_dom"];
    const heatmap = !season && map ? `<div class="sha-sec"><b>${esc(this._t("au_heatmap"))}</b><span>${esc(room ? room.name : this._t("au_heatmap_house"))} · ${esc(this._t("au_heatmap_sub"))}</span></div>
      ${auditHeatmapSvg(au, map, W, L)}` : "";
    const cats = [...AUDIT_CATS, "normal"];
    const anyCats = au.rows.some((r) => r.catKnown);
    const bar = cats.map((k) => (au.blockers[k] >= 0.005 ? `<span class="c-${k}" style="width:${(au.blockers[k] * 100).toFixed(1)}%" title="${esc(this._t("au_cat_" + k))} ${pct(au.blockers[k])}"></span>` : "")).join("");
    const leg = cats.filter((k) => au.blockers[k] >= 0.005).map((k) => `<span><i class="c-${k}"></i>${esc(this._t("au_cat_" + k))} ${pct(au.blockers[k])}</span>`).join("");
    const blockers = anyCats ? `<div class="sha-sec"><b>${esc(this._t("au_blockers"))}</b><span>${esc(this._t("au_blockers_sub"))}</span></div>
      <div class="sha-bar">${bar}</div><div class="sha-leg">${leg}</div>` : "";
    const icon = { warn: "alert", info: "information-outline", ok: "check" };
    const recs = `<div class="sha-sec"><b>${esc(this._t("au_recs"))}</b></div>` + au.recs.map((r) =>
      `<div class="sha-rec ${r.level}">${mdiSvg(icon[r.level]) || ""}<span>${esc(this._t(r.key, r.vars))}</span></div>`).join("");
    root.innerHTML = head + `<div class="sha-kpis">${kpis}</div>
      <div class="sha-sec"><b>${esc(this._t("au_rooms"))}</b><span>${esc(this._t("au_room_hint"))}</span></div>${table}${roomHtml}
      ${chart}${heatmap}${blockers}${recs}<div class="sha-note">${esc(this._t(season ? "au_note_season" : "au_note"))}</div>`;
  }

  /** Detail izby: suhrn, spotreba s teplotou a cielom, hodiny kurenia, co ju brzdilo. */
  _roomHtml(au, r, W) {
    const L = this._lang;
    const n1 = (v, d = 1) => fmtNum(v, L, d);
    const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)} %`);
    const k = (l, v) => `<span>${esc(l)} <b>${v}</b></span>`;
    const cats = [...AUDIT_CATS, "normal"];
    const bar = r.catKnown ? `<div class="sha-sec"><b>${esc(this._t("au_blockers"))}</b></div><div class="sha-bar">${cats.map((c) => (r.cats[c] >= 0.005
      ? `<span class="c-${c}" style="width:${(r.cats[c] * 100).toFixed(1)}%" title="${esc(this._t("au_cat_" + c))} ${pct(r.cats[c])}"></span>` : "")).join("")}</div>
      <div class="sha-leg">${cats.filter((c) => r.cats[c] >= 0.005).map((c) => `<span><i class="c-${c}"></i>${esc(this._t("au_cat_" + c))} ${pct(r.cats[c])}</span>`).join("")}</div>` : "";
    return `<div class="sha-room" data-room="${esc(r.id)}">
      <div class="sha-room-h"><b><i style="background:${r.color}"></i>${esc(r.name)}</b>
        <button type="button" class="sha-x" aria-label="${esc(this._t("au_room_close"))}" title="${esc(this._t("au_room_close"))}">×</button></div>
      <div class="sha-room-k">${k(this._t("au_col_kwh"), n1(r.kwh, 0))}${k(this._t("au_col_avg"), r.avg == null ? "–" : `${n1(r.avg)}°`)}
        ${k(this._t("au_col_dev"), r.dev == null ? "–" : fmtSigned(r.dev, L))}${k(this._t("au_col_below"), pct(r.below))}
        ${r.heatH == null ? "" : k(this._t("au_col_heat"), `${n1(r.heatH, 0)} h`)}${r.startsPerDay == null ? "" : k(this._t("au_col_starts"), Math.round(r.startsPerDay))}
        ${k(this._t("au_share"), pct(r.share))}</div>
      <div class="sha-leg"><span><i style="background:${r.color}"></i>kWh</span><span><span class="ln tmp"></span>${esc(this._t("au_room_temp"))}</span><span><span class="ln tgt"></span>${esc(this._t("au_room_target"))}</span></div>
      ${auditRoomSvg(au, r, W, L, this._sel)}
      ${r.heatH == null ? "" : `<div class="sha-sec"><b>${esc(this._t("au_room_hours"))}</b></div>
      ${auditHoursSvg(au, r.daily.map((d) => d.heatH), r.color, W, L, this._sel)}`}
      ${bar}</div>`;
  }

  /** Stlpec: datum, sucet a spotreba zobrazenych izieb (od najvacsej), vonkajsia teplota. */
  _dayInfo(i) {
    const au = this._data;
    const d = au && i != null ? au.days[i] : null;
    if (!d) return null;
    const rows = au.rows.filter((r) => !this._hidden.has(r.id));
    const total = rows.reduce((a, r) => a + (d.byZone[r.id] || 0), 0);
    const parts = rows.filter((r) => (d.byZone[r.id] || 0) > 0.05).sort((a, b) => d.byZone[b.id] - d.byZone[a.id]);
    return { d, total, parts, date: auditLabel(au, i, this._lang, true), partial: rows.length < au.rows.length };
  }

  _selText() {
    const x = this._dayInfo(this._sel);
    if (!x) return esc(this._t(this._data && this._data.bucket === "month" ? "au_tap_hint_month" : "au_tap_hint"));
    const L = this._lang;
    const parts = x.parts.map((r) => `${esc(r.name)} ${fmtNum(x.d.byZone[r.id], L)}`);
    const out = x.d.out != null ? ` · ${esc(this._t("au_outdoor"))} ${fmtNum(x.d.out, L)}°` : "";
    return `<b>${esc(x.date)}: ${fmtNum(x.total, L)} kWh</b>${out}${parts.length ? ` · ${parts.join(" · ")}` : ""}`;
  }

  _tipHtml(i) {
    const x = this._dayInfo(i);
    if (!x) return "";
    const L = this._lang;
    const rows = x.parts.map((r) => `<div class="r"><i style="background:${r.color}"></i><span>${esc(r.name)}</span><b>${fmtNum(x.d.byZone[r.id], L)}</b></div>`).join("");
    const out = x.d.out != null ? `<div class="r"><span>${esc(this._t("au_outdoor"))}</span><b>${fmtNum(x.d.out, L)} °C</b></div>` : "";
    const heat = x.d.heatH > 0 ? `<div class="r"><span>${esc(this._t("au_heating"))}</span><b>${fmtNum(x.d.heatH, L)} h</b></div>` : "";
    return `<div class="t">${esc(x.date)}</div>${rows}<div class="r sum"><span>${esc(x.partial ? this._t("au_shown_sum") : this._t("au_total"))}</span><b>${fmtNum(x.total, L)} kWh</b></div>${out}${heat}`;
  }

  _onHover(e) {
    const tip = this.querySelector(".sha-cw .sha-tip");
    if (!tip) return;
    const hit = e.type === "mouseover" ? e.target.closest(".sha-cw .sha-chart .hit") : null;
    if (!hit || !this._data) { tip.hidden = true; return; }
    const i = Number(hit.getAttribute("data-i"));
    tip.innerHTML = this._tipHtml(i);
    tip.hidden = false;
    const cw = tip.parentElement.getBoundingClientRect();
    const hb = hit.getBoundingClientRect();
    const tw = tip.offsetWidth || 150;
    let left = hb.left - cw.left + hb.width / 2 + 10;          // vpravo od stlpca ...
    if (left + tw > cw.width) left = hb.left - cw.left + hb.width / 2 - tw - 10;   // ... alebo vlavo
    tip.style.left = `${Math.max(0, Math.round(left))}px`;
  }

  _onClick(e) {
    const per = e.target.closest(".sha-per");
    if (per) {
      const n = per.dataset.days === "season" ? "season" : Number(per.dataset.days);
      if (n !== this._days) {
        this._days = n; this._data = null; this._sel = null;
        this._render();
        this._maybeFetch(true);
      }
      return;
    }
    if (e.target.closest(".sha-x")) { this._room = null; this._render(); return; }
    const tr = e.target.closest(".sha-tbl tbody tr[data-zone]");
    if (tr) {
      const id = tr.dataset.zone;
      this._room = this._room === id ? null : id;
      this._render();
      const box = this.querySelector(".sha-room");
      if (box && typeof box.scrollIntoView === "function") box.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    const zt = e.target.closest(".sha-zt");
    if (zt) {
      const id = zt.dataset.zone;
      if (this._hidden.has(id)) this._hidden.delete(id);
      else if (this._data && this._data.rows.filter((r) => !this._hidden.has(r.id)).length > 1) this._hidden.add(id);   // aspon jedna izba ostane
      try { localStorage.setItem("smart-heating-audit-hidden", JSON.stringify([...this._hidden])); } catch (_) { /* sukromny rezim */ }
      this._render();
      return;
    }
    const hit = e.target.closest(".hit");
    if (hit && this._data) {
      const i = Number(hit.getAttribute("data-i"));
      this._sel = this._sel === i ? null : i;
      this._render();
    }
  }

  disconnectedCallback() {
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    const root = this.querySelector(".sha-root");
    if (root) { this.innerHTML = ""; }
  }
}

// ============================================================== VIZUALNY EDITOR

class SmartHeatingCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
  }

  setConfig(config) {
    this._config = config || {};
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _t(key) {
    return translate(resolveLang(this._hass, this._config.language), key);
  }

  _render() {
    if (!this._hass) return;
    const zones = findZones(this._hass);
    const currentZoneId = this._config?.zone_id || "";

    if (!this._built) {
      this.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:12px; padding:8px 0;">
          <label style="display:flex; flex-direction:column; gap:4px; font-size:0.9rem;">
            <span class="sh-ed-zone-label"></span>
            <select class="sh-ed-zone" style="padding:8px; border-radius:6px;"></select>
          </label>
          <label style="display:flex; flex-direction:column; gap:4px; font-size:0.9rem;">
            <span class="sh-ed-name-label"></span>
            <input class="sh-ed-name" type="text" style="padding:8px; border-radius:6px;" />
          </label>
          <label style="display:flex; flex-direction:column; gap:4px; font-size:0.9rem;">
            <span class="sh-ed-lang-label"></span>
            <select class="sh-ed-lang" style="padding:8px; border-radius:6px;">
              <option value="auto">Auto</option>
              <option value="en">English</option>
              <option value="sk">Slovenčina</option>
            </select>
          </label>
          <label style="display:flex; align-items:center; gap:8px; font-size:0.9rem;">
            <input class="sh-ed-modes" type="checkbox" />
            <span class="sh-ed-modes-label"></span>
          </label>
        </div>
      `;
      this._built = true;
      this.querySelector(".sh-ed-modes").addEventListener("change", (e) => this._emit({ mode_buttons: e.target.checked || undefined }));
      this.querySelector(".sh-ed-zone").addEventListener("change", (e) => this._emit({ zone_id: e.target.value }));
      this.querySelector(".sh-ed-name").addEventListener("input", (e) => this._emit({ name: e.target.value || undefined }));
      this.querySelector(".sh-ed-lang").addEventListener("change", (e) => this._emit({ language: e.target.value === "auto" ? undefined : e.target.value }));
    }

    this.querySelector(".sh-ed-zone-label").textContent = this._t("editor_zone");
    this.querySelector(".sh-ed-name-label").textContent = this._t("editor_name");
    this.querySelector(".sh-ed-lang-label").textContent = this._t("editor_language");
    this.querySelector(".sh-ed-modes-label").textContent = this._t("editor_mode_buttons");
    this.querySelector(".sh-ed-modes").checked = this._config.mode_buttons === true;

    const select = this.querySelector(".sh-ed-zone");
    const optionsHtml =
      `<option value="" disabled ${!currentZoneId ? "selected" : ""}>${this._t("editor_zone_placeholder")}</option>` +
      zones
        .map((z) => `<option value="${z.zone_id}" ${z.zone_id === currentZoneId ? "selected" : ""}>${esc(z.name)} (${z.zone_id})</option>`)
        .join("");
    if (select._html !== optionsHtml) {
      select.innerHTML = optionsHtml;
      select._html = optionsHtml;
    }

    const nameInput = this.querySelector(".sh-ed-name");
    if (document.activeElement !== nameInput) nameInput.value = this._config.name || "";

    this.querySelector(".sh-ed-lang").value = this._config.language || "auto";
  }

  _emit(patch) {
    const newConfig = { ...this._config, type: "custom:smart-heating-card", ...patch };
    if (!newConfig.name) delete newConfig.name;
    if (!newConfig.language) delete newConfig.language;
    if (!newConfig.mode_buttons) delete newConfig.mode_buttons;
    this._config = newConfig;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: newConfig }, bubbles: true, composed: true }));
  }
}

// ============================================================== REGISTRACIA

if (!customElements.get("smart-heating-card")) {
  customElements.define("smart-heating-card", SmartHeatingCard);
}
if (!customElements.get("smart-heating-card-editor")) {
  customElements.define("smart-heating-card-editor", SmartHeatingCardEditor);
}
if (!customElements.get("smart-heating-overview")) {
  customElements.define("smart-heating-overview", SmartHeatingOverview);
}
if (!customElements.get("smart-heating-audit")) {
  customElements.define("smart-heating-audit", SmartHeatingAudit);
}

window.customCards = window.customCards || [];
for (const card of [
  { type: "smart-heating-card", name: "Smart Heating", description: "Control card for a single Smart Heating zone." },
  { type: "smart-heating-overview", name: "Smart Heating – overview", description: "Whole-house overview: outside temperature, conditions and zone summary." },
  { type: "smart-heating-audit", name: "Smart Heating – audit", description: "Heating audit for 7 or 30 days: comfort per room, heating time, consumption by day, what held heating back and recommendations." },
]) {
  if (!window.customCards.some((c) => c.type === card.type)) window.customCards.push({ ...card, preview: true });
}

console.info(`%c SMART-HEATING-CARD %c ${CARD_VERSION} `, "background:#ff8a3d;color:#fff;font-weight:700", "background:#2b2d31;color:#fff");
