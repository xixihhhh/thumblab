import React from 'react';

/** Bespoke geometric contact-sheet viewfinder mark (monochrome + Signal Vermilion focus dot). */
export const ThumbLabLogo: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="2.25" y="2.25" width="19.5" height="19.5" rx="3.5" stroke="currentColor" strokeWidth="1.6" />
    {/* Precision contact-sheet crosshair & safe-zone frame */}
    <path d="M6.5 9V6.5H9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    <path d="M15 6.5H17.5V9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    <path d="M6.5 15V17.5H9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    <path d="M15 17.5H17.5V15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    {/* Pop-out focal rectangle */}
    <rect x="8.75" y="9.25" width="6.5" height="5.5" rx="1" fill="currentColor" />
    {/* Signal Vermilion dead-zone indicator dot */}
    <circle cx="17.25" cy="17.25" r="2.2" fill="#EF4444" />
  </svg>
);
