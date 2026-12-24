/**
 * Moves a list of numbers from what is on screen to what was asked for, once, in half a second.
 * It starts only when the numbers change, so nothing moves on load, and it does not run at all
 * when the visitor asked for reduced motion.
 */
import { useEffect, useRef, useState } from "react";

const DURATION = 500;
const easeOut = (t) => 1 - (1 - t) ** 3;
const motionAllowed = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: no-preference)")?.matches;

export default function useFill(target) {
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  const key = target.join();

  useEffect(() => {
    const from = current.current;
    if (from.join() === key) return undefined;
    const show = (values) => {
      current.current = values;
      setShown(values);
    };
    if (!motionAllowed()) {
      show(target);
      return undefined;
    }
    let frame;
    let start;
    const step = (now) => {
      start ??= now;
      const t = Math.min(1, (now - start) / DURATION);
      show(t === 1 ? target : target.map((to, i) => from[i] + (to - from[i]) * easeOut(t)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // The numbers themselves are the dependency; `target` is a new array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return shown;
}
