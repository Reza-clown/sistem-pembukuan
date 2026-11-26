import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Calendar, Check, ChevronDown } from 'lucide-react';
import { CHART_RANGE_OPTIONS } from '../../constants/dashboardData';
import {
  formatCompactRupiah,
  formatRupiah,
} from '../../services/dashboardService';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

// Exact solver for cubic-bezier(0.35, 0, 0.25, 1) for steady, readable left-to-right sweep
function easeBalancedCubicBezier(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const p1x = 0.35;
  const p1y = 0;
  const p2x = 0.25;
  const p2y = 1;
  const sampleX = (u) => {
    const inv = 1 - u;
    return 3 * inv * inv * u * p1x + 3 * inv * u * u * p2x + u * u * u;
  };
  const sampleY = (u) => {
    const inv = 1 - u;
    return 3 * inv * inv * u * p1y + 3 * inv * u * u * p2y + u * u * u;
  };
  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 14; i += 1) {
    u = (lo + hi) * 0.5;
    const x = sampleX(u);
    if (x < t) lo = u;
    else hi = u;
  }
  return sampleY(u);
}

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Auto-scale Y-axis in Rupiah while keeping standard [0, 3Jt, 5Jt, 7Jt, 10Jt]
 * whenever peak <= 9.5Jt, and stepping cleanly by 4Jt or 5Jt above that.
 */
function computeAutoYAxis(points = []) {
  const peakMillions = points.reduce(
    (max, pt) =>
      Math.max(
        max,
        (Number(pt.sales) || 0) / 1e6,
        (Number(pt.profit) || 0) / 1e6,
      ),
    1,
  );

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
  if (count <= 1) return 0;
  return (index / (count - 1)) * width;
}

function getCoordY(val, maxY, height) {
  if (maxY <= 0) return height;
  const clamped = Math.max(0, Number(val) || 0);
  return height - (clamped / maxY) * height;
}

