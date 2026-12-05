"""Usporne funkcie - ciste vypocty bez Home Assistanta (lahko testovatelne).

- dobeh (coast): po vypnuti kurenia izba este chvilu hreje (prekmit nad setpoint)
  a potom chladne. Z toho sa uci prekmit (kompenzacia setpointu) a rychlost
  chladnutia (optimalne vypnutie pred nocou);
- HDO: casy, kedy tarifa prechadza z NT do VT (ucene z prechodov tarifnej entity);
- predpoved pocasia: slnecny den (FVE pokryje kurenie) a mraz v najblizsich hodinach;
- vzdialenost osob od domu (prichod).
"""
from __future__ import annotations

import math
from datetime import datetime, timedelta

COAST_KEEP = 30              # poslednych N dobehov na zonu
COAST_MAX_HOURS = 4.0        # dlhsie sledovanie nema zmysel (zmena rozvrhu, pocasie)
COAST_MIN_MINUTES = 20       # kratsi dobeh nie je pouzitelny
COAST_MIN_SAMPLES = 3        # najmenej dobehov pre ucenie
COAST_STOP_TOL = 0.5         # kurenie sa vypinalo pri ciele (nie tarifou / rucne)
COOL_MIN_HOURS = 0.5         # najkratsi usek chladnutia
COOL_MIN_DROP = 0.2          # najmensi pokles, ktory sa da merat
OUTDOOR_BAND = 5.0           # rychlost chladnutia z dobehov pri podobnej vonkajsej teplote

HDO_KEEP_DAYS = 14
HDO_MIN_DAYS = 2             # cas zaciatku VT sa musi zopakovat aspon v 2 dnoch
HDO_ROUND_MIN = 5

SUNNY = {"sunny", "clear-night", "partlycloudy"}


def median(values: list[float]) -> float | None:
    vals = sorted(v for v in values if v is not None)
    if not vals:
        return None
    mid = len(vals) // 2
    return vals[mid] if len(vals) % 2 else (vals[mid - 1] + vals[mid]) / 2


# ------------------------------------------------------------------ dobeh

def coast_start(now: datetime, temp: float, setpoint: float, outdoor) -> dict:
    return {"start": now, "temp0": temp, "setpoint": setpoint, "outdoor": outdoor,
            "peak": temp, "peak_at": now, "last": temp, "last_at": now}


def coast_update(run: dict, now: datetime, temp: float) -> None:
    if temp > run["peak"]:
        run["peak"], run["peak_at"] = temp, now
    run["last"], run["last_at"] = temp, now


def coast_finish(run: dict) -> dict | None:
    """Zaznam dobehu: prekmit nad setpoint a rychlost chladnutia (°C/h) po vrchole.
    None, ked dobeh nie je pouzitelny (prilis kratky, kurenie sa nevypinalo pri ciele)."""
    minutes = (run["last_at"] - run["start"]).total_seconds() / 60
    if minutes < COAST_MIN_MINUTES:
        return None
    record: dict = {"start": run["start"].isoformat(), "outdoor": run.get("outdoor")}
    if run["temp0"] >= run["setpoint"] - COAST_STOP_TOL:
        record["overshoot"] = round(max(0.0, run["peak"] - run["setpoint"]), 2)
    hours = (run["last_at"] - run["peak_at"]).total_seconds() / 3600
    drop = run["peak"] - run["last"]
    if hours >= COOL_MIN_HOURS and drop >= COOL_MIN_DROP:
        record["cool_rate"] = round(drop / hours, 3)
    return record if len(record) > 2 else None


def overshoot_offset(records: list[dict], max_offset: float) -> float | None:
    """Median prekmitu (°C), orezany na max_offset; None pri malo datach."""
    vals = [r["overshoot"] for r in records if r.get("overshoot") is not None]
    if len(vals) < COAST_MIN_SAMPLES:
        return None
    return round(min(max_offset, median(vals)), 1)


def cooling_rate(records: list[dict], outdoor) -> float | None:
    """Median rychlosti chladnutia (°C/h); prednostne z dobehov pri podobnej vonkajsej teplote."""
    rows = [r for r in records if r.get("cool_rate")]
    if outdoor is not None:
        near = [r for r in rows if r.get("outdoor") is not None and abs(r["outdoor"] - outdoor) <= OUTDOOR_BAND]
        if len(near) >= COAST_MIN_SAMPLES:
            rows = near
    if len(rows) < COAST_MIN_SAMPLES:
        return None
    return median([r["cool_rate"] for r in rows])


