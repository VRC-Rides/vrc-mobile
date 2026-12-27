import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { errorMessage } from "@/api/vrc";
import type { FormApi } from "@/hooks/useForm";

/** Load data on mount (and when deps change); exposes reload for pull-to-refresh and retry. */
export function useLoad<T>(
  loader: () => Promise<T>,
  deps: unknown[] = [],
): { data: T | null; loading: boolean; error: string | null; reload: () => Promise<void> } {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await loaderRef.current());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, reload };
}

/** Run a mutation with busy and error state. */
export function useAction(form?: FormApi): {
  busy: boolean;
  error: string | null;
  setError: (e: string | null) => void;
  run: <T>(fn: () => Promise<T>) => Promise<T | undefined>;
} {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef(form);
  formRef.current = form;
  // The state below only shows the busy button after a redraw; this ref stops a second quick tap before then.
  const running = useRef(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>) => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    setError(null);
    formRef.current?.reset();
    try {
      return await fn();
    } catch (err) {
      if (formRef.current) formRef.current.fail(err);
      else setError(errorMessage(err));
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
}

/** Reload when the screen comes back into view (after a form, a back press or a tab switch). Skips the first show. */
export function useReloadOnFocus(reload: () => Promise<void>): void {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      void reload();
    }, [reload]),
  );
}
