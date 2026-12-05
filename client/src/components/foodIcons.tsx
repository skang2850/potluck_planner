// Line icons for the allergy tiles, drawn on a 32×32 grid with
// stroke="currentColor", so they follow the text color.
import type { FoodTag } from "@potluck/shared";
import type { ReactNode } from "react";

const ICONS: Partial<Record<FoodTag, ReactNode>> = {
  peanuts: (
    <g transform="rotate(-35 16 16)">
      <path d="M16 3.5c-3.4 0-5.8 2.6-5.8 5.8 0 1.9.9 3.1.9 4.6s-2 2.8-2 6c0 3.8 3.1 6.6 6.9 6.6s6.9-2.8 6.9-6.6c0-3.2-2-4.5-2-6s.9-2.7.9-4.6c0-3.2-2.4-5.8-5.8-5.8z" />
      <path d="M13.5 8.5h.01M18.5 8.5h.01M16 11h.01M13 19h.01M19 19h.01M16 22h.01M16 16.5h.01" />
    </g>
  ),
  tree_nuts: (
    <>
      <path d="M16 6.5V3.5" />
      <path d="M6.5 13.5c0-4 4.2-7 9.5-7s9.5 3 9.5 7z" />
      <path d="M10 10l3 3.5M15 9l2.5 4.5M20 9.5l1 4" />
      <path d="M8.5 13.5c0 6 3.4 11.2 7.5 13.5 4.1-2.3 7.5-7.5 7.5-13.5" />
    </>
  ),
  shellfish: (
    <>
      <path d="M24 9.5C19.5 5 11 6 8 12c-2.6 5.2-.4 11.4 5 13.2" />
      <path d="M22 14c-2.8-2.6-7.3-2-9 1.4-1.4 2.9-.3 6.2 2.6 7.3" />
      <path d="M24 9.5 22 14M17.5 7.3l-1.2 4.9M11.6 8.8l2.6 4.4M8.3 14.4l4.5 1.5M8 20.2l4.8-.5M10.6 24.3l4-1.6" />
      <path d="M13 25.2l-4 3.3M13 25.2l.2 4.8M13 25.2l2.6-2.5" />
      <path d="M24 9.5l4-4M24 9.5l5.5.5" />
      <path d="M20.6 9.6h.01" />
    </>
  ),
  fish: (
    <>
      <path d="M3.5 16c4.4-6.4 12.6-8 18.5-3.5L28.5 8v16L22 19.5C16.1 24 7.9 22.4 3.5 16z" />
      <path d="M9.5 14.5h.01" />
      <path d="M14 12.5c1.3 2.2 1.3 4.8 0 7" />
    </>
  ),
  gluten: (
    <>
      <path d="M16 29V9" />
      <path d="M16 9c-1.6-1.6-1.6-4.3 0-6 1.6 1.7 1.6 4.4 0 6z" />
      <path d="M16 13.5c-3.2-.4-4.8-2.6-5-5.2 3.1.3 4.8 2.5 5 5.2zM16 13.5c3.2-.4 4.8-2.6 5-5.2-3.1.3-4.8 2.5-5 5.2z" />
      <path d="M16 18.5c-3.2-.4-4.8-2.6-5-5.2 3.1.3 4.8 2.5 5 5.2zM16 18.5c3.2-.4 4.8-2.6 5-5.2-3.1.3-4.8 2.5-5 5.2z" />
      <path d="M16 23.5c-3.2-.4-4.8-2.6-5-5.2 3.1.3 4.8 2.5 5 5.2zM16 23.5c3.2-.4 4.8-2.6 5-5.2-3.1.3-4.8 2.5-5 5.2z" />
    </>
  ),
  dairy: (
    <>
      <path d="M12.5 3.5h7v4h-7z" />
      <path d="M12.5 7.5 9.5 12v16.5h13V12l-3-4.5" />
      <path d="M9.5 12h13" />
      <path d="M16 16.5c-1.6 2.2-2.4 3.6-2.4 4.7a2.4 2.4 0 0 0 4.8 0c0-1.1-.8-2.5-2.4-4.7z" />
    </>
  ),
  eggs: (
    <>
      {/* Back egg first; the front egg is filled with the tile color so it
          covers the overlap. Both are symmetric and sit on the same line. */}
      <path d="M21 12c-2.6 0-4.5 4.6-4.5 9.5a4.5 4.5 0 0 0 9 0c0-4.9-1.9-9.5-4.5-9.5z" />
      <path
        d="M12 8c-3.4 0-6 6-6 12a6 6 0 0 0 12 0c0-6-2.6-12-6-12z"
        style={{ fill: "var(--tile-bg)" }}
      />
    </>
  ),
  soy: (
    <>
      <path d="M5 25.5C6.5 15 14 7.5 26.5 5c-1 11.5-8.5 19.4-18.4 21.3-2.2.4-3.4-.2-3.1-.8z" />
      <circle cx="11.5" cy="20" r="2.4" />
      <circle cx="16" cy="15.5" r="2.4" />
      <circle cx="20.5" cy="11" r="2.4" />
      <path d="M26.5 5l2.5-2" />
    </>
  ),
  sesame: (
    <>
      <ellipse cx="9" cy="9" rx="1.8" ry="3" transform="rotate(-30 9 9)" />
      <ellipse cx="17" cy="7" rx="1.8" ry="3" transform="rotate(20 17 7)" />
      <ellipse cx="24" cy="11" rx="1.8" ry="3" transform="rotate(60 24 11)" />
      <ellipse
        cx="12"
        cy="16.5"
        rx="1.8"
        ry="3"
        transform="rotate(45 12 16.5)"
      />
      <ellipse
        cx="20"
        cy="17.5"
        rx="1.8"
        ry="3"
        transform="rotate(-15 20 17.5)"
      />
      <ellipse
        cx="7.5"
        cy="23.5"
        rx="1.8"
        ry="3"
        transform="rotate(10 7.5 23.5)"
      />
      <ellipse
        cx="15"
        cy="24.5"
        rx="1.8"
        ry="3"
        transform="rotate(-50 15 24.5)"
      />
      <ellipse cx="24" cy="24" rx="1.8" ry="3" transform="rotate(30 24 24)" />
    </>
  ),
};

// The food icon plus a "no" slash from top right to bottom left. The slash is
// hidden until the tile is hovered or selected (see .food-tile in App.css).
export function FoodIcon({ tag, size = 40 }: { tag: FoodTag; size?: number }) {
  if (!(tag in ICONS)) return null;
  return (
    <svg
      className="food-icon"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[tag]}
      {/* A wide line in the tile's color cuts a gap around the slash. */}
      <line
        className="food-slash-gap"
        x1="29"
        y1="3"
        x2="3"
        y2="29"
        pathLength="1"
      />
      <line
        className="food-slash"
        x1="29"
        y1="3"
        x2="3"
        y2="29"
        pathLength="1"
      />
    </svg>
  );
}
