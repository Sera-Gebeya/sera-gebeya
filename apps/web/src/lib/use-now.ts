import { useEffect, useState } from 'react';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The current time, refreshed every `everyMs`. People who ask for reduced motion get one
 * update a minute instead, so a clock's second hand doesn't sweep.
 */
export function useNow(everyMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = prefersReducedMotion() ? Math.max(everyMs, 60_000) : everyMs;
    const id = window.setInterval(() => setNow(new Date()), interval);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}

export { prefersReducedMotion };
