"""The week: seven dated days, in the visitor's own time zone."""

from datetime import datetime, timedelta, timezone

import pytest

NOW = datetime(2026, 12, 24, 9, 0, tzinfo=timezone.utc)  # 14:30 in Kolkata
KOLKATA = 330


def meal(logged_at: str, calories=500, protein=20.0, carbs=60.0, fat=10.0) -> dict:
    return {"logged_at": logged_at, "calories": calories, "protein_g": protein, "carbs_g": carbs, "fat_g": fat}


# ── Through the API ──────────────────────────────────────────────────────


def test_week_loads_with_meals_on_two_days(client, add_meal):
    add_meal(days_ago=0, calories=500)
    add_meal(days_ago=1, calories=700)
    reply = client.get("/api/dashboard/")
    assert reply.status_code == 200
    assert [d["calories"] for d in reply.json()["days"][-2:]] == [700, 500]


def test_week_loads_with_meals_on_all_seven_days(client, add_meal):
    for days_ago in range(7):
        add_meal(days_ago=days_ago, calories=100 * (days_ago + 1))
    week = client.get("/api/dashboard/").json()
    assert [d["calories"] for d in week["days"]] == [700, 600, 500, 400, 300, 200, 100]
    assert week["days_logged"] == 7


def test_week_uses_the_offset_the_browser_sends(client, add_meal):
    """The last day is today's date where the visitor is, on both sides of the date line."""
    for offset in (840, -720):
        week = client.get("/api/dashboard/", params={"tz_offset_minutes": offset}).json()
        assert week["days"][-1]["date"] == (datetime.now(timezone.utc) + timedelta(minutes=offset)).date().isoformat()


@pytest.mark.parametrize("offset", [841, -841, "x"])
def test_week_refuses_an_impossible_offset(client, offset):
    reply = client.get("/api/dashboard/", params={"tz_offset_minutes": offset})
    assert reply.status_code == 422


def test_week_never_mixes_users(client, add_meal):
    add_meal(user_id="someone-else", calories=900)
    assert client.get("/api/dashboard/").json()["days_logged"] == 0


# ── The summary itself ───────────────────────────────────────────────────


def test_days_are_dated_and_run_from_six_days_ago_to_today():
    from utils.week import week_summary

    week = week_summary([], NOW, KOLKATA)
    assert [d["date"] for d in week["days"]] == [f"2026-12-{n}" for n in range(18, 25)]


def test_a_day_without_meals_stays_in_its_place():
    from utils.week import week_summary

    week = week_summary([meal("2026-12-24T03:00:00"), meal("2026-12-22T03:00:00.250000")], NOW, KOLKATA)
    assert [(d["date"][-2:], d["meals"]) for d in week["days"][-3:]] == [("22", 1), ("23", 0), ("24", 1)]


def test_averages_are_over_logged_days_only():
    from utils.week import week_summary

    meals = [
        meal("2026-12-24T03:00:00", calories=501, protein=10.0),
        meal("2026-12-24T07:00:00", calories=500, protein=10.0),
        meal("2026-12-20T07:00:00", calories=400, protein=30.1),
    ]
    week = week_summary(meals, NOW, KOLKATA)
    assert week["days_logged"] == 2
    assert week["avg_calories"] == 701  # 700.5, rounded half up
    assert week["avg_protein_g"] == 25.1  # 25.05, rounded half up


def test_a_meal_seven_days_ago_is_out():
    from utils.week import week_summary

    # 18 Dec starts in Kolkata at 18:30 UTC on 17 Dec.
    week = week_summary([meal("2026-12-17T18:29:59.900000"), meal("2026-12-17T18:30:00")], NOW, KOLKATA)
    assert week["days"][0] == {
        "date": "2026-12-18", "meals": 1, "calories": 500, "protein_g": 20.0, "carbs_g": 60.0, "fat_g": 10.0,
    }
    assert week["days_logged"] == 1


def test_one_in_the_morning_in_kolkata_is_the_local_date():
    from utils.week import week_summary

    # 01:00 on 24 Dec in Kolkata is 19:30 UTC on 23 Dec.
    week = week_summary([meal("2026-12-23T19:30:00")], NOW, KOLKATA)
    assert [d["meals"] for d in week["days"]] == [0, 0, 0, 0, 0, 0, 1]


def test_no_meals():
    from utils.week import week_summary

    week = week_summary([], NOW, KOLKATA)
    assert week["days_logged"] == 0
    assert (week["avg_calories"], week["avg_protein_g"], week["avg_carbs_g"], week["avg_fat_g"]) == (0, 0, 0, 0)


def test_the_query_starts_where_the_week_starts(add_meal):
    """The store is asked for everything since local midnight six days ago, no more and no less."""
    from services.firestore import get_weekly_stats_tool

    add_meal(logged_at="2026-12-17T18:29:00")
    add_meal(logged_at="2026-12-17T18:30:00")
    add_meal(logged_at="2026-12-24T08:00:00")
    week = get_weekly_stats_tool("u1", KOLKATA, now_utc=NOW)
    assert [d["meals"] for d in week["days"]] == [1, 0, 0, 0, 0, 0, 1]
