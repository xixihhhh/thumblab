import React, { useRef, useState } from 'react';
import {
  Check,
  Crown,
  Download,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  compareThumbnails,
  type ArenaCandidateInput,
  type ArenaComparisonResult,
  type ArenaDimensionKey,
  type ArenaSlotId,
} from '../engine/ab-arena';
import { ALL_PLATFORM_IDS, getPlatformSpec } from '../engine/platforms';
import type { FeedTheme, PlatformId, RgbaImage } from '../engine/types';
import { COPY, type Lang } from '../i18n';
import { downloadArenaVerdictCardPng } from './arena-card-export';

export interface ArenaSlotItem {
  id: ArenaSlotId;
  label: string;
  rgba: RgbaImage;
  url: string;
}

interface CoverArenaProps {
  lang: Lang;
  appTheme: FeedTheme;
  feedTheme: FeedTheme;
  title: string;
  platform: PlatformId;
  scope: PlatformId | 'all';
  onChangeScope: (scope: PlatformId | 'all') => void;
  slots: ArenaSlotItem[];
  activeSlot: ArenaSlotId;
  onSelectActiveSlot: (id: ArenaSlotId) => void;
  onUploadToSlot: (id: ArenaSlotId, file: File) => void;
  onAddSlotC: () => void;
  onRemoveSlotC: () => void;
  onPromoteSlot: (slot: ArenaSlotItem) => void;
}

const DIM_LABELS: Record<ArenaDimensionKey, { en: string; zh: string }> = {
  safeZone: { en: 'Safe-Zone', zh: '安全区' },
  squint: { en: 'Squint 120px', zh: '120px 眯眼' },
  wcag: { en: 'WCAG Contrast', zh: 'WCAG 对比' },
  darkPop: { en: 'Dark-Melt Pop', zh: '深色防融边' },
};

