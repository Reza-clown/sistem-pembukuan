import { useEffect, useState } from 'react';

function easeOutExpo(t) {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export function useCountUp(targetNumber, { duration = 1800, triggerKey } = {}) {
  const numericTarget = Number.isFinite(targetNumber) ? targetNumber : 0;
  const shouldSkip =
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

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = easeOutExpo(progress);
      setDisplayValue(Math.round(numericTarget * eased));

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setDisplayValue(numericTarget);
      }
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
