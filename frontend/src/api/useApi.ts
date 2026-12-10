import { useCallback, useEffect, useState } from "react";
import { apiGet } from "./client";

type State<T> = { data: T | null; error: Error | null; loading: boolean };

/** Loads `path` on mount (and when it changes). `reload()` tries again, e.g. after an error. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, error: null, loading: true }));
    apiGet<T>(path, controller.signal)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error: Error) => {
        // Leaving the page aborts the request; that's not an error to show
        if (error.name !== "AbortError") setState({ data: null, error, loading: false });
      });
    return () => controller.abort();
  }, [path, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}
