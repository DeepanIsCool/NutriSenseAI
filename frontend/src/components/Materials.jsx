import React from "react";

/** Steel and powder, defined once for every bowl and plate on the page. */
export default function Materials() {
  return (
    <svg className="materials" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="steel-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#c4cfd4" />
          <stop offset="1" stopColor="#84939b" />
        </linearGradient>
        <linearGradient id="steel-wall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b9aa2" />
          <stop offset=".55" stopColor="#bac6cc" />
          <stop offset="1" stopColor="#f4f7f8" />
        </linearGradient>
        <radialGradient id="steel-base" cx=".56" cy=".58" r=".6">
          <stop offset="0" stopColor="#e6ebed" />
          <stop offset=".75" stopColor="#d2dade" />
          <stop offset="1" stopColor="#b9c5cb" />
        </radialGradient>
        <pattern id="powder" width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="4" r="1.1" fill="#fff" opacity=".28" />
          <circle cx="9.5" cy="10" r="1" fill="#000" opacity=".15" />
          <circle cx="10" cy="2.5" r=".7" fill="#fff" opacity=".2" />
        </pattern>
      </defs>
    </svg>
  );
}
