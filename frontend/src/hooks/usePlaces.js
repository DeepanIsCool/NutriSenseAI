/** Searches for places, waiting a moment so quick changes of type make one request. */
import { useCallback, useEffect, useRef, useState } from "react";
import { findNearbyPlaces } from "../utils/api";

const PAUSE_MS = 400;

export function usePlaces() {
  const [places, setPlaces] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const timer = useRef(null);
  const latest = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const searchNearby = useCallback((lat, lng, type) => {
    clearTimeout(timer.current);
    // An answer to an earlier search that comes in late is dropped.
    const search = ++latest.current;
    const ifLatest = (update) => search === latest.current && update();
    setLoading(true);
    setError(null);
    timer.current = setTimeout(() => {
      findNearbyPlaces(lat, lng, type)
        .then((found) => ifLatest(() => setPlaces(found)))
        .catch((err) => ifLatest(() => setError(err.message)))
        .finally(() => ifLatest(() => setLoading(false)));
    }, PAUSE_MS);
  }, []);

  return { places, loading, error, searchNearby };
}
