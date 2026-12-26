import { useEffect, useState } from "react";

type Props = { text: string; msPerLetter?: number };

// Types the text out one letter at a time, each time it appears on the page.
// Letters not typed yet are invisible but keep their space, so nothing moves.
// Screen readers get the whole text at once.
export function TypingText({ text, msPerLetter = 90 }: Props) {
  const letters = Array.from(text);
  const total = letters.length;
  const [typed, setTyped] = useState(() =>
    // Skip the animation for people who turned animations off on their device.
    matchMedia("(prefers-reduced-motion: reduce)").matches ? total : 0,
  );

  useEffect(() => {
    if (typed >= total) return;
    const timer = window.setTimeout(() => setTyped(typed + 1), msPerLetter);
    return () => window.clearTimeout(timer);
  }, [typed, total, msPerLetter]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {letters.slice(0, typed).join("")}
        {typed < total && <span className="typing-cursor" />}
        <span className="untyped">{letters.slice(typed).join("")}</span>
      </span>
    </>
  );
}
