"""
Gemini service: photo readings, coach replies and meal plans.

Readings and plans are kept in Firestore, so the same request is not sent to
the model twice. Coach replies are not kept.
"""

import hashlib
import json
import os
from typing import Annotated

import google.generativeai as genai
from google.generativeai.types import HarmBlockThreshold, HarmCategory
from pydantic import BaseModel, Field, field_validator

# Configure SDK once at import time
genai.configure(api_key=os.environ["GEMINI_API_KEY"])

# One model reads photos and writes text. Google shut down gemini-2.0-flash on 1 June 2026.
GEMINI_MODEL = os.environ.get("GEMINI_MODEL") or "gemini-3.6-flash"

_SAFETY = {
    HarmCategory.HARM_CATEGORY_HARASSMENT: HarmBlockThreshold.BLOCK_NONE,
    HarmCategory.HARM_CATEGORY_HATE_SPEECH: HarmBlockThreshold.BLOCK_NONE,
}


# json.loads accepts NaN, and one stored NaN breaks the sums of a whole week.
Amount = Annotated[float, Field(ge=0, allow_inf_nan=False)]


class MealReading(BaseModel):
    """What the model says about one photo, checked before it is cached or stored."""

    food_name: str
    calories: int = Field(ge=0)
    protein_g: Amount
    carbs_g: Amount
    fat_g: Amount
    allergens: list[str]
    confidence: Amount


class PlannedMeal(BaseModel):
    """One meal of a plan."""

    name: str = Field(min_length=1)
    calories: int = Field(ge=0)


class PlannedMeals(BaseModel):
    """The four meals build_plan_prompt asks for."""

    breakfast: PlannedMeal
    lunch: PlannedMeal
    dinner: PlannedMeal
    snack: PlannedMeal


class PlannedDay(BaseModel):
    """One numbered day of a plan."""

    day: int
    meals: PlannedMeals


class MealPlan(BaseModel):
    """What the model sends back for a week, checked before it is cached or stored."""

    days: list[PlannedDay]

    @field_validator("days")
    @classmethod
    def seven_in_order(cls, days: list[PlannedDay]) -> list[PlannedDay]:
        """Days 1 to 7, each one once."""
        if [day.day for day in days] != list(range(1, 8)):
            raise ValueError("a plan needs days 1 to 7")
        return days


def _cache_key(prefix: str, **inputs) -> str:
    """Hash every input that shapes the reply, and the model, as one unambiguous JSON object."""
    payload = json.dumps({"model": GEMINI_MODEL, **inputs}, sort_keys=True)
    return f"{prefix}_{hashlib.sha256(payload.encode()).hexdigest()}"


PHOTO_PROMPT = (
    "Analyse this food image. Return ONLY valid JSON with these exact keys: "
    "food_name (string), calories (int), protein_g (float), carbs_g (float), "
    "fat_g (float), allergens (list of strings), confidence (float 0-1). "
    "No markdown, no explanation."
)


def build_coach_prompt(
    user_goal: str, dietary_restrictions: str, recent_meals: list[str], question: str
) -> str:
    """The text the coach sends: goal, restrictions, up to five meal names and the question."""
    meal_summary = "; ".join(recent_meals[:5]) if recent_meals else "No recent meals."
    return (
        f"User goal: {user_goal}\n"
        f"Dietary restrictions: {dietary_restrictions}\n"
        f"Recent meals: {meal_summary}\n"
        f"Question: {question}\n\n"
        "Give specific, actionable nutrition advice in under 200 words. "
        "Reference the user's actual data. Do not give generic tips."
    )


