"""
/api/places: restaurants, grocery stores and gyms near a point.

Calls Google Places API (New) through services/maps.py. Nothing is cached.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from services.maps import PLACE_TYPES, find_nearby_places_tool
from utils.auth import current_user_id

# Each search is billed to the owner's Maps key, so it needs a signed-in user too.
router = APIRouter(dependencies=[Depends(current_user_id)])


class PlaceResult(BaseModel):
    """A single nearby place. 'rating' is null when Google has no ratings for it."""

    name: str
    address: str
    rating: float | None
    lat: float
    lng: float
    maps_url: str


@router.get("/", response_model=list[PlaceResult])
async def find_nearby(
    lat: float = Query(..., ge=-90, le=90, description="User latitude"),
    lng: float = Query(..., ge=-180, le=180, description="User longitude"),
    radius: int = Query(default=2000, ge=100, le=10000, description="Search radius metres"),
    type: str = Query(default="restaurant", description="restaurant | grocery_store | gym"),
) -> list[PlaceResult]:
    """
    Find places of one type near the user.

    - Validates coordinate ranges server-side.
    - Calls Places API (New) Nearby Search.
    - Returns up to 10 results, most popular first.
    """
    if type not in PLACE_TYPES:
        raise HTTPException(status_code=400, detail=f"type must be one of {', '.join(PLACE_TYPES)}")

    try:
        places = find_nearby_places_tool(
            latitude=lat,
            longitude=lng,
            radius_meters=radius,
            place_type=type,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Places API error: {exc}") from exc

    if places and "error" in places[0]:
        raise HTTPException(status_code=503, detail=places[0]["error"])
    return [PlaceResult(**p) for p in places]
