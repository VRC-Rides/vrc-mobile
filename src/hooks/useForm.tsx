import { createContext, useCallback, useContext, useMemo, useRef, useState, type RefObject } from "react";

import { errorMessage } from "@/api/vrc";
import type { ScrollViewRef, TextInputRef, ViewRef } from "@/lib/refTypes";

/** Field name to message, in the order the fields appear on the screen. */
export type FieldErrors = Record<string, string>;

/** Lets a form scroll its scrolling screen to a field (provided by Screen). */
export interface ScrollTarget {
  scrollRef: RefObject<ScrollViewRef | null>;
  contentRef: RefObject<ViewRef | null>;
}
export const ScrollContext = createContext<ScrollTarget | null>(null);

interface Registered {
  view: ViewRef | null;
  input: TextInputRef | null;
}

export interface FormApi {
  errors: FieldErrors;
  /** An error that belongs to no single field (network, server). */
  formError: string | null;
  /** Show these field errors. Returns true when there are none. Scrolls to and focuses the first. */
  check: (errs: FieldErrors) => boolean;
  /** Map an API error (DRF {field: [message]}) onto the fields. `alias` (or useForm's names) renames API fields to form fields. */
  fail: (err: unknown, alias?: Record<string, string>) => void;
  clear: (name: string) => void;
  reset: () => void;
  register: (name: string, view: ViewRef | null, input?: TextInputRef | null) => void;
}

/** Field-level errors for a form: shown under each field, with a jump to the first one. */
export function useForm(apiNames: Record<string, string> = {}): FormApi {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const fields = useRef(new Map<string, Registered>());
  const scroll = useContext(ScrollContext);
  const scrollRef = useRef(scroll);
  scrollRef.current = scroll;
  const aliasRef = useRef(apiNames);
  aliasRef.current = apiNames;

  const register = useCallback((name: string, view: ViewRef | null, input?: TextInputRef | null) => {
    if (!view) {
      fields.current.delete(name);
      return;
    }
    fields.current.set(name, { view, input: input ?? null });
  }, []);

  const jump = useCallback((name: string) => {
    const f = fields.current.get(name);
    if (!f) return;
    const s = scrollRef.current;
    const content = s?.contentRef.current;
    if (s && content && f.view) {
      f.view.measureLayout(
        content,
        (_x, y) => s.scrollRef.current?.scrollTo({ y: Math.max(0, y - 32), animated: true }),
        () => undefined,
      );
    }
    f.input?.focus();
  }, []);

  const show = useCallback(
    (errs: FieldErrors, general: string | null) => {
      setErrors(errs);
      setFormError(general);
      const first = Object.keys(errs)[0];
      if (first) setTimeout(() => jump(first), 0);
    },
    [jump],
  );

  const check = useCallback(
    (errs: FieldErrors): boolean => {
      show(errs, null);
      return Object.keys(errs).length === 0;
    },
    [show],
  );

  const fail = useCallback(
    (err: unknown, alias: Record<string, string> = aliasRef.current) => {
      const details = (err as { details?: unknown } | null)?.details;
      const errs: FieldErrors = {};
      let general: string | null = null;
      if (details && typeof details === "object" && !Array.isArray(details)) {
        for (const [key, value] of Object.entries(details as Record<string, unknown>)) {
          const text = Array.isArray(value) ? value.find((v) => typeof v === "string") : value;
          if (typeof text !== "string") continue;
          const name = alias[key] ?? key;
          if (key === "code") continue;
          if (key === "detail" || key === "non_field_errors") general = text;
          else if (!fields.current.has(name)) general ??= text;
          else if (!errs[name]) errs[name] = text;
        }
      }
      if (!Object.keys(errs).length && !general) general = errorMessage(err);
      show(errs, general);
    },
    [show],
  );

  const clear = useCallback((name: string) => {
    setErrors((e) => {
      if (!(name in e)) return e;
      const { [name]: _gone, ...rest } = e;
      return rest;
    });
  }, []);

  const reset = useCallback(() => {
    setErrors({});
    setFormError(null);
  }, []);

  return useMemo(
    () => ({ errors, formError, check, fail, clear, reset, register }),
    [errors, formError, check, fail, clear, reset, register],
  );
}