def build_plan_prompt(
    calorie_goal: int, cuisine_preference: str, budget_usd: float, dietary_restrictions: str
) -> str:
    """The text the planner sends, with the JSON shape it asks for."""
    return (
        f"Create a 7-day meal plan for:\n"
        f"- Daily calories: {calorie_goal} kcal\n"
        f"- Cuisine: {cuisine_preference}\n"
        f"- Weekly budget: ${budget_usd}\n"
        f"- Restrictions: {dietary_restrictions}\n\n"
        "Return ONLY valid JSON: "
        '{"days": [{"day": 1, "meals": {"breakfast": {"name": "", "calories": 0}, '
        '"lunch": {"name": "", "calories": 0}, '
        '"dinner": {"name": "", "calories": 0}, '
        '"snack": {"name": "", "calories": 0}}}]}'
        " for all 7 days. No markdown."
    )


def analyze_food_image_tool(image_base64: str, mime_type: str = "image/jpeg") -> dict:
    """
    Identify food in an image and return nutrition estimates.

    Args:
        image_base64: Base64-encoded image bytes.
        mime_type: MIME type of the image (default image/jpeg).

    Returns:
        dict with keys: food_name, calories, protein_g, carbs_g,
                        fat_g, allergens, confidence.
    """
    # Lazy import to avoid circular dependency with firestore service
    from services.firestore import get_cached_result, set_cached_result  # noqa: PLC0415

    cache_key = _cache_key("scan", mime_type=mime_type, image=image_base64)
    cached = get_cached_result(cache_key)
    if cached:
        return cached

    model = genai.GenerativeModel(GEMINI_MODEL)
    image_part = {"mime_type": mime_type, "data": image_base64}
    response = model.generate_content([PHOTO_PROMPT, image_part], safety_settings=_SAFETY)

    raw = response.text.strip().strip("```json").strip("```").strip()
    result = MealReading.model_validate(json.loads(raw)).model_dump()
    set_cached_result(cache_key, result)
    return result


def get_nutrition_advice_tool(
    user_goal: str,
    dietary_restrictions: str,
    recent_meals: list[str],
    question: str,
) -> str:
    """
    Generate personalised nutrition advice with Gemini.

    Args:
        user_goal: User's health goal (e.g., 'lose 5kg', 'build muscle').
        dietary_restrictions: Comma-separated restrictions (e.g., 'vegan, gluten-free').
        recent_meals: List of recent meal descriptions.
        question: Specific question from the user.

    Returns:
        Personalised advice string (max 200 words).
    """
    model = genai.GenerativeModel(GEMINI_MODEL)
    prompt = build_coach_prompt(user_goal, dietary_restrictions, recent_meals, question)
    response = model.generate_content(prompt, safety_settings=_SAFETY)
    return response.text.strip()


def generate_meal_plan_tool(
    calorie_goal: int,
    cuisine_preference: str,
    budget_usd: float,
    dietary_restrictions: str,
) -> dict:
    """
    Generate a 7-day meal plan with Gemini.

    Args:
        calorie_goal: Daily calorie target (kcal).
        cuisine_preference: Preferred cuisine type (e.g., 'Mediterranean').
        budget_usd: Weekly food budget in USD.
        dietary_restrictions: Comma-separated dietary restrictions.

    Returns:
        dict with key 'days' containing a list of 7 day plans.
    """
    cache_key = _cache_key(
        "plan",
        calorie_goal=calorie_goal,
        cuisine_preference=cuisine_preference,
        budget_usd=budget_usd,
        dietary_restrictions=dietary_restrictions,
    )
    from services.firestore import get_cached_result, set_cached_result  # noqa: PLC0415

    cached = get_cached_result(cache_key)
    if cached:
        return cached

    model = genai.GenerativeModel(GEMINI_MODEL)
    prompt = build_plan_prompt(calorie_goal, cuisine_preference, budget_usd, dietary_restrictions)
    response = model.generate_content(prompt, safety_settings=_SAFETY)
    raw = response.text.strip().strip("```json").strip("```").strip()
    result = MealPlan.model_validate(json.loads(raw)).model_dump()
    set_cached_result(cache_key, result)
    return result
