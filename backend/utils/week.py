"""
The week a person sees: seven dated days, ending today in their own time zone.

Pure functions with the clock passed in, so every date can be tested.
frontend/src/sample/week.js is the same arithmetic for the sample week, and
backend/tests/test_sample_contract.py holds the two together.
"""

import math
from datetime import datetime, timedelta, timezone

DAYS = 7
_MACROS = ("protein_g", "carbs_g", "fat_g")


def half_up(value: float, digits: int = 0) -> float:
    """Round halves up. Python's round() sends them to the even digit, JavaScript does not."""
    factor = 10**digits
    rounded = math.floor(value * factor + 0.5) / factor
    return rounded if digits else int(rounded)


def week_start_utc(now_utc: datetime, tz_offset_minutes: int = 0) -> datetime:
    """Local midnight six days ago, as a naive UTC time, the form meals are stored in."""
    offset = timedelta(minutes=tz_offset_minutes)
    local = _naive_utc(now_utc) + offset
    first_day = local.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=DAYS - 1)
    return first_day - offset


def week_summary(meals: list[dict], now_utc: datetime, tz_offset_minutes: int = 0) -> dict:
    """
    Add up meals per local day.

    Args:
        meals: Stored meals. 'logged_at' is an ISO time in UTC without a zone.
        now_utc: The current time.
        tz_offset_minutes: Minutes the person's clock is ahead of UTC (Kolkata is 330).

    Returns:
        dict with seven 'days' (oldest first, days without meals included), 'days_logged',
        and averages over the logged days only.
    """
    offset = timedelta(minutes=tz_offset_minutes)
    first = (week_start_utc(now_utc, tz_offset_minutes) + offset).date()
    days = [
        {
            "date": (first + timedelta(days=n)).isoformat(),
            "meals": 0,
            "calories": 0,
            **dict.fromkeys(_MACROS, 0.0),
        }
        for n in range(DAYS)
    ]
    by_date = {day["date"]: day for day in days}

    for meal in meals:
        day = by_date.get((datetime.fromisoformat(meal["logged_at"]) + offset).date().isoformat())
        if day is None:
            continue
        day["meals"] += 1
        for field in ("calories", *_MACROS):
            day[field] += float(meal.get(field) or 0)

    logged = [day for day in days if day["meals"]]

    def average(field: str, digits: int) -> float:
        return half_up(sum(day[field] for day in logged) / len(logged), digits) if logged else 0

    averages = {
        "avg_calories": average("calories", 0),
        **{f"avg_{field}": average(field, 1) for field in _MACROS},
    }
    for day in days:
        day["calories"] = half_up(day["calories"])
        for field in _MACROS:
            day[field] = half_up(day[field], 1)
    return {"days": days, "days_logged": len(logged), **averages}


def _naive_utc(moment: datetime) -> datetime:
    return moment.astimezone(timezone.utc).replace(tzinfo=None) if moment.tzinfo else moment
