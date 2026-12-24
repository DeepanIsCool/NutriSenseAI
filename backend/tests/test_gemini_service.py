"""Cache keys, the model setting, and what happens to a reading before it is stored."""

import base64
import json
import os
import subprocess
import sys

import pytest

from services import gemini
from tests import stubs

# The first 48 bytes most JPEG files share: the JFIF marker and the start of a quantisation table.
JPEG_HEAD = bytes([0xFF, 0xD8, 0xFF, 0xE0, 0, 16]) + b"JFIF\0" + bytes([1, 1, 0, 0, 1, 0, 1, 0, 0])
JPEG_HEAD += bytes([0xFF, 0xDB, 0, 67, 0]) + bytes(range(23))
BACKEND = os.path.join(os.path.dirname(__file__), "..")


def scan(client, body: bytes, mime="image/jpeg"):
    return client.post("/api/scan/", files={"file": ("meal", body, mime)})


# ── Photo cache ──────────────────────────────────────────────────────────


def test_two_photos_with_the_same_header_are_read_separately(client):
    first = scan(client, JPEG_HEAD + b"A" * 400).json()
    second = scan(client, JPEG_HEAD + b"B" * 400).json()
    assert len(stubs.MODEL_CALLS) == 2
    assert first["food_name"] != second["food_name"]


def test_the_same_photo_is_read_once(client):
    first = scan(client, JPEG_HEAD + b"A" * 400).json()
    again = scan(client, JPEG_HEAD + b"A" * 400).json()
    assert len(stubs.MODEL_CALLS) == 1
    assert first["food_name"] == again["food_name"]


def test_a_new_model_does_not_reuse_the_old_readings(client, monkeypatch):
    scan(client, JPEG_HEAD)
    monkeypatch.setattr(gemini, "GEMINI_MODEL", "another-model")
    scan(client, JPEG_HEAD)
    assert [name for name, _ in stubs.MODEL_CALLS][1] == "another-model"


# ── Plan cache ───────────────────────────────────────────────────────────


def test_plans_with_different_requests_never_share_a_reply():
    """'a1' with a budget of 20 and 'a' with 120 used to join into one and the same key."""
    gemini.generate_meal_plan_tool(2000, "a1", 20.0, "none")
    gemini.generate_meal_plan_tool(2000, "a", 120.0, "none")
    assert len(stubs.MODEL_CALLS) == 2


def test_the_same_plan_request_is_answered_from_the_cache():
    gemini.generate_meal_plan_tool(2000, "Indian", 100.0, "none")
    gemini.generate_meal_plan_tool(2000, "Indian", 100.0, "none")
    assert len(stubs.MODEL_CALLS) == 1


# ── Model setting ────────────────────────────────────────────────────────


def in_a_new_process(code: str, **env) -> str:
    """Run code in a fresh interpreter with the stand-ins installed and only the given settings."""
    base = {k: v for k, v in os.environ.items() if k not in ("GEMINI_API_KEY", "GEMINI_MODEL", "MAPS_API_KEY")}
    setup = "from tests import stubs; stubs.install()\n"
    done = subprocess.run(
        [sys.executable, "-c", setup + code], cwd=BACKEND, env={**base, **env}, capture_output=True, text=True, timeout=60
    )
    assert done.returncode == 0, done.stderr[-600:]
    return done.stdout.strip()


def test_the_default_model_is_one_that_still_runs():
    """gemini-2.0-flash was shut down on 1 June 2026."""
    out = in_a_new_process("from services import gemini; print(gemini.GEMINI_MODEL)", GEMINI_API_KEY="x")
    assert out == "gemini-3.6-flash"


def test_the_model_can_be_set_and_every_call_and_agent_uses_it():
    code = """
import sys, types
agents = types.ModuleType("google.adk.agents"); agents.Agent = lambda **k: types.SimpleNamespace(**k)
sys.modules["google.adk"] = types.ModuleType("google.adk"); sys.modules["google.adk.agents"] = agents
from services import gemini
gemini.analyze_food_image_tool("AAAA"); gemini.generate_meal_plan_tool(2000, "Indian", 100.0, "none")
gemini.get_nutrition_advice_tool("a", "b", [], "c")
from agents import agent
names = {name for name, _ in stubs.MODEL_CALLS} | {agent.root_agent.model} | {a.model for a in agent.root_agent.sub_agents}
print(sorted(names))
"""
    assert in_a_new_process(code, GEMINI_API_KEY="x", GEMINI_MODEL="chosen-model") == "['chosen-model']"


def test_the_backend_starts_with_the_key_only_in_the_env_file():
    """The key arrives through load_dotenv alone, so it has to run before the routes are imported."""
    code = """
import os, dotenv
dotenv.load_dotenv = lambda *a, **k: os.environ.update(GEMINI_API_KEY="from-file", MAPS_API_KEY="maps-from-file")
import main
from services import maps
print("started", maps._MAPS_API_KEY)
"""
    assert in_a_new_process(code) == "started maps-from-file"


