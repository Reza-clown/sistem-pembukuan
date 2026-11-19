import { useCallback, useEffect, useRef, useState } from 'react';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Provides mouse drag-to-scroll, keyboard arrow panning, and holdable arrow controls
 * for horizontally overflowing data tables without breaking row clicks.
 */
export function useHorizontalScroll(depsKey = '') {
  const scrollRef = useRef(null);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });
  const suppressClickRef = useRef(false);
  const holdTimeoutRef = useRef(null);
  const holdIntervalRef = useRef(null);
  const didHoldScrollRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [scrollState, setScrollState] = useState({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
    progressPct: 0,
  });

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const hasOverflow = maxScroll > 2;
    const canScrollLeft = el.scrollLeft > 2;
    const canScrollRight = el.scrollLeft < maxScroll - 2;
    const progressPct =
      maxScroll > 0 ? Math.min(100, Math.max(0, Math.round((el.scrollLeft / maxScroll) * 100))) : 0;

    setScrollState((prev) => {
      if (
        prev.hasOverflow === hasOverflow &&
        prev.canScrollLeft === canScrollLeft &&
        prev.canScrollRight === canScrollRight &&
        prev.progressPct === progressPct
      ) {
        return prev;
      }
      return { hasOverflow, canScrollLeft, canScrollRight, progressPct };
    });
  }, []);

  const stopHoldScroll = useCallback(() => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;

    const rafId = window.requestAnimationFrame(updateScrollState);
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
      if (el.firstElementChild) {
        observer.observe(el.firstElementChild);
      }
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      if (observer) observer.disconnect();
    };
  }, [updateScrollState, depsKey]);

  useEffect(() => {
    const handleMouseMove = (event) => {
      if (!dragRef.current.active) return;
      const el = scrollRef.current;
      if (!el) return;
      const deltaX = event.clientX - dragRef.current.startX;
      if (!dragRef.current.didDrag && Math.abs(deltaX) >= 6) {
        dragRef.current.didDrag = true;
        setIsDragging(true);
      }
      if (dragRef.current.didDrag) {
        el.scrollLeft = dragRef.current.startScrollLeft - deltaX;
      }
    };

    const handleMouseUp = () => {
      stopHoldScroll();
      if (!dragRef.current.active) return;
      const moved = dragRef.current.didDrag;
      dragRef.current.active = false;
      dragRef.current.didDrag = false;
      setIsDragging(false);
      if (moved) {
        // Block the trailing click on release so dragging a row never opens its detail drawer.
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('pointerup', stopHoldScroll);
    window.addEventListener('pointercancel', stopHoldScroll);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('pointerup', stopHoldScroll);
      window.removeEventListener('pointercancel', stopHoldScroll);
      stopHoldScroll();
    };
  }, [stopHoldScroll]);

  const scrollByStep = useCallback((direction, stepPx = 240) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * stepPx,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, []);

  const startHoldScroll = useCallback(
    (direction) => {
      stopHoldScroll();
      didHoldScrollRef.current = false;
      holdTimeoutRef.current = window.setTimeout(() => {
        didHoldScrollRef.current = true;
        holdIntervalRef.current = window.setInterval(() => {
          const el = scrollRef.current;
          if (!el) return;
          el.scrollLeft += direction * 14;
          const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
          if ((direction < 0 && el.scrollLeft <= 0) || (direction > 0 && el.scrollLeft >= maxScroll)) {
            stopHoldScroll();
          }
        }, 16);
      }, 180);
    },
    [stopHoldScroll],
  );

  const handleArrowClick = useCallback(
    (direction) => {
      if (didHoldScrollRef.current) {
        didHoldScrollRef.current = false;
        return;
      }
      scrollByStep(direction, 240);
    },
    [scrollByStep],
  );

  const handleMouseDown = useCallback(
    (event) => {
      if (event.button !== 0 || !scrollState.hasOverflow) return;
      if (event.target.closest('input, select, textarea')) return;
      const el = scrollRef.current;
      if (!el) return;

      dragRef.current = {
        active: true,
        startX: event.clientX,
        startScrollLeft: el.scrollLeft,
        didDrag: false,
      };
    },
    [scrollState.hasOverflow],
  );

  const handleClickCapture = useCallback((event) => {
    if (suppressClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  const handleKeyDown = useCallback(
    (event) => {
      if (!scrollState.hasOverflow) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        scrollByStep(1, 180);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        scrollByStep(-1, 180);
      } else if (event.key === 'Home') {
        event.preventDefault();
        scrollRef.current?.scrollTo({
          left: 0,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      } else if (event.key === 'End') {
        event.preventDefault();
        const el = scrollRef.current;
        if (el) {
          el.scrollTo({
            left: el.scrollWidth,
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          });
        }
      }
    },
    [scrollState.hasOverflow, scrollByStep],
  );

  const handleWheel = useCallback(
    (event) => {
      if (!scrollState.hasOverflow) return;
      const el = scrollRef.current;
      if (!el) return;
      if (event.shiftKey && Math.abs(event.deltaY) > 0) {
        event.preventDefault();
        el.scrollLeft += event.deltaY;
      }
    },
    [scrollState.hasOverflow],
  );

  return {
    scrollRef,
    scrollState,
    isDragging,
    scrollByStep,
    handleArrowClick,
    startHoldScroll,
    stopHoldScroll,
    containerHandlers: {
      onMouseDown: handleMouseDown,
      onClickCapture: handleClickCapture,
      onKeyDown: handleKeyDown,
      onWheel: handleWheel,
    },
  };
}
