// Calls `refresh` every `ms` while the tab is visible, and again as soon as
// the user comes back to the tab. How the bell and polls stay "live" without
// a socket. ms <= 0 turns it off.
import { useEffect, useRef } from "react";

export function usePolling(refresh: () => void, ms: number): void {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });

  useEffect(() => {
    if (!(ms > 0)) return;
    const tick = () => {
      if (document.visibilityState === "visible") latest.current();
    };
    const timer = window.setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [ms]);
}
