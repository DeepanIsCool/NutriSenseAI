/**
 * A sample meal drawn on a steel plate. The drawing comes from the same gram list as the
 * numbers: every heap's area grows with its weight, and cooking fat is not drawn.
 */
import React from "react";
import sample from "./meals.json";

/** Where each food sits on its plate, from the centre. Sizes are never set here. */
const PLACES = {
  egg_rice: { rice: [-28, -8], dal: [32, -19], egg: [13, 37] },
  chickpea_roti: { roti: [-29, -19], chickpeas: [31, -20], curd: [23, 34], onion: [-20, 36] },
  fish_rice: { rice: [-28, -9], carp: [32, -20], potato: [18, 35] },
  rajma_rice: { rice: [-29, -5], rajma: [33, -17], onion: [9, 43] },
  chicken_roti: { roti: [-29, -17], chicken: [31, -17], spinach: [3, 36] },
  banana_peanuts: { banana: [-9, -11], peanuts: [25, 34] },
};

/** The same "random" numbers every time, so a plate never changes between renders. */
function dice(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Points spread evenly over a disc, the way seeds sit in a sunflower. */
const spread = (count, r) =>
  Array.from({ length: count }, (_, i) => {
    const d = r * Math.sqrt((i + 0.5) / count);
    const a = i * 2.39996;
    return [d * Math.cos(a), d * Math.sin(a), a * 57.3];
  });

/** An uneven heap: a closed curve through points a little in and out of the circle. */
function heap(r, seed, uneven = 0.09, corners = 11) {
  const next = dice(seed);
  const at = Array.from({ length: corners }, (_, i) => {
    const a = (i / corners) * 2 * Math.PI;
    const d = r * (1 - uneven + next() * 2 * uneven);
    return [d * Math.cos(a), d * Math.sin(a)];
  });
  const middle = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const start = middle(at[corners - 1], at[0]);
  return `M${start}${at.map((p, i) => `Q${p} ${middle(p, at[(i + 1) % corners])}`).join("")}Z`;
}

function Katori({ r, fill, children }) {
  return (
    <>
      <circle r={r + 3} fill="url(#steel-rim)" />
      <circle r={r + 1} fill="#7d8c94" />
      <circle r={r - 0.5} fill={fill} />
      {children}
    </>
  );
}

const DRAW = {
  rice({ r }) {
    const next = dice(71);
    return (
      <>
        <path d={heap(r + 1.5, 5)} fill="#cfc8b2" transform="translate(0.8 1.6)" />
        <path d={heap(r + 1, 5)} fill="#f4f0e2" />
        <path d={heap(r * 0.62, 9)} fill="#fbf9f1" transform={`translate(${-r * 0.12} ${-r * 0.14})`} />
        {spread(Math.round(r * 2.6), r * 0.92).map(([x, y], i) => (
          <line
            key={i}
            x1={-2.1}
            x2={2.1}
            transform={`translate(${x} ${y}) rotate(${next() * 180})`}
            stroke={i % 3 ? "#d6ceb5" : "#ffffff"}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        ))}
      </>
    );
  },
  dal({ r }) {
    const next = dice(23);
    return (
      <Katori r={r} fill="#d99a1e">
        <path d={heap(r * 0.74, 12, 0.14)} fill="#e6b03c" />
        {spread(34, r * 0.84).map(([x, y], i) => (
          <circle key={i} cx={x + next() * 2} cy={y} r={1.5} fill={i % 2 ? "#f1ca6b" : "#bf8112"} />
        ))}
      </Katori>
    );
  },
  egg({ r, grams }) {
    const halves = Math.round(grams / 50) * 2;
    return Array.from({ length: halves }, (_, i) => (
      <g key={i} transform={`translate(${(i - (halves - 1) / 2) * r * 1.22} ${i % 2 ? 2 : -2}) rotate(${i % 2 ? 16 : -14})`}>
        <ellipse rx={r * 0.56} ry={r * 0.74} fill="#c9cfd1" transform="translate(0.8 1.4)" />
        <ellipse rx={r * 0.56} ry={r * 0.74} fill="#fffefa" stroke="#dcdcd2" strokeWidth=".8" />
        <circle cy={r * 0.1} r={r * 0.33} fill="#eda51f" />
        <circle cx={-1.4} cy={r * 0.1 - 1.6} r={r * 0.12} fill="#f8cf72" />
      </g>
    ));
  },
  roti({ r }) {
    const one = (seed) => {
      const next = dice(seed);
      return (
        <>
          <path d={heap(r * 1.22, seed, 0.025, 14)} fill="#dcb679" stroke="#b98d52" strokeWidth="1" />
          {spread(11, r * 1.02).map(([x, y], i) => (
            <ellipse
              key={i}
              cx={x + next() * 4 - 2}
              cy={y + next() * 4 - 2}
              rx={1.4 + next() * 2.6}
              ry={1.1 + next() * 1.6}
              fill="#9c6632"
              opacity={0.35 + next() * 0.45}
            />
          ))}
        </>
      );
    };
    return (
      <>
        <g transform="translate(-3.5 -3)">{one(31)}</g>
        <g transform="translate(4 4)">{one(47)}</g>
      </>
    );
  },
  chickpeas({ r }) {
    return (
      <Katori r={r} fill="#a9641f">
        {spread(23, r * 0.83).map(([x, y, turn], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <circle r="4.1" fill="#8d4f16" cy=".8" />
            <circle r="3.9" fill={i % 3 ? "#dcb167" : "#e7c17e"} />
            <path d="M-1.4 -2.4Q0 -3.6 1.4 -2.4" fill="none" stroke="#a8742c" strokeWidth=".9" />
          </g>
        ))}
      </Katori>
    );
  },
  curd({ r }) {
    return (
      <Katori r={r} fill="#fcfcf7">
        <path
          d={`M${-r * 0.55} ${r * 0.1}C${-r * 0.4} ${-r * 0.6} ${r * 0.5} ${-r * 0.6} ${r * 0.5} 0C${r * 0.5} ${r * 0.5} ${-r * 0.2} ${r * 0.5} ${-r * 0.15} ${r * 0.08}`}
          fill="none"
          stroke="#dcdfd6"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </Katori>
    );
  },
  onion({ r }) {
    return [
      [-r * 0.42, 0, r * 0.72],
      [r * 0.5, -r * 0.16, r * 0.62],
    ].map(([x, y, size], i) => (
      <g key={i} transform={`translate(${x} ${y})`} fill="none">
        <circle r={size} fill="#fbf3f7" stroke="#b1557f" strokeWidth="1.8" />
        <circle r={size * 0.64} stroke="#cf8fae" strokeWidth="1.3" />
        <circle r={size * 0.3} stroke="#cf8fae" strokeWidth="1.2" />
      </g>
    ));
  },
  carp({ r }) {
    return (
      <g transform={`scale(${r / 21}) rotate(-12)`}>
        <path
          d="M-22 -4C-20 -21 13 -25 22 -9C27 2 21 14 12 17C8 10 3 7 -2 7.5C-8 8 -11 16 -17 13C-22 10 -23 3 -22 -4Z"
          fill="#e0a160"
          stroke="#5d4a38"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M-15 -4C-12 -14 9 -17 15 -7M-16 3C-10 -5 -6 -7 -5 -6M7 -7C13 -4 16 4 13 10M-11 -9C-3 -15 6 -14 10 -11"
          fill="none"
          stroke="#bd7534"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cy="-3" r="3.6" fill="#f7e7cd" stroke="#a5682f" strokeWidth="1.1" />
        <circle cy="-3" r="1.1" fill="#a5682f" />
      </g>
    );
  },
  potato({ r }) {
    return [
      [-0.5, -0.24, 0.58, 3],
      [0.5, -0.3, 0.54, 8],
      [0.04, 0.48, 0.56, 15],
    ].map(([x, y, size, seed]) => (
      <g key={seed} transform={`translate(${x * r} ${y * r})`}>
        <path d={heap(size * r, seed, 0.1, 6)} fill="#b98f2f" transform="translate(.6 1.6)" />
        <path d={heap(size * r, seed, 0.1, 6)} fill="#ecd07a" stroke="#cda640" strokeWidth=".9" />
        <path d={heap(size * r * 0.5, seed + 1, 0.1, 6)} fill="#f6e3a4" transform="translate(-1.6 -1.8)" />
      </g>
    ));
  },
  rajma({ r }) {
    return (
      <Katori r={r} fill="#5f2015">
        {spread(20, r * 0.82).map(([x, y, turn], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${turn * 1.7})`}>
            <path
              d="M-5 0C-5.6 -4.4 -1.6 -4.8 0 -3.4C1.6 -4.8 5.6 -4.4 5 0C4.6 4.2 -4.6 4.2 -5 0Z"
              fill={i % 3 ? "#9b3a27" : "#b34a33"}
              stroke="#4a160d"
              strokeWidth=".7"
            />
            <path d="M-3 1.2Q0 2.8 3 1.2" fill="none" stroke="#d98a72" strokeWidth=".9" strokeLinecap="round" />
          </g>
        ))}
      </Katori>
    );
  },
  chicken({ r }) {
    return [-1.05, -0.36, 0.34, 1.02].map((x, i) => (
      <g key={i} transform={`translate(${x * r * 0.62} ${(i % 2 ? 1 : -1) * 1.5}) rotate(${-18 + i * 7})`}>
        <ellipse rx={r * 0.3} ry={r * (0.86 - Math.abs(i - 1.5) * 0.1)} fill="#8d5424" />
        <ellipse cx={-1.1} rx={r * 0.22} ry={r * (0.77 - Math.abs(i - 1.5) * 0.1)} fill="#f0d3ab" />
        <path
          d={`M-2 ${-r * 0.4}Q0 ${-r * 0.2} -2 0M-1 ${r * 0.1}Q1 ${r * 0.26} -1 ${r * 0.44}`}
          fill="none"
          stroke="#d3a873"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>
    ));
  },
  spinach({ r }) {
    return (
      <>
        <path d={heap(r, 19, 0.13)} fill="#2f4a20" />
        {spread(13, r * 0.74).map(([x, y, turn], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <path d="M-7 0C-4 -5 4 -5 7 0C4 5 -4 5 -7 0Z" fill={["#4c6f2f", "#3f5f28", "#628a3c"][i % 3]} />
            <path d="M-6 0H5" stroke="#8fb25f" strokeWidth=".8" />
          </g>
        ))}
      </>
    );
  },
  banana({ r }) {
    return (
      <g transform={`scale(${r / 23.5}) rotate(-8)`}>
        <path d="M-40 -9C-33 24 14 33 41 -7L45 -14L38 -17C20 6 -12 10 -34 -12Z" fill="#b98c1b" transform="translate(.6 2)" />
        <path d="M-40 -9C-33 24 14 33 41 -7L45 -14L38 -17C20 6 -12 10 -34 -12Z" fill="#f1cd49" stroke="#c89c22" strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M-36 -8C-22 17 16 20 40 -11" fill="none" stroke="#d7ab2d" strokeWidth="1.6" />
        <path d="M41 -7L45 -14L38 -17L36 -13Z" fill="#7d6222" />
        <path d="M-40 -9L-34 -12L-35 -7Z" fill="#5a4620" />
      </g>
    );
  },
  peanuts({ r }) {
    return spread(15, r * 1.02).map(([x, y, turn], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${turn * 2.3})`}>
        <ellipse rx="3" ry="4.3" fill={i % 2 ? "#bd7542" : "#cb8a55"} stroke="#87491f" strokeWidth=".8" />
        <path d="M0 -3V2.6" stroke="#8d5024" strokeWidth=".7" />
      </g>
    ));
  },
};

export default function Plate({ meal }) {
  const { grams } = sample.meals[meal];
  return (
    <svg className="plate" viewBox="-80 -80 160 160" aria-hidden="true" focusable="false">
      <circle r="78" fill="url(#steel-rim)" />
      <circle r="75.5" fill="#eff3f4" />
      <circle r="67" fill="url(#steel-wall)" />
      <circle r="65.5" fill="url(#steel-base)" />
      {Object.entries(PLACES[meal]).map(([food, [x, y]]) => {
        const Food = DRAW[food];
        return (
          <g key={food} transform={`translate(${x} ${y})`}>
            <Food r={2.3 * Math.sqrt(grams[food])} grams={grams[food]} />
          </g>
        );
      })}
    </svg>
  );
}
