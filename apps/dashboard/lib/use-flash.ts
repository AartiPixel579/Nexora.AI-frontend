"use client";

/**
 * A short "done" message ("Riya was added", "Saved") that clears itself after a few seconds,
 * so nobody has to reload the page to get rid of it. Error messages do not use this: they stay
 * until the problem is fixed.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export const FLASH_MS = 5000;

export function useFlash<T>(ms: number = FLASH_MS): [T | null, (value: T | null) => void] {
  const [value, setValue] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const show = useCallback(
    (next: T | null) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      setValue(next);
      if (next !== null) timer.current = setTimeout(() => setValue(null), ms);
    },
    [ms],
  );

  return [value, show];
}
