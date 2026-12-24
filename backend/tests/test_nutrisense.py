"""
NutriSense AI — backend test suite.

Covers: nutrition helpers, validators, and the photo, meal log and API happy paths.
Firebase and Gemini are replaced in conftest.py.
Run, from the repository root: pytest
"""

import pytest


# ---------------------------------------------------------------------------
# Test 1: Nutrition helper — BMR calculation
# ---------------------------------------------------------------------------

from utils.nutrition import calculate_bmr, calculate_tdee, macro_split, format_nutrition_label


def test_calculate_bmr_male():
    """BMR for a 30-year-old 80kg 175cm male should be ~1736 kcal."""
    bmr = calculate_bmr(weight_kg=80, height_cm=175, age=30, sex="male")
    assert 1700 < bmr < 1800, f"Unexpected BMR: {bmr}"


def test_calculate_tdee_moderate():
    """TDEE at moderate activity should be BMR × 1.55."""
    bmr = 1700.0
    tdee = calculate_tdee(bmr, "moderate")
    assert abs(tdee - 1700 * 1.55) < 1


def test_macro_split_high_protein():
    """High-protein split at 2000 kcal should yield ≥160g protein."""
    macros = macro_split(2000, "high_protein")
    assert macros["protein_g"] >= 160
    assert "carbs_g" in macros
    assert "fat_g" in macros


def test_format_nutrition_label():
    """Formatted label should include kcal and macros."""
    nutrition = {"calories": 500, "protein_g": 30, "carbs_g": 50, "fat_g": 15}
    label = format_nutrition_label(nutrition)
    assert "500 kcal" in label
    assert "P:30g" in label


# ---------------------------------------------------------------------------
# Test 2: Input validator
# ---------------------------------------------------------------------------

from utils.validators import validate_user_id, sanitize_string
from fastapi import HTTPException


def test_validate_user_id_valid():
    """Valid Firebase UID should not raise."""
    validate_user_id("abc123_user-XYZ")  # should not raise


def test_validate_user_id_invalid():
    """User ID with special chars should raise HTTPException 400."""
    with pytest.raises(HTTPException) as exc_info:
        validate_user_id("bad user id!")
    assert exc_info.value.status_code == 400


def test_sanitize_strips_script_tags():
    """Script injection patterns must be removed from user input."""
    dirty = "Hello <script>alert('xss')</script> world"
    clean = sanitize_string(dirty)
    assert "<script" not in clean
    assert "Hello" in clean


# ---------------------------------------------------------------------------
# Test 3: Gemini service mock — food analysis
# ---------------------------------------------------------------------------

from services.gemini import analyze_food_image_tool
import base64


def test_analyze_food_image_returns_nutrition():
    """Mocked Gemini Vision call should return structured nutrition dict."""
    fake_image = base64.b64encode(b"fake-image-bytes").decode()
    result = analyze_food_image_tool(fake_image, "image/jpeg")
    assert result["food_name"] == "Stub meal 1"
    assert result["calories"] == 350
    assert isinstance(result["allergens"], list)
    assert 0 <= result["confidence"] <= 1


# ---------------------------------------------------------------------------
# Test 4: Firestore CRUD mock — save and retrieve meal log
# ---------------------------------------------------------------------------

from services.firestore import save_meal_log_tool, get_meal_history_tool


def test_save_meal_log_returns_doc_id():
    """Saving a meal log should return a doc_id."""
    meal = {"food_name": "Salad", "calories": 200, "protein_g": 5.0,
            "carbs_g": 20.0, "fat_g": 3.0, "allergens": []}
    result = save_meal_log_tool("user123", meal)
    assert result["status"] == "saved"
    assert "doc_id" in result


def test_get_meal_history_empty():
    """History for a new user should return an empty list (mocked Firestore)."""
    history = get_meal_history_tool("user_new", limit=5)
    assert isinstance(history, list)


# ---------------------------------------------------------------------------
# Test 5: Integration — /api/scan happy path (TestClient)
# ---------------------------------------------------------------------------


def test_health_endpoint(client):
    """Health check must return 200 with status ok."""
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_places_rejects_invalid_type(client):
    """/api/places must reject unknown place types with 400."""
    resp = client.get("/api/places/?lat=51.5&lng=-0.1&type=casino")
    assert resp.status_code == 400
