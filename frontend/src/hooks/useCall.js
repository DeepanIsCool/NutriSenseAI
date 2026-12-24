/** Runs one of the calls in utils/api.js and keeps its loading and error state. */
import { useCallback, useState } from "react";

export default function useCall(fn) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /** Returns the reply, or null after a failure; the reason is then in `error`. */
  const run = useCallback(
    async (...args) => {
      setLoading(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (err) {
        setError(err.message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [fn]
  );

  return { run, loading, error, setError };
}