function buildSmoothPath(coords, svgHeight) {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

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

function animatePulseOnPath(baseLine, pulseLine, progress) {
  if (!baseLine || !pulseLine) return;
  if (progress <= 0 || progress >= 1) {
    pulseLine.style.opacity = '0';
    return;
  }
  try {
    const len = baseLine.getTotalLength();
    if (!len) return;
    const seg = Math.min(85, len * 0.14);
    const offset = len - progress * (len + seg);
    pulseLine.style.strokeDasharray = `${seg} ${len + seg}`;
    pulseLine.style.strokeDashoffset = `${offset.toFixed(1)}`;
    const alpha = Math.sin(progress * Math.PI) * 0.55;
    pulseLine.style.opacity = alpha.toFixed(2);
  } catch {
    pulseLine.style.opacity = '0';
  }
}

const REVEAL_DURATION_MS = 2100;
const INITIAL_START_DELAY_MS = 450;
const FILTER_START_DELAY_MS = 100;
const DOT_POP_DURATION_MS = 350;

export default function SalesChart({
  lang,
  copy,
  chartRange,
  onChangeChartRange,
  chartSeries,
  staggerIndex,
}) {
  const { points = [] } = chartSeries || {};

  const [showSales, setShowSales] = useState(true);
  const [showProfit, setShowProfit] = useState(true);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [lastHoveredIndex, setLastHoveredIndex] = useState(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [svgSize, setSvgSize] = useState({ width: 600, height: 228 });
  const [morphFrame, setMorphFrame] = useState(null);
  const [revealKey, setRevealKey] = useState(0);

  const rangeRef = useRef(null);
  const plotAreaRef = useRef(null);
  const totalSalesElRef = useRef(null);
  const totalProfitElRef = useRef(null);

  const salesLineRef = useRef(null);
  const profitLineRef = useRef(null);
  const salesPulseRef = useRef(null);
  const profitPulseRef = useRef(null);
  const clipRectRef = useRef(null);
  const salesDotRefs = useRef([]);
  const profitDotRefs = useRef([]);

  const visibleRef = useRef({ sales: true, profit: true });
  const sizeRef = useRef({ width: 600, height: 228 });

  const animRef = useRef({
    currSales: [],
    currProfit: [],
    currMaxY: 10000000,
    currSumSales: 0,
    currSumProfit: 0,
    signature: '',
    rafReveal: null,
    rafMorph: null,
    rafShimmer: null,
    isDrawn: false,
  });

  useEffect(() => {
    visibleRef.current = { sales: showSales, profit: showProfit };
  }, [showSales, showProfit]);

  useEffect(() => {
    sizeRef.current = svgSize;
  }, [svgSize]);

  const hasVisibleSeries = showSales || showProfit;

  const targetAxis = useMemo(() => computeAutoYAxis(points), [points]);
  const yTicksDescending = useMemo(
    () => [...targetAxis.yTicks].reverse(),
    [targetAxis.yTicks],
  );

  const targetSalesArr = useMemo(
    () => points.map((pt) => Number(pt.sales) || 0),
    [points],
  );
  const targetProfitArr = useMemo(
    () => points.map((pt) => Number(pt.profit) || 0),
    [points],
  );

  const totals = useMemo(
    () => ({
      sales: targetSalesArr.reduce((acc, val) => acc + val, 0),
      profit: targetProfitArr.reduce((acc, val) => acc + val, 0),
    }),
    [targetSalesArr, targetProfitArr],
  );

  // Measure plot container so SVG viewBox is 1:1 with rendered pixels
  useLayoutEffect(() => {
    if (clipRectRef.current && !animRef.current.isDrawn) {
      clipRectRef.current.setAttribute('width', '0');
    }

    const el = plotAreaRef.current;
    if (!el) return undefined;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.round(rect.width);
      const nextH = Math.round(rect.height);
      if (nextW > 0 && nextH > 0) {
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
  }, [hasVisibleSeries]);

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

  const cancelAllRafs = useCallback(() => {
    const a = animRef.current;
    if (a.rafReveal !== null) {
      window.cancelAnimationFrame(a.rafReveal);
      a.rafReveal = null;
    }
    if (a.rafMorph !== null) {
      window.cancelAnimationFrame(a.rafMorph);
      a.rafMorph = null;
    }
    if (a.rafShimmer !== null) {
      window.cancelAnimationFrame(a.rafShimmer);
      a.rafShimmer = null;
    }
  }, []);

  const startShimmerLoop = useCallback(() => {
    if (prefersReducedMotion()) return;
    const a = animRef.current;
    if (a.rafShimmer !== null) {
      window.cancelAnimationFrame(a.rafShimmer);
      a.rafShimmer = null;
    }

    const cycleMs = 4600;
    const pulseDuration = 1600;
    const startTime = performance.now();

    const tick = (now) => {
      const mod = (now - startTime) % cycleMs;
      if (mod < pulseDuration) {
        const p = easeInOutCubic(mod / pulseDuration);
        if (visibleRef.current.sales) {
          animatePulseOnPath(salesLineRef.current, salesPulseRef.current, p);
        } else if (salesPulseRef.current) {
          salesPulseRef.current.style.opacity = '0';
        }
        if (visibleRef.current.profit) {
          animatePulseOnPath(
            profitLineRef.current,
            profitPulseRef.current,
            Math.max(0, (p - 0.12) / 0.88),
          );
        } else if (profitPulseRef.current) {
          profitPulseRef.current.style.opacity = '0';
        }
      } else {
        if (salesPulseRef.current) salesPulseRef.current.style.opacity = '0';
        if (profitPulseRef.current) profitPulseRef.current.style.opacity = '0';
      }
      a.rafShimmer = window.requestAnimationFrame(tick);
    };

    a.rafShimmer = window.requestAnimationFrame(tick);
  }, []);

  // Keep clipPath full-width on resize once drawn
  useEffect(() => {
    const a = animRef.current;
    if (!hasVisibleSeries || !a.isDrawn || !clipRectRef.current) return;
    clipRectRef.current.setAttribute('width', `${svgSize.width + 16}`);
  }, [svgSize.width, hasVisibleSeries]);

  // Unified Entrance Reveal (clipPath width 0 -> full) & Smooth Data Morphing
  useEffect(() => {
    if (!hasVisibleSeries || points.length === 0) {
      cancelAllRafs();
      animRef.current.isDrawn = false;
      return undefined;
    }

    const clipEl = clipRectRef.current;
    if (!clipEl) return undefined;

    const a = animRef.current;
    const labelsSig = points.map((pt) => pt.label).join('|');
    const sameSeriesShape =
      a.isDrawn &&
      a.signature === labelsSig &&
      a.currSales.length === targetSalesArr.length &&
      a.currProfit.length === targetProfitArr.length;

    const toMaxY = targetAxis.yMax;
    const toSumSales = totals.sales;
    const toSumProfit = totals.profit;

    const finishInstant = () => {
      clipEl.setAttribute('width', `${sizeRef.current.width + 16}`);
      salesDotRefs.current.forEach((dot) => {
        if (dot) dot.style.transform = 'scale(1)';
      });
      profitDotRefs.current.forEach((dot) => {
        if (dot) dot.style.transform = 'scale(1)';
      });
      a.currSales = [...targetSalesArr];
      a.currProfit = [...targetProfitArr];
      a.currMaxY = toMaxY;
      a.currSumSales = toSumSales;
      a.currSumProfit = toSumProfit;
      a.signature = labelsSig;
      a.isDrawn = true;
      setMorphFrame(null);

      if (totalSalesElRef.current) {
        totalSalesElRef.current.textContent = formatCompactRupiah(toSumSales);
      }
      if (totalProfitElRef.current) {
        totalProfitElRef.current.textContent = formatCompactRupiah(toSumProfit);
      }
    };

    if (prefersReducedMotion()) {
      cancelAllRafs();
      finishInstant();
      return undefined;
    }

    // CASE 1: Same dataset shape -> Smooth Curve Morphing (lerp Y, curves, Y-scale, dots & legend totals)
    if (sameSeriesShape) {
      if (a.rafReveal !== null) {
        window.cancelAnimationFrame(a.rafReveal);
        a.rafReveal = null;
      }
      if (a.rafMorph !== null) {
        window.cancelAnimationFrame(a.rafMorph);
        a.rafMorph = null;
      }

      clipEl.setAttribute('width', `${sizeRef.current.width + 16}`);

      const fromSales = [...a.currSales];
      const fromProfit = [...a.currProfit];
      const fromMaxY = a.currMaxY;
      const fromSumSales = a.currSumSales;
      const fromSumProfit = a.currSumProfit;

      const morphDuration = 900;
      const t0 = performance.now();

      const morphStep = (now) => {
        const raw = Math.min(1, (now - t0) / morphDuration);
        const eased = easeOutExpo(raw);

        const frameSales = fromSales.map((v, i) => lerp(v, targetSalesArr[i], eased));
        const frameProfit = fromProfit.map((v, i) => lerp(v, targetProfitArr[i], eased));
        const frameMaxY = lerp(fromMaxY, toMaxY, eased);

        a.currSales = frameSales;
        a.currProfit = frameProfit;
        a.currMaxY = frameMaxY;
        a.currSumSales = lerp(fromSumSales, toSumSales, eased);
        a.currSumProfit = lerp(fromSumProfit, toSumProfit, eased);

        setMorphFrame({
          sales: frameSales,
          profit: frameProfit,
          maxY: frameMaxY,
        });

        if (totalSalesElRef.current) {
          totalSalesElRef.current.textContent = formatCompactRupiah(a.currSumSales);
        }
        if (totalProfitElRef.current) {
          totalProfitElRef.current.textContent = formatCompactRupiah(a.currSumProfit);
        }

        if (raw < 1) {
          a.rafMorph = window.requestAnimationFrame(morphStep);
        } else {
          a.rafMorph = null;
          a.currSales = [...targetSalesArr];
          a.currProfit = [...targetProfitArr];
          a.currMaxY = toMaxY;
          a.currSumSales = toSumSales;
          a.currSumProfit = toSumProfit;
          setMorphFrame(null);
        }
      };

      a.rafMorph = window.requestAnimationFrame(morphStep);
      return () => {
        if (a.rafMorph !== null) {
          window.cancelAnimationFrame(a.rafMorph);
          a.rafMorph = null;
        }
      };
    }

    // CASE 2: Initial mount or range changed -> Single rAF timeline: start delay + 2100ms clipPath sweep + synced dot pop-in
    const isInitialLoad = a.signature === '';
    const startDelayMs =
      isInitialLoad && staggerIndex !== undefined
        ? INITIAL_START_DELAY_MS
        : FILTER_START_DELAY_MS;

    cancelAllRafs();
    a.isDrawn = false;
    a.signature = labelsSig;
    a.currSales = [...targetSalesArr];
    a.currProfit = [...targetProfitArr];
    a.currMaxY = toMaxY;
    a.currSumSales = 0;
    a.currSumProfit = 0;

    // Lock initial state at 0% before first frame
    clipEl.setAttribute('width', '0');
    salesDotRefs.current.forEach((dot) => {
      if (dot) dot.style.transform = 'scale(0)';
    });
    profitDotRefs.current.forEach((dot) => {
      if (dot) dot.style.transform = 'scale(0)';
    });
    if (totalSalesElRef.current) {
      totalSalesElRef.current.textContent = formatCompactRupiah(0);
    }
    if (totalProfitElRef.current) {
      totalProfitElRef.current.textContent = formatCompactRupiah(0);
    }

    const pointCount = points.length;
    const dotTriggerTimes = new Array(pointCount).fill(null);
    const t0 = performance.now();

    const revealStep = (now) => {
      const sinceStart = now - t0;

      if (sinceStart < startDelayMs) {
        a.rafReveal = window.requestAnimationFrame(revealStep);
        return;
      }

      const elapsed = sinceStart - startDelayMs;
      const raw = Math.min(1, elapsed / REVEAL_DURATION_MS);
      const easedReveal = easeBalancedCubicBezier(raw);
      const plotWidth = sizeRef.current.width;
      const currentX = plotWidth * easedReveal;

      clipEl.setAttribute('width', `${(8 + currentX + (raw >= 1 ? 8 : 0)).toFixed(2)}`);

      let allDotsDone = true;
      const denom = Math.max(1, pointCount - 1);
      for (let i = 0; i < pointCount; i += 1) {
        const dotX = pointCount <= 1 ? 0 : (i / denom) * plotWidth;
        if (dotTriggerTimes[i] === null && currentX >= dotX - 1.5) {
          dotTriggerTimes[i] = now;
        }
        const triggeredAt = dotTriggerTimes[i];
        let scale = 0;
        if (triggeredAt !== null) {
          const dotProgress = Math.min(1, (now - triggeredAt) / DOT_POP_DURATION_MS);
          scale = easeOutBack(dotProgress);
          if (dotProgress < 1) allDotsDone = false;
        } else {
          allDotsDone = false;
        }
        const transformVal = `scale(${scale.toFixed(3)})`;
        const sDot = salesDotRefs.current[i];
        const pDot = profitDotRefs.current[i];
        if (sDot) sDot.style.transform = transformVal;
        if (pDot) pDot.style.transform = transformVal;
      }

      const numEase = easeOutExpo(raw);
      a.currSumSales = toSumSales * numEase;
      a.currSumProfit = toSumProfit * numEase;
      if (totalSalesElRef.current) {
        totalSalesElRef.current.textContent = formatCompactRupiah(a.currSumSales);
      }
      if (totalProfitElRef.current) {
        totalProfitElRef.current.textContent = formatCompactRupiah(a.currSumProfit);
      }

      if (raw < 1 || !allDotsDone) {
        a.rafReveal = window.requestAnimationFrame(revealStep);
      } else {
        a.rafReveal = null;
        finishInstant();
        startShimmerLoop();
      }
    };

    a.rafReveal = window.requestAnimationFrame(revealStep);

    return () => {
      cancelAllRafs();
    };
  }, [
    points,
    targetSalesArr,
    targetProfitArr,
    targetAxis.yMax,
    totals.sales,
    totals.profit,
    hasVisibleSeries,
    staggerIndex,
    cancelAllRafs,
    startShimmerLoop,
  ]);

  // Cleanup on unmount
  useEffect(() => () => cancelAllRafs(), [cancelAllRafs]);

  // Update legend text when language switches
  useEffect(() => {
    const a = animRef.current;
    if (totalSalesElRef.current && totalProfitElRef.current) {
      const sVal = a.isDrawn ? a.currSumSales : totals.sales;
      const pVal = a.isDrawn ? a.currSumProfit : totals.profit;
      totalSalesElRef.current.textContent = formatCompactRupiah(sVal);
      totalProfitElRef.current.textContent = formatCompactRupiah(pVal);
    }
  }, [lang, totals.sales, totals.profit]);

  const selectedRangeObj =
    CHART_RANGE_OPTIONS.find((item) => item.id === chartRange) ||
    CHART_RANGE_OPTIONS[0];
  const selectedRangeLabel =
    lang === 'ID' ? selectedRangeObj.labelId : selectedRangeObj.labelEn;

  const activeSales = morphFrame ? morphFrame.sales : targetSalesArr;
  const activeProfit = morphFrame ? morphFrame.profit : targetProfitArr;
  const activeMaxY = morphFrame ? morphFrame.maxY : targetAxis.yMax;

  // Single Source of Truth geometry: one coordinate system for paths, areas, dots, crosshair & hover dots
  const chartGeometry = useMemo(() => {
    const w = svgSize.width;
    const h = svgSize.height;
    const count = points.length;

    if (count === 0 || w <= 0 || h <= 0 || activeMaxY <= 0) {
      return {
        salesPath: '',
        salesArea: '',
        profitPath: '',
        profitArea: '',
        items: [],
      };
    }

    const salesCoords = points.map((pt, index) => {
      const sVal = activeSales[index] ?? (Number(pt.sales) || 0);
      return {
        x: getCoordX(index, count, w),
        y: getCoordY(sVal, activeMaxY, h),
      };
    });

    const profitCoords = points.map((pt, index) => {
      const pVal = activeProfit[index] ?? (Number(pt.profit) || 0);
      return {
        x: getCoordX(index, count, w),
        y: getCoordY(pVal, activeMaxY, h),
      };
    });

    const salesPath = buildSmoothPath(salesCoords, h);
    const salesArea = `${salesPath} L ${w.toFixed(2)} ${h} L 0 ${h} Z`;
    const profitPath = buildSmoothPath(profitCoords, h);
    const profitArea = `${profitPath} L ${w.toFixed(2)} ${h} L 0 ${h} Z`;

    const denominator = Math.max(1, count - 1);
    const items = points.map((pt, index) => {
      const sVal = activeSales[index] ?? (Number(pt.sales) || 0);
      const pVal = activeProfit[index] ?? (Number(pt.profit) || 0);
      return {
        label: pt.label,
        sales: sVal,
        profit: pVal,
        svgX: salesCoords[index].x,
        svgSalesY: salesCoords[index].y,
        svgProfitY: profitCoords[index].y,
        xPercent: (index / denominator) * 100,
        salesTopPercent: (salesCoords[index].y / h) * 100,
        profitTopPercent: (profitCoords[index].y / h) * 100,
      };
    });

    return { salesPath, salesArea, profitPath, profitArea, items };
  }, [points, activeSales, activeProfit, activeMaxY, svgSize.width, svgSize.height]);

  const safeIndex =
    hoveredIndex !== null && hoveredIndex < chartGeometry.items.length
      ? hoveredIndex
      : null;
  const activePoint = safeIndex !== null ? chartGeometry.items[safeIndex] : null;
  const displayIndex =
    safeIndex !== null
      ? safeIndex
      : lastHoveredIndex !== null && lastHoveredIndex < chartGeometry.items.length
        ? lastHoveredIndex
        : null;
  const displayPoint =
    displayIndex !== null ? chartGeometry.items[displayIndex] : null;

  const updateHoveredIndex = (index) => {
    if (index !== hoveredIndex) {
      setHoveredIndex(index);
    }
    if (index !== null && index !== lastHoveredIndex) {
      setLastHoveredIndex(index);
    }
  };

  const handlePointerMove = (event) => {
    const el = plotAreaRef.current;
    if (!el || chartGeometry.items.length === 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const clientX = event.touches ? event.touches[0].clientX : event.clientX;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const nearest = Math.round(ratio * (chartGeometry.items.length - 1));
    updateHoveredIndex(nearest);
  };

  const highestActivePercent = displayPoint
    ? Math.min(
        showProfit ? displayPoint.profitTopPercent : 100,
        showSales ? displayPoint.salesTopPercent : 100,
      )
    : 40;
  const lowestActivePercent = displayPoint
    ? Math.max(
        showProfit ? displayPoint.profitTopPercent : 0,
        showSales ? displayPoint.salesTopPercent : 0,
      )
    : 60;

  const placeBelowPoint = highestActivePercent < 34;
  const tooltipTopPercent = placeBelowPoint
    ? Math.min(68, lowestActivePercent + 8)
    : Math.max(4, highestActivePercent - 8);

  const tooltipHorizontalClass =
    displayPoint && displayPoint.xPercent <= 18
      ? 'translate-x-0'
      : displayPoint && displayPoint.xPercent >= 82
        ? '-translate-x-full'
        : '-translate-x-1/2';

  const showStaticDots = points.length <= 14;

  return (
    <section
      aria-labelledby="sales-chart-heading"
      style={staggerIndex !== undefined ? { '--i': staggerIndex } : undefined}
      className={`surface-card relative flex h-full flex-col rounded-2xl p-5 sm:p-6 ${
        rangeOpen ? 'z-20' : 'z-10'
      } ${staggerIndex !== undefined ? 'bo-rise' : ''}`}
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
            <span
              ref={totalSalesElRef}
              className="font-bold text-[var(--app-primary-accent)] tabular-nums"
            />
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
              ref={totalProfitElRef}
              className="font-bold text-[var(--app-success-text)] tabular-nums"
            />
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
                          if (option.id !== chartRange) {
                            setRevealKey((k) => k + 1);
                          }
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

      {!hasVisibleSeries ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--app-border)] py-14 text-center">
          <p className="text-xs font-medium text-[var(--app-text-secondary)]">
            {lang === 'ID'
              ? 'Pilih minimal satu data di atas untuk menampilkan grafik.'
              : 'Enable at least one series above to display the chart.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setRevealKey((k) => k + 1);
              setShowSales(true);
              setShowProfit(true);
            }}
            className="btn-press mt-3 rounded-lg bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
          >
            {lang === 'ID' ? 'Tampilkan Grafik' : 'Show Chart'}
          </button>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between">
          <div className="flex items-stretch gap-3">
            {/* Auto-Scaled Y-Axis Labels */}
            <div className="flex h-[228px] shrink-0 flex-col justify-between py-0.5 text-right text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
              {yTicksDescending.map((tick) => (
                <span key={tick}>{formatCompactRupiah(tick)}</span>
              ))}
            </div>

            {/* Plot Canvas */}
            <div
              className="relative h-[228px] min-w-0 flex-1 px-2 sm:px-4"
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
                className="relative h-full w-full cursor-crosshair select-none"
              >
                {/* Single Unified SVG & Coordinate System for Lines, Areas, Dots, Crosshair & Active Markers */}
                <svg
                  viewBox={`0 0 ${svgSize.width} ${svgSize.height}`}
                  className="h-full w-full overflow-visible"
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

                    <filter
                      id="chartSoftGlow"
                      x="-40%"
                      y="-40%"
                      width="180%"
                      height="180%"
                    >
                      <feGaussianBlur stdDeviation="3" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>

                    <clipPath id="chartRevealClip">
                      <rect
                        ref={clipRectRef}
                        x="-8"
                        y="-8"
                        height={svgSize.height + 16}
                      />
                    </clipPath>
                  </defs>

                  {/* Profit Series (Area + Line inside unified clipPath + Dots) */}
                  <g
                    style={{
                      opacity: showProfit ? 1 : 0,
                      transition: 'opacity 0.35s ease',
                    }}
                  >
                    <g clipPath="url(#chartRevealClip)">
                      <path
                        d={chartGeometry.profitArea}
                        fill="url(#profitAreaFill)"
                      />
                      <path
                        ref={profitLineRef}
                        d={chartGeometry.profitPath}
                        fill="none"
                        stroke="var(--chart-profit)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        ref={profitPulseRef}
                        d={chartGeometry.profitPath}
                        fill="none"
                        stroke="#4ade80"
                        strokeWidth="3.3"
                        strokeLinecap="round"
                        filter="url(#chartSoftGlow)"
                        style={{ opacity: 0, pointerEvents: 'none' }}
                      />
                    </g>

                    {showStaticDots &&
                      chartGeometry.items.map((pt, index) => {
                        const isFocused = index === safeIndex;
                        return (
                          <circle
                            key={`pdot-${revealKey}-${chartRange}-${pt.label}`}
                            ref={(el) => {
                              profitDotRefs.current[index] = el;
                            }}
                            cx={pt.svgX}
                            cy={pt.svgProfitY}
                            r="4"
                            fill="var(--chart-profit)"
                            stroke="var(--app-card-bg)"
                            strokeWidth="2"
                            style={{
                              opacity: isFocused ? 0 : 0.95,
                              transition: 'opacity 0.2s ease',
                            }}
                            className="chart-svg-dot pointer-events-none"
                          />
                        );
                      })}
                  </g>

                  {/* Sales Series (Area + Line inside unified clipPath + Dots) */}
                  <g
                    style={{
                      opacity: showSales ? 1 : 0,
                      transition: 'opacity 0.35s ease',
                    }}
                  >
                    <g clipPath="url(#chartRevealClip)">
                      <path
                        d={chartGeometry.salesArea}
                        fill="url(#salesAreaFill)"
                      />
                      <path
                        ref={salesLineRef}
                        d={chartGeometry.salesPath}
                        fill="none"
                        stroke="var(--chart-sales)"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        ref={salesPulseRef}
                        d={chartGeometry.salesPath}
                        fill="none"
                        stroke="#fb923c"
                        strokeWidth="3.4"
                        strokeLinecap="round"
                        filter="url(#chartSoftGlow)"
                        style={{ opacity: 0, pointerEvents: 'none' }}
                      />
                    </g>

                    {showStaticDots &&
                      chartGeometry.items.map((pt, index) => {
                        const isFocused = index === safeIndex;
                        return (
                          <circle
                            key={`sdot-${revealKey}-${chartRange}-${pt.label}`}
                            ref={(el) => {
                              salesDotRefs.current[index] = el;
                            }}
                            cx={pt.svgX}
                            cy={pt.svgSalesY}
                            r="4"
                            fill="var(--chart-sales)"
                            stroke="var(--app-card-bg)"
                            strokeWidth="2"
                            style={{
                              opacity: isFocused ? 0 : 0.95,
                              transition: 'opacity 0.2s ease',
                            }}
                            className="chart-svg-dot pointer-events-none"
                          />
                        );
                      })}
                  </g>

                  {/* Vertical Crosshair & Active Point Rings + Dots (Exact Same SVG Coordinates) */}
                  {displayPoint && (
                    <g className="pointer-events-none">
                      <line
                        x1={displayPoint.svgX}
                        x2={displayPoint.svgX}
                        y1={0}
                        y2={svgSize.height}
                        stroke="var(--app-text-muted)"
                        strokeWidth="1.2"
                        strokeDasharray="4 4"
                        style={{
                          opacity: activePoint ? 0.55 : 0,
                          transition: 'opacity 0.2s ease',
                        }}
                      />

                      <circle
                        cx={displayPoint.svgX}
                        cy={displayPoint.svgProfitY}
                        r="10"
                        fill="none"
                        stroke="var(--chart-profit)"
                        strokeWidth="2"
                        style={{
                          opacity: activePoint && showProfit ? 0.28 : 0,
                          transition: 'opacity 0.2s ease',
                        }}
                      />
                      <circle
                        cx={displayPoint.svgX}
                        cy={displayPoint.svgProfitY}
                        r="6"
                        fill="var(--chart-profit)"
                        stroke="var(--app-card-bg)"
                        strokeWidth="2.5"
                        style={{
                          opacity: activePoint && showProfit ? 1 : 0,
                          transition: 'opacity 0.2s ease',
                        }}
                      />

                      <circle
                        cx={displayPoint.svgX}
                        cy={displayPoint.svgSalesY}
                        r="10"
                        fill="none"
                        stroke="var(--chart-sales)"
                        strokeWidth="2"
                        style={{
                          opacity: activePoint && showSales ? 0.28 : 0,
                          transition: 'opacity 0.2s ease',
                        }}
                      />
                      <circle
                        cx={displayPoint.svgX}
                        cy={displayPoint.svgSalesY}
                        r="6"
                        fill="var(--chart-sales)"
                        stroke="var(--app-card-bg)"
                        strokeWidth="2.5"
                        style={{
                          opacity: activePoint && showSales ? 1 : 0,
                          transition: 'opacity 0.2s ease',
                        }}
                      />
                    </g>
                  )}
                </svg>

                {/* Floating Auto-Flip Tooltip */}
                {displayPoint && (
                  <div
                    role="status"
                    aria-live="polite"
                    aria-hidden={!activePoint}
                    style={{
                      left: `${displayPoint.xPercent}%`,
                      top: `${tooltipTopPercent}%`,
                      boxShadow: 'var(--app-shadow-popover)',
                      opacity: activePoint ? 1 : 0,
                      transform: activePoint
                        ? 'translateY(0) scale(1)'
                        : 'translateY(6px) scale(0.97)',
                      transition:
                        'opacity 0.2s ease, transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1), left 0.14s ease-out, top 0.14s ease-out',
                    }}
                    className={`pointer-events-none absolute z-20 whitespace-nowrap rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] px-3.5 py-2.5 ${
                      placeBelowPoint ? 'mt-2' : '-mt-2'
                    } ${tooltipHorizontalClass}`}
                  >
                    <p className="mb-1.5 text-[11px] font-bold text-[var(--app-text-secondary)]">
                      {displayPoint.label}
                    </p>
                    <div className="space-y-1 text-xs tabular-nums">
                      {showSales && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5 font-medium text-[var(--app-text-secondary)]">
                            <span className="h-2 w-2 rounded-full bg-[var(--chart-sales)]" />
                            {lang === 'ID' ? 'Penjualan' : 'Sales'}
                          </span>
                          <span className="font-extrabold text-[var(--app-text-primary)]">
                            {formatRupiah(displayPoint.sales)}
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
                            {formatRupiah(displayPoint.profit)}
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
            <div className="relative flex w-full items-center justify-between">
              {chartGeometry.items.map((pt, index) => {
                const isSelected = index === safeIndex;
                const mobileHide =
                  chartGeometry.items.length > 8 && index % 2 === 1
                    ? 'hidden sm:inline-flex'
                    : 'inline-flex';
                return (
                  <button
                    key={pt.label}
                    type="button"
                    onMouseEnter={() => updateHoveredIndex(index)}
                    onFocus={() => updateHoveredIndex(index)}
                    onClick={() => updateHoveredIndex(index)}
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
