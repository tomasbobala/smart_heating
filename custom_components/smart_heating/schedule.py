"""Rozvrh zony - ciste vypocty bez Home Assistanta (lahko testovatelne).

Pouziva boost "do dalsieho bloku": rucne zapnute kurenie skonci v case, ked
sa rozvrh sam zmeni (zaciatok dna / noci, zaciatok alebo koniec predkurenia).
"""
from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, time as dt_time, timedelta

# hranica, ktora je blizsie ako toto, sa preskoci (boost by hned skoncil)
MIN_GAP = timedelta(minutes=5)
SEARCH_DAYS = 3


def next_schedule_change(
    now: datetime, day_times: Callable[[int], list[dt_time]], min_gap: timedelta = MIN_GAP,
) -> datetime | None:
    """Najblizsia hranica rozvrhu po `now` (+ min_gap).

    day_times(weekday) vrati casy hranic v dany den (0 = pondelok). `now` je
    lokalny cas s casovou zonou; vysledok je v rovnakej zone. None, ked rozvrh
    nema ziadnu hranicu (vsetky casy chybaju).
    """
    best: datetime | None = None
    for offset in range(SEARCH_DAYS):
        day = (now + timedelta(days=offset)).date()
        for t in day_times(day.weekday()):
            if t is None:
                continue
            at = datetime.combine(day, t, tzinfo=now.tzinfo)
            if at >= now + min_gap and (best is None or at < best):
                best = at
        if best is not None:
            return best
    return best
