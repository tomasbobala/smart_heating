# Ukážková konfigurácia – skutočný dom

Toto je autorovo vlastné, funkčné nastavenie Smart Heating (december 2026, verzia 2026.12). Použi ho ako vzor, čo kde zvoliť – tvoje entity sa budú volať inak.

- **6 izieb** s elektrickým podlahovým kúrením, obývačka aj s **klímou Daikin** (najprv klíma, podlaha ako záloha)
- **Krb** v obývačke (teplota zo senzora Sonoff v obývačke)
- Striedač **Solax** s batériou, dvojtarifa (HDO) ako `input_boolean`
- Vonkajší senzor Aqara, počasie z `weather.*`, dve osoby (`person.*`) a prepínač návštevy

Nastavenia, ktoré tu nie sú, majú predvolené hodnoty. Späť na [návod krok za krokom](../README.sk.md#ako-začať-krok-za-krokom).

## Nastavenia pre celý dom

Nastavenia → Zariadenia a služby → Smart Heating → **Konfigurovať → Globálne nastavenia** (väčšina aj v prehľadovej karte ⚙).

### Senzory a entity

| Nastavenie | Hodnota | Prečo |
|---|---|---|
| Senzor vonkajšej teploty | `sensor.outdoor_temperature_aqara_teplota` |  |
| Senzor vonkajšej vlhkosti (voliteľné, len sledovanie) | `sensor.outdoor_temperature_aqara_vlhkost` |  |
| Senzor vonkajšieho tlaku (voliteľné, len sledovanie) | `sensor.outdoor_temperature_aqara_tlak` |  |
| Entita tarify / povolenie kúrenia (on = povolené) | `input_boolean.tarifa` | zapnuté = nízka tarifa, kúrenie povolené |
| Krb - senzor teploty (voliteľné) | `sensor.sonoff_obyvacka_temperatur_teplota` |  |
| Úspory: entita predpovede počasia (hodinová predpoveď) | `weather.mt_home` | pre úspory Slnečné ráno a Mráz z predpovede |
| Notifikačné entity (môžeš vybrať viacero) | `notify.iphone_tomas`<br>`notify.android_tv_notify` | telefón + TV |

### Krb, ochrana, dovolenka

| Nastavenie | Hodnota | Prečo |
|---|---|---|
| Krb - prahová teplota (°C), nad ktorou sa vypne kúrenie | 25 | izby s Reaguj na krb prestanú kúriť pri 25 °C pri krbe |
| Krb - hysterézia (°C): zóny sa vrátia až pod hranicou mínus táto hodnota | 1 | izby sa vrátia pod 24 °C |
| Núdzová protimrazová ochrana (°C) - preráža aj tarifu | 8 | ochrana pred mrazom, prebije tarifu |
| Dovolenka / Neprítomnosť (všetky zóny na Min) | vyp. |  |
| Tlačidlo Vypnúť kúrenie na karte izby – na (min) | 60 | dĺžka ⏻ Vypnúť na karte izby |

### Prebytok FVE (kaskáda)

| Nastavenie | Hodnota | Prečo |
|---|---|---|
| Riadiť FVE prebytok podľa výkonu (nahrádza prepínač prebytku) | zap. | riadenie podľa výkonu, netreba zvláštny prepínač prebytku |
| Výkon výroby FVE | `sensor.solax_inverter_pv_power_total` |  |
| Výkon siete | `sensor.solax_energy_dashboard_solax_grid_power` |  |
| Výkon batérie | `sensor.solax_inverter_battery_power_charge` |  |
| Batéria FVE - stav nabitia (%) pre jednoduché chladenie | `sensor.solax_inverter_battery_capacity` |  |
| Export do siete je záporné číslo | zap. | overené na živých hodnotách |
| Nabíjanie batérie je kladné číslo | zap. | overené na živých hodnotách |
| Pridať prioritu pri prebytku aspoň (W) | 1000 |  |
| ...trvajúcom (min) | 6 |  |
| Odobrať prioritu pri vybíjaní batérie / odbere zo siete nad (W) | 500 |  |
| ...trvajúcom (min), ďalšiu po rovnakom čase | 3 |  |
| Nedostatočná výroba pod (W) | 2000 |  |
| Nabíjanie batérie sa ráta ako prebytok od SOC (%) | 95 | najprv batéria, kúri sa až keď je takmer plná |
| Vypnúť všetko pri batérii pod (%) | 90 |  |
| FVE akumulácia: zvýšiť cieľ o (°C) po jeho dosiahnutí | 1 |  |
| FVE akumulácia: najskôr každých (min) | 5 |  |
| FVE: max. príkon kúrenia (W, rezerva pre dom; 0 = bez limitu) | 8500 | rezerva pre zvyšok domu |
| Predvolená pauza kúrenia z FVE (min) | 120 |  |

### Úspory, predkúrenie, ručné prevzatie, merače

| Nastavenie | Hodnota | Prečo |
|---|---|---|
| Úspory: optimálne vypnutie pred nocou (izba dobehne, naučené chladnutie) | zap. |  |
| Optimálne vypnutie: najviac o minút skôr | 60 |  |
| Optimálne vypnutie: dovolený pokles do začiatku noci (°C) | 0,5 |  |
| Úspory: predhrev v NT pred blokom VT (naučené časy HDO) | zap. |  |
| Predhrev HDO: minút pred VT | 60 |  |
| Predhrev HDO: zvýšiť cieľ o (°C) | 1 |  |
| Úspory: ráno kúriť menej, keď má byť slnečno | zap. |  |
| Slnečný deň: znížiť cieľ o (°C) | 1 |  |
| Slnečný deň: do hodiny | 11 |  |
| Slnečný deň: max. oblačnosť (%) | 40 |  |
| Dynamické predkúrenie počíta s najnižšou teplotou z predpovede | zap. |  |
| Úspory: nikto doma dlhšie - bez predkúrenia a komfortu v mraze | zap. |  |
| Nikto doma: po minútach | 60 |  |
| Úspory: komfort vopred, keď sa niekto blíži domov (GPS) | zap. |  |
| Príchod domov: vzdialenosť (km) | 3 | dosť blízko, aby podlaha ešte stihla pomôcť |
| Úspory: vonku pod hranicou Min + X namiesto komfortu | zap. |  |
| Mierny útlm v mraze: Min + (°C) | 1 |  |
| Dynamické predkúrenie: najviac skôr o (min) | 120 |  |
| Dynamické predkúrenie: rezerva (min) | 10 |  |
| Ručné prevzatie – automatika sa vráti po (min) | 30 |  |
| Ručné prevzatie pri zapnutí/vypnutí zariadenia | zap. |  |
| Ručné prevzatie pri zmene teploty na zariadení | zap. |  |
| Merač klímy: beží nad (W; pod tým je pohotovosť) | 100 | Daikin v pohotovosti ťahá ~25 W |
| Merač klímy: zaseknutá nad (W, keď má byť vypnutá) | 200 |  |

### Notifikácie

| Nastavenie | Hodnota | Prečo |
|---|---|---|
| Notifikácia: podlaha zapojená ako záloha AC | zap. |  |
| Notifikácia: Boost aktivovaný | zap. |  |
| Notifikácia: vynútené kúrenie kvôli nízkej vonkajšej teplote | zap. |  |
| Notifikácia: chladenie spustené/zastavené | zap. |  |
| Notifikácia: poruchy (nedostupné zariadenie, nezmyselná hodnota, zóna sa nevie dohriať) | zap. |  |
| Notifikácia: núdzová protimrazová ochrana | zap. |  |
| Notifikácia: podlaha dosiahla max. teplotu | zap. |  |
| Notifikácia: Dovolenka aktivovaná/ukončená | zap. |  |
| Notifikácia: vysoká / nízka vlhkosť v izbe | zap. |  |
| Notifikácia: krb vypol kúrenie | zap. |  |
| Notifikácia pri ručnom prevzatí | vyp. |  |
| Notifikácia: predkúrenie spustené/ukončené | zap. |  |
| Notifikácia: tarifa blokuje kúrenie | vyp. |  |
| Notifikácia: týždenný report (nedeľa 20:00 – spotreba, na stupeňodeň, zdroje, poruchy) | zap. |  |

## Izby

Základ zóny: **Konfigurovať → Pridať zónu / Upraviť zónu**. Teploty, časy a prepínače: koliesko na karte izby (sú to entity, napr. `number.smart_heating_<id>_teplota_den`).

| | Obývačka | Chodba | Kúpelňa | Stelka | Alex | Spálňa |
|---|---|---|---|---|---|---|
| Typ zóny | **klíma + podlaha** | podlaha | podlaha | podlaha | podlaha | podlaha |
| Termostat podlahy | `climate.t_obyvacka` | `climate.t_chodba` | `climate.t_kupelna` | `climate.t_stelka` | `climate.t_alex` | `climate.t_spalna` |
| Klíma | `climate.daikin_comfora_5kw` | – | – | – | – | – |
| Senzor podlahy | `sensor.t_obyvacka_external_temperature` | `sensor.t_chodba_external_temperature` | `sensor.t_kupelna_external_temperature` | `sensor.t_stelka_external_temperature` | `sensor.t_alex_external_temperature` | `sensor.t_spalna_external_temperature` |
| Osoby / návšteva | obe osoby + `input_boolean.navsteva` | obe osoby + `input_boolean.navsteva` | obe osoby + `input_boolean.navsteva` | obe osoby + `input_boolean.navsteva` | obe osoby + `input_boolean.navsteva` | obe osoby + `input_boolean.navsteva` |
| Merače (W / kWh) | podlaha + klíma | podlaha | podlaha | podlaha | podlaha | podlaha |
| Deň / Noc / Min | 22,9 °C / 20 °C / 18 °C | 21 °C / 19 °C / 18 °C | 24 °C / 20 °C / 18 °C | 22,5 °C / 20 °C / 18 °C | 22,5 °C / 20 °C / 18 °C | 21 °C / 19,5 °C / 18 °C |
| Deň od (pracovný / víkend) | 05:00 / 06:45 | 05:00 / 06:45 | 05:00 / 06:45 | 05:00 / 06:45 | 05:00 / 06:45 | 05:00 / 06:45 |
| Noc od (pracovný / víkend) | 20:00 / 21:00 | 20:00 / 21:00 | 20:00 / 21:00 | 20:00 / 21:00 | 20:00 / 21:00 | 20:00 / 20:00 |
| Okno predkúrenia | 15:00–17:30 | 15:15–17:30 | 15:15–17:30 | 15:30–17:30 | 15:30–17:30 | 15:45–17:30 |
| Max. podlahy / hysterézia | 28 °C / 1,5 | 30 °C / 1,5 | 30 °C / 2 | 30 °C / 1,5 | 30 °C / 1,5 | 30 °C / 1,5 |
| Využi FVE prebytok / priorita | zap. / P1 | zap. / P4 | zap. / P2 | zap. / P3 | zap. / P3 | zap. / P5 |
| Akumulácia z prebytku / max | zap. / 26 °C | zap. / 25 °C | zap. / 26 °C | zap. / 25 °C | zap. / 25 °C | zap. / 25 °C |
| Reaguj na krb | zap. | zap. | vyp. | vyp. | vyp. | vyp. |
| Dynamické predkúrenie | zap. | vyp. | zap. | zap. | zap. | vyp. |
| Úsporné funkcie | zap. | zap. | zap. | zap. | zap. | zap. |

### Obývačka: klíma + podlaha

| Nastavenie | Hodnota | Prečo |
|---|---|---|
| Nastavená teplota klímy pri kúrení | 28 °C | klíma beží na pevných 28 °C a integrácia ju zapína a vypína podľa teploty v izbe |
| Hysterézia zapnutia klímy | 0,1 °C |  |
| Podlaha sa pridá pod cieľom o | 10 °C |  |
| …alebo keď by klíma potrebovala viac ako | 45 min |  |
| Cieľ chladenia | 25 °C |  |
| Chladiť len pri batérii aspoň | 50 % | chladí sa zo slnka |
| Sezóna Auto: chladenie nad | 30 °C |  |

Prepínače: *Použiť pevný AC setpoint* zapnutý, *Podlaha len keď klíma nestíha* zapnutý, sezóna **Auto**.

## Dashboard

Samostatný dashboard (*Nastavenia → Dashboardy*), zobrazenie **Sekcie**: prehľadová karta cez všetky 4 stĺpce, potom jedna sekcia na izbu.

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

## Prečo je to takto nastavené

- **Najprv batéria.** Kúrenie z FVE začne až pri 95 % batérie a skončí pod 90 %, takže prebytok nikdy nevybíja batériu.
- **Priority: obývačka P1, kúpeľňa P2, Stelka a Alex P3, chodba P4, spálňa P5.** Obývačka má aj klímu – tepelné čerpadlo urobí z kWh prebytku viac tepla ako podlaha. Všetky izby akumulujú teplo z prebytku do 25–26 °C.
- **Na krb reagujú len obývačka a chodba.** Zapni to len izbám, ktoré krb naozaj ohrieva.
- **Dynamické predkúrenie** je zapnuté v štyroch izbách. Chodba ešte zbiera nábehy, v spálni je vypnuté.
- **Notifikácie** idú do telefónu a do TV; ručné prevzatie a tarifa sú vypnuté.
