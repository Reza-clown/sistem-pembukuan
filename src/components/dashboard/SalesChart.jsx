import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Calendar, Check, ChevronDown, Info } from 'lucide-react';
import { CHART_RANGE_OPTIONS } from '../../constants/dashboardData';
import {
  formatCompactRupiah,
  formatRupiah,
} from '../../services/dashboardService';

/**
 * Auto-scale Y-axis in Rupiah while keeping standard [0, 3Jt, 5Jt, 7Jt, 10Jt]
 * whenever peak is in (0.9Jt, 9.5Jt] or empty, and stepping cleanly above/below.
 */
function computeAutoYAxis(points = []) {
  const peak = points.reduce(
    (max, pt) => Math.max(max, Number(pt.sales) || 0, Number(pt.profit) || 0),
    0,
  );

  if (peak > 0 && peak <= 900000) {
    const step = peak <= 200000 ? 50000 : peak <= 500000 ? 150000 : 250000;
    const maxVal = Math.max(step * 4, Math.ceil((peak * 1.15) / step) * step);
    return {
      yMax: maxVal,
      yTicks: [
        0,
        Math.round(maxVal * 0.25),
        Math.round(maxVal * 0.5),
        Math.round(maxVal * 0.75),
        maxVal,
      ],
    };
  }

  const peakMillions = Math.max(1, peak / 1e6);
  if (peakMillions <= 9.5) {
    return {
      yMax: 10000000,
      yTicks: [0, 3000000, 5000000, 7000000, 10000000],
    };
  }

  const stepMillions = peakMillions > 18 ? 5 : 4;
  const maxMillions = Math.ceil((peakMillions * 1.15) / stepMillions) * stepMillions;
  const yTicks = [];
  for (let m = 0; m <= maxMillions; m += stepMillions) {
    yTicks.push(m * 1000000);
  }
  if (yTicks[yTicks.length - 1] !== maxMillions * 1000000) {
    yTicks.push(maxMillions * 1000000);
  }
  return {
    yMax: maxMillions * 1000000,
    yTicks,
  };
}

function getCoordX(index, count, width) {
  if (count <= 1) return width * 0.5;
  return (index / (count - 1)) * width;
}

function getCoordY(val, maxY, height) {
  if (maxY <= 0) return height;
  const clamped = Math.max(0, Number(val) || 0);
  return height - (clamped / maxY) * height;
}

