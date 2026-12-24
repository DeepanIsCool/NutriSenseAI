"""
/api/plan — Smart meal planner route.

Asks Gemini for a 7-day meal plan and stores it in Firestore.
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from services.gemini import MealPlan, generate_meal_plan_tool
from services.firestore import save_meal_plan_tool
from utils.auth import current_user_id
from utils.validators import sanitize_string

router = APIRouter()


class PlanRequest(BaseModel):
    """Request body for meal plan generation."""

    calorie_goal: int = Field(..., ge=800, le=5000)
    cuisine_preference: str = Field(default="balanced", max_length=50)
    budget_usd: float = Field(..., ge=20.0, le=500.0)
    dietary_restrictions: str = Field(default="none", max_length=200)

    @field_validator("cuisine_preference", "dietary_restrictions")
    @classmethod
    def sanitize_text(cls, value: str) -> str:
        """Sanitize text inputs before sending to Gemini."""
        return sanitize_string(value.strip())


class PlanResponse(MealPlan):
    """The seven days, and the id they were stored under."""

    doc_id: str | None = None


@router.post("/", response_model=PlanResponse)
async def generate_plan(body: PlanRequest, user_id: str = Depends(current_user_id)) -> PlanResponse:
    """
    Generate a personalised 7-day meal plan.

    - Validates input ranges (calories 800–5000, budget $20–$500).
    - Asks Gemini, or reuses the stored plan of the same request.
    - Refuses a reply that is not seven days of named meals with calories.
    - Saves plan to Firestore.
    - Returns structured day-by-day meal plan.
    """
    try:
        plan = generate_meal_plan_tool(
            calorie_goal=body.calorie_goal,
            cuisine_preference=body.cuisine_preference,
            budget_usd=body.budget_usd,
            dietary_restrictions=body.dietary_restrictions,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Planner error: {exc}") from exc

    save_result = save_meal_plan_tool(user_id, plan)
    return PlanResponse(**plan, doc_id=save_result.get("doc_id"))
