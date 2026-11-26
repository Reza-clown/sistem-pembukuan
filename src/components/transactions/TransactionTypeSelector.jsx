import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';

export default function TransactionTypeSelector({ value, onChange, copy }) {
  const options = [
    {
      id: 'income',
      label: copy.incomeOptionTitle,
      activePillClass: 'bg-[var(--tx-primary)]',
    },
    {
      id: 'expense',
      label: copy.expenseOptionTitle,
      activePillClass: 'bg-[var(--app-danger-solid)]',
    },
  ];

  const containerRef = useRef(null);
  const buttonRefs = useRef({});
  const hasMeasuredRef = useRef(false);
  const [pillMetrics, setPillMetrics] = useState({
    left: 0,
    width: 0,
    ready: false,
    animate: false,
  });

  const measureActivePill = useCallback(() => {
    const activeBtn = buttonRefs.current[value];
    if (!activeBtn) return;

    const nextLeft = activeBtn.offsetLeft;
    const nextWidth = activeBtn.offsetWidth;
    if (nextWidth <= 0) return;

    const shouldAnimate = hasMeasuredRef.current;
    hasMeasuredRef.current = true;

    setPillMetrics((prev) =>
      prev.left === nextLeft &&
      prev.width === nextWidth &&
      prev.ready &&
      prev.animate === shouldAnimate
        ? prev
        : {
            left: nextLeft,
            width: nextWidth,
            ready: true,
            animate: shouldAnimate,
          },
    );
  }, [value]);

  useLayoutEffect(() => {
    measureActivePill();

    const containerEl = containerRef.current;
    if (!containerEl || typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    const observer = new ResizeObserver(measureActivePill);
    observer.observe(containerEl);
    return () => observer.disconnect();
  }, [measureActivePill, copy.incomeOptionTitle, copy.expenseOptionTitle]);

  const activeOption =
    options.find((opt) => opt.id === value) || options[0];

  return (
    <div
      ref={containerRef}
      id="cash-flow-type-label"
      role="radiogroup"
      aria-label={copy.cashFlowTypeLabel}
      className="relative inline-flex items-center rounded-full border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-1"
    >
      {pillMetrics.ready && (
        <span
          aria-hidden="true"
          style={{
            width: `${pillMetrics.width}px`,
            transform: `translate3d(${pillMetrics.left}px, 0, 0)`,
            transition: pillMetrics.animate
              ? 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1), width 280ms cubic-bezier(0.32, 0.72, 0, 1), background-color 220ms ease'
              : 'none',
          }}
          className={`pointer-events-none absolute bottom-1 left-0 top-1 z-0 rounded-full shadow-2xs ${activeOption.activePillClass}`}
        />
      )}

      {options.map((option) => {
        const isSelected = value === option.id;
        return (
          <button
            key={option.id}
            ref={(el) => {
              buttonRefs.current[option.id] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(option.id)}
            className={`relative z-10 min-h-[34px] rounded-full px-4 py-1.5 text-xs font-bold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] ${
              isSelected
                ? 'text-white'
                : 'text-[var(--tx-text-secondary)] hover:text-[var(--tx-text-primary)]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
