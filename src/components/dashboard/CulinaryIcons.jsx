import React, { useState } from 'react';
import { useProductImageSrc } from '../../hooks/useProductImage';

export function PumpkinBrandIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M16 7.5C16 5.8 17.2 4.5 18.8 4.2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M16 9C11.2 9 7 12.6 7 18C7 22.8 10.6 26.5 16 26.5C21.4 26.5 25 22.8 25 18C25 12.6 20.8 9 16 9Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="2"
      />
      <ellipse
        cx="16"
        cy="18"
        rx="4.2"
        ry="8.3"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

const THUMB_CONFIG = {
  latte: {
    bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-100 dark:border-amber-900/50',
    accent: 'text-amber-700 dark:text-amber-300',
  },
  rotiboy: {
    bg: 'bg-orange-50 dark:bg-orange-950/40 border-orange-100 dark:border-orange-900/50',
    accent: 'text-[#D9531E] dark:text-orange-300',
  },
  pie: {
    bg: 'bg-orange-50 dark:bg-orange-950/40 border-orange-100 dark:border-orange-900/50',
    accent: 'text-[#C24615] dark:text-orange-300',
  },
  box: {
    bg: 'bg-sky-50 dark:bg-sky-950/40 border-sky-100 dark:border-sky-900/50',
    accent: 'text-sky-700 dark:text-sky-300',
  },
  coldbrew: {
    bg: 'bg-sky-50 dark:bg-sky-950/40 border-sky-100 dark:border-sky-900/50',
    accent: 'text-sky-700 dark:text-sky-300',
  },
  croissant: {
    bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-100 dark:border-amber-900/50',
    accent: 'text-amber-700 dark:text-amber-300',
  },
  chips: {
    bg: 'bg-orange-50 dark:bg-orange-950/40 border-orange-100 dark:border-orange-900/50',
    accent: 'text-orange-700 dark:text-orange-300',
  },
  donut: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-100 dark:border-indigo-900/50',
    accent: 'text-indigo-700 dark:text-indigo-300',
  },
  ingredient: {
    bg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-100 dark:border-rose-900/50',
    accent: 'text-rose-600 dark:text-rose-300',
  },
  dairy: {
    bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-100 dark:border-amber-900/50',
    accent: 'text-amber-700 dark:text-amber-300',
  },
  packaging: {
    bg: 'bg-blue-50 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900/50',
    accent: 'text-blue-700 dark:text-blue-300',
  },
};

const THUMB_SIZE_CONFIG = {
  xs: { box: 'w-7 h-7 rounded-lg', svg: 'w-4 h-4', px: 28 },
  sm: { box: 'w-9 h-9 rounded-xl', svg: 'w-5 h-5', px: 36 },
  md: { box: 'w-11 h-11 rounded-xl', svg: 'w-6 h-6', px: 44 },
  lg: { box: 'w-16 h-16 rounded-2xl', svg: 'w-8 h-8', px: 64 },
};

export function ProductThumbnail({
  iconKey = 'box',
  size = 'md',
  product = null,
  imageSrc = '',
  alt = '',
  className = '',
}) {
  const theme = THUMB_CONFIG[iconKey] || THUMB_CONFIG.box;
  const dims = THUMB_SIZE_CONFIG[size] || THUMB_SIZE_CONFIG.md;
  const sizeClass = dims.box;
  const svgSize = dims.svg;

  const { src: productImageSrc } = useProductImageSrc(product);
  const resolvedSrc = imageSrc || productImageSrc;
  const [failedSrc, setFailedSrc] = useState('');

  if (resolvedSrc && failedSrc !== resolvedSrc) {
    return (
      <div
        className={`${sizeClass} relative shrink-0 overflow-hidden border border-slate-200/80 bg-slate-100 dark:border-slate-700 dark:bg-slate-800 ${className}`}
        aria-hidden={alt ? undefined : 'true'}
      >
        <img
          src={resolvedSrc}
          alt={alt}
          width={dims.px}
          height={dims.px}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(resolvedSrc)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} ${theme.bg} ${theme.accent} border flex items-center justify-center shrink-0 ${className}`}
      aria-hidden="true"
    >
      {iconKey === 'latte' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <path
            d="M6 10h10v6a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4v-6Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M7.5 10c0-2 1.8-3 3.5-3s3.5 1 3.5 3"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M13 7l2-3"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      )}

      {iconKey === 'rotiboy' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <path
            d="M4.5 15.5C4.5 10.8 7.8 7.5 12 7.5s7.5 3.3 7.5 8c0 1.4-.9 2-2.2 2H6.7c-1.3 0-2.2-.6-2.2-2Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M9 12.2c1.2-.9 4.8-.9 6 0"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M10.5 14.8c.9-.5 2.1-.5 3 0"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      )}

      {iconKey === 'pie' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <path
            d="M4 13.5L18.5 7l1.5 5.5v4.5H4v-3.5Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M4 13.5h16"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="11" cy="11" r="1" fill="currentColor" />
        </svg>
      )}

      {(iconKey === 'box' || iconKey === 'packaging') && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <rect
            x="4.5"
            y="8"
            width="15"
            height="11.5"
            rx="2.5"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M12 8v11.5M4.5 12.5h15M9.5 8c-1.2-1.8.8-3.4 2.5-1.5 1.7-1.9 3.7-.3 2.5 1.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {iconKey === 'coldbrew' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <path
            d="M7.5 8.5h9l-1.2 10.5a1.5 1.5 0 0 1-1.5 1.3h-3.6a1.5 1.5 0 0 1-1.5-1.3L7.5 8.5Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M8.1 12.5h7.8M12 8.5l2-4.5h2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      )}

      {iconKey === 'croissant' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <path
            d="M5 14.5c0-3.3 3.1-6 7-6s7 2.7 7 6c0 1.3-.9 2.3-2.2 2.3-.9 0-1.6-.4-2.1-.9-.7.6-1.6.9-2.7.9s-2-.3-2.7-.9c-.5.5-1.2.9-2.1.9-1.3 0-2.2-1-2.2-2.3Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 9.2l-.7 6.6M14.5 9.2l.7 6.6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      )}

      {iconKey === 'chips' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <path
            d="M7 7.5h10l1 12a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5l1-12Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 7.5L7.5 4.5h9l-1 3M9.5 13.5c1.5-1.2 3.5-1.2 5 0"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      )}

      {iconKey === 'donut' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <circle
            cx="12"
            cy="12"
            r="7.5"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <circle
            cx="12"
            cy="12"
            r="2.6"
            fill="white"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M7 10.5c1 .8 2.2.8 3.2 0M13.8 10.5c1 .8 2.2.8 3.2 0"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      )}

      {iconKey === 'ingredient' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <path
            d="M5 7h2.5l1.6 7.5a1.5 1.5 0 0 0 1.5 1.2h5.9a1.5 1.5 0 0 0 1.4-1.1L19 9.5H8"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="10.5" cy="18.5" r="1.3" fill="currentColor" />
          <circle cx="16.5" cy="18.5" r="1.3" fill="currentColor" />
        </svg>
      )}

      {iconKey === 'dairy' && (
        <svg viewBox="0 0 24 24" fill="none" className={svgSize}>
          <rect
            x="5"
            y="6.5"
            width="14"
            height="12"
            rx="2.5"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M8.5 11.5h7M8.5 14.5h4.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}