def optimal_stop_lead(rate, allowed_drop: float, max_minutes: float, fallback: float) -> int:
    """O kolko minut skor sa moze skoncit denny komfort, aby izba pri zaciatku noci
    bola najviac o allowed_drop chladnejsia. Bez naucenej rychlosti fallback."""
    if rate is None or rate <= 0:
        return int(min(max_minutes, fallback))
    return int(min(max_minutes, round(allowed_drop / rate * 60)))


# ------------------------------------------------------------------ HDO

def hdo_prune(transitions: list[str], now: datetime) -> list[str]:
    limit = now - timedelta(days=HDO_KEEP_DAYS)
    out = []
    for t in transitions:
        try:
            if datetime.fromisoformat(t) >= limit:
                out.append(t)
        except ValueError:
            continue
    return out


def hdo_starts(transitions: list[str], tz) -> list[int]:
    """Minuty dna (zaokruhlene na 5 min), v ktorych zacinala VT aspon v HDO_MIN_DAYS dnoch."""
    days: dict[int, set] = {}
    for t in transitions:
        try:
            at = datetime.fromisoformat(t).astimezone(tz)
        except ValueError:
            continue
        minute = int(round((at.hour * 60 + at.minute) / HDO_ROUND_MIN) * HDO_ROUND_MIN) % 1440
        days.setdefault(minute, set()).add(at.date())
    # susedne 5-min koše zlucit (prechod o 7:58 a 8:02)
    merged: dict[int, set] = {}
    for minute in sorted(days):
        key = next((k for k in merged if abs(k - minute) <= HDO_ROUND_MIN), minute)
        merged.setdefault(key, set()).update(days[minute])
    return sorted(m for m, d in merged.items() if len(d) >= HDO_MIN_DAYS)


def hdo_next_start(transitions: list[str], now: datetime) -> datetime | None:
    starts = hdo_starts(transitions, now.tzinfo)
    if not starts:
        return None
    base = now.replace(hour=0, minute=0, second=0, microsecond=0)
    for day in (0, 1):
        for minute in starts:
            at = base + timedelta(days=day, minutes=minute)
            if at > now:
                return at
    return None


# ------------------------------------------------------------------ pocasie

def _fc_time(item) -> datetime | None:
    raw = item.get("datetime")
    if isinstance(raw, datetime):
        return raw
    try:
        return datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
    except ValueError:
        return None


def forecast_summary(forecast: list[dict], now: datetime, sun_from: int = 9, sun_to: int = 16,
                     frost_hours: int = 12) -> dict:
    """Zo hodinovej predpovede: priemerna oblacnost a podiel slnecnych hodin dnes
    medzi sun_from a sun_to (zvysok dna), najnizsia teplota v najblizsich frost_hours."""
    today = now.date()
    clouds, sunny, hours = [], 0, 0
    temps = []
    for item in forecast or []:
        at = _fc_time(item)
        if at is None:
            continue
        local = at.astimezone(now.tzinfo)
        if local.date() == today and sun_from <= local.hour < sun_to and local >= now - timedelta(hours=1):
            hours += 1
            if item.get("condition") in SUNNY:
                sunny += 1
            if item.get("cloud_coverage") is not None:
                clouds.append(float(item["cloud_coverage"]))
        if now - timedelta(hours=1) <= local <= now + timedelta(hours=frost_hours) and item.get("temperature") is not None:
            temps.append(float(item["temperature"]))
    return {
        "sun_hours": hours,
        "sunny_share": (sunny / hours) if hours else None,
        "clouds": (sum(clouds) / len(clouds)) if clouds else None,
        "min_temp": min(temps) if temps else None,
    }


def sunny_day(summary: dict | None, max_clouds: float) -> bool:
    """Bude dnes este svietit (FVE pokryje kurenie)? Aspon 3 hodiny v okne a
    oblacnost pod max_clouds (alebo 2/3 hodin slnecnych, ked oblacnost chyba)."""
    if not summary or (summary.get("sun_hours") or 0) < 3:
        return False
    if summary.get("clouds") is not None:
        return summary["clouds"] <= max_clouds
    share = summary.get("sunny_share")
    return share is not None and share >= 2 / 3


# ------------------------------------------------------------------ vzdialenost

def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))
