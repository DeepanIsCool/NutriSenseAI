"""
Google Places service: restaurants, grocery stores and gyms near a point.

Uses Places API (New) Nearby Search. The search is by type and distance only;
Google has no health filter and none is applied here.
"""

import os

import requests

_PLACES_URL = "https://places.googleapis.com/v1/places:searchNearby"
_FIELD_MASK = "places.id,places.displayName,places.formattedAddress,places.rating,places.location"
_MAPS_API_KEY = os.environ.get("MAPS_API_KEY", "")

PLACE_TYPES = ("restaurant", "grocery_store", "gym")


def build_nearby_request(
    latitude: float, longitude: float, radius_meters: int = 2000, place_type: str = "restaurant"
) -> dict:
    """The JSON body for a Nearby Search, using only values Places API (New) documents."""
    return {
        "includedTypes": [place_type],
        "maxResultCount": 10,
        "rankPreference": "POPULARITY",
        "locationRestriction": {
            "circle": {
                "center": {"latitude": latitude, "longitude": longitude},
                "radius": radius_meters,
            }
        },
    }


def find_nearby_places_tool(
    latitude: float,
    longitude: float,
    radius_meters: int = 2000,
    place_type: str = "restaurant",
) -> list[dict]:
    """
    Search for places of one type near a coordinate.

    Args:
        latitude: User's current latitude.
        longitude: User's current longitude.
        radius_meters: Search radius (default 2000m = 2km).
        place_type: One of 'restaurant', 'grocery_store', 'gym'.

    Returns:
        List of place dicts with name, address, rating (None when Google has none), lat, lng
        and maps_url.
    """
    if not _MAPS_API_KEY:
        return [{"error": "MAPS_API_KEY not configured"}]

    response = requests.post(
        _PLACES_URL,
        json=build_nearby_request(latitude, longitude, radius_meters, place_type),
        headers={
            "Content-Type": "application/json",
            "X-Goog-Api-Key": _MAPS_API_KEY,
            "X-Goog-FieldMask": _FIELD_MASK,
        },
        timeout=10,
    )
    response.raise_for_status()

    return [
        {
            "name": place.get("displayName", {}).get("text", ""),
            "address": place.get("formattedAddress", ""),
            "rating": place.get("rating"),
            "lat": place["location"]["latitude"],
            "lng": place["location"]["longitude"],
            "maps_url": f"https://www.google.com/maps/place/?q=place_id:{place.get('id', '')}",
        }
        for place in response.json().get("places", [])
    ]
