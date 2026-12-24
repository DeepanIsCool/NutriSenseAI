"""
/api/dashboard — Health progress dashboard route.

Adds up the last seven days of meals from Firestore, one dated entry per day.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from services.firestore import get_weekly_stats_tool
from utils.auth import current_user_id

router = APIRouter()


class DayTotal(BaseModel):
    """What was logged on one local date. 'meals' is 0 when nothing was."""

    date: str
    meals: int
    calories: int
    protein_g: float
    carbs_g: float
    fat_g: float


class DashboardStats(BaseModel):
    """Seven days, oldest first, and averages over the days that have meals."""

    days: list[DayTotal]
    days_logged: int
    avg_calories: int
    avg_protein_g: float
    avg_carbs_g: float
    avg_fat_g: float


@router.get("/", response_model=DashboardStats)
async def get_dashboard(
    user_id: str = Depends(current_user_id),
    tz_offset_minutes: int = Query(
        default=0, ge=-840, le=840, description="Minutes the browser's clock is ahead of UTC"
    ),
) -> DashboardStats:
    """Return the user's last seven days, dated in their own time zone."""
    try:
        stats = get_weekly_stats_tool(user_id, tz_offset_minutes)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Firestore error: {exc}") from exc

    return DashboardStats(**stats)
