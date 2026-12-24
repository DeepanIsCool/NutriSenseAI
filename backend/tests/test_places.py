"""The exact Places API (New) request, and what comes back from it."""

import types

import pytest

from services import maps

GOOGLE_REPLY = {
    "places": [
        {
            "id": "abc",
            "displayName": {"text": "Corner Shop"},
            "formattedAddress": "1 Example Road",
            "rating": 4.2,
            "location": {"latitude": 22.58, "longitude": 88.37},
        },
        {"id": "def", "displayName": {"text": "No ratings yet"}, "location": {"latitude": 22.59, "longitude": 88.38}},
    ]
}


@pytest.fixture
def google(monkeypatch):
    """Records what would be sent to Google and answers with GOOGLE_REPLY."""
    sent = {}

    def post(url, json, headers, timeout):
        sent.update(url=url, json=json, headers=headers)
        return types.SimpleNamespace(raise_for_status=lambda: None, json=lambda: GOOGLE_REPLY)

    monkeypatch.setattr(maps.requests, "post", post)
    return sent


def test_the_request_uses_only_values_google_accepts(client, google):
    reply = client.get("/api/places/", params={"lat": 22.57, "lng": 88.36, "type": "grocery_store"})
    assert reply.status_code == 200
    assert google["url"] == "https://places.googleapis.com/v1/places:searchNearby"
    assert google["json"] == {
        "includedTypes": ["grocery_store"],
        "maxResultCount": 10,
        "rankPreference": "POPULARITY",
        "locationRestriction": {"circle": {"center": {"latitude": 22.57, "longitude": 88.36}, "radius": 2000}},
    }
    mask = google["headers"]["X-Goog-FieldMask"]
    assert mask.split(",") == [
        "places.id", "places.displayName", "places.formattedAddress", "places.rating", "places.location",
    ]


def test_each_place_has_its_own_position(client, google):
    places = client.get("/api/places/", params={"lat": 22.57, "lng": 88.36}).json()
    assert [(p["lat"], p["lng"]) for p in places] == [(22.58, 88.37), (22.59, 88.38)]


def test_a_place_without_a_rating_is_not_rated_zero(client, google):
    places = client.get("/api/places/", params={"lat": 22.57, "lng": 88.36}).json()
    assert [p["rating"] for p in places] == [4.2, None]


def test_the_old_grocery_type_is_refused(client, google):
    reply = client.get("/api/places/", params={"lat": 22.57, "lng": 88.36, "type": "grocery_or_supermarket"})
    assert reply.status_code == 400 and not google


def test_a_missing_maps_key_is_an_error_and_not_an_empty_list(client, monkeypatch):
    monkeypatch.setattr(maps, "_MAPS_API_KEY", "")
    reply = client.get("/api/places/", params={"lat": 22.57, "lng": 88.36})
    assert reply.status_code == 503
