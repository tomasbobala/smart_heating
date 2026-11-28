"""Tyzdenny report spotreby kurenia (notifikacia v nedelu vecer).

Data su z dlhodobych hodinovych statistik recorderu (rovnake ako panel Statistiky
na karte): spotreba izieb z meracov energie, stupnodni z priemeru vonkajsej
teploty, rozdelenie na FVE / bateriu / siet podla mixu celeho domu v kazdej hodine.
Vypocet je cista funkcia (compute_week), aby sa dal testovat bez recorderu."""
from __future__ import annotations

from datetime import datetime, timedelta

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from . import i18n

HDD_BASE = 18.0            # zaklad stupnodni (rovnaky ako na karte)
HOUSE_KEYS = ("fve", "bateria", "siet")


def week_bounds(now: datetime) -> tuple[datetime, datetime, datetime, datetime]:
    """(start, end, prev_start, prev_end): tento tyzden od pondelka 00:00 po poslednu
    celu hodinu a rovnako dlhy usek minuly tyzden (porovnanie rovnakeho casu)."""
    local = dt_util.as_local(now)
    end = local.replace(minute=0, second=0, microsecond=0)
    start = (local - timedelta(days=local.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    return start, end, start - timedelta(days=7), end - timedelta(days=7)


def _ts(value) -> float:
    if isinstance(value, datetime):
        return value.timestamp()
    return float(value)


def compute_week(
    cur: dict, prev: dict, zones: list[dict], outdoor_id: str | None,
    house_ids: dict[str, str | None],
) -> dict:
    """zones: [{name, energy: [entity_id, ...]}]; cur/prev: {statistic_id: [riadky s start, change, mean]}."""
    energy_ids = sorted({e for z in zones for e in z["energy"]})

    def total(rows: dict, ids) -> float:
        return sum(float(r["change"]) for i in ids for r in rows.get(i) or [] if r.get("change") is not None)

    def hdd(rows: dict) -> float | None:
        means = [float(r["mean"]) for r in (rows.get(outdoor_id) or []) if r.get("mean") is not None] if outdoor_id else []
        if not means:
            return None
        return sum(max(0.0, HDD_BASE - m) for m in means) / 24

    kwh, kwh_prev = total(cur, energy_ids), total(prev, energy_ids)
    hdd_cur, hdd_prev = hdd(cur), hdd(prev)
    eff = kwh / hdd_cur if hdd_cur and hdd_cur >= 1 else None
    eff_prev = kwh_prev / hdd_prev if hdd_prev and hdd_prev >= 1 else None
    comparable = eff is not None and eff_prev is not None and hdd_prev >= 0.3 * hdd_cur and kwh_prev > 0
    eff_delta = (eff - eff_prev) / eff_prev if comparable else None

    # rozdelenie podla zdroja: v kazdej hodine spotreba kurenia x mix domu
    heat_by_hour: dict[float, float] = {}
    for i in energy_ids:
        for r in cur.get(i) or []:
            if r.get("change") is not None:
                heat_by_hour[_ts(r["start"])] = heat_by_hour.get(_ts(r["start"]), 0.0) + float(r["change"])
    mix: dict[float, dict] = {}
    for key, sid in house_ids.items():
        for r in (cur.get(sid) or []) if sid else []:
            if r.get("change") is not None:
                mix.setdefault(_ts(r["start"]), {})[key] = max(0.0, float(r["change"]))
    split = {k: 0.0 for k in HOUSE_KEYS}
    known = 0.0
    for t, h in heat_by_hour.items():
        m = mix.get(t) or {}
        src = sum(m.values())
        if src <= 0 or h <= 0:
            continue
        for key in HOUSE_KEYS:
            split[key] += h * m.get(key, 0.0) / src
        known += h
    shares = {k: v / known for k, v in split.items()} if known > 0 and known >= 0.5 * kwh else None

    ranking = sorted(
        ({"name": z["name"], "kwh": total(cur, z["energy"])} for z in zones if z["energy"]),
        key=lambda x: x["kwh"], reverse=True,
    )
    return {
        "kwh": kwh, "kwh_prev": kwh_prev, "hdd": hdd_cur, "eff": eff, "eff_delta": eff_delta,
        "shares": shares, "top": ranking[0] if ranking and ranking[0]["kwh"] > 0 else None,
        "has_data": bool(energy_ids) and any(cur.get(i) for i in energy_ids),
    }


def _num(value: float, lang: str, dec: int = 1) -> str:
    text = f"{round(value, dec):.{dec}f}"
    return text.replace(".", ",") if lang == "sk" else text


def format_report(lang: str, data: dict, faults: dict[str, int], start: datetime, end: datetime) -> str:
    t = lambda key, **kw: i18n.t(lang, key, **kw)  # noqa: E731
    last = end - timedelta(minutes=1)
    lines = [t("weekly_title", od=f"{start.day}. {start.month}.", do=f"{last.day}. {last.month}.")]
    if not data["has_data"]:
        lines.append(t("weekly_no_data"))
    else:
        lines.append(t("weekly_total", kwh=_num(data["kwh"], lang), prev=_num(data["kwh_prev"], lang)))
        if data["eff"] is not None:
            line = t("weekly_eff", eff=_num(data["eff"], lang, 2))
            if data["eff_delta"] is not None:
                pct = round(abs(data["eff_delta"]) * 100)
                key = "weekly_same" if pct == 0 else "weekly_better" if data["eff_delta"] < 0 else "weekly_worse"
                line += t(key, pct=pct)
            lines.append(line)
        if data["shares"]:
            s = data["shares"]
            lines.append(t("weekly_sources", fve=round(s["fve"] * 100), bateria=round(s["bateria"] * 100),
                           siet=round(s["siet"] * 100)))
        top = data["top"]
        if top and data["kwh"] > 0:
            lines.append(t("weekly_top", zone=top["name"], kwh=_num(top["kwh"], lang),
                           pct=round(top["kwh"] / data["kwh"] * 100)))
    count = sum(faults.values())
    if count:
        detail = ", ".join(f"{name} {n}" for name, n in sorted(faults.items(), key=lambda x: -x[1]))
        lines.append(t("weekly_faults", n=count, detail=detail))
    else:
        lines.append(t("weekly_no_faults"))
    return "\n".join(lines)


async def async_fetch(hass: HomeAssistant, ids: set[str], start: datetime, end: datetime) -> dict:
    """Hodinove statistiky (change pre energiu, mean pre teplotu) z recorderu."""
    from homeassistant.components.recorder import get_instance
    from homeassistant.components.recorder.statistics import statistics_during_period

    if not ids or start >= end:
        return {}
    return await get_instance(hass).async_add_executor_job(
        statistics_during_period, hass, dt_util.as_utc(start), dt_util.as_utc(end), ids, "hour",
        {"energy": "kWh", "temperature": "°C"}, {"change", "mean"},
    )
