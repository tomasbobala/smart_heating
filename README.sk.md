<p align="center">
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/banner.sk.svg" width="100%" alt="Smart Heating - viaczónové kúrenie a chladenie pre Home Assistant">
</p>

# Smart Heating

**Viaczónové kúrenie a chladenie pre Home Assistant**

Podlahové kúrenie · kúrenie a chladenie klimatizáciou · krb · FVE prebytok a batéria · tarifa

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?style=for-the-badge)](https://github.com/hacs/integration)
[![GitHub Release](https://img.shields.io/github/v/release/tomasbobala/smart_heating?style=for-the-badge&color=C2410C)](https://github.com/tomasbobala/smart_heating/releases)
[![License: MIT](https://img.shields.io/github/license/tomasbobala/smart_heating?style=for-the-badge&color=4caf7d)](LICENSE)
[![Validate](https://img.shields.io/github/actions/workflow/status/tomasbobala/smart_heating/validate.yml?style=for-the-badge&label=validate)](https://github.com/tomasbobala/smart_heating/actions/workflows/validate.yml)

**Slovensky** · [English](README.md)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=tomasbobala&repository=smart_heating&category=integration)

Univerzálna Home Assistant integrácia na riadenie viaczónového kúrenia **aj chladenia**
— elektrické podlahové kúrenie, klimatizácia ako primárny zdroj tepla alebo chladu,
krb, fotovoltaika (prebytok aj batéria) a tarifa elektriny, všetko v jednom systéme
s vlastnou logikou a Lovelace kartou.

Vytvorené pre reálny dom s viacerými nezávislými zónami (izbami), kde každá zóna
má vlastné pravidlá, ale zdieľa spoločné globálne nastavenia.

<p align="center">
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/screenshots/dashboard.png" width="100%" alt="Smart Heating - prehľadová karta a karty zón">
  <br>
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/screenshots/statistics.png" width="100%" alt="Panel Štatistiky v prehľadovej karte">
  <br>
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/screenshots/warmups.png" width="100%" alt="Panel Nábehy a dynamické predkúrenie">
  <br>
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/screenshots/overview-settings.png" width="100%" alt="Nastavenia integrácie priamo v prehľadovej karte">
  <br>
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/screenshots/card-settings.png" width="24%" alt="Karta zóny - otvorené nastavenia">
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/screenshots/boost.png" width="24%" alt="Kúriť teraz (boost) v karte zóny">
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/screenshots/global-settings.png" width="24%" alt="Formulár Globálne nastavenia">
  <img src="https://raw.githubusercontent.com/tomasbobala/smart_heating/main/docs/screenshots/edit-zone.png" width="24%" alt="Formulár Upraviť zónu">
</p>

---

## Ako začať (krok za krokom)

Si v Home Assistante alebo v tejto integrácii nový? Táto časť ťa prevedie
nastavením jednoduchými slovami. Podrobnosti ku každému kroku sú nižšie.

### Čo inštaluješ

Smart Heating tvoria **tri časti**, ktoré fungujú spolu:

| Časť | Čo robí | Kde ju nájdeš |
|---|---|---|
| **Integrácia** | Mozog. Rozhoduje, ktorá izba kúri alebo chladí, a ovláda termostaty, klímy a relé. | Nastavenia → Zariadenia a služby → Smart Heating |
| **Prehľadová karta** (`custom:smart-heating-overview`) | Jedna karta pre celý dom: vonkajšia teplota, kto je doma, FVE, tarifa, krb, tlačidlo **Začať kúriť**, **Štatistiky**, **Nábehy** a **nastavenia integrácie** so zabudovaným **Návodom**. | tvoj dashboard |
| **Karta izby** (`custom:smart-heating-card`) | Jedna karta na izbu: teplota s grafom za 24 h, cieľ − / +, režim, **Boost**, **Vypnúť** a vlastné nastavenia izby (koliesko). | tvoj dashboard |
| *Voliteľne:* **Karta Audit kúrenia** (`custom:smart-heating-audit`) | Ako sa kúrilo za 7 alebo 30 dní: komfort po izbách, čas kúrenia, spotreba po dňoch, čo brzdilo kúrenie a odporúčania. | tvoj dashboard |

Všetky karty sú súčasťou integrácie – HACS ich nainštaluje a Home Assistant ich
načíta sám. Nič nekopíruješ ani nepridávaš zdroje ručne.

**Odporúčame pre Smart Heating samostatný dashboard.** Karty sú veľké a plné
detailov, prehľadová karta potrebuje celú šírku a tvoj hlavný dashboard
ostane ľahký a rýchly. V mobile ho otvoríš jedným ťuknutím z bočného panela.

### Čo potrebuješ

**Povinné**

- Home Assistant 2024.12 alebo novší a [HACS](https://hacs.xyz/)
- Pre každú izbu **termostat podlahového kúrenia** v Home Assistante
  (`climate.*`) – každá zóna ho potrebuje. Izby s klímou majú navyše
  **klimatizáciu** (`climate.*`), izby s radiátorom **relé radiátora**
  (`switch.*`, `input_boolean.*` alebo `light.*`).

**Voliteľné** – každé odomkne ďalšie funkcie, pridáš ich kedykoľvek neskôr:

| Máš… | Získaš… |
|---|---|
| Senzor vonkajšej teploty | vynútené kúrenie v mraze, sezónu chladenia, štatistiky na stupeňodeň |
| Osoby (`person.*`) s aplikáciou Home Assistant v mobile (GPS) | kúrenie podľa prítomnosti, útlm *Nikto doma*, predkúrenie pri *Príchode domov* |
| Entitu tarify (napr. `input_boolean` alebo `binary_sensor`, zapnuté = kúrenie povolené / lacná tarifa) | nekúri sa v drahej tarife, predhrev pred ňou |
| Teplotný senzor pri krbe | izby počkajú, kým kúri krb |
| Senzory striedača FVE: výkon výroby, výkon siete, výkon batérie a % batérie | kúrenie z prebytku FVE (kaskáda), chladenie len z batérie |
| Merač príkonu (W) a energie (kWh) pre každý zdroj kúrenia | spotreba na kartách, Štatistiky, týždenný report, kontrola meračov |
| Entitu počasia (`weather.*`) | menej ranného kúrenia v slnečné dni, mráz z predpovede |
| Ciele notifikácií (`notify.*`, napr. mobilná aplikácia) | upozornenia a týždenný report |

### Krok 1 – Inštalácia

1. Klikni na toto tlačidlo (alebo HACS → ⋮ → **Vlastné repozitáre** →
   `https://github.com/tomasbobala/smart_heating`, kategória **Integrácia**):

   [![Otvoriť v HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=tomasbobala&repository=smart_heating&category=integration)
2. V HACS daj **Stiahnuť**.
3. **Reštartuj Home Assistant** (Nastavenia → Systém → ⏻ → Reštartovať).
   Treba celý reštart, opätovné načítanie nestačí.

### Krok 2 – Pridaj integráciu a nastavenia pre celý dom

1. **Nastavenia → Zariadenia a služby → + Pridať integráciu → Smart Heating**.
2. Vyplň, čo máš – všetko môže ostať prázdne a doplníš to neskôr:
   - **Senzor vonkajšej teploty**
   - **Entitu tarify** (zapnuté = kúrenie povolené)
   - **Senzor teploty pri krbe** a **hranicu krbu** (napr. 25 °C)
   - **Ciele notifikácií** – môžeš vybrať viac telefónov
   - **FVE**: výkon výroby, výkon siete, výkon batérie, % batérie a dva
     prepínače, ktoré hovoria, aké znamienko používa tvoj striedač pre
     export a nabíjanie (pozri živé hodnoty v Nástroje pre vývojárov →
     Stavy: je export záporný? je nabíjanie kladné?)
3. Ulož. Neskôr to zmeníš v **Konfigurovať → Globálne nastavenia** alebo
   väčšinu priamo v prehľadovej karte (⚙ **Nastavenia integrácie**).

### Krok 3 – Pridaj izby (zóny)

Jedna zóna = jedna izba. Na dlaždici Smart Heating klikni
**Konfigurovať → Pridať zónu** a zopakuj to pre každú izbu:

1. **Názov** – napr. *Obývačka*.
2. **Typ zóny**:
   - **Len podlahové kúrenie** – najčastejší prípad.
   - **Najprv klíma + podlaha ako záloha** – kúri klíma (v lete aj chladí),
     podlaha pomôže, len keď klíma nestíha.
   - **Radiátor na vzduch + podlaha samostatne** – napr. kúpeľňa: radiátor
     na relé drží teplý vzduch, podlaha si drží vlastné minimum.
3. **Termostat podlahy** (`climate`) a **klímu** alebo **relé radiátora**,
   ak ich typ potrebuje.
4. **Osoby**, ktoré izbu používajú (`person.*`), a voliteľne **prepínač
   návštevy** (`input_boolean`), ktorý sa ráta ako „niekto je doma“.
5. Voliteľne: **senzor teploty podlahy** (chráni drevo či vinyl pred
   prehriatím), **externý teplomer** (keď je senzor termostatu na zlom
   mieste), **senzor vlhkosti** a **merače príkonu a energie** pre každý
   zdroj.
6. Ulož. Izba dostane vlastné entity s rozumnými predvolenými hodnotami
   (Deň 21 °C, Noc 19 °C, …) – doladíš ich na karte izby.

### Krok 4 – Vytvor samostatný dashboard

1. **Nastavenia → Dashboardy → + Pridať dashboard → Nový dashboard od
   začiatku**. Nazvi ho napr. *Kúrenie*, ikona `mdi:radiator`, nechaj
   zapnuté *Zobraziť v bočnom paneli*.
2. Otvor ho → ✏ **Upraviť** → zvoľ zobrazenie **Sekcie**.
3. Pridaj **prehľadovú kartu**: + Pridať kartu → hľadaj *Smart Heating –
   overview*. Jej sekciu roztiahni na celú šírku.
4. Pridaj **kartu izby** pre každú izbu: + Pridať kartu → *Smart Heating* →
   vyber izbu zo zoznamu. Žiadne ID netreba písať.

Radšej YAML? ⋮ → **Editor surovej konfigurácie** a vlož toto (karty izieb
je najľahšie pridať cez UI, ktoré `zone_id` doplní samo):

```yaml
views:
  - title: Kúrenie
    path: kurenie
    type: sections
    max_columns: 4
    sections:
      - type: grid
        column_span: 4
        cards:
          - type: custom:smart-heating-overview
      - type: grid
        cards:
          - type: custom:smart-heating-card
            zone_id: "xxxxxxxx"      # jedna sekcia na izbu
```

### Krok 5 – Dolaď nastavenia

- **Pre celý dom**: v prehľadovej karte ťukni na ⚙ **Nastavenia
  integrácie**. Uvidíš všetky nastavenia v skupinách (FVE prebytok, Úspory,
  Dynamické predkúrenie, Notifikácie, …). Každá skupina má **?** s
  vysvetlením a **Návod** otvorí celý zabudovaný návod.
- **Pre izbu**: ťukni na koliesko na karte izby – teploty, rozvrh (kedy
  začína Deň a Noc), prepínače (predkúrenie, krb, FVE), priorita FVE a
  Boost.
- **Úspory** sú predvolene vypnuté (zapnutý je len mráz z predpovede).
  Zapni tie, ktoré chceš, v skupine Úspory; každá izba ich môže vypnúť.

### Krok 6 – Over, že to funguje

- Karta izby ukazuje **Kúri / Nekúri** a pod tým krátky **dôvod** (napr.
  *Auto: nikto doma - útlm (Min)*). Keď sa ti niečo nezdá, dôvod zvyčajne
  povie prečo.
- Graf za 24 h sa naplní počas prvého dňa. **Nábehy** sa učia až po
  niekoľkých kúreniach. **Štatistiky** potrebujú merače energie.
- Poruchy (nedostupné zariadenie, izba nedosahuje cieľ) sa ukážu v
  prehľadovej karte a ako notifikácie.

### Pozri si skutočnú, funkčnú konfiguráciu

[docs/example-config.sk.md](docs/example-config.sk.md) ukazuje autorov
vlastný dom – šesť izieb, podlahové kúrenie, jedna klíma, krb, FVE s
batériou a dvojtarifa – so všetkými nastaveniami, vysvetlením prečo sú
takto, a YAML dashboardu.

### Nechaj si to nastaviť s AI asistentom

Ak používaš Clauda (alebo iného AI asistenta) s prístupom k tvojmu Home
Assistantovi, môžeš mu vložiť tento prompt. Nastavenie len navrhne a pred
každou zmenou sa spýta:

```text
Pomôž mi nastaviť integráciu Smart Heating (https://github.com/tomasbobala/smart_heating)
v mojom Home Assistante. Najprv si prečítaj jej README.sk.md, hlavne časť „Ako začať",
a ukážkovú konfiguráciu v docs/example-config.sk.md.

1. Vypíš moje izby a ku každej climate entity (termostaty podlahy, klímy), relé,
   senzory teploty, vlhkosti, príkonu (W) a energie (kWh), ktoré k nej patria.
2. Nájdi entity pre celý dom: vonkajšia teplota, tarifa, teplota pri krbe, výkon
   výroby FVE / siete / batérie a % batérie, počasie, osoby (person.*) a ciele
   notifikácií. Pri senzoroch FVE pozri živé hodnoty a povedz mi, či je export do
   siete záporný a nabíjanie batérie kladné.
3. Navrhni globálne nastavenia a jednu zónu na izbu (názov, typ zóny, termostat,
   klíma alebo radiátor, osoby, senzor podlahy, merače) ako tabuľku, s krátkym
   dôvodom pri všetkom, čo nie je samozrejmé.
4. Navrhni samostatný dashboard „Kúrenie" (zobrazenie Sekcie: hore prehľadová karta
   na celú šírku, pod ňou jedna karta na izbu) ako YAML.

Nič nemeň, kým to nepotvrdím. Potom ma krok za krokom preveď zadaním v
Nastavenia → Zariadenia a služby → Smart Heating → Konfigurovať.
```

---

## Obsah

- [Ako začať (krok za krokom)](#ako-začať-krok-za-krokom)
- [Kúriť teraz (boost)](#kúriť-teraz-boost)
- [Začať kúriť (príchod domov)](#začať-kúriť-príchod-domov)
- [Úsporné funkcie](#úsporné-funkcie)
- [Funkcie](#funkcie)
- [Architektúra](#architektúra)
- [Rozhodovacia logika — Kúrenie](#rozhodovacia-logika--kúrenie)
- [Rozhodovacia logika — Chladenie](#rozhodovacia-logika--chladenie)
- [Externý teplomer a presné riadenie AC](#externý-teplomer-a-presné-riadenie-ac)
- [Kaskáda FVE prebytku](#kaskáda-fve-prebytku)
- [Spotreba energie](#spotreba-energie)
- [Diagnostika](#diagnostika)
- [Notifikácie](#notifikácie)
- [Jazyk (i18n)](#jazyk-i18n)
- [Testy a CI](#testy-a-ci)
- [Režim Vypnuté — ako funguje](#režim-vypnuté--ako-funguje)
- [Instalácia](#instalácia)
- [Nastavenie](#nastavenie)
- [Entity vytvorené integráciou](#entity-vytvorené-integráciou)
- [Lovelace karty](#lovelace-karty)
- [Príklady použitia](#príklady-použitia)
- [Riešenie problémov](#riešenie-problémov)
- [Známe obmedzenia](#známe-obmedzenia)

---

## Pauza kúrenia z FVE a ručné prevzatie

- **Pauza:** klepni na dlaždicu FVE → Kaskáda FVE → pozastaviť na 1 h, 2 h, 4 h
  alebo do polnoci. Izby kúria na bežné teploty a prebytok ostáva pre dom a
  batériu. Pre automatizácie: `switch.smart_heating_fve_pauza`,
  `smart_heating.pause_solar`, `smart_heating.resume_solar`.
- **Ručné prevzatie:** keď termostat, klímu alebo relé zmeníš rukou, integrácia
  tejto izbe 30 minút (nastaviteľné) nič neposiela, potom sa vráti; tlačidlom
  "Obnoviť automatiku teraz" skôr. Karta zároveň ukazuje, čo je nastavené na
  každom zariadení.
- **Klíma s podlahou:** podlaha sa zapne len keď podľa nameranej rýchlosti klíma cieľ nestihne; panel Nábehy ukazuje kWh na 1 °C klímou a s podlahou. **Hysterézia krbu** (predvolene 1 °C) zabráni preblikávaniu zón okolo hranice.
- **Vypnutie izby na čas:** ⏻ Vypnúť na karte izby vypne jej kúrenie na 1 h (nastaviteľné), potom sa vráti automatika. Karta ukazuje len aktuálny režim (`mode_buttons: true` vráti tlačidlá Deň / Noc / Min).
- V nastaveniach je **Návod** so všetkými funkciami (SK / EN).

## Kúriť teraz (boost)

Tlačidlo 🚀 na karte izby hneď zapne kúrenie na zvolenú teplotu (predvolene
dennú) na 1, 2 alebo 3 h alebo **do ďalšej zmeny rozvrhu**, potom sa izba vráti
k rozvrhu. Počas boostu karta ukáže cieľ a koniec, „+1 h“ a „Ukončiť boost“.
Pre automatizácie a mobil: `smart_heating.boost` (`zone_id` alebo
`climate.smart_heating_<id>`, `temperature`, `minutes` alebo
`until_next_block`, `override_tariff`, `add`) a `smart_heating.boost_cancel`.

```yaml
action: smart_heating.boost
data:
  zone_id: climate.smart_heating_9b236916
  temperature: 22.5
  until_next_block: true
```

## Začať kúriť (príchod domov)

Tlačidlo **Začať kúriť** v hornom paneli (prehľadová karta) sa správa, akoby
niekto prichádzal domov: všetky izby v režime **Auto** prejdú na komfort
(Deň/Noc podľa času), aj keď nikto nie je doma. Platí, kým niekto naozaj
nepríde (osoba `home` alebo zapnutá Návšteva), najviac 2 h. Počas toho tlačidlo
ukazuje „Príchod do HH:MM · Zrušiť“. Keď je niekto doma, tlačidlo je
neaktívne (izby už kúria podľa prítomnosti). Nezávisí od úsporných funkcií.
Tarifu, ochranu podlahy a krb rešpektuje; na kúrenie hneď a cez tarifu slúži
Boost.

Pre automatizácie a mobil: `smart_heating.coming_home` (`minutes` 15–720,
predvolene 120) a `smart_heating.coming_home_cancel`.

```yaml
action: smart_heating.coming_home
data:
  minutes: 90
```

## Úsporné funkcie

Zapínajú sa v Globálnych nastaveniach (alebo v prehľadovej karte, skupina
**Úspory**) a platia v režime Auto. Každá izba ich môže vypnúť prepínačom
`switch.smart_heating_<id>_usporne_funkcie`. Ochrana podlahy, krb a
protimrazová ochrana platia vždy. Čo práve platí a čo sa integrácia naučila,
je v atribúte `uspory` senzora `sensor.smart_heating_<id>_stav`.

| Funkcia | Čo robí | Nastavenia |
|---|---|---|
| Optimálne vypnutie pred nocou | Denný komfort skončí skôr, izba do začiatku noci vychladne najviac o dovolený pokles. Rýchlosť chladnutia sa učí z dobehov. | `eco_dobeh`, `eco_dobeh_max`, `eco_dobeh_pokles` |
| Predhrev pred VT (HDO) | Z prechodov tarifnej entity sa naučí začiatky VT; pred nimi zvýši cieľ a podlaha nahreje zásobu v NT. | `eco_hdo`, `eco_hdo_minuty`, `eco_hdo_plus` |
| Slnečný deň | Pri slnečnej hodinovej predpovedi ráno kúri menej, teplo dodá FVE. | `eco_weather_entity`, `eco_slnko`, `eco_slnko_znizenie`, `eco_slnko_do`, `eco_slnko_oblacnost` |
| Mráz z predpovede | Dynamické predkúrenie počíta s najnižšou teplotou na najbližších 12 h. | `eco_mraz` (predvolene zapnuté, potrebuje entitu počasia) |
| Nikto doma | Keď sú všetky osoby zón preč dlhšie, neplatí predkúrenie ani komfort pri mraze. | `eco_nepritomnost`, `eco_nepritomnost_minuty` |
| Príchod domov | Osoba s GPS sa blíži domov a je bližšie ako nastavená vzdialenosť → jej izby kúria na komfort. | `eco_prichod`, `eco_prichod_km` |
| Mierny útlm v mraze | Vonku pod hranicou drží prázdna izba Min + X namiesto plného komfortu. | `eco_mraz_mierny`, `eco_mraz_plus` |

## Funkcie

|   |   |
|---|---|
| 🏠 **Viacero zón** | Každá miestnosť má vlastný režim, teploty a časy, so spoločnými globálnymi nastaveniami. |
| 🔥 **Podlahové kúrenie** | Elektrické podlahové kúrenie s max. teplotou podlahy (s hysteréziou, aby relé necvakalo) a voliteľnou min. teplotou podlahy, ktorá drží podlahu teplú aj pri teplom vzduchu. |
| ♨️ **Zóna radiátor + podlaha** | Dve nezávislé regulácie v jednej miestnosti (napr. kúpeľňa): elektrický radiátor cez relé drží vzduch, podlaha vlastné minimum. |
| ❄️ **Kúrenie aj chladenie klímou** | Klimatizácia ako primárny zdroj tepla, plus zámerne jednoduchšia logika chladenia riadená batériou FVE. |
| 🪵 **Reaguje na krb** | Vypne kúrenie v miestnosti, keď je pri krbe dostatočne teplo. |
| 💶 **Sleduje tarifu** | Globálne zablokovanie kúrenia pri vysokej tarife. |
| ☀️ **Kaskáda FVE prebytku** | Izby kúria z prebytku podľa priority (1 → 2 → 3). Riadené skutočným výkonom: priorita sa pridá, kým je prebytok, a odoberá sa od najnižšej, keď batéria vybíja alebo sa berie zo siete, s nastaviteľnými hranicami a časmi. |
| ⚡ **Spotreba energie** | Merače po zdrojoch (podlaha, klíma, radiátor): príkon a spotreba za dnes po izbách aj za dom, kontrola meračov a panel štatistík (FVE verzus sieť, kWh na stupeňodeň, poradie izieb). |
| 🩺 **Diagnostika** | Upozorní na nedostupné zariadenia, nezmyselné hodnoty a izby, ktoré sa nevedia dohriať. |
| 🥶 **Protimrazová ochrana** | Núdzová ochrana zabráni zamrznutiu, aj počas zablokovania tarifou. |
| 🧊 **Vynútené kúrenie pri mraze** | Per zóna nastaviteľná vonkajšia hranica spustí komfortné kúrenie v Auto režime. |
| ⏰ **Predkúrenie** | Pevné časové okno pred príchodom, nezávisle od reálnej prítomnosti. |
| 🌡️ **Externý teplomer** | Presnejšie riadenie, keď vstavaný senzor AC/podlahovky nestačí. |
| 🚀 **Boost** | Okamžité, dočasné komfortné kúrenie na požiadanie. |
| 🎛️ **Vlastné Lovelace karty** | Jedna karta na zónu s grafom za 24 h a plným ovládaním bez YAML, plus prehľadová karta celého domu, v ktorej sa dajú meniť aj nastavenia integrácie. |
| 📈 **Záznam nábehov** | Každý nábeh sa zaznamená (minúty na 1 °C) – základ pre adaptívne predkúrenie. |
| 🌍 **Slovenčina a angličtina** | Karta aj texty generované backendom (dôvody, notifikácie) podporujú oba jazyky. |

---

## Architektúra

### Hub (jeden na inštanciu Home Assistant)

Všetky globálne nastavenia sa spravujú cez **Nastaviť → Globálne nastavenia**
(nie ako samostatné entity — všetko na jednom mieste):

| Nastavenie | Popis |
|---|---|
| Senzor vonkajšej teploty | používa sa aj na vynútené kúrenie pri mraze a Auto-sezónu |
| Entita tarify / povolenie kúrenia | `on` = kúrenie povolené (najvyššia priorita blok) |
| Krb - senzor teploty | teplota pri krbe |
| Krb - prahová teplota (°C) | nad ktorou sa vypne kúrenie v zónach reagujúcich na krb |
| FVE prebytok entita | `on` = fotovoltaika vyrába prebytok a batéria je nabitá (pre kúrenie) |
| Batéria FVE - stav nabitia (%) | číselný senzor SOC, používa sa pre jednoduché chladenie |
| Núdzová protimrazová ochrana (°C) | preráža aj tarifu |
| Dovolenka / Neprítomnosť | force Min vo všetkých zónach (Auto režim) |
| Notifikačné entity | kam sa posielajú upozornenia (dá sa vybrať viacero naraz) |
| Jazyk | `auto \| en \| sk` — jazyk dôvodov/notifikácií generovaných backendom |

### Zóna (koľko izieb, toľko zón)

Pridáva sa cez **Options Flow** (Nastavenia → Zariadenia a služby → Smart Heating
→ Nastaviť → Pridať zónu):

- **Typ zóny:**
  - `floor` — len podlahové kúrenie
  - `floor_ac` — klimatizácia (kúrenie aj chladenie) ako primárny zdroj, podlaha
    ako záložné dokurovanie (len pri kúrení — chladiť nevie)
  - `radiator_floor` — dve nezávislé regulácie (napr. kúpeľňa): elektrický
    radiátor cez relé drží teplotu **vzduchu**, podlaha samostatne drží
    **minimálnu teplotu podlahy**. Vyžaduje relé radiátora a externý teplomer
- Podlahový `climate` termostat (povinné)
- Klimatizačný `climate` entity (len pre `floor_ac`)
- Relé radiátora – switch / input_boolean / light (len pre `radiator_floor`)
- Senzor teploty podlahy (voliteľné, pre max./min. teplotu podlahy)
- **Externý teplomer zóny** (voliteľné) — nahradí vstavaný senzor vo výpočtoch
- Osoby sledované cez GPS (`person.x`)
- Manuálny presence override (napr. `input_boolean.navsteva` pre návštevu)
- Reaguj na krb (áno/nie)
- Udržiavať min. teplotu podlahy (áno/nie)
- **Senzory príkonu** a **senzory energie** (voliteľné, viac sa sčíta) – pre spotrebu na kartách

---

## Rozhodovacia logika — Kúrenie

Pre zónu v sezóne **Kúrenie** (pozri nižšie, ako sa sezóna určuje) sa v tomto
poradí vyhodnocuje cieľ (vyššie položky prebíjajú nižšie):

```
0. NÚDZOVÁ OCHRANA
   current_temp < núdzová hranica (default 8°C)
   → krátko zapne kúrenie, PRERAZÍ TARIFU (nie floor/krb bezpečnosť)

0.5 FVE PREBYTOK
   FVE entita = on A zóna má "Využi FVE prebytok" zapnuté
   → cieľ = Deň/Noc komfort, PRERAZÍ TARIFU (nie floor/krb)

1. TARIFA
   Entita "kúrenie povolené" != on → VYPNI VŠETKO (podlahu aj AC)

2. BEZPEČNOSŤ PODLAHY
   Teplota podlahy >= max (per zóna) → VYPNI, bez výnimky

3. KRB
   Zóna má "Reaguj na krb" zapnuté A teplota pri krbe >= threshold → VYPNI

4. MANUÁLNY REŽIM (ak zóna nie je v Auto)
   Den / Noc / Min / Mraz / Vypnute — priama teplota, žiadne ďalšie vyhodnocovanie

5. AUTO
   a. Urč Deň/Noc komfortnú teplotu podľa aktuálneho času (samostatné hranice
      pre pracovný deň a víkend)
   b. Skutočne je niekto doma (GPS alebo manuálny override)? → Komfort
   c. Beží okno predkúrenia? (len Po–Pia, pevný čas) → Komfort
   d. Vonkajšia teplota <= per-zóna hranica? → Komfort (vynútené kúrenie pri mraze)
   e. Inak → Min (len udržiavanie, baseline)
```

**Boost** (tlačidlo, dočasné na X hodín) sa vyhodnocuje pred krokom 4 — prebíja
manuálny režim aj Auto, ale **rešpektuje** tarifu, podlahu aj krb. Nezávisí od
reálnej prítomnosti.

### Zóna `floor_ac` v Kúrení — priorita AC → podlaha

1. AC sa nastaví na vypočítaný cieľ ako prvá (primárny zdroj) — pozri aj
   [Externý teplomer](#externý-teplomer-a-presné-riadenie-ac) nižšie, ak má AC
   nepresný vlastný senzor
2. Ak aktuálna teplota zaostáva za cieľom o viac než nastavený rozdiel (°C)
   dlhšie než nastavený čas (minúty), zapne sa aj podlaha ako dokurovanie
3. Keď AC dobehne cieľ, podlaha sa vypne

---

## Rozhodovacia logika — Chladenie

Platí **len pre zóny typu `floor_ac`**. Podlaha sa pri chladení nikdy nezapája.

### Ako sa určí sezóna (Kúrenie vs Chladenie)

Každá `floor_ac` zóna má vlastný prepínač **Sezóna**: `Kurenie` / `Chladenie` / `Auto`.

- **Kurenie** / **Chladenie** — manuálne vynútené, ignoruje vonkajšiu teplotu
- **Auto** — vonkajšia teplota >= per-zóna hranica → **Chladenie**, inak **Kúrenie**

### Logika v sezóne Chladenie (zámerne jednoduchšia než kúrenie)

Žiadna prítomnosť, žiadny Deň/Noc, žiadne predkúrenie — len:

```
1. Manuálny rezim = Vypnute? → AC off, koniec

2. Batéria FVE (%) >= nastavená hranica?
   → NIE → AC off
   → ÁNO → pokračuj

3. Ma zóna externý teplomer?
   → NIE → chladí (spolieha sa na vlastný senzor AC, ako doteraz)
   → ÁNO → hysteréza podľa externého teplomera:
       teplomer <= cieľ - hysterézia → vypni chladenie
       teplomer >= cieľ + hysterézia → zapni chladenie
       (v pásme medzi) → nechaj predchádzajúci stav (anti-cyklovanie)
```

`Cieľová teplota chladenia` slúži zároveň ako hranica pre hysterézu **aj** ako
fyzická hodnota, ktorá sa reálne pošle klimatizácii.

---

## Externý teplomer a presné riadenie AC

Bežný problém: vstavaný senzor klimatizácie môže byť nepresný alebo neodráža
reálnu teplotu v miestnosti (napr. je pri okne, alebo miestnosť má iný tepelný
zdroj ako krb). Riešenie:

1. V nastavení zóny priraď **Externý teplomer zóny** (napr. teplomer pri krbe)
2. Táto hodnota **nahradí** vstavaný senzor vo **všetkých** výpočtoch danej zóny
   (zobrazená aktuálna teplota, núdzová ochrana, AC↔podlaha priorita, hysteréza
   pri kúrení aj chladení)
3. Pri kúrení navyše: AC dostane príkaz kúriť na **pevný fyzický setpoint**
   (`AC fyzický setpoint`, napr. 26°C) namiesto vypočítaného komfortného cieľa
   — pretože jej vlastný senzor a regulačný okruh sú nepresné. O tom, **či**
   AC vôbec beží, rozhoduje `AC hysteréza` vs externý teplomer, nie AC sama.

Ak zóna **nemá** externý teplomer nastavený, všetko funguje presne ako predtým
(AC sa riadi vlastným senzorom a regulačným okruhom).

---

## Kaskáda FVE prebytku

Každá zóna so zapnutým *Využi FVE prebytok* má **prioritu FVE** (1 / 2 / 3).
Izby s prioritou 1 kúria z prebytku prvé, ostatné len keď prebytok ešte zostáva.

**Riadenie podľa výkonu** (Globálne nastavenia → *Riadiť FVE prebytok podľa
výkonu*, odporúčané). Vstupy: výroba FVE, výkon siete, výkon batérie a SOC
batérie, s voliteľnými znamienkami. Vyhodnocuje sa každých 30 s.

- **Pridávanie:** dostupný prebytok = export do siete + nabíjanie batérie
  (nabíjanie sa ráta až od *nabíjanie batérie je prebytok od SOC*, takže sa
  batéria nabije prvá). Keď vydrží nad *pridať prioritu pri prebytku* počas
  *trvajúcom*, pridá sa ďalšia priorita, a po rovnakom čase prípadne ďalšia.
- **Odoberanie (hysteréza):** vybíjanie batérie alebo odber zo siete nad
  *odobrať pri*, alebo výroba pod *nedostatočná výroba*, počas *trvajúcom* →
  odpojí sa najnižšia aktívna priorita; ak to trvá ďalej, po rovnakom čase
  ďalšia. Pod *vypnúť všetko pri batérii pod* sa vypne všetko hneď.
- Medzi oboma hranicami sa nič nemení, takže prechodný mrak izby nezapína a
  nevypína.

`sensor.smart_heating_fve_kaskada` ukazuje aktívnu prioritu (0 = nič) a
namerané výkony, takže ho môžu použiť aj iné automatizácie. Všetky hodnoty sa
dajú meniť v Globálnych nastaveniach aj v prehľadovej karte.

**Bez senzorov výkonu** stačí obyčajná entita prebytku áno/nie. Kaskáda potom
pridá nižšie priority, keď sú všetky vyššie izby 10 minút na cieli, a odpojí
ich hneď, keď niektorá vyššia vychladne.

## Spotreba energie

Každá zóna môže mať merače **príkonu** (W) a **energie** (kWh) **po
zdrojoch**: podlaha, klíma a radiátor (každý ako zoznam, napr. dva okruhy
podlahy), plus "ostatné" senzory. Karta zóny potom ukazuje príkon po zdrojoch.

- Zdroj s meračom príkonu sa ráta ako **v chode nad 20 W**. Podľa toho sa určuje
  stav zóny, `v_chode` aj "Kúrenie dnes", spoľahlivejšie než podľa `hvac_action`.
- **Kontrola meračov:** hlási kúrenie, ale 10 min ťahá 0 W (vypadnutý ohrev),
  alebo ťahá viac ako 50 W, hoci má byť vypnutý (zaseknuté relé) → porucha s
  notifikáciou.

- Karta zóny ukazuje aktuálny príkon a spotrebu za dnes.
- Prehľadová karta ukazuje súčet za celý dom.
- Spotreba za dnes sa berie z 5-minútových štatistík Home Assistanta, takže
  funguje akýkoľvek senzor energie s dlhodobými štatistikami (kumulatívne
  merače aj denné utility metre). Obnovuje sa každých 5 minút, príkon sa
  mení živo bez prekresľovania celej karty.

### Štatistiky

Tlačidlo **Štatistiky** v prehľadovej karte otvorí panel za dnes, 7 alebo 30
dní: celková spotreba rozdelená na **FVE / batériu / sieť** (FVE + batéria +
sieť = spotreba), z toho prebytok z kaskády FVE, **kWh na stupeňodeň** (základ
18 °C) v porovnaní s predchádzajúcim obdobím (len keď je porovnateľné), graf po
dňoch alebo hodinách s mriežkou a hodnotami (ťuknutím na stĺpec detail), poradie
izieb, kontrola meračov a priemerná vlhkosť.

Rozdelenie podľa zdroja: integrácia každých 30 s zo senzorov výkonu FVE, siete
a batérie (Globálne nastavenia) rozdelí spotrebu domu na
`sensor.smart_heating_energia_domu_zo_siete`, `..._z_fve` a `..._z_baterie`
(proporcionálne). Panel v každej hodine rozdelí spotrebu kúrenia rovnakým
pomerom ako celý dom – funguje aj pre zdroje len s meračom energie (klíma).
Obdobie pred vznikom týchto senzorov je „nerozdelené“.

### Panel kaskády FVE

Klik na dlaždicu **FVE prebytok** v prehľade otvorí panel: stav kaskády a od
kedy platí, toky (výroba, do siete, zo siete, batéria, prebytok vs. prah),
čo kaskáda robí a prečo s odpočtom (pridanie / odobratie priority), priority
1–5 so stavom každej izby (kúri, akumulácia a čas do ďalšieho kroku, na maxime,
čaká, blokované) a priebeh dňa. Priority sú 1–5.

**Max. príkon kúrenia z prebytku** (`pv_max_heat_power`, predvolene 7000 W,
0 = bez limitu) necháva rezervu pre dom: ďalšia priorita sa pridá, len ak sa
kúrenie aj s ďalšou zónou zmestí do limitu; nad limitom sa najnižšia priorita
odoberie. Príkon kúrenia = súčet meračov príkonu zón.

### Akumulácia prebytku FVE

Pri prebytku FVE zóna začne na dennej teplote a vždy, keď ju dosiahne (najskôr
po `pv_acc_minutes`, predvolene 15 min), sa cieľ zvýši o `pv_acc_step`
(predvolene 1 °C) – až po **max. teplotu z prebytku** zóny
(`number.*_fve_max_teplota`, predvolene 24 °C). Po skončení prebytku sa cieľ
vráti na normál. Vypína sa prepínačom `switch.*_fve_akumulacia`; všetko sa
nastavuje aj na kartách. V zóne s klímou kúri najprv klíma, podlaha ako záloha.

Počas kúrenia z prebytku sa krb neberie do úvahy. Teplo z FVE sa ani **po
skončení prebytku** nepovažuje za horiaci krb: integrácia si zapamätá najvyššiu
teplotu pri krbe počas prebytku a krb začne vypínať zóny až keď teplota stúpne
aspoň o 1 °C nad tento vrchol (naozaj sa zakúrilo), alebo znova platí bežne,
keď izba vychladne pod hranicu krbu mínus hysterézu. Ak krb horel už pri
začiatku prebytku, správa sa ako doteraz. Max. teplotu z FVE preto netreba
dávať pod hranicu krbu.

### Vlhkosť (len sledovanie)

Voliteľný senzor vlhkosti pri zóne a senzory vonkajšej vlhkosti a tlaku
v Globálnych nastaveniach. Zóna dostane pocitovú teplotu (Steadman, bez vetra),
rosný bod a odporúčanie vetrania (porovnáva absolútnu vlhkosť dnu a vonku);
karta zóny ich ukáže v jednom riadku, prehľad vonkajšiu vlhkosť a tlak s trendom
za 3 h. Voliteľná notifikácia, keď je vlhkosť hodinu nad 65 % alebo pod 30 %.
Podľa vlhkosti sa zatiaľ nereguluje.

## Diagnostika

Ako porucha sa hlási (riadok na karte zóny, riadok *Poruchy* v prehľade a
notifikácia pri vzniku aj vyriešení):

- termostat, klíma, relé radiátora alebo senzor nedostupné viac ako 15 min,
- nezmyselná teplota v miestnosti alebo podlahy,
- izba, ktorá 3 h kúri a stále je viac ako 1 °C pod cieľom.

## Notifikácie

10 samostatných kategórií, každá s vlastným prepínačom v **Globálnych nastaveniach**
(defaultne všetky zapnuté):

| Kategória | Rozsah | Príklad |
|---|---|---|
| Tarifa | 1× pre celý dom | `Globálny stav: kúrenie zablokované vysokou tarifou.` |
| Podlaha | per zóna | `{zóna}: kúrenie vypnuté - podlaha dosiahla max. teplotu {teplota}.` |
| Krb | 1× so zoznamom zón | `Krb: kúrenie vypnuté v zónach: {zoznam}.` |
| Núdzová ochrana | 1× so zoznamom zón | `Núdzová ochrana aktivovaná v zónach: {zoznam}!` |
| Boost | per zóna | `Boost aktivovaný v zóne {zóna} na {hodiny} h.` |
| Chladenie | per zóna | `{zóna}: chladenie spustené (batéria {%}, cieľ {°C}).` |
| Dovolenka | 1× pre celý dom | `Dovolenka aktivovaná - všetky zóny na Min.` |
| Predkúrenie | per zóna | `{zóna}: predkúrenie spustené pred príchodom.` |
| AC/podlaha záloha | per zóna, len `floor_ac` | `{zóna}: AC nestíha, podlaha zapojená ako dokurovanie.` |
| Vonkajšia hranica (mráz) | per zóna | `{zóna}: nízka vonkajšia teplota vynútila kúrenie.` |
| Týždenný report | 1× v nedeľu 20:05 | `Kúrenie: 48,0 kWh (minulý týždeň 52,8 kWh)`, na stupeňodeň a porovnanie, zdroj FVE / batéria / sieť, najdrahšia izba, počet porúch |

Týždenný report sa dá poslať aj kedykoľvek službou `smart_heating.send_weekly_report`
(napr. na vyskúšanie). Číta hodinové štatistiky meračov energie, rovnako ako panel
Štatistiky na karte.

Väčšina kategórií posiela **aj** správu o návrate do normálu (napr. "kúrenie obnovené").
Po reštarte HA je 3-minútové ochranné okno, počas ktorého sa notifikácie neposielajú
(len sa ticho zaznamená základný stav) — zabraňuje falošným upozorneniam za stav,
ktorý existoval už pred reštartom. **Notifikačná entita** podporuje výber **viacerých**
cieľov naraz (napr. telefóny oboch partnerov).

---

## Jazyk (i18n)

Integrácia aj karta podporujú slovenčinu aj angličtinu:

- **Karta**: `language: auto | en | sk` v konfigurácii karty (`auto` sleduje jazyk HA)
- **Backend** (dôvody rozhodnutí, zdroj kúrenia, notifikácie): pole **Jazyk** v
  Globálnych nastaveniach integrácie (`auto | en | sk`)

Obe sú nezávislé — môžeš mať kartu po anglicky a notifikácie po slovensky, ak chceš.

---

## Testy a CI

Projekt má skutočnú testovaciu sadu (nie len manuálne overenie):

- **Python** (`pytest` + `pytest-homeassistant-custom-component`) — rozhodovacia
  logika, i18n, notifikácie, config/options flow (vrátane regresných testov na
  konkrétne bugy nájdené počas vývoja)
- **JavaScript** (`node:test` + `jsdom`) — karta, i18n, optimalizácia prekresľovania

```bash
# Python
pip install -r requirements-test.txt
pytest

# JS
npm install
npm test
```

GitHub Actions (`.github/workflows/validate.yml`) spúšťa oboje pri každom
push/PR, spolu s oficiálnou HACS a `hassfest` validáciou.

---

## Režim Vypnuté — ako funguje

Pri **prechode** do režimu Vypnuté (zmena z iného režimu) sa pošle `off`
**jedenkrát**. Pokým zóna **zostáva** vo Vypnuté, coordinator už do zariadenia
vôbec nezasahuje — necháš si ho ovládať úplne sám (napr. prepnúť klimatizáciu
na chladenie mimo Smart Heating), kým znova neprepneš na iný režim. Toto platí
rovnako pre kúrenie aj chladenie.

---

## Instalácia

### Cez HACS (odporúčané)

1. HACS → tri bodky vpravo hore → **Vlastné repozitáre**
2. URL: `https://github.com/tomasbobala/smart_heating`
3. Kategória: **Integrácia**
4. Vyhľadaj "Smart Heating" v HACS a nainštaluj
5. Reštartuj Home Assistant

### Manuálne

1. Skopíruj `custom_components/smart_heating` do `config/custom_components/smart_heating`
2. Reštartuj Home Assistant

---

## Nastavenie

### 1. Pridanie integrácie (hub)

**Nastavenia → Zariadenia a služby → Pridať integráciu → Smart Heating**

Všetky polia sú voliteľné — dajú sa doplniť aj neskôr cez "Nastaviť → Globálne
nastavenia".

### 2. Pridanie zóny

Na dlaždici integrácie klikni **Nastaviť (Configure)** → **Pridať zónu**:

- Zadaj názov, vyber typ zóny a podlahový/klimatizačný `climate` entity
- Voliteľne priraď externý teplomer, senzor teploty podlahy
- Priraď osoby na sledovanie prítomnosti
- Ulož

Po pridaní zóny sa vytvorí ~19–26 entít (podľa typu zóny) s predvolenými
hodnotami, ktoré si doladíš cez entity alebo priamo cez Lovelace kartu.

### 3. Karta sa pridá automaticky — žiadne ručné kroky

Od verzie 0.12.0 je Lovelace karta zabudovaná **priamo vo vnútri**
`custom_components/smart_heating/` a pri štarte Home Assistant sa **sama
zaregistruje** — ako statický súbor **aj** ako automaticky vložený dashboard
resource. To znamená:

- HACS ju nasadí automaticky spolu so zvyškom kódu (leží pod
  `custom_components/`, nie v samostatnom priečinku `www/`)
- **Žiadne** ručné kopírovanie do `config/www/`
- **Žiadne** ručné pridávanie resource cez Nastavenia → Ovládacie panely → Zdroje
- Cache sa rieši sama — do vloženej URL sa automaticky zapíše nainštalovaná
  verzia, takže po aktualizácii stačí len reštart HA

Stačí pridať kartu na dashboard cez UI (Upraviť dashboard → Pridať kartu →
Smart Heating) — otvorí sa vizuálny výber zóny, netreba písať `zone_id`
ručne. Alebo priamo v YAML:

```yaml
type: custom:smart-heating-card
zone_id: "xxxxxxxx"
name: "Obývačka"       # volitelne, inak sa pouzije meno z climate entity
```

Ak sa karta neobjaví hneď po inštalácii/aktualizácii, treba **úplný reštart
Home Assistant** (nie len HACS "reload") — registrácia prebieha len raz, pri
štarte.

---

## Entity vytvorené integráciou

Hub **nemá** žiadne vlastné entity — všetko globálne je súčasťou Globálnych
nastavení (Options Flow).

### Per zóna (`<id>` = interné ID zóny)

| Entity | Popis |
|---|---|
| `climate.smart_heating_<id>` | hlavný virtuálny termostat — primárne ovládacie miesto (podporuje aj Cool pri `floor_ac`) |
| `select.smart_heating_<id>_rezim` | Auto / Den / Noc / Min / Mraz / Vypnute |
| `select.smart_heating_<id>_sezona` | **len `floor_ac`**: Kurenie / Chladenie / Auto |
| `number..._teplota_den` / `_teplota_noc` / `_teplota_min` / `_teplota_mraz` | teploty kúrenia |
| `number..._floor_max` / `_floor_hysterezia` | max. podlahy: vypne na maxime, znova zapne pod max - hysteréza. Keď senzor podlahy 10 min nedáva platnú hodnotu, podlahovka sa vypne (atribút `floor_sensor_lost`) |
| `number..._floor_min` + `switch..._udrzat_min_podlahy` | min. teplota podlahy: podlaha kúri pod ňou aj keď je vzduch teplý |
| `sensor.smart_heating_fve_kaskada` | FVE podľa výkonu: aktívna priorita (0 = nič), výkony, dostupný prebytok, kedy sa pridá / odoberie ďalšia priorita |
| `select..._fve_priorita` | kaskáda FVE prebytku: 1 kúri prvá; 2 a 3 sa pridajú, keď sú vyššie priority 10 min nahriate, a odpoja sa hneď, keď vyššia vychladne o > 0,5 °C |
| `number..._radiator_hysterezia` | len zóny s radiátorom: radiátor zapne pod cieľ - hysteréza, vypne na cieli |
| atribúty `sensor..._stav`: `problemy`, `nabeh_min_na_stupen`, `nabehy_pocet` | aktuálne poruchy; záznam nábehov (medián minút na 1 °C, počet) |
| `number..._vonkajsia_hranica` | hranica pre vynútené kúrenie pri mraze |
| `number..._boost_hodiny` | trvanie Boostu |
| `number..._ac_priorita_rozdiel` / `_ac_priorita_minuty` | **len `floor_ac`**: kedy nastúpi podlaha ako záloha |
| `number..._ac_setpoint_teplota` | **len `floor_ac`**: fyzický setpoint AC pri kúrení (s ext. teplomerom) |
| `number..._ac_hysterezia` | **len `floor_ac`**: hysteréza pre zapnutie/vypnutie AC (kúrenie aj chladenie); pri pevnom AC setpointe a pri chladení klíma beží aj stojí najmenej 10 min (nízka batéria chladenie vypne hneď) |
| `number..._teplota_chladenie` | **len `floor_ac`**: cieľ/setpoint chladenia |
| `number..._bateria_hranica_chladenie` | **len `floor_ac`**: min. % SOC batérie pre chladenie |
| `number..._vonkajsia_hranica_chladenie` | **len `floor_ac`**: hranica pre Auto-sezónu |
| `time..._den_od_tyzden` / `_vikend`, `_noc_od_tyzden` / `_vikend` | časové hranice Deň/Noc |
| `time..._predkurenie_od` / `_do` | okno predkúrenia (len Po–Pia) |
| `switch..._predkurenie_povolene` | zapnutie/vypnutie predkúrenia |
| `switch..._reaguj_na_krb` | zapnutie/vypnutie reakcie na krb |
| `switch..._vyuzi_fve_prebytok` | zapnutie/vypnutie využitia FVE prebytku (kúrenie) |
| `button..._boost` | okamžité spustenie Boostu |
| `binary_sensor.smart_heating_<id>_v_chode` | zapnutý, keď zóna reálne kúri alebo chladí (atribút `action`: heating / cooling / idle / off) — lacná história pre prehľadovú kartu, použiteľný aj v `history_stats` |
| `sensor.smart_heating_<id>_hodiny_kurenia` | súčet hodín, keď zóna kúrila (diagnostika); z jeho dlhodobých štatistík má karta Audit čas kúrenia za mesiace a sezónu. `sensor.smart_heating_hodiny_kurenia_domu` = aspoň jedna zóna kúrila |
| `sensor..._stav` | diagnostický dôvod aktuálneho rozhodnutia + atribúty (`heating_allowed`, `season`, `release_control`, `zdroj_kurenia`, `tariff_blocked`, `floor_override`, `krb_override`, `emergency_active`, `pv_active`, `boost_active`, `outdoor_temperature`, `cold_outdoor_active`, a pre prehľadovú kartu `outdoor_entity`, `presence_entities`, `manual_presence_entities`) |
| `sensor..._ciel` | požadovaná teplota zóny (`state_class: measurement`, štatistiky pre graf 24 h na karte) |

---

## Lovelace karty

`custom_components/smart_heating/www/smart-heating-card.js` — čisté JavaScript web components, žiadny build
krok. Súbor obsahuje dve karty.

### Karta zóny — `custom:smart-heating-card`

Jedna karta = jedna zóna:

- **Stav na prvý pohľad** — farebný pásik vľavo a odznak stavu: Kúri
  (oranžový, pulzuje) / Nekúri / Chladí / Vypnuté. Stav vychádza z toho, čo
  reálne beží (ak zariadenie hlási vlastný `hvac_action`, použije sa ten), nie
  len z toho, že je kúrenie povolené
- **Veľká aktuálna teplota** a vedľa nej **graf za 24 h**: skutočná teplota
  (plná čiara) a požadovaná teplota, ktorá v tom čase platila (prerušované
  schody). Tooltip ukáže čas, skutočnú a požadovanú teplotu. Údaje sú z
  5-minútových štatistík, ktoré si Home Assistant sám počíta pre senzory zóny
  `sensor.smart_heating_<id>_teplota` a `sensor.smart_heating_<id>_ciel`,
  takže načítanie je lacné. Tieto senzory nevylučuj z recordera; graf sa
  doplní počas prvého dňa.
  Kliknutím na teplotu sa otvorí jej história
- **Štítok odchýlky** — `v cieli` (±0,5 °C), `+1,0° nad`, `−1,6° pod` — a
  teplota podlahy
- **Cieľ − / +** priamo na karte. Viac klikov sa spojí do jedného volania
  `climate.set_temperature`; hodnota sa uloží pre práve aktívny podrežim
  (Deň / Noc / Min)
- **Lišta režimov** Auto / Deň / Noc / Min. Mráz a Vypnuté sa na nej ukážu
  len keď sú aktívne; všetkých šesť režimov je v nastaveniach
- **Riadok s dôvodom** rozhodnutia a farebné odznaky (tarifa, FVE prebytok,
  krb, núdzová ochrana, Boost…)
- **Ozubené koliesko** otvára nastavenia ako zbaliteľné sekcie: režim, sezóna
  (len zóny s AC), teploty, chladenie, časy, prepínače a Boost. Ich obsah sa
  vykresľuje len keď sú otvorené, takže karta je na mobile ľahká
- **Vizuálny editor** pri pridávaní karty (dropdown zón, výber jazyka)

```yaml
type: custom:smart-heating-card
zone_id: "xxxxxxxx"
name: "Obývačka"       # voliteľné, inak sa použije meno z climate entity
language: auto          # voliteľné: auto | en | sk
```

### Prehľadová karta — `custom:smart-heating-overview`

Jedna karta pre celý dom, najlepšie na celú šírku nad kartami zón.
Nepotrebuje žiadnu konfiguráciu — stačí `type: custom:smart-heating-overview`;
vonkajší senzor a entity prítomnosti si vezme z integrácie:

- **Vonkajšia teplota** so zmenou za posledné 3 h a dnešným rozsahom
- **Dlaždice podmienok** — vstavané: `heating` (kúri N z M izieb), `presence`
  (kto je doma, z entít prítomnosti zón), `guests` (návšteva), `pv`
  (využíva sa FVE prebytok), `tariff` (tarifa blokuje kúrenie), `krb` (teplota
  pri krbe a či vypína zóny; klik otvorí históriu senzora), `emergency`, `boost`; plus ľubovoľné vlastné entity. Núdzová
  ochrana a Boost sa objavia samé, keď sú aktívne. Klik na Návštevu alebo na
  dlaždicu `input_boolean` / `switch` / `light` / `fan` ju prepne, ostatné
  otvoria detail entity (pre dlaždicu: `tap_action: more-info | toggle | none`)
- **Súhrn** — koľko izieb je v cieli / nad cieľom / pod cieľom a ako dlho dnes
  kúrilo (čas, keď kúrila aspoň jedna zóna)
- **Začať kúriť** — izby kúria, akoby niekto prichádzal domov (pozri
  [Začať kúriť](#začať-kúriť-príchod-domov))

```yaml
type: custom:smart-heating-overview
outdoor_entity: sensor.outdoor_temperature   # voliteľné, predvolene vonkajší senzor z integrácie
zones: ["xxxxxxxx", "yyyyyyyy"]              # voliteľné, predvolene všetky zóny
tiles:                                       # voliteľné, predvolene heating, presence, guests, pv, tariff, krb
  - name: Doma
    icon: mdi:home-account
    entities: [person.tomas, person.monika]  # ukáže, kto je doma
  - entity: input_boolean.navsteva
    name: Návšteva
    icon: mdi:account-group
  - entity: input_boolean.krb_hori
    name: Krb
    icon: mdi:fireplace
    on_text: Horí
    off_text: Nehorí
    color: hot                               # on (zelená) | hot | cold | warn
    tap_action: toggle                       # predvolené pre input_boolean/switch/light/fan
  - tariff
  - pv
  - heating
grid_options:
  columns: full
```

### Karta Audit kúrenia — `custom:smart-heating-audit`

Ako sa kúrilo za posledných **7 alebo 30 dní** alebo za celú **sezónu** (od
1. septembra) – prepínač hore. Nepotrebuje žiadnu konfiguráciu:

- **Súhrn** – spotreba (a koľko z nej bolo z FVE), komfort (podiel času v cieli
  alebo nad), čas kúrenia domu (aspoň jedna izba) a kWh na stupeňodeň. Pri
  spotrebe a kWh na stupeňodeň je zmena oproti predchádzajúcim 7 / 30 dňom
  (sezóna: rovnaká časť minulej sezóny); kWh na stupeňodeň je porovnateľné aj
  pri inom počasí
- **Izby** – priemerná teplota, priemerný rozdiel oproti cieľu, podiel času viac
  ako 0,5 °C pod cieľom, hodiny kúrenia, zapnutia za deň a kWh. **Ťuknutím na
  izbu** sa otvorí jej detail: spotreba s priemernou teplotou a cieľom po dňoch,
  hodiny kúrenia po dňoch a čo ju brzdilo
- **Spotreba po dňoch / po mesiacoch** – poskladaná po izbách, prerušovaná
  čiara = priemerná vonkajšia teplota; prejdením myšou alebo ťuknutím na stĺpec
  sa ukáže spotreba izieb, vonkajšia teplota a čas kúrenia; ťuknutím na izbu
  v legende ju skryješ alebo ukážeš
- **Kedy sa kúrilo** – mapa dní × hodín, farba ukazuje minúty kúrenia v každej
  hodine (dom alebo izba s otvoreným detailom)
- **Čo brzdilo kúrenie** – podiel času, keď izby zastavil krb, tarifa, nikto
  doma, limit podlahy alebo Vypnuté / ručne
- **Odporúčania** – napr. izba často pod cieľom, ktorú blokuje tarifa, izba,
  ktorá takmer nekúri, lebo má teplo z okolia, krátke cykly, najväčší
  spotrebič, viac energie na stupeňodeň ako predtým, aktuálne poruchy

Číta dlhodobé štatistiky (po hodinách, pre sezónu po dňoch) a históriu stavov
`binary_sensor.…_v_chode` a `sensor.…_stav` bez atribútov, najviac raz za
15 minút. Čas kúrenia berie zo senzorov `sensor.…_hodiny_kurenia`, ktorých
štatistiky sa držia dlhodobo; kým ich nie je dosť, berie ho z histórie stavov,
ktorá pokrýva len toľko dní, koľko drží recorder (predvolene 10 dní) – karta to
uvedie. Sezóna neukazuje komfort, zapnutia ani čo brzdilo kúrenie (denné
priemery by skryli ranné poklesy a história stavov tak ďaleko nesiaha).

```yaml
type: custom:smart-heating-audit
days: 7                        # voliteľné: 7 | 30 | season
zones: ["xxxxxxxx"]            # voliteľné, predvolene všetky zóny
grid_options:
  columns: full
```

Všetky karty prekresľujú obsah **len** keď sa zmení niečo, čo zobrazujú (nie pri
každej zmene v celom Home Assistant) — dôležité pre výkon pri väčšom počte
kariet na dashboarde. História a štatistiky sa načítavajú najviac raz za
10–15 minút. Sekcie Sezóna/Chladenie/AC nastavenia sa zobrazujú **len** pre
zóny typu `floor_ac`.

---

## Príklady použitia

### "Chcem, aby sa doma kúrilo skôr, než prídeme"

Nastav `predkurenie_od` (napr. 15:00) a `predkurenie_do` (napr. 18:00, ako
poistka keby nikto neprišiel) — funguje len v pracovné dni.

### "Cez víkend chodíme spať neskôr a vstávame neskôr"

Nastav `den_od_vikend` a `noc_od_vikend` odlišne od `den_od_tyzden`/`noc_od_tyzden`.

### "Nechcem posielať prebytky FVE do siete v zime"

Priraď v hube entitu "FVE prebytok" (vlastný template `binary_sensor`
kombinujúci "FVE vyrába" + "batéria nabitá nad X %"). Zóny s
`vyuzi_fve_prebytok` zapnutým sa vykurujú na komfort aj bez prítomnosti.

### "V lete chcem chladiť, len keď je batéria FVE nabitá"

Nastav `bateria_hranica_chladenie` (napr. 50 %), priraď v Globálnych
nastaveniach senzor SOC batérie a nastav zóne Sezónu na `Auto` alebo `Chladenie`.

### "Vstavaný senzor klimatizácie je nepresný, kúri/chladí nesprávne"

Priraď zóne **Externý teplomer** (skutočný teplomer v miestnosti). Systém ho
odvtedy použije namiesto senzora AC, vrátane hysteréznej logiky zapnutia/vypnutia.

### "Idem domov, nech sa začne kúriť"

Stlač **Začať kúriť** v hornom paneli (alebo zavolaj `smart_heating.coming_home`
napr. z automatizácie v mobile). Izby v Auto prejdú na komfort, kým neprídeš.

### "Idem domov, chcem aby bolo teplo, aj keď je vysoká tarifa"

Stlač **Boost** — force-uje komfort na nastavený počet hodín. Rešpektuje
tarifu (počká, kým tarifa klesne) aj bezpečnosť podlahy/krbu.

### "Chcem klimatizáciu na chvíľu ovládať priamo, mimo Smart Heating"

Prepni zónu na **Vypnuté** — po jednorazovom `off` sa integrácia do zariadenia
prestane miešať, kým znova neprepneš na iný režim.

---

## Riešenie problémov

**Zmena Python súboru sa neprejavila** → treba **celý reštart** Home Assistant,
nie len reload integrácie (platí obzvlášť pri pridaní/zmene platformy).

**Zmena JS karty sa neprejavila** → urob **celý reštart** Home Assistant (nie
len HACS "reload"). Karta sa registruje len raz, pri štarte integrácie, s
nainštalovanou verziou zapísanou priamo v URL — reštart na novej verzii je
vždy dosť, žiadny ručný cache bump netreba. Ak by to aj tak vyzeralo staro,
tvrdý refresh v prehliadači (Safari: Shift+klik na obnovenie) dorieši
posledný kúsok cache na strane prehliadača.

**Options Flow hádže 500 Internal Server Error** → `config_entry` v
`OptionsFlow` sa od HA 2024.12 nesmie nastavovať manuálne v `__init__` (v tejto
integrácii už opravené, relevantné len ak forkuješ kód).

**Custom entity vôbec nevznikli po pridaní zóny** → skontroluj **Nastavenia
→ Systém → Logy**, filter `smart_heating` — časté príčiny: nesprávny
`EntityCategory` (musí byť enum, nie string), nesprávny import konštanty z
`homeassistant.components.climate`.

**AC pri chladení/kúrení necháva bežať dlho aj po dosiahnutí cieľa** → priraď
zóne Externý teplomer a skontroluj hodnotu `AC hysterezia` — príliš vysoká
hodnota spôsobí veľké pásmo necitlivosti.

**Klimatizácia sa mi "vypína sama", keď ju ovládam priamo** → over si režim
zóny. Vo `Vypnuté` má systém po prvom `off` zariadenie nechať na pokoji — ak
sa to nedeje, over si verziu (potrebuješ min. 0.6.0).

---

## Známe obmedzenia

- Boost, deficit AC↔podlaha, hysteréza a notifikačné flagy sú len v pamäti
  (RAM) — po reštarte Home Assistant sa vynulujú (zámerne, ide o krátkodobý stav)
- Bezpečnostné limity teploty podlahy vyžadujú samostatný senzor teploty
  podlahy priradený k zóne — bez neho sa táto ochrana nevyhodnocuje
- Chladenie je zámerne zjednodušené (len batéria ± externý teplomer) — žiadna
  prítomnosť, Deň/Noc ani predkúrenie ako pri kúrení
- Karta nemá vizuálny editor pre štrukturálne polia zóny (typ zóny, entity) —
  tie sa nastavujú cez Options Flow integrácie, nie cez kartu

---

## Licencia

Tento projekt je licencovaný pod [MIT licenciou](LICENSE) — môžeš ho slobodne
používať, upravovať aj šíriť, aj na komerčné účely, pokiaľ zachováš pôvodné
copyright oznámenie.

[MIT](https://github.com/tomasbobala/smart_heating/blob/main/LICENSE) © 2026 Tomáš Bobala