# ── What the model sends back ────────────────────────────────────────────


def test_numbers_sent_as_text_are_stored_as_numbers(client):
    """One reading with "450" in quotes used to be stored as text and break the week's sums."""
    stubs.MODEL_REPLY["photo"] = json.dumps(
        {"food_name": "Dal", "calories": "450", "protein_g": "12.5", "carbs_g": 60, "fat_g": 9, "allergens": [], "confidence": 0.7}
    )
    assert scan(client, b"photo").status_code == 200
    (stored,) = stubs.STORE["meal_logs"].values()
    assert (stored["calories"], stored["protein_g"]) == (450, 12.5)
    assert client.get("/api/dashboard/").json()["days"][-1]["calories"] == 450


def test_a_reading_with_a_missing_field_is_neither_stored_nor_cached(client):
    stubs.MODEL_REPLY["photo"] = json.dumps({"food_name": "Dal"})
    assert scan(client, b"photo").status_code == 502
    assert "meal_logs" not in stubs.STORE and "gemini_cache" not in stubs.STORE
    stubs.MODEL_REPLY.clear()
    assert scan(client, b"photo").status_code == 200


@pytest.mark.parametrize("amount", ["NaN", "Infinity", "-5"])
def test_an_amount_that_is_not_a_quantity_is_neither_stored_nor_cached(client, amount):
    """json.loads accepts NaN. One stored reading with it made the whole week answer 502."""
    reading = {"food_name": "Dal", "calories": 1, "protein_g": 0, "carbs_g": 1, "fat_g": 1, "allergens": [], "confidence": 1}
    stubs.MODEL_REPLY["photo"] = json.dumps(reading).replace('"protein_g": 0', f'"protein_g": {amount}')
    assert scan(client, b"photo").status_code == 502
    assert "meal_logs" not in stubs.STORE and "gemini_cache" not in stubs.STORE
    assert client.get("/api/dashboard/").status_code == 200


@pytest.mark.parametrize("fence", ["```json\n{}\n```", "```\n{}\n```", "{}"])
def test_a_reply_inside_a_code_fence_is_read(fence):
    reading = {"food_name": "Dal", "calories": 1, "protein_g": 1, "carbs_g": 1, "fat_g": 1, "allergens": [], "confidence": 1}
    stubs.MODEL_REPLY["photo"] = fence.replace("{}", json.dumps(reading))
    assert gemini.analyze_food_image_tool(base64.b64encode(b"x").decode())["food_name"] == "Dal"


def plan(days=range(1, 8), **changed) -> dict:
    """A week in the shape the planner asks for; `changed` replaces fields of the first breakfast."""
    meals = {meal: {"name": "Dal", "calories": 500} for meal in ("breakfast", "lunch", "dinner", "snack")}
    week = {"days": [{"day": n, "meals": dict(meals)} for n in days]}
    if changed:
        week["days"][0]["meals"]["breakfast"] = {**meals["breakfast"], **changed}
    return week


@pytest.mark.parametrize(
    "reply",
    [
        {"plan": "sorry"},
        {"days": []},
        plan()["days"],
        plan(days=range(1, 7)),
        plan(days=[1, 1, 2, 3, 4, 5, 6]),
        {"days": [{"day": n, "meals": {}} for n in range(1, 8)]},
        {"days": ["rice"] * 7},
        plan(name=""),
        plan(calories=None),
        plan(calories=-500),
    ],
    ids=["no days", "empty", "a bare list", "six days", "a day twice", "no meals", "text", "no name", "no calories", "below zero"],
)
def test_a_plan_in_the_wrong_shape_is_neither_stored_nor_cached(client, reply):
    """Any reply that was JSON used to be kept, so the same request showed an empty page for good."""
    body = {"calorie_goal": 2000, "budget_usd": 100}
    stubs.MODEL_REPLY["plan"] = json.dumps(reply)
    assert client.post("/api/plan/", json=body).status_code == 502
    assert "meal_plans" not in stubs.STORE and "gemini_cache" not in stubs.STORE
    stubs.MODEL_REPLY.clear()
    good = client.post("/api/plan/", json=body)
    assert good.status_code == 200
    assert [day["day"] for day in good.json()["days"]] == [1, 2, 3, 4, 5, 6, 7]
    assert len(stubs.MODEL_CALLS) == 2


def test_a_good_plan_reaches_the_page_as_the_model_wrote_it(client):
    stubs.MODEL_REPLY["plan"] = json.dumps(plan(name="Idli and sambar", calories=320))
    days = client.post("/api/plan/", json={"calorie_goal": 2000, "budget_usd": 100}).json()["days"]
    assert days == plan(name="Idli and sambar", calories=320)["days"]
