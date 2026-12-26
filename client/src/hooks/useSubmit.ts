import { useState } from "react";
import { errorMessage } from "../dietary/api";

// Busy flag and error message for a button or form that calls the API:
//   const { busy, error, run } = useSubmit();
//   run(async () => { await createEvent(body); navigate("/"); });
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run };
}
