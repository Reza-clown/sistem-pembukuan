import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown } from 'lucide-react';
import { CHART_RANGE_OPTIONS } from '../../constants/dashboardData';
import {
  formatCompactRupiah,
  formatRupiah,
} from '../../services/dashboardService';

let hasAnimatedChartInitialLoad = false;

function buildSmoothPath(coords) {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

  const clampY = (y) => Math.max(6, Math.min(194, y));
  let path = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;

  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[i - 1] || coords[i];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2] || p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return path;
}

export default function SalesChart({
  lang,
  copy,
  chartRange,
  onChangeChartRange,
  chartSeries,
}) {
  const { points = [], yMax = 10000000, yTicks = [] } = chartSeries || {};

  const [showSales, setShowSales] = useState(true);
  const [showProfit, setShowProfit] = useState(true);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [animateMount] = useState(() => !hasAnimatedChartInitialLoad);

  const rangeRef = useRef(null);
  const plotAreaRef = useRef(null);

  useEffect(() => {
    hasAnimatedChartInitialLoad = true;
  }, []);

  useEffect(() => {
    if (!rangeOpen) return undefined;
    const handleOutside = (event) => {
      if (rangeRef.current && !rangeRef.current.contains(event.target)) {
        setRangeOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setRangeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [rangeOpen]);

  const selectedRangeObj =
    CHART_RANGE_OPTIONS.find((item) => item.id === chartRange) ||
    CHART_RANGE_OPTIONS[0];
  const selectedRangeLabel =
    lang === 'ID' ? selectedRangeObj.labelId : selectedRangeObj.labelEn;

  const totals = useMemo(
    () =>
      points.reduce(
        (acc, pt) => ({
          sales: acc.sales + (Number(pt.sales) || 0),
          profit: acc.profit + (Number(pt.profit) || 0),
        }),
        { sales: 0, profit: 0 },
      ),
    [points],
  );

  const geometry = useMemo(() => {
    if (points.length === 0) {
      return {
        salesPath: '',
        salesArea: '',
        profitPath: '',
        profitArea: '',
        items: [],
      };
    }
    const denominator = Math.max(1, points.length - 1);

    const salesCoords = points.map((pt, index) => ({
      x: (index / denominator) * 600,
      y: 200 - (pt.sales / yMax) * 200,
    }));
    const profitCoords = points.map((pt, index) => ({
      x: (index / denominator) * 600,
      y: 200 - (pt.profit / yMax) * 200,
    }));

    const salesPath = buildSmoothPath(salesCoords);
    const salesArea = `${salesPath} L 600 200 L 0 200 Z`;
    const profitPath = buildSmoothPath(profitCoords);
    const profitArea = `${profitPath} L 600 200 L 0 200 Z`;

    const items = points.map((pt, index) => ({
      ...pt,
      xPercent: (index / denominator) * 100,
      salesTopPercent: (1 - pt.sales / yMax) * 100,
      profitTopPercent: (1 - pt.profit / yMax) * 100,
    }));

    return { salesPath, salesArea, profitPath, profitArea, items };
  }, [points, yMax]);

  const safeIndex =
    hoveredIndex !== null && hoveredIndex < geometry.items.length
      ? hoveredIndex
      : null;
  const activePoint = safeIndex !== null ? geometry.items[safeIndex] : null;
  const yTicksDescending = useMemo(() => [...yTicks].reverse(), [yTicks]);

  const handlePointerMove = (event) => {
    const el = plotAreaRef.current;
    if (!el || geometry.items.length === 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const nearest = Math.round(ratio * (geometry.items.length - 1));
    if (nearest !== hoveredIndex) {
      setHoveredIndex(nearest);
    }
  };

  // Position tooltip smartly near the active marker without vertical crosshairs or header collision
  const highestActivePercent = activePoint
    ? Math.min(
        showProfit ? activePoint.profitTopPercent : 100,
        showSales ? activePoint.salesTopPercent : 100,
      )
    : 40;
  const lowestActivePercent = activePoint
    ? Math.max(
        showProfit ? activePoint.profitTopPercent : 0,
        showSales ? activePoint.salesTopPercent : 0,
      )
    : 60;

  const placeBelowPoint = highestActivePercent < 34;
  const tooltipTopPercent = placeBelowPoint
    ? Math.min(68, lowestActivePercent + 8)
    : Math.max(4, highestActivePercent - 8);

  const tooltipHorizontalClass =
    activePoint && activePoint.xPercent <= 18
      ? 'translate-x-0'
      : activePoint && activePoint.xPercent >= 82
        ? '-translate-x-full'
        : '-translate-x-1/2';

  return (
    <section
      aria-labelledby="sales-chart-heading"
      className="surface-card flex h-full flex-col rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="sales-chart-heading"
            className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg"
          >
            {copy.salesChartTitle}
          </h2>
          {copy.salesChartSub && (
            <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
              {copy.salesChartSub}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Clean interactive series legend */}
          <button
            type="button"
            onClick={() => setShowSales((prev) => !prev)}
            aria-pressed={showSales}
            className={`btn-press inline-flex min-h-[36px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              showSales
                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-text-primary)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)] opacity-75'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--chart-sales)]"
            />
            <span>{copy.legendTotalSales}</span>
            <span className="font-bold text-[var(--app-primary-accent)] tabular-nums">
              {formatCompactRupiah(totals.sales)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowProfit((prev) => !prev)}
            aria-pressed={showProfit}
            className={`btn-press inline-flex min-h-[36px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              showProfit
                ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-text-primary)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)] opacity-75'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--chart-profit)]"
            />
            <span>{copy.legendNetProfit}</span>
            <span className="font-bold text-[var(--app-success-text)] tabular-nums">
              {formatCompactRupiah(totals.profit)}
            </span>
          </button>

          <div ref={rangeRef} className="relative">
            <button
              type="button"
              onClick={() => setRangeOpen((prev) => !prev)}
              aria-expanded={rangeOpen}
              aria-haspopup="listbox"
              className="btn-press flex h-9 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Calendar
                className="h-3.5 w-3.5 text-[var(--app-text-muted)]"
                aria-hidden="true"
              />
              <span>{selectedRangeLabel}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[var(--app-text-muted)] transition-transform duration-150 ${
                  rangeOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {rangeOpen && (
              <ul
                role="listbox"
                aria-label={lang === 'ID' ? 'Rentang grafik' : 'Chart range'}
                style={{ boxShadow: 'var(--app-shadow-popover)' }}
                className="anim-pop-in absolute right-0 top-[calc(100%+6px)] z-30 min-w-[168px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1"
              >
                {CHART_RANGE_OPTIONS.map((option) => {
                  const label = lang === 'ID' ? option.labelId : option.labelEn;
                  const isSelected = option.id === chartRange;
                  return (
                    <li key={option.id} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeChartRange(option.id);
                          setHoveredIndex(null);
                          setRangeOpen(false);
                        }}
                        className={`flex w-full min-h-[36px] items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                            : 'text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
                        }`}
                      >
                        <span>{label}</span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {!showSales && !showProfit ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--app-border)] py-14 text-center">
          <p className="text-xs font-medium text-[var(--app-text-secondary)]">
            {lang === 'ID'
              ? 'Pilih minimal satu data di atas untuk menampilkan grafik.'
              : 'Enable at least one series above to display the chart.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setShowSales(true);
              setShowProfit(true);
            }}
            className="btn-press mt-3 rounded-lg bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
          >
            {lang === 'ID' ? 'Tampilkan Grafik' : 'Show Chart'}
          </button>
        </div>
      ) : (
        <div
          className={`flex flex-1 flex-col justify-between ${
            animateMount ? 'anim-chart-enter' : ''
          }`}
        >
          <div className="flex items-stretch gap-3">
            {/* Y-Axis Labels */}
            <div className="flex h-[228px] shrink-0 flex-col justify-between py-0.5 text-right text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
              {yTicksDescending.map((tick) => (
                <span key={tick}>{formatCompactRupiah(tick)}</span>
              ))}
            </div>

            {/* Plot Canvas: NO vertical reference line, NO crosshair */}
            <div
              className="relative h-[228px] min-w-0 flex-1 px-2 sm:px-4"
              onPointerLeave={() => setHoveredIndex(null)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setHoveredIndex(null);
                }
              }}
            >
              {/* Subtle horizontal-only gridlines */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 inset-y-0 flex flex-col justify-between sm:inset-x-4"
              >
                {yTicksDescending.map((tick) => (
                  <div
                    key={tick}
                    className="w-full border-b border-[var(--chart-grid)]"
                  />
                ))}
              </div>

              <div
                ref={plotAreaRef}
                onPointerMove={handlePointerMove}
                className="relative h-full w-full select-none"
              >
                <svg
                  viewBox="0 0 600 200"
                  preserveAspectRatio="none"
                  className="h-full w-full overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="salesAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--chart-sales)"
                        stopOpacity="0.12"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--chart-sales)"
                        stopOpacity="0"
                      />
                    </linearGradient>
                    <linearGradient id="profitAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--chart-profit)"
                        stopOpacity="0.11"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--chart-profit)"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {showSales && (
                    <>
                      <path d={geometry.salesArea} fill="url(#salesAreaFill)" />
                      <path
                        d={geometry.salesPath}
                        fill="none"
                        stroke="var(--chart-sales)"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    </>
                  )}

                  {showProfit && (
                    <>
                      <path d={geometry.profitArea} fill="url(#profitAreaFill)" />
                      <path
                        d={geometry.profitPath}
                        fill="none"
                        stroke="var(--chart-profit)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    </>
                  )}
                </svg>

                {/* Subtle Resting Dots for 7d/30d */}
                {geometry.items.length <= 8 &&
                  geometry.items.map((pt, index) => {
                    const isFocused = index === safeIndex;
                    if (isFocused) return null;
                    return (
                      <React.Fragment key={`rest-dot-${pt.label}`}>
                        {showSales && (
                          <span
                            aria-hidden="true"
                            style={{
                              left: `${pt.xPercent}%`,
                              top: `${pt.salesTopPercent}%`,
                            }}
                            className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--app-card-bg)] bg-[var(--chart-sales)] opacity-80"
                          />
                        )}
                        {showProfit && (
                          <span
                            aria-hidden="true"
                            style={{
                              left: `${pt.xPercent}%`,
                              top: `${pt.profitTopPercent}%`,
                            }}
                            className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--app-card-bg)] bg-[var(--chart-profit)] opacity-80"
                          />
                        )}
                      </React.Fragment>
                    );
                  })}

                {/* Active Point Markers ONLY (Zero vertical line / crosshair) */}
                {activePoint && (
                  <>
                    {showSales && (
                      <span
                        aria-hidden="true"
                        style={{
                          left: `${activePoint.xPercent}%`,
                          top: `${activePoint.salesTopPercent}%`,
                        }}
                        className="pointer-events-none absolute z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--app-card-bg)] bg-[var(--chart-sales)] ring-4 ring-[var(--chart-sales)]/25 transition-[left,top,transform] duration-150 ease-out"
                      />
                    )}
                    {showProfit && (
                      <span
                        aria-hidden="true"
                        style={{
                          left: `${activePoint.xPercent}%`,
                          top: `${activePoint.profitTopPercent}%`,
                        }}
                        className="pointer-events-none absolute z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--app-card-bg)] bg-[var(--chart-profit)] ring-4 ring-[var(--chart-profit)]/25 transition-[left,top,transform] duration-150 ease-out"
                      />
                    )}
                  </>
                )}

                {/* Solid, High-Contrast Floating Tooltip Near Active Point */}
                {activePoint && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      left: `${activePoint.xPercent}%`,
                      top: `${tooltipTopPercent}%`,
                      boxShadow: 'var(--app-shadow-popover)',
                    }}
                    className={`anim-pop-in pointer-events-none absolute z-20 whitespace-nowrap rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] px-3.5 py-2.5 transition-[left,top] duration-150 ease-out ${
                      placeBelowPoint ? 'translate-y-2' : '-translate-y-full'
                    } ${tooltipHorizontalClass}`}
                  >
                    <p className="mb-1.5 text-[11px] font-bold text-[var(--app-text-secondary)]">
                      {activePoint.label}
                    </p>
                    <div className="space-y-1 text-xs tabular-nums">
                      {showSales && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5 font-medium text-[var(--app-text-secondary)]">
                            <span className="h-2 w-2 rounded-full bg-[var(--chart-sales)]" />
                            {lang === 'ID' ? 'Penjualan' : 'Sales'}
                          </span>
                          <span className="font-extrabold text-[var(--app-text-primary)]">
                            {formatRupiah(activePoint.sales)}
                          </span>
                        </div>
                      )}
                      {showProfit && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5 font-medium text-[var(--app-text-secondary)]">
                            <span className="h-2 w-2 rounded-full bg-[var(--chart-profit)]" />
                            {lang === 'ID' ? 'Laba Bersih' : 'Net Profit'}
                          </span>
                          <span className="font-extrabold text-[var(--app-success-text)]">
                            {formatRupiah(activePoint.profit)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* X-Axis Interactive Date Labels (Keyboard Accessible) */}
          <div className="mt-3.5 flex items-center pl-12 pr-2 sm:pl-14 sm:pr-4">
            <div className="relative flex w-full items-center justify-between">
              {geometry.items.map((pt, index) => {
                const isSelected = index === safeIndex;
                const mobileHide =
                  geometry.items.length > 8 && index % 2 === 1
                    ? 'hidden sm:inline-flex'
                    : 'inline-flex';
                return (
                  <button
                    key={pt.label}
                    type="button"
                    onMouseEnter={() => setHoveredIndex(index)}
                    onFocus={() => setHoveredIndex(index)}
                    onClick={() => setHoveredIndex(index)}
                    aria-label={`${pt.label}: ${copy.legendTotalSales} ${formatRupiah(pt.sales)}, ${copy.legendNetProfit} ${formatRupiah(pt.profit)}`}
                    className={`${mobileHide} min-h-[28px] items-center justify-center rounded-lg px-2 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                      isSelected
                        ? 'bg-[var(--app-primary-light)] font-bold text-[var(--app-primary-accent)]'
                        : 'font-medium text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                    }`}
                  >
                    {pt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
