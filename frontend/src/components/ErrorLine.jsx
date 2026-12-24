import React from "react";

/** What failed, and a way to try again when trying again can help. */
export default function ErrorLine({ error, onRetry }) {
  if (!error) return null;
  return (
    <div role="alert" className="error">
      <p>{error}</p>
      {onRetry && (
        <button type="button" className="quiet" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
