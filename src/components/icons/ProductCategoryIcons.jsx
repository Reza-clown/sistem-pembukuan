import React from 'react';

const BASE_ICON_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '1.75',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
};

/**
 * Potongan kue brownies balok berlapis dengan aksen topping choco sederhana.
 */
export function BrowniesIcon({ className = '', size = 18, ...props }) {
  return (
    <svg
      {...BASE_ICON_PROPS}
      width={size}
      height={size}
      className={`shrink-0 ${className}`.trim()}
      {...props}
    >
      <rect x="3.5" y="6.5" width="17" height="11.5" rx="2.5" />
      <path d="M3.5 11.5c2 1.1 3.8 1.1 5.5 0s3.7-1.1 5.7 0 3.7 1.1 5.8 0" />
      <path d="M3.5 15h17" />
      <path d="M8 9h.01" strokeWidth="2.2" />
      <path d="M12 8.75h.01" strokeWidth="2.2" />
      <path d="M16 9h.01" strokeWidth="2.2" />
    </svg>
  );
}

/**
 * Dua gulungan kue eggroll silindris miring dengan ujung spiral tipis khas wafer gulung.
 */
export function EggrollIcon({ className = '', size = 18, ...props }) {
  return (
    <svg
      {...BASE_ICON_PROPS}
      width={size}
      height={size}
      className={`shrink-0 ${className}`.trim()}
      {...props}
    >
      {/* Gulungan atas-kiri */}
      <path d="M4.1 10.6 11.1 3.6a2 2 0 0 1 2.8 2.8l-7 7" />
      <ellipse
        cx="5.5"
        cy="12"
        rx="2"
        ry="1.25"
        transform="rotate(45 5.5 12)"
      />
      <path d="M5.2 12.25a.55.55 0 0 1 .65-.65" />
      <path d="M8.1 7.6c.7.9 1.6 1.8 2.6 2.6" />

      {/* Gulungan bawah-kanan */}
      <path d="M9.6 17.1 16.6 10.1a2 2 0 0 1 2.8 2.8l-7 7" />
      <ellipse
        cx="11"
        cy="18.5"
        rx="2"
        ry="1.25"
        transform="rotate(45 11 18.5)"
      />
      <path d="M10.7 18.75a.55.55 0 0 1 .65-.65" />
      <path d="M13.6 14.1c.7.9 1.6 1.8 2.6 2.6" />
    </svg>
  );
}

/**
 * Keripik kecimpring bulat tipis bertepi bergelombang dengan bintik renyah sederhana.
 */
export function KecimpringIcon({ className = '', size = 18, ...props }) {
  return (
    <svg
      {...BASE_ICON_PROPS}
      width={size}
      height={size}
      className={`shrink-0 ${className}`.trim()}
      {...props}
    >
      <path d="M12 4c1.3 0 2.1.7 3.2.6 1.2-.1 2-.8 3 0s.8 1.8 1.3 2.7c.5.9 1.5 1.2 1.6 2.4.1 1.2-.7 2-.6 3.1.1 1 .8 1.8.3 2.9-.6 1-1.8 1-2.6 1.6-.9.7-.9 1.9-2.1 2.2-1.1.3-2-.6-3.1-.6s-2 .9-3.1.6c-1.2-.3-1.2-1.5-2.1-2.2-.8-.6-2-.6-2.6-1.6-.5-1.1.2-1.9.3-2.9.1-1.1-.7-1.9-.6-3.1.1-1.2 1.1-1.5 1.6-2.4.5-.9.3-1.9 1.3-2.7 1-.8 1.8-.1 3 0C9.9 4.7 10.7 4 12 4Z" />
      <path d="M8.8 13.8c1.4-.9 3.1-1 4.7-.3" />
      <path d="M9.5 9.8h.01" strokeWidth="2.1" />
      <path d="M14.5 9.4h.01" strokeWidth="2.1" />
      <path d="M13.6 15.6h.01" strokeWidth="2.1" />
    </svg>
  );
}

/**
 * Dua keping opak bulat pipih sedikit bertumpuk dengan garis tekstur panggang tipis.
 */
export function OpakIcon({ className = '', size = 18, ...props }) {
  return (
    <svg
      {...BASE_ICON_PROPS}
      width={size}
      height={size}
      className={`shrink-0 ${className}`.trim()}
      {...props}
    >
      {/* Keping belakang */}
      <path d="M8.75 15.25A5.8 5.8 0 1 1 15.25 8.75" />
      <path d="M6.8 8.8c1.3-.4 2.7-.4 4 0" />

      {/* Keping depan */}
      <circle cx="14.5" cy="14.5" r="5.8" />
      <path d="M11.7 13.2c1.8-.5 3.8-.5 5.6 0" />
      <path d="M12.3 16c1.4-.4 3-.4 4.4 0" />
    </svg>
  );
}

/**
 * Tiga batang stik camilan renyah miring sejajar yang bersih dan tajam di ukuran kecil.
 */
export function StikIcon({ className = '', size = 18, ...props }) {
  return (
    <svg
      {...BASE_ICON_PROPS}
      width={size}
      height={size}
      className={`shrink-0 ${className}`.trim()}
      {...props}
    >
      <rect
        x="5.2"
        y="4.5"
        width="2.8"
        height="12.5"
        rx="1.2"
        transform="rotate(35 6.6 10.75)"
      />
      <rect
        x="10.4"
        y="3.8"
        width="2.8"
        height="14.2"
        rx="1.2"
        transform="rotate(35 11.8 10.9)"
      />
      <rect
        x="15.6"
        y="5.5"
        width="2.8"
        height="12.5"
        rx="1.2"
        transform="rotate(35 17 11.75)"
      />
    </svg>
  );
}
