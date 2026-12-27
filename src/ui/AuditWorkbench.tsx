import React, { useEffect, useRef, useState } from 'react';
import { analyzeSquintLegibility } from '../engine/auditor';
import { drawRgbaToCanvas } from '../engine/composer';
import { computeSobelEdgeMap, cropCoverRgba } from '../engine/image-ops';
import { ALL_PLATFORM_IDS, getPlatformSpec } from '../engine/platforms';
import { simulateVisionRgba, VISION_MODE_META, type VisionMode } from '../engine/vision-sim';
import type {
  PlatformAuditResult,
  PlatformId,
  RgbaImage,
} from '../engine/types';
import { COPY, type Lang } from '../i18n';
import { VisionFilterBar } from './VisionFilterBar';

interface AuditWorkbenchProps {
  lang: Lang;
  platform: PlatformId;
  onSelectPlatform: (p: PlatformId) => void;
  visionMode: VisionMode;
  onChangeVisionMode: (m: VisionMode) => void;
  coverRgba: RgbaImage;
  coverUrl: string;
  auditByPlatform: Record<PlatformId, PlatformAuditResult>;
}

export const AuditWorkbench: React.FC<AuditWorkbenchProps> = ({
  lang,
  platform,
  onSelectPlatform,
  visionMode,
  onChangeVisionMode,
  coverRgba,
  coverUrl,
  auditByPlatform,
}) => {
  const t = COPY[lang];
  const [rightMode, setRightMode] = useState<'squint' | 'edges'>('squint');
  const squintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const xrayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const spec = getPlatformSpec(platform);
  const current = auditByPlatform[platform];

  useEffect(() => {
    const cropped = cropCoverRgba(coverRgba, spec.aspectRatio, 360);
    const simulatedCropped =
      visionMode === 'normal' ? cropped : simulateVisionRgba(cropped, visionMode);

    if (xrayCanvasRef.current) {
      drawRgbaToCanvas(xrayCanvasRef.current, simulatedCropped);
    }

    const canvas = squintCanvasRef.current;
    if (!canvas) return;

    if (rightMode === 'squint') {
      const { squintImage } = analyzeSquintLegibility(simulatedCropped);
      drawRgbaToCanvas(canvas, squintImage);
    } else {
      const edges = computeSobelEdgeMap(simulatedCropped);
      const heat = new Uint8ClampedArray(simulatedCropped.width * simulatedCropped.height * 4);
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const p = i * 4;
        if (e >= 42) {
          // Signal Vermilion hot edges
          heat[p] = 239;
          heat[p + 1] = 68;
          heat[p + 2] = 68;
          heat[p + 3] = 255;
        } else if (e >= 22) {
          // Signal Amber mid-edges
          heat[p] = 245;
          heat[p + 1] = 158;
          heat[p + 2] = 11;
          heat[p + 3] = 255;
        } else {
          // Obsidian floor
          heat[p] = 18;
          heat[p + 1] = 18;
          heat[p + 2] = 22;
          heat[p + 3] = 255;
        }
      }
      drawRgbaToCanvas(canvas, {
        width: simulatedCropped.width,
        height: simulatedCropped.height,
        data: heat,
      });
    }
  }, [coverRgba, spec.aspectRatio, rightMode, visionMode]);

  return (
    <>
      <VisionFilterBar lang={lang} mode={visionMode} onChangeMode={onChangeVisionMode} />

      <div className="audit-split">
        {/* Safe-Zone X-Ray Canvas */}
        <div className="panel-card">
          <div className="panel-header">
            <div>
              <div className="panel-title">
                {t.xrayTitle} · {lang === 'zh' ? spec.nameZh : spec.name}
              </div>
              <div className="panel-sub">{t.xraySubtitle}</div>
            </div>
            <span className="brand-badge mono">
              {spec.ratioLabel} · MAX {current.maxOcclusionPercent}%
            </span>
          </div>

          <div
            className="thumb-box"
            style={{
              aspectRatio: `${spec.aspectRatio}`,
              maxHeight: 340,
              margin: '0 auto',
              border: '1px solid var(--hairline-strong)',
            }}
          >
            {visionMode === 'normal' ? (
              <img src={coverUrl} alt="Safe-Zone X-Ray" className="thumb-media" />
            ) : (
              <canvas
                ref={xrayCanvasRef}
                aria-label={`Safe-Zone X-Ray (${VISION_MODE_META[visionMode].labelEn})`}
                className="thumb-media"
              />
            )}
            {spec.secondaryCrop && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${spec.secondaryCrop.rect.x * 100}%`,
                  width: `${spec.secondaryCrop.rect.w * 100}%`,
                  borderLeft: '1.5px dashed #FAFAFA',
                  borderRight: '1.5px dashed #FAFAFA',
                  zIndex: 6,
                }}
              />
            )}
            <div className="safezone-overlay">
              {current.findings.map((f) => (
                <div
                  key={f.zoneId}
                  className={`sz-box ${f.status}`}
                  style={{
                    left: `${f.rect.x * 100}%`,
                    top: `${f.rect.y * 100}%`,
                    width: `${f.rect.w * 100}%`,
                    height: `${f.rect.h * 100}%`,
                  }}
                >
                  <span className="sz-tag mono">
                    {f.occlusionPercent}%<span className="sz-detail"> · {f.status.toUpperCase()}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Dark / Light Border Melt Check Strip */}
          <div className="border-melt-strip">
            <div className="melt-box" style={{ background: '#0F0F0F', color: '#FAFAFA' }}>
              <img
                src={coverUrl}
                alt="Dark feed border test"
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  objectFit: 'cover',
                  borderRadius: 4,
                }}
              />
              <div
                className="mono"
                style={{
                  fontSize: 10.5,
                  color: current.contrast.darkModeMeltRisk ? '#EF4444' : '#22C55E',
                }}
              >
                DARK {current.contrast.darkFeedBorderContrast}:1 ·{' '}
                {current.contrast.darkModeMeltRisk ? 'MELT RISK' : 'CLEAN POP'}
              </div>
            </div>

            <div className="melt-box" style={{ background: '#FFFFFF', color: '#111113' }}>
              <img
                src={coverUrl}
                alt="Light feed border test"
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  objectFit: 'cover',
                  borderRadius: 4,
                }}
              />
              <div
                className="mono"
                style={{
                  fontSize: 10.5,
                  color: current.contrast.lightModeMeltRisk ? '#D97706' : '#16A34A',
                }}
              >
                LIGHT {current.contrast.lightFeedBorderContrast}:1 ·{' '}
                {current.contrast.lightModeMeltRisk ? 'WASHED EDGE' : 'CLEAN POP'}
              </div>
            </div>
          </div>
        </div>

        {/* 120px Mobile Squint-Test + Edge Density Heatmap */}
        <div className="panel-card">
          <div className="panel-header">
            <div>
              <div className="panel-title">{t.squintTitle}</div>
              <div className="panel-sub">{t.squintSubtitle}</div>
            </div>
            <div className="pill-group">
              <button
                type="button"
                className={`pill-btn ${rightMode === 'squint' ? 'active' : ''}`}
                onClick={() => setRightMode('squint')}
              >
                {t.squintBlurView}
              </button>
              <button
                type="button"
                className={`pill-btn ${rightMode === 'edges' ? 'active' : ''}`}
                onClick={() => setRightMode('edges')}
              >
                {t.edgeHeatmap}
              </button>
            </div>
          </div>

          <div className="squint-preview-wrap">
            <canvas
              ref={squintCanvasRef}
              style={{
                width: rightMode === 'squint' ? 148 : '100%',
                maxWidth: 260,
                height: 'auto',
                borderRadius: 5,
                border: '1px solid var(--hairline-strong)',
                imageRendering: rightMode === 'squint' ? 'auto' : 'pixelated',
              }}
            />
            <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>
              {rightMode === 'squint'
                ? `120PX PHONE GLANCE (σ=1.85 GAUSSIAN${visionMode !== 'normal' ? ` · ${VISION_MODE_META[visionMode].shortEn.toUpperCase()}` : ''})`
                : `SOBEL HIGH-CONTRAST EDGE MAP${visionMode !== 'normal' ? ` · ${VISION_MODE_META[visionMode].shortEn.toUpperCase()}` : ''}`}
            </span>
          </div>

          <div className="meter-list" style={{ marginTop: 4 }}>
            <div className="meter-row">
              <div className="meter-head">
                <span>{lang === 'zh' ? '视觉焦点对比度' : 'Focal Contrast (P95–P05)'}</span>
                <span className="mono">{current.squint.focalContrast}/100</span>
              </div>
              <div className="meter-track">
                <div
                  className={`meter-fill ${
                    current.squint.focalContrast >= 70
                      ? 'pass'
                      : current.squint.focalContrast >= 48
                      ? 'warn'
                      : 'fail'
                  }`}
                  style={{ width: `${current.squint.focalContrast}%` }}
                />
              </div>
            </div>

            <div className="meter-row">
              <div className="meter-head">
                <span>{lang === 'zh' ? '主体背景分离度' : 'Subject Separation'}</span>
                <span className="mono">{current.squint.subjectSeparation}/100</span>
              </div>
              <div className="meter-track">
                <div
                  className={`meter-fill ${
                    current.squint.subjectSeparation >= 68
                      ? 'pass'
                      : current.squint.subjectSeparation >= 46
                      ? 'warn'
                      : 'fail'
                  }`}
                  style={{ width: `${current.squint.subjectSeparation}%` }}
                />
              </div>
            </div>

            <div className="meter-row">
              <div className="meter-head">
                <span>{lang === 'zh' ? '画面杂乱度熵值 (越低越干净)' : 'Clutter Entropy (Lower = Cleaner)'}</span>
                <span className="mono">{current.squint.clutterEntropy}/100</span>
              </div>
              <div className="meter-track">
                <div
                  className={`meter-fill ${
                    current.squint.clutterEntropy <= 54
                      ? 'pass'
                      : current.squint.clutterEntropy <= 70
                      ? 'warn'
                      : 'fail'
                  }`}
                  style={{ width: `${current.squint.clutterEntropy}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* All 8 Platforms Score Matrix */}
      <div className="panel-card">
        <div className="panel-header">
          <div className="panel-title">{t.matrixHeading}</div>
          <span className="panel-sub mono">CLICK PLATFORM TO INSPECT</span>
        </div>
        <div className="matrix-grid">
          {ALL_PLATFORM_IDS.map((pid) => {
            const pSpec = getPlatformSpec(pid);
            const r = auditByPlatform[pid];
            const color =
              r.grade === 'S' || r.grade === 'A'
                ? 'var(--signal-emerald)'
                : r.grade === 'B'
                ? 'var(--signal-amber)'
                : 'var(--signal-vermilion)';
            return (
              <button
                key={pid}
                type="button"
                className={`matrix-cell ${platform === pid ? 'active' : ''}`}
                onClick={() => onSelectPlatform(pid)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontSize: 12 }}>
                    {lang === 'zh' ? pSpec.shortNameZh : pSpec.shortName}
                  </span>
                  <span className="mono" style={{ fontWeight: 800, fontSize: 14, color }}>
                    {r.grade}
                  </span>
                </div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                  {r.score}/100 · {pSpec.ratioLabel}
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 10,
                    color: r.failedZones > 0 ? 'var(--signal-vermilion)' : 'var(--ink-muted)',
                  }}
                >
                  {r.failedZones > 0
                    ? `${r.failedZones} FAIL · ${r.maxOcclusionPercent}%`
                    : `MAX ${r.maxOcclusionPercent}% OCC`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