function buildSmoothPath(coords, svgHeight) {
  if (coords.length === 0) return '';
  if (coords.length === 1) {
    return `M 0 ${coords[0].y.toFixed(2)} L ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  }

  const clampY = (y) => Math.max(4, Math.min(svgHeight, y));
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

function ChartSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat grafik penjualan"
      className="flex h-[284px] min-h-[280px] w-full flex-col justify-between pt-2"
    >
      <div className="flex h-[228px] items-stretch gap-3">
        <div className="flex w-10 shrink-0 flex-col justify-between py-1">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="ml-auto h-2.5 w-8 animate-pulse rounded bg-[var(--app-surface-secondary)]"
            />
          ))}
        </div>
        <div className="relative flex-1 overflow-hidden rounded-xl border border-[var(--app-border-soft)] bg-[var(--app-surface-secondary)]/35">
          <div className="absolute inset-x-4 inset-y-4 flex flex-col justify-between">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="w-full border-b border-[var(--chart-grid)]" />
            ))}
          </div>
          <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-[var(--app-card-bg)]/40 to-transparent" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between pl-13 pr-2">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className="h-3 w-10 animate-pulse rounded bg-[var(--app-surface-secondary)]"
          />
        ))}
      </div>
    </div>
  );
}

function SalesChart({
  lang,
  copy,
  period = 'year',
  chartRange,
  onChangeChartRange,
  chartSeries,
  isLoading = false,
}) {
  const rawUid = useId();
  const clipId = `sales-chart-clip-${rawUid.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const rawPoints = chartSeries?.points;
  const rawTotalIncome = chartSeries?.totalIncome;
  const rawTotalProfit = chartSeries?.totalProfit;

  const points = useMemo(
    () => (Array.isArray(rawPoints) ? rawPoints : []),
    [rawPoints],
  );
  const animKey = `${period}-${chartRange}-${points.length}`;
  const isLongChartRange =
    chartRange === 'all_months' ||
    (chartRange !== 'daily_month' && points.length >= 18);
  const chartAnimDurationMs = isLongChartRange ? 2200 : 1800;

  const [showSales, setShowSales] = useState(true);
  const [showProfit, setShowProfit] = useState(true);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [svgSize, setSvgSize] = useState({ width: 720, height: 228 });

  const rangeRef = useRef(null);
  const plotAreaRef = useRef(null);

  const hasVisibleSeries = showSales || showProfit;

  const targetAxis = useMemo(() => computeAutoYAxis(points), [points]);
  const yTicksDescending = useMemo(
    () => [...targetAxis.yTicks].reverse(),
    [targetAxis.yTicks],
  );

  const totals = useMemo(() => {
    const sumSales = points.reduce((acc, pt) => acc + (Number(pt.sales) || 0), 0);
    const sumProfit = points.reduce((acc, pt) => acc + (Number(pt.profit) || 0), 0);
    return {
      sales: rawTotalIncome != null ? Number(rawTotalIncome) : sumSales,
      profit: rawTotalProfit != null ? Number(rawTotalProfit) : sumProfit,
    };
  }, [points, rawTotalIncome, rawTotalProfit]);

  const isAllZero = useMemo(
    () =>
      points.length === 0 ||
      points.every(
        (pt) =>
          (Number(pt.sales) || 0) === 0 &&
          (Number(pt.profit) || 0) === 0 &&
          (Number(pt.expense) || 0) === 0,
      ),
    [points],
  );

  // Keep SVG viewBox synced with rendered plot pixels; guard against transient 0x0 during layout transitions
  useLayoutEffect(() => {
    if (isLoading || !hasVisibleSeries) return undefined;
    const el = plotAreaRef.current;
    if (!el) return undefined;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.round(rect.width);
      const nextH = Math.round(rect.height);
      if (nextW >= 40 && nextH >= 40) {
        setSvgSize((prev) =>
          prev.width === nextW && prev.height === nextH
            ? prev
            : { width: nextW, height: nextH },
        );
      }
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [hasVisibleSeries, isLoading, points.length]);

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
    CHART_RANGE_OPTIONS[1] ||
    CHART_RANGE_OPTIONS[0];
  const selectedRangeLabel =
    lang === 'ID' ? selectedRangeObj.labelId : selectedRangeObj.labelEn;

  const chartGeometry = useMemo(() => {
    const w = svgSize.width;
    const h = svgSize.height;
    const count = points.length;

    if (count === 0 || w <= 0 || h <= 0 || targetAxis.yMax <= 0) {
      return {
        salesPath: '',
        salesArea: '',
        profitPath: '',
        profitArea: '',
        items: [],
      };
    }

    const salesCoords = points.map((pt, index) => ({
      x: getCoordX(index, count, w),
      y: getCoordY(Number(pt.sales) || 0, targetAxis.yMax, h),
    }));

    const profitCoords = points.map((pt, index) => ({
      x: getCoordX(index, count, w),
      y: getCoordY(Number(pt.profit) || 0, targetAxis.yMax, h),
    }));

    const salesPath = buildSmoothPath(salesCoords, h);
    const firstSalesX = count === 1 ? 0 : salesCoords[0].x;
    const lastSalesX = salesCoords[salesCoords.length - 1].x;
    const salesArea = `${salesPath} L ${lastSalesX.toFixed(2)} ${h} L ${firstSalesX.toFixed(2)} ${h} Z`;

    const profitPath = buildSmoothPath(profitCoords, h);
    const firstProfitX = count === 1 ? 0 : profitCoords[0].x;
    const lastProfitX = profitCoords[profitCoords.length - 1].x;
    const profitArea = `${profitPath} L ${lastProfitX.toFixed(2)} ${h} L ${firstProfitX.toFixed(2)} ${h} Z`;

    const denominator = Math.max(1, count - 1);
    const items = points.map((pt, index) => {
      const sVal = Number(pt.sales) || 0;
      const pVal = Number(pt.profit) || 0;
      return {
        label: pt.label,
        periodKey: pt.periodKey || pt.label,
        sales: sVal,
        profit: pVal,
        svgX: salesCoords[index].x,
        svgSalesY: salesCoords[index].y,
        svgProfitY: profitCoords[index].y,
        xPercent: count === 1 ? 50 : (index / denominator) * 100,
        salesTopPercent: (salesCoords[index].y / h) * 100,
        profitTopPercent: (profitCoords[index].y / h) * 100,
      };
    });

    return { salesPath, salesArea, profitPath, profitArea, items };
  }, [points, targetAxis.yMax, svgSize.width, svgSize.height]);

  const safeIndex =
    hoveredIndex !== null && hoveredIndex < chartGeometry.items.length
      ? hoveredIndex
      : null;
  const activePoint = safeIndex !== null ? chartGeometry.items[safeIndex] : null;

  const handlePointerMove = (event) => {
    const el = plotAreaRef.current;
    if (!el || chartGeometry.items.length === 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const clientX = event.touches ? event.touches[0].clientX : event.clientX;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const nearest = Math.round(ratio * (chartGeometry.items.length - 1));
    if (nearest !== hoveredIndex) {
      setHoveredIndex(nearest);
    }
  };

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

  const showStaticDots = points.length <= 14;
  const isDenseAxis = chartGeometry.items.length > 14;
  const denseStepDesktop = Math.max(1, Math.ceil(chartGeometry.items.length / 9));
  const denseStepMobile = Math.max(1, Math.ceil(chartGeometry.items.length / 5));

  return (
    <section
      aria-labelledby="sales-chart-heading"
      className={`surface-card relative flex h-full min-h-[360px] flex-col rounded-2xl p-5 sm:p-6 ${
        rangeOpen ? 'z-20' : 'z-10'
      }`}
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
          {/* Interactive series legend */}
          <button
            type="button"
            onClick={() => setShowSales((prev) => !prev)}
            aria-pressed={showSales}
            className={`bo-legend-pill btn-press inline-flex min-h-[36px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              showSales
                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-text-primary)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)] opacity-40'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--chart-sales)]"
            />
            <span>{copy.legendTotalSales}</span>
            <span className="font-bold text-[var(--app-primary-accent)] tabular-nums">
              {isLoading ? '—' : formatCompactRupiah(totals.sales)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowProfit((prev) => !prev)}
            aria-pressed={showProfit}
            className={`bo-legend-pill btn-press inline-flex min-h-[36px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              showProfit
                ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-text-primary)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)] opacity-40'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--chart-profit)]"
            />
            <span>{copy.legendNetProfit}</span>
            <span
              className={`font-bold tabular-nums ${
                totals.profit < 0
                  ? 'text-[var(--app-danger-text)]'
                  : 'text-[var(--app-success-text)]'
              }`}
            >
              {isLoading ? '—' : formatCompactRupiah(totals.profit)}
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
                className="anim-pop-in absolute right-0 top-[calc(100%+6px)] z-30 min-w-[205px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1"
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
                        className={`flex w-full min-h-[36px] items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                            : 'text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
                        }`}
                      >
                        <span>{label}</span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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

      {isLoading ? (
        <ChartSkeleton />
      ) : !hasVisibleSeries ? (
        <div className="flex min-h-[280px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--app-border)] py-14 text-center">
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
        <div className="anim-chart-enter flex min-h-[280px] flex-1 flex-col justify-between">
          <div className="flex items-stretch gap-3">
            {/* Auto-Scaled Y-Axis Labels */}
            <div className="flex h-[228px] shrink-0 flex-col justify-between py-0.5 text-right text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
              {yTicksDescending.map((tick) => (
                <span key={tick}>{formatCompactRupiah(tick)}</span>
              ))}
            </div>

            {/* Plot Canvas with explicit width/height */}
            <div
              className="relative h-[228px] w-full min-w-0 flex-1 px-2 sm:px-4"
              onPointerLeave={() => setHoveredIndex(null)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setHoveredIndex(null);
                }
              }}
            >
              {/* Horizontal gridlines */}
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
                onTouchMove={handlePointerMove}
                style={{ width: '100%', height: '228px' }}
                className="relative cursor-crosshair select-none"
              >
                <svg
                  width="100%"
                  height="100%"
                  viewBox={`0 0 ${svgSize.width} ${svgSize.height}`}
                  style={{ '--chart-anim-duration': `${chartAnimDurationMs}ms` }}
                  className="block h-full w-full overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="salesAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--chart-sales)"
                        stopOpacity="0.16"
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
                        stopOpacity="0.18"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--chart-profit)"
                        stopOpacity="0"
                      />
                    </linearGradient>

                    <clipPath id={clipId}>
                      <rect
                        key={`clip-${animKey}`}
                        x="-8"
                        y="-8"
                        width={svgSize.width + 16}
                        height={svgSize.height + 16}
                        className="chart-clip-reveal"
                      />
                    </clipPath>
                  </defs>

                  {/* Profit Series (100% left-to-right CSS/GPU line draw + synchronized clipPath reveal for area & dots) */}
                  <g
                    style={{
                      opacity: showProfit ? 1 : 0,
                      transition: 'opacity 140ms ease',
                    }}
                  >
                    <g clipPath={`url(#${clipId})`}>
                      {chartGeometry.profitArea && (
                        <path
                          d={chartGeometry.profitArea}
                          fill="url(#profitAreaFill)"
                        />
                      )}

                      {showStaticDots &&
                        chartGeometry.items.map((pt, index) => {
                          const isFocused = index === safeIndex;
                          return (
                            <circle
                              key={`pdot-${pt.periodKey}`}
                              cx={pt.svgX}
                              cy={pt.svgProfitY}
                              r="4"
                              fill="var(--chart-profit)"
                              stroke="var(--app-card-bg)"
                              strokeWidth="2"
                              style={{
                                opacity: isFocused ? 0 : 0.95,
                                transition: 'opacity 120ms ease',
                              }}
                              className="pointer-events-none"
                            />
                          );
                        })}
                    </g>

                    {chartGeometry.profitPath && (
                      <path
                        key={`pline-${animKey}`}
                        pathLength="1"
                        d={chartGeometry.profitPath}
                        fill="none"
                        stroke="var(--chart-profit)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="chart-line-draw"
                      />
                    )}
                  </g>

                  {/* Sales Series (100% left-to-right CSS/GPU line draw + synchronized clipPath reveal for area & dots) */}
                  <g
                    style={{
                      opacity: showSales ? 1 : 0,
                      transition: 'opacity 140ms ease',
                    }}
                  >
                    <g clipPath={`url(#${clipId})`}>
                      {chartGeometry.salesArea && (
                        <path
                          d={chartGeometry.salesArea}
                          fill="url(#salesAreaFill)"
                        />
                      )}

                      {showStaticDots &&
                        chartGeometry.items.map((pt, index) => {
                          const isFocused = index === safeIndex;
                          return (
                            <circle
                              key={`sdot-${pt.periodKey}`}
                              cx={pt.svgX}
                              cy={pt.svgSalesY}
                              r="4"
                              fill="var(--chart-sales)"
                              stroke="var(--app-card-bg)"
                              strokeWidth="2"
                              style={{
                                opacity: isFocused ? 0 : 0.95,
                                transition: 'opacity 120ms ease',
                              }}
                              className="pointer-events-none"
                            />
                          );
                        })}
                    </g>

                    {chartGeometry.salesPath && (
                      <path
                        key={`sline-${animKey}`}
                        pathLength="1"
                        d={chartGeometry.salesPath}
                        fill="none"
                        stroke="var(--chart-sales)"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="chart-line-draw"
                      />
                    )}
                  </g>

                  {/* Vertical Crosshair & Active Point Rings */}
                  {activePoint && (
                    <g className="pointer-events-none">
                      <line
                        x1={activePoint.svgX}
                        x2={activePoint.svgX}
                        y1={0}
                        y2={svgSize.height}
                        stroke="var(--app-text-muted)"
                        strokeWidth="1.2"
                        strokeDasharray="4 4"
                        opacity="0.55"
                      />

                      {showProfit && (
                        <>
                          <circle
                            cx={activePoint.svgX}
                            cy={activePoint.svgProfitY}
                            r="10"
                            fill="none"
                            stroke="var(--chart-profit)"
                            strokeWidth="2"
                            opacity="0.28"
                          />
                          <circle
                            cx={activePoint.svgX}
                            cy={activePoint.svgProfitY}
                            r="6"
                            fill="var(--chart-profit)"
                            stroke="var(--app-card-bg)"
                            strokeWidth="2.5"
                          />
                        </>
                      )}

                      {showSales && (
                        <>
                          <circle
                            cx={activePoint.svgX}
                            cy={activePoint.svgSalesY}
                            r="10"
                            fill="none"
                            stroke="var(--chart-sales)"
                            strokeWidth="2"
                            opacity="0.28"
                          />
                          <circle
                            cx={activePoint.svgX}
                            cy={activePoint.svgSalesY}
                            r="6"
                            fill="var(--chart-sales)"
                            stroke="var(--app-card-bg)"
                            strokeWidth="2.5"
                          />
                        </>
                      )}
                    </g>
                  )}
                </svg>

                {/* Clear Empty Range Notice when range has zero transactions */}
                {isAllZero && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
                    <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)]/95 px-3.5 py-2 text-xs font-semibold text-[var(--app-text-secondary)] shadow-xs">
                      <Info
                        className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
                        aria-hidden="true"
                      />
                      <span>
                        {lang === 'ID'
                          ? `Belum ada transaksi pada rentang ${selectedRangeLabel.toLowerCase()}`
                          : `No transactions recorded for ${selectedRangeLabel.toLowerCase()}`}
                      </span>
                    </div>
                  </div>
                )}

                {/* Floating Auto-Flip Tooltip */}
                {activePoint && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      left: `${activePoint.xPercent}%`,
                      top: `${tooltipTopPercent}%`,
                      boxShadow: 'var(--app-shadow-popover)',
                    }}
                    className={`pointer-events-none absolute z-20 whitespace-nowrap rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] px-3.5 py-2.5 transition-[left,top] duration-100 ${
                      placeBelowPoint ? 'mt-2' : '-mt-2'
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
                            {lang === 'ID' ? 'Total Pendapatan' : 'Total Revenue'}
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
                            Profit
                          </span>
                          <span
                            className={`font-extrabold ${
                              activePoint.profit < 0
                                ? 'text-[var(--app-danger-text)]'
                                : 'text-[var(--app-success-text)]'
                            }`}
                          >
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

          {/* X-Axis Interactive Date Labels */}
          <div className="mt-3.5 flex items-center pl-12 pr-2 sm:pl-14 sm:pr-4">
            {isDenseAxis ? (
              <div className="relative h-7 w-full">
                {chartGeometry.items.map((pt, index) => {
                  const lastIdx = chartGeometry.items.length - 1;
                  const isEdge = index === 0 || index === lastIdx;
                  const showDesktop =
                    isEdge ||
                    (index % denseStepDesktop === 0 &&
                      lastIdx - index >= Math.ceil(denseStepDesktop / 2));
                  const showMobile =
                    isEdge ||
                    (index % denseStepMobile === 0 &&
                      lastIdx - index >= Math.ceil(denseStepMobile / 2));
                  if (!showDesktop && !showMobile) return null;

                  const visibilityClass =
                    showDesktop && showMobile
                      ? 'inline-flex'
                      : showDesktop
                        ? 'hidden sm:inline-flex'
                        : 'inline-flex sm:hidden';
                  const alignClass =
                    index === 0
                      ? 'translate-x-0'
                      : index === lastIdx
                        ? '-translate-x-full'
                        : '-translate-x-1/2';
                  const isSelected = index === safeIndex;

                  return (
                    <button
                      key={pt.periodKey}
                      type="button"
                      style={{ left: `${pt.xPercent}%` }}
                      onMouseEnter={() => setHoveredIndex(index)}
                      onFocus={() => setHoveredIndex(index)}
                      onClick={() => setHoveredIndex(index)}
                      aria-label={`${pt.label}: ${copy.legendTotalSales} ${formatRupiah(pt.sales)}, ${copy.legendNetProfit} ${formatRupiah(pt.profit)}`}
                      className={`${visibilityClass} ${alignClass} absolute top-0 min-h-[28px] items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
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
            ) : (
              <div className="relative flex w-full items-center justify-between">
                {chartGeometry.items.map((pt, index) => {
                  const isSelected = index === safeIndex;
                  const mobileHide =
                    chartGeometry.items.length > 8 && index % 2 === 1
                      ? 'hidden sm:inline-flex'
                      : 'inline-flex';
                  return (
                    <button
                      key={pt.periodKey}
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
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default React.memo(SalesChart);
