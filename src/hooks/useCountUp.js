import { useEffect, useState } from 'react';

function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export function useCountUp(
  targetNumber,
  { duration = 1100, triggerKey, enabled = true } = {},
) {
  const numericTarget = Number.isFinite(targetNumber) ? targetNumber : 0;
  const shouldSkip =
    !enabled ||
    !Number.isFinite(targetNumber) ||
    typeof window === 'undefined' ||
    prefersReducedMotion();

  const [displayValue, setDisplayValue] = useState(() =>
    shouldSkip ? numericTarget : 0,
  );

  useEffect(() => {
    if (shouldSkip) {
      return undefined;
    }

    let rafId = null;
    const startTime = performance.now();
    const safeDuration = Math.max(1, duration);

    const step = (now) => {
      const progress = Math.min(1, Math.max(0, (now - startTime) / safeDuration));
      if (progress >= 1) {
        setDisplayValue(numericTarget);
        rafId = null;
        return;
      }

      const eased = easeOutQuart(progress);
      setDisplayValue(Math.round(numericTarget * eased));
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [numericTarget, duration, triggerKey, shouldSkip]);

  return shouldSkip ? numericTarget : displayValue;
}
