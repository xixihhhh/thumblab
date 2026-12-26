import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, RefreshCw, Sparkles, Upload } from 'lucide-react';
import {
  canvasToRgba,
  createCleanComposerBackdrop,
  extractSharpestVideoFrames,
  renderComposedCover,
  TITLE_PRESETS,
  type VideoFrameCandidate,
} from '../engine/composer';
import { getPlatformSpec } from '../engine/platforms';
import type { ComposerState, PlatformId, RgbaImage } from '../engine/types';
import { COPY, type Lang } from '../i18n';

interface ComposerProps {
  lang: Lang;
  platform: PlatformId;
  state: ComposerState;
  onChangeState: (patch: Partial<ComposerState>) => void;
  sourceMedia: HTMLImageElement | HTMLCanvasElement | null;
  onUploadFile: (file: File) => void;
  onApplyComposed: (rgba: RgbaImage, dataUrl: string) => void;
}

export const Composer: React.FC<ComposerProps> = ({
  lang,
  platform,
  state,
  onChangeState,
  sourceMedia,
  onUploadFile,
  onApplyComposed,
}) => {
  const t = COPY[lang];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [videoFrames, setVideoFrames] = useState<VideoFrameCandidate[]>([]);
  const [bestFrameIdx, setBestFrameIdx] = useState<number>(0);
  const [scanningVideo, setScanningVideo] = useState(false);
  const [activeVideoImg, setActiveVideoImg] = useState<HTMLImageElement | null>(null);
  const [showGuide, setShowGuide] = useState(true);

  const spec = getPlatformSpec(platform);
  const cleanBackdropRef = useRef<HTMLCanvasElement | null>(null);
  if (!cleanBackdropRef.current && typeof document !== 'undefined') {
    cleanBackdropRef.current = createCleanComposerBackdrop();
  }
  const effectiveSource = activeVideoImg ?? sourceMedia ?? cleanBackdropRef.current;

  const previewW = spec.aspectRatio >= 1 ? 960 : 640;
  const previewH = Math.round(previewW / spec.aspectRatio);

  // Re-render composer canvas whenever state/source/platform changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderComposedCover(canvas, effectiveSource, state, previewW, previewH, platform);
  }, [effectiveSource, state, previewW, previewH, platform]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: state.offsetX,
      oy: state.offsetY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = (e.clientX - dragStartRef.current.x) / 600;
    const dy = (e.clientY - dragStartRef.current.y) / 400;
    onChangeState({
      offsetX: Math.max(-0.4, Math.min(0.4, dragStartRef.current.ox + dx)),
      offsetY: Math.max(-0.4, Math.min(0.4, dragStartRef.current.oy + dy)),
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleSyncToAudit = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rgba = canvasToRgba(canvas);
    onApplyComposed(rgba, canvas.toDataURL('image/png'));
  };

  const handleExportMultiRatioPack = () => {
    const ratios: Array<{ name: string; w: number; h: number; hint: PlatformId }> = [
      { name: 'thumblab-16x9-youtube.png', w: 1280, h: 720, hint: 'youtube' },
      { name: 'thumblab-3x4-xhs-douyin.png', w: 1080, h: 1440, hint: 'xiaohongshu' },
      { name: 'thumblab-9x16-tiktok-reels.png', w: 1080, h: 1920, hint: 'tiktok' },
    ];
    ratios.forEach((item, index) => {
      const offscreen = document.createElement('canvas');
      renderComposedCover(offscreen, effectiveSource, state, item.w, item.h, item.hint);
      setTimeout(() => {
        const link = document.createElement('a');
        link.download = item.name;
        link.href = offscreen.toDataURL('image/png');
        link.click();
      }, index * 160);
    });
  };

  const handleVideoPick = async (file: File) => {
    if (!file.type.startsWith('video/')) {
      onUploadFile(file);
      return;
    }
    setScanningVideo(true);
    try {
      const { frames, bestIndex } = await extractSharpestVideoFrames(file, 6);
      setVideoFrames(frames);
      setBestFrameIdx(bestIndex);
      if (frames[bestIndex]) {
        const img = new Image();
        img.onload = () => setActiveVideoImg(img);
        img.src = frames[bestIndex].dataUrl;
      }
    } finally {
      setScanningVideo(false);
    }
  };

  return (
    <div className="composer-layout">
      {/* Left: Interactive Canvas + Video Sharpness Filmstrip */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="toolbar-row">
          <div className="panel-sub mono">
            {spec.ratioLabel} ({previewW}×{previewH}) · {t.composerDragHint}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn-outline"
              onClick={() => setShowGuide((v) => !v)}
            >
              {showGuide ? 'Hide Safe Grid' : 'Show Safe Grid'}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => videoInputRef.current?.click()}
            >
              <Film size={13} />
              <span>{lang === 'zh' ? '视频智能抽帧' : 'Video Frame Grab'}</span>
            </button>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*,image/*,.heic,.heif"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleVideoPick(f);
              }}
            />
          </div>
        </div>

        <div
          className="composer-canvas-stage"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) void handleVideoPick(f);
          }}
        >
          <canvas ref={canvasRef} />
          {showGuide && (
            <div className="safezone-overlay">
              {spec.safeZones.map((z) => (
                <div
                  key={z.id}
                  className={`sz-box ${z.severity === 'critical' ? 'fail' : 'warn'}`}
                  style={{
                    left: `${z.rect.x * 100}%`,
                    top: `${z.rect.y * 100}%`,
                    width: `${z.rect.w * 100}%`,
                    height: `${z.rect.h * 100}%`,
                    opacity: 0.72,
                    justifyContent: z.rect.x > 0.55 ? 'flex-end' : 'flex-start',
                    overflow: 'visible',
                  }}
                >
                  <span className="sz-tag mono">
                    {lang === 'zh' ? z.labelZh.slice(0, 12) : z.label.replace(/^YouTube\s+/i, '')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-primary" onClick={handleExportMultiRatioPack}>
            <Download size={13} />
            <span>{t.composerExportPack}</span>
          </button>
          <button type="button" className="btn-outline" onClick={handleSyncToAudit}>
            <Sparkles size={13} />
            <span>{t.composerApplyToAudit}</span>
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => onChangeState({ offsetX: 0, offsetY: 0, zoom: 1.04 })}
          >
            <RefreshCw size={13} />
            <span>{lang === 'zh' ? '重置构图' : 'Reset Crop'}</span>
          </button>
        </div>

        {scanningVideo && (
          <div className="panel-card mono" style={{ fontSize: 11.5 }}>
            {t.composerVideoScanning}
          </div>
        )}

        {videoFrames.length > 0 && (
          <div className="panel-card">
            <div className="panel-header">
              <span className="panel-title">{t.composerBestFrame}</span>
              <span className="panel-sub mono">LAPLACIAN VARIANCE PEAK</span>
            </div>
            <div className="filmstrip">
              {videoFrames.map((f, i) => (
                <button
                  key={f.timeSec}
                  type="button"
                  className={`filmstrip-item ${i === bestFrameIdx ? 'best' : ''}`}
                  onClick={() => {
                    setBestFrameIdx(i);
                    const img = new Image();
                    img.onload = () => setActiveVideoImg(img);
                    img.src = f.dataUrl;
                  }}
                >
                  <img src={f.dataUrl} alt={`Frame at ${f.timeSec}s`} />
                  <div className="mono" style={{ fontSize: 9.5, padding: '2px 4px' }}>
                    {f.timeSec}s · S{f.sharpness}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className="panel-sub"
          style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}
        >
          <Upload size={12} />
          <span>{t.composerUploadHint}</span>
        </div>
      </div>

      {/* Right: Studio Controls */}
      <div className="panel-card">
        <div className="panel-title">{t.composerPresets}</div>
        <div className="preset-grid">
          {TITLE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`preset-btn ${state.preset === p.id ? 'active' : ''}`}
              onClick={() => onChangeState({ preset: p.id })}
            >
              <span style={{ fontWeight: 600, fontSize: 11.5 }}>
                {lang === 'zh' ? p.nameZh : p.nameEn}
              </span>
              <span className="mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? p.tagZh : p.tagEn}
              </span>
            </button>
          ))}
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>{t.composerTitleField}</span>
          </div>
          <input
            className="text-field"
            value={state.title}
            onChange={(e) => onChangeState({ title: e.target.value })}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>{t.composerSubField}</span>
          </div>
          <input
            className="text-field"
            value={state.subtitle}
            onChange={(e) => onChangeState({ subtitle: e.target.value })}
          />
        </div>

        {state.preset === 'data-metric' && (
          <div className="control-group">
            <div className="control-label">
              <span>{t.composerMetricField}</span>
            </div>
            <input
              className="text-field mono"
              value={state.metricValue}
              onChange={(e) => onChangeState({ metricValue: e.target.value })}
            />
          </div>
        )}

        <div className="control-group">
          <div className="control-label">
            <span>{t.composerZoom}</span>
            <span className="mono">{Math.round(state.zoom * 100)}%</span>
          </div>
          <input
            type="range"
            className="range-input"
            min={1}
            max={2.2}
            step={0.02}
            value={state.zoom}
            onChange={(e) => onChangeState({ zoom: Number(e.target.value) })}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>{t.composerRimGlow}</span>
            <span className="mono">{state.rimGlow}%</span>
          </div>
          <input
            type="range"
            className="range-input"
            min={0}
            max={100}
            value={state.rimGlow}
            onChange={(e) => onChangeState({ rimGlow: Number(e.target.value) })}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>{t.composerVignette}</span>
            <span className="mono">{state.vignette}%</span>
          </div>
          <input
            type="range"
            className="range-input"
            min={0}
            max={100}
            value={state.vignette}
            onChange={(e) => onChangeState({ vignette: Number(e.target.value) })}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>{t.composerBgBlur}</span>
            <span className="mono">{state.bgBlur}%</span>
          </div>
          <input
            type="range"
            className="range-input"
            min={0}
            max={100}
            value={state.bgBlur}
            onChange={(e) => onChangeState({ bgBlur: Number(e.target.value) })}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>{t.composerContrast}</span>
            <span className="mono">+{state.contrastBoost}%</span>
          </div>
          <input
            type="range"
            className="range-input"
            min={0}
            max={100}
            value={state.contrastBoost}
            onChange={(e) => onChangeState({ contrastBoost: Number(e.target.value) })}
          />
        </div>

        <div>
          <label className="toggle-row">
            <span>{t.composerBorderRim}</span>
            <input
              type="checkbox"
              checked={state.borderRim}
              onChange={(e) => onChangeState({ borderRim: e.target.checked })}
            />
          </label>
          <label className="toggle-row">
            <span>{t.composerSafeLock}</span>
            <input
              type="checkbox"
              checked={state.safeZoneLock}
              onChange={(e) => onChangeState({ safeZoneLock: e.target.checked })}
            />
          </label>
          <label className="toggle-row">
            <span>{t.composerCallout}</span>
            <input
              type="checkbox"
              checked={state.calloutEnabled}
              onChange={(e) => onChangeState({ calloutEnabled: e.target.checked })}
            />
          </label>
          {state.calloutEnabled && (
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <input
                className="text-field mono"
                value={state.calloutText}
                onChange={(e) => onChangeState({ calloutText: e.target.value })}
              />
              <button
                type="button"
                className="btn-outline"
                onClick={() => onChangeState({ arrowEnabled: !state.arrowEnabled })}
              >
                {t.composerArrow}: {state.arrowEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
