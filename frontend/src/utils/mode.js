/**
 * Which app opens: the sample week, or the live app behind a sign-in.
 * A build without a Firebase key can only show the sample. `?sample` always asks for it.
 */
export function pickMode({ search, firebaseKey }) {
  if (new URLSearchParams(search).has("sample")) return "sample";
  return firebaseKey ? "live" : "sample";
}
