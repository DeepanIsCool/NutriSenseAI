"""Shared setup: stand-ins for Firebase and Gemini, and a signed-in client for the real app."""

import os
import sys
from datetime import datetime, timedelta, timezone

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from tests import stubs  # noqa: E402

stubs.install()
os.environ["GEMINI_API_KEY"] = "test-key"
os.environ["MAPS_API_KEY"] = "test-maps-key"
os.environ.pop("GEMINI_MODEL", None)


@pytest.fixture(autouse=True)
def clean_store():
    """Every test starts with an empty store and no recorded model calls."""
    stubs.reset()
    yield
    stubs.reset()


@pytest.fixture
def client():
    """The real app, called as the signed-in user u1."""
    from fastapi.testclient import TestClient
    from main import app

    return TestClient(app, headers={"Authorization": "Bearer token-u1"})


@pytest.fixture
def add_meal():
    """Store one meal for a user, a number of days before now, the way the backend stores it."""

    def _add(user_id="u1", days_ago=0, **fields):
        logged = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=days_ago)
        meal = {
            "food_name": f"meal {days_ago}",
            "calories": 600,
            "protein_g": 25.0,
            "carbs_g": 70.0,
            "fat_g": 20.0,
            "allergens": [],
            "user_id": user_id,
            "logged_at": logged.isoformat(),
            **fields,
        }
        meals = stubs.STORE.setdefault("meal_logs", {})
        meals[f"seed{len(meals)}"] = meal
        return meal

    return _add
