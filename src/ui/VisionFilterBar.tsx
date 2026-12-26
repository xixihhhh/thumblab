import React from 'react';
import { Eye } from 'lucide-react';
import {
  getVisionSvgColorMatrix,
  VISION_MODE_META,
  VISION_MODES,
  type VisionMode,
} from '../engine/vision-sim';
import type { Lang } from '../i18n';

interface VisionFilterBarProps {
  lang: Lang;
  mode: VisionMode;
  onChangeMode: (mode: VisionMode) => void;
}

/**
 * Hidden inline SVG defining exact linearRGB <feColorMatrix> filters matching
 * `src/engine/vision-sim.ts` pixel-for-pixel for live Feed Simulator inspection.
 */
export const VisionSvgFilters: React.FC = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}
  >
    <defs>
      {VISION_MODES.filter((m) => m !== 'normal').map((m) => (
        <filter
          key={m}
          id={`thumblab-vision-${m}`}
          colorInterpolationFilters="linearRGB"
        >
          <feColorMatrix type="matrix" values={getVisionSvgColorMatrix(m)} />
        </filter>
      ))}
    </defs>
  </svg>
);

export const VisionFilterBar: React.FC<VisionFilterBarProps> = ({
  lang,
  mode,
  onChangeMode,
}) => {
  const activeMeta = VISION_MODE_META[mode];

  return (
    <div className="vision-bar" role="region" aria-label={lang === 'zh' ? '专业视觉模拟' : 'Pro Vision Inspector'}>
      <div className="vision-bar-head">
        <span className="vision-bar-label">
          <Eye size={13} />
          <span>{lang === 'zh' ? '视觉模拟' : 'Vision Sim'}</span>
        </span>
        <div className="vision-pills" role="radiogroup" aria-label="Vision simulation modes">
          {VISION_MODES.map((m) => {
            const meta = VISION_MODE_META[m];
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={active}
                data-vision-mode={m}
                className={`vision-pill ${active ? 'active' : ''}`}
                onClick={() => onChangeMode(m)}
                title={lang === 'zh' ? meta.hintZh : meta.hintEn}
              >
                {lang === 'zh' ? meta.shortZh : meta.shortEn}
              </button>
            );
          })}
        </div>
      </div>
      {mode !== 'normal' && (
        <div className="vision-bar-hint mono">
          {lang === 'zh' ? activeMeta.hintZh : activeMeta.hintEn}
        </div>
      )}
    </div>
  );
};
