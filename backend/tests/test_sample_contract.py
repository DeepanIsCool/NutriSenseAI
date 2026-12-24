"""
The sample week in the front end is held to the backend here.

Two files are written from the real backend code and compared on every run:
- server-texts.json: the prompts and the Places request the "How it works" page shows.
- expected.json: readings, week totals and a coach prompt for the sample meals. The Jest
  tests compare the JavaScript with the same file.

After a deliberate change, from the backend folder:
    python -m tests.test_sample_contract
"""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

SAMPLE = Path(__file__).parents[2] / "frontend" / "src" / "sample"
NOW = datetime(2026, 12, 24, 9, 0, tzinfo=timezone.utc)
OFFSET = 330
ADDED = "fish_rice"
MACROS = ("protein_g", "carbs_g", "fat_g")


def load(name: str) -> dict:
    return json.loads((SAMPLE / name).read_text(encoding="utf-8"))


def reading(meal: dict, foods: dict) -> dict:
    """Portions times the USDA values per 100 g, in the shape of a scan reply without a confidence."""
    from utils.week import half_up

    def total(field):
        return sum(foods[food][field] * grams / 100 for food, grams in meal["grams"].items())

    return {
        "food_name": meal["name"],
        "calories": half_up(total("kcal")),
        **{field: half_up(total(field), 1) for field in MACROS},
        "allergens": sorted({a for food in meal["grams"] for a in foods[food]["allergens"]}),
    }


def stored_week(sample: dict, foods: dict) -> list[dict]:
    """The sample meals the way Firestore would hold them: UTC, oldest first."""
    today = (NOW + timedelta(minutes=OFFSET)).replace(hour=0, minute=0, tzinfo=None)
    meals = []
    for entry in sample["week"]:
        hours, minutes = map(int, entry["at"].split(":"))
        local = today - timedelta(days=entry["days_ago"]) + timedelta(hours=hours, minutes=minutes)
        meals.append(
            {**reading(sample["meals"][entry["meal"]], foods), "logged_at": (local - timedelta(minutes=OFFSET)).isoformat()}
        )
    return meals


def build_expected() -> dict:
    from services.gemini import build_coach_prompt
    from utils.week import week_summary

    sample, foods = load("meals.json"), load("foods.json")
    meals = stored_week(sample, foods)
    after = meals + [{**reading(sample["meals"][ADDED], foods), "logged_at": NOW.replace(tzinfo=None).isoformat()}]
    recent = [m["food_name"] for m in reversed(after)][:5]
    return {
        "now_utc": NOW.isoformat().replace("+00:00", "Z"),
        "tz_offset_minutes": OFFSET,
        "readings": {key: reading(meal, foods) for key, meal in sample["meals"].items()},
        "week": week_summary(meals, NOW, OFFSET),
        "added": ADDED,
        "week_after_adding": week_summary(after, NOW, OFFSET),
        "coach_prompt_after_adding": build_coach_prompt("maintain weight", "none", recent, QUESTION),
    }


QUESTION = "What should I eat for dinner?"


def build_server_texts() -> dict:
    from services import gemini, maps

    return {
        "model": gemini.GEMINI_MODEL,
        "photo": gemini.PHOTO_PROMPT,
        "coach": gemini.build_coach_prompt("maintain weight", "none", ["{recent_meals}"], QUESTION),
        "plan": gemini.build_plan_prompt(2000, "Indian", 100.0, "none"),
        "places": {
            "url": maps._PLACES_URL,
            "fields": maps._FIELD_MASK,
            "body": maps.build_nearby_request(22.57, 88.36),
        },
    }


HINT = "run `python -m tests.test_sample_contract` in backend/ if the change is meant"


def test_the_sample_numbers_match_the_backend():
    assert load("expected.json") == build_expected(), HINT


def test_the_how_it_works_texts_are_the_backends_own():
    assert load("server-texts.json") == build_server_texts(), HINT


def test_every_sample_reading_is_a_valid_scan_reply():
    """The sample has no confidence, because no model ran. Everything else must fit the real reply."""
    from routes.scan import ScanResponse

    for item in build_expected()["readings"].values():
        reply = ScanResponse(**item, confidence=0.0).model_dump()
        assert {k: reply[k] for k in item} == item


def test_the_sample_week_shows_a_missed_day_and_a_day_over_the_goal():
    week, goal = build_expected()["week"], load("meals.json")["goal_kcal"]
    assert [d["meals"] == 0 for d in week["days"]] == [False, False, False, True, False, False, False]
    assert any(d["calories"] > goal for d in week["days"])


def test_calories_agree_with_the_macros():
    """
    A guard against a mistyped value. USDA energy uses factors per food (fruit, nuts and pulses
    count for less than 4, 4 and 9 kcal per gram), so the two are close and never equal.
    """
    for item in build_expected()["readings"].values():
        by_factor = 4 * item["protein_g"] + 4 * item["carbs_g"] + 9 * item["fat_g"]
        assert abs(by_factor - item["calories"]) / item["calories"] < 0.12, item["food_name"]


if __name__ == "__main__":
    from tests import stubs

    stubs.install()
    import os

    os.environ.setdefault("GEMINI_API_KEY", "not-used")
    os.environ.pop("GEMINI_MODEL", None)
    for name, content in (("expected.json", build_expected()), ("server-texts.json", build_server_texts())):
        (SAMPLE / name).write_text(json.dumps(content, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print("wrote", name)
