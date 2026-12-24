/**
 * Opens the sample week or the live app. The live app, and Firebase with it, is a separate
 * download that the sample never asks for.
 */
import React, { Suspense, lazy } from "react";
import SampleApp from "./sample/SampleApp";
import { pickMode } from "./utils/mode";

const LiveApp = lazy(() => import("./LiveApp"));

export default function App() {
  const firebaseKey = process.env.REACT_APP_FIREBASE_API_KEY;
  if (pickMode({ search: window.location.search, firebaseKey }) === "sample") {
    return <SampleApp hasLive={Boolean(firebaseKey)} />;
  }
  return (
    <Suspense fallback={<p className="wait">Loading NutriSense AI…</p>}>
      <LiveApp />
    </Suspense>
  );
}
