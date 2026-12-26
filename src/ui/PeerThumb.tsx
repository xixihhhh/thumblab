import React from 'react';
import type { PeerCard } from '../engine/types';

/** Crisp procedural creator thumbnail SVG so competitor feed grids feel realistic & studio-grade. */
export const PeerThumb: React.FC<{ card: PeerCard; aspect: number }> = ({ card, aspect }) => {
  const [c0, c1, c2] = card.palette;
  const isLight = card.style === 'editorial';
  const ink = isLight ? '#111113' : '#FAFAFA';
  const w = 320;
  const h = Math.round(w / aspect);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="thumb-media"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={card.titleEn}
    >
      <defs>
        <linearGradient id={`bg-${card.id}-${h}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c0} />
          <stop offset="55%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>
      <rect width={w} height={h} fill={`url(#bg-${card.id}-${h})`} />

      {card.style === 'tech' && (
        <>
          <rect x={w * 0.56} y={h * 0.16} width={w * 0.34} height={h * 0.66} rx="8" fill="#09090B" stroke="#52525B" strokeWidth="2" />
          <circle cx={w * 0.73} cy={h * 0.49} r={Math.min(w, h) * 0.18} fill={card.accent} fillOpacity="0.9" />
          <circle cx={w * 0.73} cy={h * 0.49} r={Math.min(w, h) * 0.08} fill="#09090B" />
        </>
      )}

      {card.style === 'chart' && (
        <>
          <path
            d={`M ${w * 0.1} ${h * 0.78} L ${w * 0.34} ${h * 0.66} L ${w * 0.55} ${h * 0.52} L ${w * 0.74} ${h * 0.32} L ${w * 0.9} ${h * 0.18}`}
            fill="none"
            stroke={card.accent}
            strokeWidth="4"
          />
          <circle cx={w * 0.9} cy={h * 0.18} r="6" fill={card.accent} />
        </>
      )}

      {card.style === 'split' && (
        <>
          <rect x={w * 0.5} y="0" width={w * 0.5} height={h} fill="#09090B" fillOpacity="0.48" />
          <line x1={w * 0.5} y1="0" x2={w * 0.5} y2={h} stroke="#FAFAFA" strokeWidth="2" />
          <circle cx={w * 0.28} cy={h * 0.56} r={Math.min(w, h) * 0.18} fill="#27272A" stroke="#FAFAFA" strokeWidth="2" />
          <circle cx={w * 0.74} cy={h * 0.56} r={Math.min(w, h) * 0.18} fill="#18181B" stroke={card.accent} strokeWidth="2.5" />
        </>
      )}

      {card.style === 'editorial' && (
        <>
          <rect x={w * 0.08} y={h * 0.12} width={w * 0.84} height={h * 0.76} fill="none" stroke="#111113" strokeWidth="1.5" />
          <rect x={w * 0.62} y={h * 0.22} width={w * 0.22} height={h * 0.52} fill={card.accent} />
        </>
      )}

      {(card.style === 'warm' || card.style === 'vlog' || card.style === 'studio' || card.style === 'minimal') && (
        <>
          <circle cx={w * 0.74} cy={h * 0.45} r={Math.min(w, h) * 0.26} fill={card.accent} fillOpacity="0.22" />
          <circle cx={w * 0.74} cy={h * 0.45} r={Math.min(w, h) * 0.14} fill={card.accent} fillOpacity="0.88" />
          <rect x={w * 0.1} y={h * 0.62} width={w * 0.34} height="5" fill={ink} fillOpacity="0.25" />
        </>
      )}

      {/* Bold focal kicker pill */}
      <rect x={w * 0.08} y={h * 0.15} width={Math.max(88, card.badgeText.length * 10 + 20)} height="24" rx="3" fill={card.accent} />
      <text
        x={w * 0.08 + 10}
        y={h * 0.15 + 16}
        fill={card.accent === '#FAFAFA' || card.accent === '#FBBF24' || card.accent === '#EAB308' || card.accent === '#F59E0B' ? '#09090B' : '#FAFAFA'}
        fontFamily="ui-monospace, monospace"
        fontSize="11.5"
        fontWeight="800"
      >
        {card.badgeText}
      </text>

      <text
        x={w * 0.08}
        y={h * 0.48}
        fill={ink}
        fontFamily="Inter, system-ui, sans-serif"
        fontSize={h > 260 ? '26' : '22'}
        fontWeight="900"
      >
        {card.tagEn}
      </text>
    </svg>
  );
};
