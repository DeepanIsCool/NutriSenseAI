/** The live week: read from the server, with a photo reader that adds to it. */
import React, { useCallback, useEffect, useState } from "react";
import useCall from "../hooks/useCall";
import { fetchWeek, scanFoodImage } from "../utils/api";
import ErrorLine from "./ErrorLine";
import Reading from "./Reading";
import WeekView from "./WeekView";

const GOAL = 2000;
const MAX_BYTES = 5 * 1024 * 1024;
/** What the server accepts. A picker can still offer other files, so `accept` alone is not enough. */
const TYPES = ["image/jpeg", "image/png", "image/webp"];

function problemWith(file) {
  if (!TYPES.includes(file.type)) return "This file cannot be read. Choose a photo in JPEG, PNG or WebP format.";
  if (file.size > MAX_BYTES) return "This photo is larger than 5 MB. Choose a smaller one.";
  return null;
}

function PhotoReader({ onRead }) {
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(null);
  const [reading, setReading] = useState(null);
  const { run, loading, error, setError } = useCall(scanFoodImage);

  useEffect(() => {
    if (!photo) return undefined;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const choose = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setReading(null);
    setPreview(null);
    const problem = problemWith(file);
    setError(problem);
    setPhoto(problem ? null : file);
  };

  const read = async () => {
    const reply = await run(photo);
    if (!reply) return;
    setReading(reply);
    onRead();
  };

  return (
    <>
      <h2>Add a meal</h2>
      <label className={photo ? "file-button file-button-again" : "file-button"}>
        {photo ? "Choose another photo" : "Choose a meal photo"}
        <input type="file" accept={TYPES.join(",")} className="sr-only" onChange={choose} />
      </label>
      {preview && <img className="preview" src={preview} alt="The meal you chose" />}
      {photo && !reading && (
        <button type="button" className="main-action" onClick={read} disabled={loading}>
          {loading ? "Reading the photo…" : "Read this photo"}
        </button>
      )}
      <ErrorLine error={error} />
      <div aria-live="polite">{reading && <Reading reading={reading} note="Added to today" />}</div>
    </>
  );
}

export default function LiveWeek() {
  const [week, setWeek] = useState(null);
  const { run, error } = useCall(fetchWeek);

  const load = useCallback(async () => {
    const reply = await run();
    if (reply) setWeek(reply);
  }, [run]);

  useEffect(() => {
    load();
  }, [load]);

  if (!week) return error ? <ErrorLine error={error} onRetry={load} /> : <p className="wait">Loading your week…</p>;
  return (
    <WeekView week={week} goal={GOAL}>
      <PhotoReader onRead={load} />
      <ErrorLine error={error} onRetry={load} />
    </WeekView>
  );
}
