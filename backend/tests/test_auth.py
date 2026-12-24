"""Who is asking: the user id comes from a verified Firebase token and from nowhere else."""

import pytest
from fastapi.testclient import TestClient

from tests import stubs

PLAN = {"calorie_goal": 2000, "budget_usd": 100}
CALLS = [
    ("GET", "/api/dashboard/", {}),
    ("GET", "/api/places/?lat=22.5&lng=88.3", {}),
    ("POST", "/api/chat/", {"json": {"message": "What should I eat?"}}),
    ("POST", "/api/plan/", {"json": PLAN}),
    ("POST", "/api/scan/", {"files": {"file": ("meal.jpg", b"photo", "image/jpeg")}}),
]


@pytest.fixture
def stranger():
    from main import app

    return TestClient(app)


@pytest.mark.parametrize("method, url, body", CALLS)
@pytest.mark.parametrize("header", [None, "Bearer forged", "Basic token-u1", "Bearer "])
def test_no_valid_token_no_answer(stranger, method, url, body, header):
    headers = {"Authorization": header} if header else {}
    assert stranger.request(method, url, headers=headers, **body).status_code == 401
    assert stubs.MODEL_CALLS == [] and stubs.STORE == {}


def test_health_needs_no_token(stranger):
    assert stranger.get("/health").status_code == 200


def test_another_users_id_in_the_request_has_no_effect(client, add_meal):
    add_meal(user_id="someone-else", calories=900)
    week = client.get("/api/dashboard/", params={"user_id": "someone-else"}).json()
    assert week["days_logged"] == 0


def test_meals_and_plans_are_stored_under_the_token_owner(client):
    client.post("/api/scan/", data={"user_id": "someone-else"}, files={"file": ("m.jpg", b"photo", "image/jpeg")})
    client.post("/api/plan/", json={**PLAN, "user_id": "someone-else"})
    owners = {d["user_id"] for name in ("meal_logs", "meal_plans") for d in stubs.STORE[name].values()}
    assert owners == {"u1"}


def test_the_coach_reads_the_token_owners_meals(client, add_meal):
    add_meal(user_id="someone-else", food_name="Their dinner")
    add_meal(user_id="u1", food_name="My dinner")
    reply = client.post("/api/chat/", json={"user_id": "someone-else", "message": "Any advice?"}).json()
    assert reply["recent_meals_used"] == 1
    (_, prompt), = stubs.MODEL_CALLS
    assert "My dinner" in prompt and "Their dinner" not in prompt
