/**
 * The open page, kept in the address (#how-it-works), so Back, reload and shared links work.
 * A hash that names no page changes nothing.
 */
import { useEffect, useRef, useState } from "react";

const readHash = () => window.location.hash.slice(1);

export default function useHashView(pages) {
  const ids = pages.map((page) => page.id);
  const [view, setView] = useState(() => (ids.includes(readHash()) ? readHash() : ids[0]));
  const first = useRef(true);

  useEffect(() => {
    const onHash = () => {
      const hash = readHash() || ids[0];
      if (ids.includes(hash)) setView(hash);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // The pages of an app never change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.title = `${pages.find((page) => page.id === view).label} | NutriSense AI`;
    if (first.current) {
      first.current = false;
      return;
    }
    // A new page starts at the top, and the keyboard and screen reader start at its heading.
    document.documentElement.scrollTop = 0;
    document.querySelector("h1")?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  return view;
}
