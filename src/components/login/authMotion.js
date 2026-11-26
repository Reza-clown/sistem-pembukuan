export const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export function triggerFieldShake(wrapRef) {
  const el = wrapRef?.current;
  if (!el || prefersReducedMotion()) return;
  el.classList.remove('is-error');
  window.requestAnimationFrame(() => {
    el.classList.add('is-error');
  });
}
