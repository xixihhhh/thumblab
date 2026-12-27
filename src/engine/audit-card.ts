import type { AuditReport, PlatformAuditResult, PlatformId } from './types.js';
import { getPlatformSpec } from './platforms.js';
import type { Lang } from './privacy-audit.js';

export interface AuditCardSpec {
  width: number;
  height: number;
  fileName: string;
  platformId: PlatformId;
  platformTitle: string;
  ratioLabel: string;
  grade: string;
  score: number;
  overallGrade: string;
  overallScore: number;
  metrics: Array<{
    label: string;
    valueText: string;
    pct: number;
    tone: 'pass' | 'warn' | 'fail';
  }>;
  findings: Array<{
    label: string;
    occlusionPercent: number;
    status: 'pass' | 'warn' | 'fail';
  }>;
  platformStrip: Array<{
    id: PlatformId;
    label: string;
    grade: string;
    score: number;
    active: boolean;
    tone: 'pass' | 'warn' | 'fail';
  }>;
}

export function gradeToTone(grade: string): 'pass' | 'warn' | 'fail' {
  if (grade === 'S' || grade === 'A') return 'pass';
  if (grade === 'B') return 'warn';
  return 'fail';
}

/**
 * Pure deterministic layout specification for the 1-Click Shareable Mobile/Desktop
 * Safe-Zone Audit Report Card PNG (1200x675).
 */
export function buildAuditCardSpec(
  report: AuditReport,
  platformId: PlatformId,
  lang: Lang,
): AuditCardSpec {
  const result: PlatformAuditResult =
    report.platforms.find((p) => p.platformId === platformId) ?? report.platforms[0];

  const platformTitle = lang === 'zh' ? result.platformNameZh : result.platformName;
  const fileName = `thumblab-audit-${result.platformId}-grade-${result.grade.toLowerCase()}.png`;

  const metrics: AuditCardSpec['metrics'] = [
    {
      label: lang === 'zh' ? '安全区净空' : 'Safe-Zone Clearance',
      valueText: `${result.safeZoneScore}/100`,
      pct: Math.max(0, Math.min(100, result.safeZoneScore)),
      tone: result.safeZoneScore >= 85 ? 'pass' : result.safeZoneScore >= 65 ? 'warn' : 'fail',
    },
    {
      label: lang === 'zh' ? '120px 眯眼可读性' : '120px Squint Legibility',
      valueText: `${result.squint.score}/100`,
      pct: Math.max(0, Math.min(100, result.squint.score)),
      tone: result.squint.status,
    },
    {
      label: lang === 'zh' ? 'WCAG 明暗对比' : 'WCAG 2.1 Contrast',
      valueText: `${result.contrast.foregroundWcagRatio}:1 (${result.contrast.foregroundLevel})`,
      pct: Math.min(100, Math.round((result.contrast.foregroundWcagRatio / 10) * 100)),
      tone:
        result.contrast.foregroundLevel === 'AAA'
          ? 'pass'
          : result.contrast.foregroundLevel === 'AA'
          ? 'warn'
          : 'fail',
    },
    {
      label: lang === 'zh' ? '深色模式边缘分离' : 'Dark-Mode Border Pop',
      valueText: `${result.contrast.darkFeedBorderContrast}:1`,
      pct: Math.min(100, Math.round((result.contrast.darkFeedBorderContrast / 5) * 100)),
      tone: result.contrast.darkModeMeltRisk ? 'fail' : 'pass',
    },
  ];

  const findings = result.findings.slice(0, 4).map((f) => ({
    label: lang === 'zh' ? f.labelZh : f.label,
    occlusionPercent: f.occlusionPercent,
    status: f.status,
  }));

  const platformStrip = report.platforms.map((p) => ({
    id: p.platformId,
    label: lang === 'zh' ? getPlatformSpec(p.platformId).shortNameZh : getPlatformSpec(p.platformId).shortName,
    grade: p.grade,
    score: p.score,
    active: p.platformId === result.platformId,
    tone: gradeToTone(p.grade),
  }));

  return {
    width: 1200,
    height: 675,
    fileName,
    platformId: result.platformId,
    platformTitle,
    ratioLabel: result.ratioLabel,
    grade: result.grade,
    score: result.score,
    overallGrade: report.overallGrade,
    overallScore: report.overallScore,
    metrics,
    findings,
    platformStrip,
  };
}
