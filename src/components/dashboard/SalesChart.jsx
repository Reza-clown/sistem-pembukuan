import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown } from 'lucide-react';
import { CHART_RANGE_OPTIONS } from '../../constants/dashboardData';
import {
  formatCompactRupiah,
  formatRupiah,
} from '../../services/dashboardService';

function buildSmoothPath(coords) {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

  const clampY = (y) => Math.max(4, Math.min(196, y));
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
  const { points = [], yMax = 10000000, yTicks = [], defaultFocusIndex = 0 } =
    chartSeries || {};

  const [showSales, setShowSales] = useState(true);
  const [showProfit, setShowProfit] = useState(true);
  const [focusByRange, setFocusByRange] = useState({});
  const [rangeOpen, setRangeOpen] = useState(false);
  const rangeRef = useRef(null);

  const activeIndex = focusByRange[chartRange] ?? defaultFocusIndex;
  const setActiveIndex = (idx) => {
    setFocusByRange((prev) => ({ ...prev, [chartRange]: idx }));
  };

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

  const geometry = useMemo(() => {
    if (points.length === 0) {
      return { salesPath: '', profitPath: '', profitArea: '', items: [] };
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
    const profitPath = buildSmoothPath(profitCoords);
    const profitArea = `${profitPath} L 600 200 L 0 200 Z`;

    const items = points.map((pt, index) => ({
      ...pt,
      xPercent: (index / denominator) * 100,
      salesTopPercent: (1 - pt.sales / yMax) * 100,
      profitTopPercent: (1 - pt.profit / yMax) * 100,
    }));

    return { salesPath, profitPath, profitArea, items };
  }, [points, yMax]);

  const safeIndex = Math.min(activeIndex, Math.max(0, geometry.items.length - 1));
  const activePoint = geometry.items[safeIndex];
  const yTicksDescending = useMemo(() => [...yTicks].reverse(), [yTicks]);

  const tooltipAlignClass =
    safeIndex === 0
      ? 'left-0 translate-x-0'
      : safeIndex === geometry.items.length - 1
        ? 'right-0 translate-x-0'
        : '-translate-x-1/2';

  const tooltipTopPercent = activePoint
    ? Math.max(
        6,
        Math.min(
          showProfit ? activePoint.profitTopPercent : 100,
          showSales ? activePoint.salesTopPercent : 100,
        ),
      )
    : 25;

  return (
    <section
      aria-labelledby="sales-chart-heading"
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28] sm:p-6"
    >
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="sales-chart-heading"
            className="text-base font-bold text-slate-900 dark:text-white sm:text-lg"
          >
            {copy.salesChartTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {copy.salesChartSub}
          </p>
        </div>

        {/* Chart Range Selector */}
        <div ref={rangeRef} className="relative self-start">
          <button
            type="button"
            onClick={() => setRangeOpen((prev) => !prev)}
            aria-expanded={rangeOpen}
            aria-haspopup="listbox"
            className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>{selectedRangeLabel}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                rangeOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {rangeOpen && (
            <ul
              role="listbox"
              aria-label={lang === 'ID' ? 'Rentang grafik' : 'Chart range'}
              className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-[168px] rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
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
                        setRangeOpen(false);
                      }}
                      className={`flex w-full min-h-[38px] items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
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

      {/* Interactive Legend */}
      <div className="mb-6 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setShowSales((prev) => !prev)}
          aria-pressed={showSales}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#D9531E] ${
            showSales
              ? 'border-sky-200 bg-sky-50/70 text-slate-800 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-slate-100'
              : 'border-slate-200 bg-slate-50 text-slate-400 opacity-75 dark:border-slate-700 dark:bg-slate-800/50'
          }`}
        >
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-sky-600 dark:bg-sky-400"
          />
          <span>{copy.legendTotalSales}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowProfit((prev) => !prev)}
          aria-pressed={showProfit}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#D9531E] ${
            showProfit
              ? 'border-emerald-200 bg-emerald-50/70 text-slate-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-slate-100'
              : 'border-slate-200 bg-slate-50 text-slate-400 opacity-75 dark:border-slate-700 dark:bg-slate-800/50'
          }`}
        >
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400"
          />
          <span>{copy.legendNetProfit}</span>
        </button>
      </div>

      {/* Chart Plot or Fallback if Both Hidden */}
      {!showSales && !showProfit ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-14 text-center dark:border-slate-700">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'ID'
              ? 'Pilih minimal satu seri data pada legenda di atas untuk menampilkan grafik.'
              : 'Enable at least one data series in the legend above to display the chart.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setShowSales(true);
              setShowProfit(true);
            }}
            className="mt-3 rounded-lg bg-[#C24615] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D9531E]"
          >
            {lang === 'ID' ? 'Tampilkan Semua Seri' : 'Show All Series'}
          </button>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between">
          <div className="flex items-stretch gap-3">
            {/* Y-Axis Labels */}
            <div className="flex h-[220px] shrink-0 flex-col justify-between py-0.5 text-right text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
              {yTicksDescending.map((tick) => (
                <span key={tick}>{formatCompactRupiah(tick)}</span>
              ))}
            </div>

            {/* Plot Canvas */}
            <div className="relative h-[220px] flex-1 min-w-0 px-3 sm:px-5">
              {/* Horizontal dashed gridlines */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 inset-y-0 flex flex-col justify-between sm:inset-x-5"
              >
                {yTicksDescending.map((tick) => (
                  <div
                    key={tick}
                    className="w-full border-b border-dashed border-slate-200/80 dark:border-slate-700/70"
                  />
                ))}
              </div>

              {/* Inner exact coordinate box */}
              <div className="relative h-full w-full">
                {/* Active vertical column highlight */}
                {activePoint && (
                  <div
                    aria-hidden="true"
                    style={{ left: `${activePoint.xPercent}%` }}
                    className="pointer-events-none absolute inset-y-0 w-9 -translate-x-1/2 rounded-lg bg-slate-100/80 transition-[left] duration-150 dark:bg-slate-800/70"
                  />
                )}

                {/* SVG Curves */}
                <svg
                  viewBox="0 0 600 200"
                  preserveAspectRatio="none"
                  className="h-full w-full overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient
                      id="profitAreaFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {showProfit && (
                    <>
                      <path
                        d={geometry.profitArea}
                        fill="url(#profitAreaFill)"
                      />
                      <path
                        d={geometry.profitPath}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    </>
                  )}

                  {showSales && (
                    <path
                      d={geometry.salesPath}
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </svg>

                {/* Active Data Dots */}
                {activePoint && showProfit && (
                  <span
                    aria-hidden="true"
                    style={{
                      left: `${activePoint.xPercent}%`,
                      top: `${activePoint.profitTopPercent}%`,
                    }}
                    className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-emerald-500 shadow-xs dark:border-slate-900"
                  />
                )}
                {activePoint && showSales && (
                  <span
                    aria-hidden="true"
                    style={{
                      left: `${activePoint.xPercent}%`,
                      top: `${activePoint.salesTopPercent}%`,
                    }}
                    className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-600 shadow-xs dark:border-slate-900"
                  />
                )}

                {/* Floating Callout Tooltip */}
                {activePoint && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      left: `${activePoint.xPercent}%`,
                      top: `${Math.max(4, tooltipTopPercent - 8)}%`,
                    }}
                    className={`pointer-events-none absolute z-20 -translate-y-full whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg dark:border-slate-700 dark:bg-[#1D2538] ${tooltipAlignClass}`}
                  >
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-300">
                      {activePoint.label}
                    </p>
                    <div className="space-y-0.5 text-xs tabular-nums">
                      {showSales && (
                        <p className="flex items-center justify-between gap-3 font-bold text-slate-900 dark:text-white">
                          <span className="flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-300">
                            <span className="h-2 w-2 rounded-full bg-sky-600" />
                            {lang === 'ID' ? 'Penjualan' : 'Sales'}
                          </span>
                          <span>{formatRupiah(activePoint.sales)}</span>
                        </p>
                      )}
                      {showProfit && (
                        <p className="flex items-center justify-between gap-3 font-bold text-emerald-700 dark:text-emerald-300">
                          <span className="flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-300">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            {lang === 'ID' ? 'Laba' : 'Profit'}
                          </span>
                          <span>{formatRupiah(activePoint.profit)}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Interactive Keyboard & Pointer Hit Zones */}
                {geometry.items.map((pt, index) => (
                  <button
                    key={pt.label}
                    type="button"
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    onClick={() => setActiveIndex(index)}
                    aria-label={`${pt.label}: ${copy.legendTotalSales} ${formatRupiah(pt.sales)}, ${copy.legendNetProfit} ${formatRupiah(pt.profit)}`}
                    style={{ left: `${pt.xPercent}%` }}
                    className="absolute inset-y-0 z-10 w-8 -translate-x-1/2 bg-transparent focus-visible:outline-2 focus-visible:outline-[#D9531E]"
                  />
                ))}
              </div>
            </div>
          </div>

          {/* X-Axis Labels */}
          <div className="mt-3 flex items-center pl-12 pr-3 sm:pl-14 sm:pr-5">
            <div className="relative flex w-full items-center justify-between">
              {geometry.items.map((pt, index) => {
                const isSelected = index === safeIndex;
                // On 12-month mobile view, hide alternating labels to prevent crowding
                const mobileHide =
                  geometry.items.length > 8 && index % 2 === 1
                    ? 'hidden sm:inline-flex'
                    : 'inline-flex';
                return (
                  <button
                    key={pt.label}
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    className={`${mobileHide} min-h-[28px] items-center justify-center rounded-lg px-1.5 py-0.5 text-[11px] transition-colors ${
                      isSelected
                        ? 'bg-slate-100 font-bold text-slate-900 dark:bg-slate-800 dark:text-white'
                        : 'font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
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
