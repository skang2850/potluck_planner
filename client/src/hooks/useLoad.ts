import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "../dietary/api";

// Loads data when the component mounts; call reload() after changing something.
// Old data stays on screen while reloading.
// `load` must be stable: a function from api.ts, or wrapped in useCallback.
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const reload = useCallback(() => {
    // If two loads overlap, only the newest one counts.
    const id = ++latest.current;
    return load().then(
      (result) => {
        if (id !== latest.current) return;
        setData(result);
        setError(null);
      },
      (err: unknown) => {
        if (id === latest.current) setError(errorMessage(err));
      },
    );
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, reload };
}
