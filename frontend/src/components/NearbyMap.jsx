/** Restaurants, grocery stores and gyms near the visitor: a list, and a map when a key allows one. */
import React, { useEffect, useRef, useState } from "react";
import { Loader } from "@googlemaps/js-api-loader";
import { usePlaces } from "../hooks/usePlaces";
import ErrorLine from "./ErrorLine";

const TYPES = [
  { value: "restaurant", label: "Restaurants" },
  { value: "grocery_store", label: "Grocery stores" },
  { value: "gym", label: "Gyms" },
];

/** The map with one marker per place, each at the place's own position. */
function PlacesMap({ here, places }) {
  const holder = useRef(null);
  const markers = useRef([]);
  const [map, setMap] = useState(null);
  const [failed, setFailed] = useState(false);
  const apiKey = process.env.REACT_APP_MAPS_API_KEY;

  useEffect(() => {
    if (!apiKey) return undefined;
    let open = true;
    // Google calls this when it refuses the key; the map would otherwise show its own error box.
    window.gm_authFailure = () => open && setFailed(true);
    new Loader({ apiKey, version: "weekly" })
      .load()
      .then(() => {
        if (open && holder.current) setMap(new window.google.maps.Map(holder.current, { zoom: 14, center: here }));
      })
      .catch(() => open && setFailed(true));
    return () => {
      open = false;
    };
    // The map is made once; the effect below moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  useEffect(() => {
    if (!map) return;
    markers.current.forEach((marker) => marker.setMap(null));
    const bounds = new window.google.maps.LatLngBounds();
    bounds.extend(here);
    markers.current = places.map((place) => {
      const position = { lat: place.lat, lng: place.lng };
      bounds.extend(position);
      return new window.google.maps.Marker({ map, position, title: place.name });
    });
    if (places.length) map.fitBounds(bounds);
    else map.setCenter(here);
  }, [map, here, places]);

  if (!apiKey) return <p className="aside">The map needs a Google Maps key, which this build does not have.</p>;
  if (failed) return <p className="aside">The map could not be loaded. The list still works.</p>;
  return <div ref={holder} className="map" role="region" aria-label="Map of the places in the list" />;
}

export default function NearbyMap() {
  const [type, setType] = useState("restaurant");
  const [here, setHere] = useState(null);
  const [asking, setAsking] = useState(false);
  const [locationError, setLocationError] = useState(null);
  const { places, loading, error, searchNearby } = usePlaces();

  const locate = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError("This browser cannot share a location.");
      return;
    }
    setAsking(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const position = { lat: coords.latitude, lng: coords.longitude };
        setAsking(false);
        setHere(position);
        searchNearby(position.lat, position.lng, type);
      },
      () => {
        setAsking(false);
        setLocationError("Your location was not shared. Allow it in the browser and try again.");
      }
    );
  };

  const pick = (value) => {
    setType(value);
    if (here) searchNearby(here.lat, here.lng, value);
  };

  return (
    <div className="nearby">
      <h1 tabIndex={-1}>Places near you</h1>
      <fieldset className="types">
        <legend>Look for</legend>
        {TYPES.map(({ value, label }) => (
          <label key={value}>
            <input type="radio" name="type" checked={type === value} onChange={() => pick(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      <button type="button" className="main-action" onClick={locate} disabled={asking}>
        {asking ? "Finding you…" : "Use my location"}
      </button>
      <p className="aside">Your location goes through this app’s server to Google Places for the search.</p>
      <ErrorLine error={locationError} />
      <ErrorLine error={error} onRetry={() => searchNearby(here.lat, here.lng, type)} />
      <div className="nearby-results">
        <div aria-live="polite" aria-busy={loading}>
          {loading && <p className="wait">Searching…</p>}
          {!loading && places?.length === 0 && <p>Google lists none within two kilometres.</p>}
          {places?.length > 0 && (
            <ul className="places">
              {places.map((place) => (
                <li key={place.maps_url}>
                  <a href={place.maps_url} target="_blank" rel="noopener noreferrer">
                    {place.name}
                  </a>
                  <span>{place.rating === null ? "No ratings yet" : `Rated ${place.rating} of 5`}</span>
                  <span>{place.address}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {here && places && <PlacesMap here={here} places={places} />}
      </div>
    </div>
  );
}
