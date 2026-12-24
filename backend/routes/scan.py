"""
/api/scan — Food photo scanner route.

Accepts an uploaded photo, sends it to Gemini through services/gemini.py,
stores the reading and returns it.
"""

import base64

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from services.gemini import MealReading, analyze_food_image_tool
from services.firestore import save_meal_log_tool
from utils.auth import current_user_id

router = APIRouter()


class ScanResponse(MealReading):
    """The reading, and the id it was stored under."""

    doc_id: str | None = None


@router.post("/", response_model=ScanResponse)
async def scan_food(
    file: UploadFile = File(...),
    user_id: str = Depends(current_user_id),
) -> ScanResponse:
    """
    Analyse a food photo and return nutrition estimates.

    - Checks the file type and size.
    - Sends the photo to Gemini, or reuses the stored reading of the same photo.
    - Persists result to Firestore meal log.
    - Returns structured nutrition data.
    """
    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Unsupported image type.")

    # Limit upload size to 5MB
    contents = await file.read()
    if len(contents) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 5MB limit.")

    image_b64 = base64.b64encode(contents).decode("utf-8")

    try:
        nutrition = analyze_food_image_tool(image_b64, file.content_type)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gemini Vision error: {exc}") from exc

    # Persist to Firestore
    save_result = save_meal_log_tool(user_id, nutrition)

    return ScanResponse(**nutrition, doc_id=save_result.get("doc_id"))