export const CoverArena: React.FC<CoverArenaProps> = ({
  lang,
  appTheme,
  feedTheme,
  title,
  scope,
  onChangeScope,
  slots,
  activeSlot,
  onSelectActiveSlot,
  onUploadToSlot,
  onAddSlotC,
  onRemoveSlotC,
  onPromoteSlot,
}) => {
  const t = COPY[lang];
  const [dragOverSlot, setDragOverSlot] = useState<ArenaSlotId | null>(null);
  const [exportedVerdict, setExportedVerdict] = useState(false);
  const inputRefs = useRef<Partial<Record<ArenaSlotId, HTMLInputElement | null>>>({});

  const candidates: ArenaCandidateInput[] = slots.map((s) => ({
    id: s.id,
    label: s.label,
    image: s.rgba,
    title,
  }));

  const comparison: ArenaComparisonResult = compareThumbnails(candidates, {
    platforms: [...ALL_PLATFORM_IDS],
    focusPlatform: scope,
    title,
    theme: feedTheme,
    lang,
  });

  const rankBySlot = Object.fromEntries(
    comparison.ranked.map((r) => [r.id, r]),
  ) as Record<ArenaSlotId, ArenaComparisonResult['ranked'][number]>;

  const hasSlotC = slots.some((s) => s.id === 'C');

  const handleExportVerdict = async () => {
    const urlMap: Partial<Record<ArenaSlotId, string>> = {};
    for (const s of slots) {
      urlMap[s.id] = s.url;
    }
    try {
      await downloadArenaVerdictCardPng(comparison, urlMap, lang, appTheme);
      setExportedVerdict(true);
      window.setTimeout(() => setExportedVerdict(false), 2200);
    } catch {
      // handled gracefully
    }
  };

  return (
    <div className="arena-shell">
      {/* Arena Scope & Actions Toolbar */}
      <div className="toolbar-row">
        <div className="platform-strip" role="tablist" aria-label="Arena platform scope">
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'all'}
            className={`platform-chip ${scope === 'all' ? 'active' : ''}`}
            onClick={() => onChangeScope('all')}
          >
            <span className="status-dot pass" />
            <span>{t.arenaAllPlatforms}</span>
            <span className="chip-ratio mono">6×</span>
          </button>
          {ALL_PLATFORM_IDS.map((pid) => {
            const pSpec = getPlatformSpec(pid);
            const pw = comparison.platformWinners.find((x) => x.platformId === pid);
            return (
              <button
                key={pid}
                type="button"
                role="tab"
                aria-selected={scope === pid}
                className={`platform-chip ${scope === pid ? 'active' : ''}`}
                onClick={() => onChangeScope(pid)}
              >
                <span>{lang === 'zh' ? pSpec.shortNameZh : pSpec.shortName}</span>
                <span className="chip-ratio mono">
                  {pw ? (pw.isTie ? 'TIE' : pw.winnerId) : pSpec.ratioLabel}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {!hasSlotC ? (
            <button
              type="button"
              className="btn-outline"
              data-arena-add-c
              onClick={onAddSlotC}
            >
              <Plus size={13} />
              <span>{t.arenaAddC}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-outline"
              data-arena-remove-c
              onClick={onRemoveSlotC}
            >
              <Trash2 size={13} />
              <span>{t.arenaRemoveC}</span>
            </button>
          )}
          <button
            type="button"
            className="btn-primary"
            data-arena-export-verdict
            onClick={() => void handleExportVerdict()}
          >
            {exportedVerdict ? <Check size={13} /> : <Download size={13} />}
            <span>{exportedVerdict ? t.arenaVerdictExported : t.arenaExportVerdict}</span>
          </button>
        </div>
      </div>

      {/* Verdict Summary Banner */}
      <div className="arena-verdict-banner">
        <div className="arena-verdict-left">
          <span className="arena-winner-pill mono">
            <Crown size={12} />
            <span>
              {t.arenaWinnerBadge} · {comparison.winnerId}
            </span>
          </span>
          <span className="arena-verdict-summary">
            {lang === 'zh' ? comparison.summaryZh : comparison.summaryEn}
          </span>
        </div>
        <span className="arena-paste-hint mono">
          {lang === 'zh'
            ? `粘贴目标: 槽位 ${activeSlot} (⌘V / 拖拽替换)`
            : `PASTE TARGET: SLOT ${activeSlot} (⌘V / DROP)`}
        </span>
      </div>

      {/* Side-by-Side Candidate Battle Grid */}
      <div className={`arena-grid cols-${slots.length}`}>
        {slots.map((slot) => {
          const rankInfo = rankBySlot[slot.id];
          const isArmed = activeSlot === slot.id;
          const isDragOver = dragOverSlot === slot.id;
          const winSet = new Set(rankInfo.dimensionWins);
          const gradeColor =
            rankInfo.grade === 'S' || rankInfo.grade === 'A'
              ? 'var(--signal-emerald)'
              : rankInfo.grade === 'B'
              ? 'var(--signal-amber)'
              : 'var(--signal-vermilion)';

          const metricRows: Array<{
            key: ArenaDimensionKey;
            valueText: string;
            pct: number;
            isRisk: boolean;
          }> = [
            {
              key: 'safeZone',
              valueText: `${rankInfo.dimensions.safeZone}/100`,
              pct: rankInfo.dimensions.safeZone,
              isRisk: rankInfo.dimensions.safeZone < 65,
            },
            {
              key: 'squint',
              valueText: `${rankInfo.dimensions.squint}/100`,
              pct: rankInfo.dimensions.squint,
              isRisk: rankInfo.dimensions.squint < 58,
            },
            {
              key: 'wcag',
              valueText: `${rankInfo.dimensions.wcag}:1`,
              pct: Math.min(100, Math.round((rankInfo.dimensions.wcag / 10) * 100)),
              isRisk: rankInfo.dimensions.wcag < 4.5,
            },
            {
              key: 'darkPop',
              valueText: rankInfo.dimensions.darkMeltRisk
                ? `${rankInfo.dimensions.darkPop}:1 MELT`
                : `${rankInfo.dimensions.darkPop}:1`,
              pct: Math.min(100, Math.round((rankInfo.dimensions.darkPop / 5) * 100)),
              isRisk: rankInfo.dimensions.darkMeltRisk,
            },
          ];

          return (
            <article
              key={slot.id}
              data-arena-slot={slot.id}
              className={`arena-card ${rankInfo.isWinner ? 'is-winner' : ''} ${
                isArmed ? 'is-armed' : ''
              } ${isDragOver ? 'is-dragover' : ''}`}
              onClick={() => onSelectActiveSlot(slot.id)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverSlot(slot.id);
              }}
              onDragLeave={() => setDragOverSlot((prev) => (prev === slot.id ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverSlot(null);
                const f = e.dataTransfer.files?.[0];
                if (f) onUploadToSlot(slot.id, f);
              }}
            >
              <div className="arena-card-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="arena-slot-letter mono">{slot.id}</span>
                  {rankInfo.isWinner ? (
                    <span className="arena-winner-pill mono">
                      <Crown size={11} />
                      <span>{t.arenaWinnerBadge}</span>
                    </span>
                  ) : (
                    <span className="arena-rank-pill mono">#{rankInfo.rank}</span>
                  )}
                </div>

                <span
                  className={`arena-delta-pill mono ${
                    rankInfo.isWinner ? 'is-win' : 'is-trail'
                  }`}
                >
                  {lang === 'zh' ? rankInfo.deltaLabelZh : rankInfo.deltaLabelEn}
                </span>
              </div>

              {/* Cover Thumbnail Stage */}
              <div className="arena-thumb-wrap">
                <img src={slot.url} alt={`Cover ${slot.id}`} className="arena-thumb-img" />
                {isArmed && (
                  <span className="arena-armed-tag mono">
                    {lang === 'zh' ? '⌘V 粘贴到此槽' : '⌘V TARGET'}
                  </span>
                )}
              </div>

              {/* Score + Grade + Label */}
              <div className="arena-score-row">
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span className="arena-grade mono" style={{ color: gradeColor }}>
                    {rankInfo.grade}
                  </span>
                  <span className="arena-score mono">
                    {rankInfo.score}
                    <small>/100</small>
                  </span>
                </div>
                <span className="arena-slot-name" title={slot.label}>
                  {slot.label}
                </span>
              </div>

              {/* Per-Dimension Win Highlights */}
              {rankInfo.dimensionWins.length > 0 && (
                <div className="arena-dim-wins">
                  {rankInfo.dimensionWins.map((dk) => (
                    <span key={dk} className="arena-dim-win-chip mono">
                      <Sparkles size={10} />
                      <span>
                        {lang === 'zh' ? DIM_LABELS[dk].zh : DIM_LABELS[dk].en}
                      </span>
                    </span>
                  ))}
                </div>
              )}

              {/* 4 Dimension Comparison Meters */}
              <div className="meter-list">
                {metricRows.map((m) => {
                  const isWin = winSet.has(m.key);
                  return (
                    <div key={m.key} className="meter-row">
                      <div className="meter-head">
                        <span style={isWin ? { color: 'var(--signal-emerald)', fontWeight: 600 } : undefined}>
                          {isWin ? '★ ' : ''}
                          {lang === 'zh' ? DIM_LABELS[m.key].zh : DIM_LABELS[m.key].en}
                        </span>
                        <span
                          className="mono"
                          style={{
                            color: isWin
                              ? 'var(--signal-emerald)'
                              : m.isRisk
                              ? 'var(--signal-vermilion)'
                              : 'var(--ink-primary)',
                            fontWeight: isWin ? 700 : 500,
                          }}
                        >
                          {m.valueText}
                        </span>
                      </div>
                      <div className="meter-track">
                        <div
                          className={`meter-fill ${isWin ? 'pass' : m.isRisk ? 'fail' : 'warn'}`}
                          style={{ width: `${Math.max(4, Math.min(100, m.pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Slot Controls */}
              <div className="arena-card-actions">
                <button
                  type="button"
                  className="btn-outline"
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectActiveSlot(slot.id);
                    inputRefs.current[slot.id]?.click();
                  }}
                >
                  <Upload size={12} />
                  <span>{t.arenaReplaceSlot}</span>
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPromoteSlot(slot);
                  }}
                >
                  <span>{t.arenaSendToFeed}</span>
                </button>
                <input
                  ref={(el) => {
                    inputRefs.current[slot.id] = el;
                  }}
                  type="file"
                  accept="image/*,.heic,.heif"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadToSlot(slot.id, f);
                    e.target.value = '';
                  }}
                />
              </div>
            </article>
          );
        })}
      </div>

      {/* All 8 Platforms Head-to-Head Matrix */}
      <div className="panel-card">
        <div className="panel-header">
          <div className="panel-title">{t.arenaPlatformMatrix}</div>
          <span className="panel-sub mono">
            {lang === 'zh' ? '点击平台聚焦对比' : 'CLICK PLATFORM TO FOCUS'}
          </span>
        </div>
        <div className="matrix-grid">
          {comparison.platformWinners.map((pw) => {
            const isSelected = scope === pw.platformId;
            return (
              <button
                key={pw.platformId}
                type="button"
                className={`matrix-cell ${isSelected ? 'active' : ''}`}
                onClick={() => onChangeScope(isSelected ? 'all' : pw.platformId)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontSize: 12 }}>
                    {lang === 'zh' ? pw.platformNameZh : pw.platformName}
                  </span>
                  <span
                    className="mono"
                    style={{
                      fontWeight: 800,
                      fontSize: 12.5,
                      color: pw.isTie ? 'var(--signal-amber)' : 'var(--signal-emerald)',
                    }}
                  >
                    {pw.isTie ? 'TIE' : `${pw.winnerId} +${pw.delta}`}
                  </span>
                </div>
                <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-secondary)' }}>
                  {slots.map((s) => `${s.id}:${pw.scores[s.id] ?? 0}`).join(' · ')}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
