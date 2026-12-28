import React, { useState } from 'react';
import { Check, Copy, Download, ShieldCheck, Wand2 } from 'lucide-react';
import { THUMBLAB_NPX_BASE } from '../engine/privacy-audit';
import type { AutoFixAction, PlatformAuditResult } from '../engine/types';
import { COPY, type Lang } from '../i18n';

interface InspectorRailProps {
  lang: Lang;
  result: PlatformAuditResult;
  overallScore: number;
  overallGrade: string;
  onApplyFix: (action: AutoFixAction) => void;
  onExportAuditCard: () => Promise<void> | void;
}

export const InspectorRail: React.FC<InspectorRailProps> = ({
  lang,
  result,
  overallScore,
  overallGrade,
  onApplyFix,
  onExportAuditCard,
}) => {
  const t = COPY[lang];
  const [copied, setCopied] = useState(false);
  const [exportState, setExportState] = useState<'idle' | 'saving' | 'saved'>('idle');

  const gradeClass =
    result.grade === 'S' || result.grade === 'A'
      ? 'pass'
      : result.grade === 'B'
      ? 'warn'
      : 'fail';

  const cliCmd = `${THUMBLAB_NPX_BASE} audit cover.png --platform ${result.platformId}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(cliCmd).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleExportCard = async () => {
    if (exportState === 'saving') return;
    setExportState('saving');
    try {
      await onExportAuditCard();
      setExportState('saved');
      window.setTimeout(() => setExportState('idle'), 1800);
    } catch {
      setExportState('idle');
    }
  };

  return (
    <aside className="inspector-pane" aria-label={t.inspectorHeading}>
      {/* Composite layout grade */}
      <div className="grade-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="panel-title">{t.inspectorHeading}</span>
          <span className="brand-badge mono">
            AVG {overallGrade} · {overallScore}
          </span>
        </div>

        <div className="grade-top">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span className={`grade-letter mono ${gradeClass}`}>{result.grade}</span>
            <div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>
                {result.score}
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>/100</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                {lang === 'zh' ? result.platformNameZh : result.platformName}
              </div>
            </div>
          </div>
          <span
            className="mono"
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: '3px 7px',
              borderRadius: 4,
              background:
                gradeClass === 'pass'
                  ? 'var(--signal-emerald-soft)'
                  : gradeClass === 'warn'
                  ? 'var(--signal-amber-soft)'
                  : 'var(--signal-vermilion-soft)',
              color:
                gradeClass === 'pass'
                  ? 'var(--signal-emerald)'
                  : gradeClass === 'warn'
                  ? 'var(--signal-amber)'
                  : 'var(--signal-vermilion)',
            }}
          >
            {result.failedZones > 0
              ? `${result.failedZones} FAIL`
              : result.warnedZones > 0
              ? `${result.warnedZones} WARN`
              : 'PASS'}
          </span>
        </div>

        <div className="panel-sub">{t.overallGrade}</div>
        <div className="meter-list">
          <div className="meter-row">
            <div className="meter-head">
              <span>{t.safeZoneClearance}</span>
              <span className="mono">{result.safeZoneScore}/100</span>
            </div>
            <div className="meter-track">
              <div
                className={`meter-fill ${
                  result.safeZoneScore >= 85
                    ? 'pass'
                    : result.safeZoneScore >= 65
                    ? 'warn'
                    : 'fail'
                }`}
                style={{ width: `${result.safeZoneScore}%` }}
              />
            </div>
          </div>

          <div className="meter-row">
            <div className="meter-head">
              <span>{t.squintLegibility}</span>
              <span className="mono">{result.squint.score}/100</span>
            </div>
            <div className="meter-track">
              <div
                className={`meter-fill ${result.squint.status}`}
                style={{ width: `${result.squint.score}%` }}
              />
            </div>
          </div>

          <div className="meter-row">
            <div className="meter-head">
              <span>{t.wcagContrast}</span>
              <span className="mono">
                {result.contrast.foregroundWcagRatio}:1 ({result.contrast.foregroundLevel})
              </span>
            </div>
            <div className="meter-track">
              <div
                className={`meter-fill ${
                  result.contrast.foregroundLevel === 'AAA'
                    ? 'pass'
                    : result.contrast.foregroundLevel === 'AA'
                    ? 'warn'
                    : 'fail'
                }`}
                style={{
                  width: `${Math.min(100, Math.round((result.contrast.foregroundWcagRatio / 10) * 100))}%`,
                }}
              />
            </div>
          </div>

          <div className="meter-row">
            <div className="meter-head">
              <span>{t.borderSeparation}</span>
              <span
                className="mono"
                style={{
                  color: result.contrast.darkModeMeltRisk
                    ? 'var(--signal-vermilion)'
                    : 'var(--signal-emerald)',
                }}
              >
                {result.contrast.darkFeedBorderContrast}:1
              </span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
              {result.contrast.darkModeMeltRisk ? t.darkMeltWarn : t.darkMeltOk}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn-primary export-card-cta"
          onClick={() => void handleExportCard()}
        >
          {exportState === 'saved' ? <Check size={14} /> : <Download size={14} />}
          <span>{exportState === 'saved' ? t.exportedAuditCard : t.exportAuditCard}</span>
        </button>
      </div>

      {/* Safe-Zone Diagnostic Findings */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div className="panel-title">{t.findingsHeading}</div>
        {result.findings.map((f) => (
          <div key={f.zoneId} className={`finding-card ${f.status}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: 12 }}>
                {lang === 'zh' ? f.labelZh : f.label}
              </span>
              <span
                className="mono"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color:
                    f.status === 'fail'
                      ? 'var(--signal-vermilion)'
                      : f.status === 'warn'
                      ? 'var(--signal-amber)'
                      : 'var(--signal-emerald)',
                }}
              >
                {f.occlusionPercent}%
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
              {lang === 'zh' ? f.messageZh : f.messageEn}
            </div>
          </div>
        ))}
      </div>

      {/* 1-Click Auto-Fix Suggestions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Wand2 size={13} />
          <span>{t.autoFixHeading}</span>
        </div>
        {result.suggestions.map((s) => (
          <div key={s.id} className="fix-card">
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 12 }}>
                {lang === 'zh' ? s.titleZh : s.titleEn}
              </div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
                {lang === 'zh' ? s.detailZh : s.detailEn}
              </div>
            </div>
            <button
              type="button"
              className="btn-outline"
              style={{ flexShrink: 0, height: 26, fontSize: 11 }}
              onClick={() => onApplyFix(s.action)}
            >
              {t.applyFix}
            </button>
          </div>
        ))}
      </div>

      {/* Local-First Privacy & CLI Footer */}
      <div className="cli-box">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            color: 'var(--ink-secondary)',
          }}
        >
          <ShieldCheck size={13} style={{ color: 'var(--signal-emerald)', flexShrink: 0 }} />
          <span>{t.privacyLine}</span>
        </div>
        <div className="cli-code mono">
          <code>{cliCmd}</code>
          <button type="button" onClick={handleCopy} aria-label={t.copyCmd}>
            {copied ? <Check size={12} /> : <Copy size={12} />}
          </button>
        </div>
      </div>
    </aside>
  );
};
