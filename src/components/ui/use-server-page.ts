"use client";

import { useEffect, useRef, useState } from "react";
import type { ActionResult } from "@/lib/result";

type Options = {
  /** false while the list is not on screen */
  enabled?: boolean;
  /** load straight away because the server did not render this list */
  fetchOnMount?: boolean;
  /** changes when the server rendered again after an action. defaults to `initial` */
  revision?: unknown;
};

/**
 * one page of a server list. loads again when the query changes, and when the server rendered again after an
 * action. the query stays out of the url because searches hold names and emails
 */
const REQUEST_TIMEOUT_MS = 20_000;

export function useServerPage<D>(
  initial: D,
  query: object,
  load: (input: unknown) => Promise<ActionResult<D>>,
  { enabled = true, fetchOnMount = false, revision = initial }: Options = {}
) {
  const key = JSON.stringify(query);
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const shown = useRef({ key: fetchOnMount ? "" : key, revision, retryCount: 0 });
  const request = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    // this is already on screen
    if (shown.current.key === key && shown.current.revision === revision && shown.current.retryCount === retryCount) return;
    const failed = "The list could not be loaded. Check your connection and try again.";
    // typing waits a moment, so one search is one request
    const timer = window.setTimeout(() => {
      const mine = ++request.current;
      shown.current = { key, revision, retryCount };
      setLoading(true);
      setError(null);
      const timeout = new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error("timeout")), REQUEST_TIMEOUT_MS);
      });
      void Promise.race([load(JSON.parse(key)), timeout]).then(
        (result) => {
          // an older answer must not replace a newer one
          if (mine !== request.current) return;
          setLoading(false);
          setError(result.ok ? null : result.error);
          if (result.ok) setData(result.value);
        },
        () => {
          if (mine !== request.current) return;
          setLoading(false);
          setError(failed);
        }
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [key, revision, load, enabled, retryCount]);

  function retry(): void {
    setRetryCount((count) => count + 1);
  }

  return { data, loading: enabled && loading, error, retry };
}
