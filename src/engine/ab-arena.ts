import { auditThumbnail, ENGINE_VERSION, scoreToGrade } from './auditor.js';
import { ALL_PLATFORM_IDS, getPlatformSpec } from './platforms.js';
import type { Lang } from './privacy-audit.js';
import type {
  AuditGrade,
  AuditReport,
  FeedTheme,
  PlatformAuditResult,
  PlatformId,
  RgbaImage,
} from './types.js';

export type ArenaSlotId = 'A' | 'B' | 'C';

export const ARENA_SLOT_IDS: readonly ArenaSlotId[] = ['A', 'B', 'C'] as const;

export type ArenaDimensionKey = 'safeZone' | 'squint' | 'wcag' | 'darkPop';

export const ARENA_DIMENSION_KEYS: readonly ArenaDimensionKey[] = [
  'safeZone',
  'squint',
  'wcag',
  'darkPop',
] as const;

export interface ArenaCandidateInput {
  id: ArenaSlotId;
  label?: string;
  image: RgbaImage;
  title?: string;
}

export interface ArenaCompareOptions {
  /** Platforms to audit. Defaults to all 8 platforms. */
  platforms?: PlatformId[];
  /**
   * Ranking scope: a single PlatformId (e.g. 'youtube') or 'all' (all selected platforms simultaneously).
   * Defaults to 'all' when multiple platforms are audited, or the single platform when 1 is specified.
   */
  focusPlatform?: PlatformId | 'all';
  title?: string;
  theme?: FeedTheme;
  lang?: Lang;
}

export interface ArenaDimensionScores {
  safeZone: number;
  squint: number;
  wcag: number;
  darkPop: number;
  darkMeltRisk: boolean;
}

export interface ArenaCandidateRank {
  id: ArenaSlotId;
  label: string;
  rank: 1 | 2 | 3;
  isWinner: boolean;
  score: number;
  grade: AuditGrade;
  /** Winner's lead over #2 (positive/zero); runner-up's delta vs winner (negative/zero). */
  deltaPoints: number;
  deltaLabelEn: string;
  deltaLabelZh: string;
  dimensions: ArenaDimensionScores;
  /** Exact dimensions where this candidate holds the top metric among competitors. */
  dimensionWins: ArenaDimensionKey[];
  failedZones: number;
  maxOcclusionPercent: number;
  report: AuditReport;
  focusResult: PlatformAuditResult | null;
}

export interface ArenaDimensionLeader {
  dimension: ArenaDimensionKey;
  winnerId: ArenaSlotId;
  value: number;
  isTie: boolean;
}

export interface ArenaPlatformWinner {
  platformId: PlatformId;
  platformName: string;
  platformNameZh: string;
  ratioLabel: string;
  winnerId: ArenaSlotId;
  isTie: boolean;
  delta: number;
  scores: Partial<Record<ArenaSlotId, number>>;
  grades: Partial<Record<ArenaSlotId, AuditGrade>>;
}

export interface ArenaComparisonResult {
  version: string;
  timestamp: string;
  scope: PlatformId | 'all';
  scopeLabelEn: string;
  scopeLabelZh: string;
  platforms: PlatformId[];
  winnerId: ArenaSlotId;
  runnerUpId: ArenaSlotId;
  isTie: boolean;
  ranked: ArenaCandidateRank[];
  dimensionLeaders: Record<ArenaDimensionKey, ArenaDimensionLeader>;
  platformWinners: ArenaPlatformWinner[];
  summaryEn: string;
  summaryZh: string;
}

export interface ArenaVerdictCardSpec {
  width: number;
  height: number;
  fileName: string;
  scopeLabel: string;
  winnerId: ArenaSlotId;
  isTie: boolean;
  summary: string;
  candidates: Array<{
    id: ArenaSlotId;
    label: string;
    rank: 1 | 2 | 3;
    isWinner: boolean;
    score: number;
    grade: AuditGrade;
    deltaBadge: string;
    dimensionWins: ArenaDimensionKey[];
    metrics: Array<{
      key: ArenaDimensionKey;
      label: string;
      valueText: string;
      pct: number;
      isWin: boolean;
      isRisk: boolean;
    }>;
  }>;
  platformWinners: Array<{
    platformId: PlatformId;
    label: string;
    winnerId: ArenaSlotId;
    isTie: boolean;
    scoreText: string;
  }>;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function computeScopeMetrics(
  report: AuditReport,
  scope: PlatformId | 'all',
): {
  score: number;
  grade: AuditGrade;
  dimensions: ArenaDimensionScores;
  failedZones: number;
  maxOcclusionPercent: number;
  focusResult: PlatformAuditResult | null;
} {
  if (scope !== 'all') {
    const match = report.platforms.find((p) => p.platformId === scope) ?? report.platforms[0];
    return {
      score: match.score,
      grade: match.grade,
      dimensions: {
        safeZone: match.safeZoneScore,
        squint: match.squint.score,
        wcag: match.contrast.foregroundWcagRatio,
        darkPop: match.contrast.darkFeedBorderContrast,
        darkMeltRisk: match.contrast.darkModeMeltRisk,
      },
      failedZones: match.failedZones,
      maxOcclusionPercent: match.maxOcclusionPercent,
      focusResult: match,
    };
  }

  const list = report.platforms;
  const n = Math.max(1, list.length);
  const avgSafeZone = Math.round(list.reduce((s, p) => s + p.safeZoneScore, 0) / n);
  const avgSquint = Math.round(list.reduce((s, p) => s + p.squint.score, 0) / n);
  const avgWcag = round1(list.reduce((s, p) => s + p.contrast.foregroundWcagRatio, 0) / n);
  const avgDarkPop = round2(list.reduce((s, p) => s + p.contrast.darkFeedBorderContrast, 0) / n);
  const anyDarkMelt = list.some((p) => p.contrast.darkModeMeltRisk);
  const failedZones = list.reduce((s, p) => s + p.failedZones, 0);
  const maxOcclusionPercent = list.reduce((m, p) => Math.max(m, p.maxOcclusionPercent), 0);

  return {
    score: report.overallScore,
    grade: scoreToGrade(report.overallScore),
    dimensions: {
      safeZone: avgSafeZone,
      squint: avgSquint,
      wcag: avgWcag,
      darkPop: avgDarkPop,
      darkMeltRisk: anyDarkMelt,
    },
    failedZones,
    maxOcclusionPercent,
    focusResult: null,
  };
}

/**
 * Deterministic A/B or A/B/C Head-to-Head Cover Arena evaluator.
 * Scores 2-3 candidates across a single platform or all 8 platforms simultaneously,
 * ranks them with exact delta badges, highlights per-dimension wins, and awards WINNER.
 */
export function compareThumbnails(
  candidates: readonly ArenaCandidateInput[],
  options: ArenaCompareOptions = {},
): ArenaComparisonResult {
  if (candidates.length < 2 || candidates.length > 3) {
    throw new Error(`Cover Arena requires 2 or 3 candidates (received ${candidates.length}).`);
  }

  const platforms: PlatformId[] =
    options.platforms && options.platforms.length > 0
      ? [...options.platforms]
      : [...ALL_PLATFORM_IDS];

  const scope: PlatformId | 'all' =
    options.focusPlatform && options.focusPlatform !== 'all'
      ? platforms.includes(options.focusPlatform)
        ? options.focusPlatform
        : platforms[0]
      : platforms.length === 1
      ? platforms[0]
      : 'all';

  const audited = candidates.map((c, idx) => {
    const report = auditThumbnail(c.image, {
      platforms,
      title: c.title ?? options.title ?? '',
      theme: options.theme ?? 'dark',
      lang: options.lang ?? 'en',
    });
    const scoped = computeScopeMetrics(report, scope);
    return {
      inputIndex: idx,
      id: c.id,
      label: c.label?.trim() || `Cover ${c.id}`,
      report,
      ...scoped,
    };
  });

  // Sort descending by composite score with deterministic multi-dimension tie-breaking
  const sorted = [...audited].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.dimensions.safeZone !== a.dimensions.safeZone) {
      return b.dimensions.safeZone - a.dimensions.safeZone;
    }
    if (b.dimensions.squint !== a.dimensions.squint) {
      return b.dimensions.squint - a.dimensions.squint;
    }
    if (b.dimensions.wcag !== a.dimensions.wcag) {
      return b.dimensions.wcag - a.dimensions.wcag;
    }
    if (b.dimensions.darkPop !== a.dimensions.darkPop) {
      return b.dimensions.darkPop - a.dimensions.darkPop;
    }
    return a.inputIndex - b.inputIndex;
  });

  const top = sorted[0];
  const second = sorted[1];
  const isTie = top.score === second.score;

  // Compute per-dimension leaders across all candidates
  const dimensionLeaders = {} as Record<ArenaDimensionKey, ArenaDimensionLeader>;
  for (const dim of ARENA_DIMENSION_KEYS) {
    const values = sorted.map((c) => ({ id: c.id, val: c.dimensions[dim] }));
    values.sort((x, y) => y.val - x.val);
    const bestVal = values[0].val;
    const tiedTop = values.filter((v) => Math.abs(v.val - bestVal) < 1e-6);
    dimensionLeaders[dim] = {
      dimension: dim,
      winnerId: values[0].id,
      value: bestVal,
      isTie: tiedTop.length > 1,
    };
  }

  const ranked: ArenaCandidateRank[] = sorted.map((entry, idx) => {
    const rank = (idx + 1) as 1 | 2 | 3;
    const isWinner = idx === 0;
    const deltaPoints = isWinner ? entry.score - second.score : entry.score - top.score;

    let deltaLabelEn: string;
    let deltaLabelZh: string;
    if (isWinner) {
      if (deltaPoints > 0) {
        deltaLabelEn = `+${deltaPoints} pts vs ${second.id}`;
        deltaLabelZh = `领先 ${second.id} +${deltaPoints} 分`;
      } else {
        deltaLabelEn = `Tied vs ${second.id} (tiebreak)`;
        deltaLabelZh = `与 ${second.id} 同分（小分胜）`;
      }
    } else if (deltaPoints === 0) {
      deltaLabelEn = `Tied with ${top.id}`;
      deltaLabelZh = `与 ${top.id} 同分`;
    } else {
      deltaLabelEn = `${deltaPoints} pts vs ${top.id}`;
      deltaLabelZh = `落后 ${top.id} ${deltaPoints} 分`;
    }

    const dimensionWins = ARENA_DIMENSION_KEYS.filter((dim) => {
      const leader = dimensionLeaders[dim];
      return !leader.isTie && leader.winnerId === entry.id;
    });

    return {
      id: entry.id,
      label: entry.label,
      rank,
      isWinner,
      score: entry.score,
      grade: entry.grade,
      deltaPoints,
      deltaLabelEn,
      deltaLabelZh,
      dimensions: entry.dimensions,
      dimensionWins,
      failedZones: entry.failedZones,
      maxOcclusionPercent: entry.maxOcclusionPercent,
      report: entry.report,
      focusResult: entry.focusResult,
    };
  });

  // Per-platform winners across all audited platforms
  const platformWinners: ArenaPlatformWinner[] = platforms.map((pid) => {
    const spec = getPlatformSpec(pid);
    const entries = audited
      .map((c) => {
        const pr = c.report.platforms.find((p) => p.platformId === pid)!;
        return { id: c.id, score: pr.score, grade: pr.grade, safeZone: pr.safeZoneScore };
      })
      .sort((a, b) => b.score - a.score || b.safeZone - a.safeZone);

    const scores: Partial<Record<ArenaSlotId, number>> = {};
    const grades: Partial<Record<ArenaSlotId, AuditGrade>> = {};
    for (const e of entries) {
      scores[e.id] = e.score;
      grades[e.id] = e.grade;
    }

    return {
      platformId: pid,
      platformName: spec.shortName,
      platformNameZh: spec.shortNameZh,
      ratioLabel: spec.ratioLabel,
      winnerId: entries[0].id,
      isTie: entries.length > 1 && entries[0].score === entries[1].score,
      delta: entries.length > 1 ? entries[0].score - entries[1].score : 0,
      scores,
      grades,
    };
  });

  const scopeLabelEn =
    scope === 'all'
      ? `All ${platforms.length} Platforms`
      : `${getPlatformSpec(scope).name} (${getPlatformSpec(scope).ratioLabel})`;
  const scopeLabelZh =
    scope === 'all'
      ? `全 ${platforms.length} 平台综合`
      : `${getPlatformSpec(scope).nameZh} (${getPlatformSpec(scope).ratioLabel})`;

  const winner = ranked[0];
  const summaryEn = isTie
    ? `Cover ${winner.id} edges Cover ${second.id} at ${winner.score}/100 on tiebreak (${scopeLabelEn}).`
    : `Cover ${winner.id} wins (${winner.grade} · ${winner.score}/100, +${winner.deltaPoints} pts vs ${second.id}) on ${scopeLabelEn}.`;
  const summaryZh = isTie
    ? `封面 ${winner.id} 与封面 ${second.id} 同为 ${winner.score}/100，凭细节维度险胜（${scopeLabelZh}）。`
    : `封面 ${winner.id} 获胜（${winner.grade} · ${winner.score}/100，领先 ${second.id} +${winner.deltaPoints} 分 · ${scopeLabelZh}）。`;

  return {
    version: ENGINE_VERSION,
    timestamp: new Date().toISOString(),
    scope,
    scopeLabelEn,
    scopeLabelZh,
    platforms,
    winnerId: winner.id,
    runnerUpId: second.id,
    isTie,
    ranked,
    dimensionLeaders,
    platformWinners,
    summaryEn,
    summaryZh,
  };
}

/**
 * Pure deterministic layout specification for the 1-Click Export `1200×675`
 * A/B/C Battle Verdict Card PNG.
 */
export function buildArenaVerdictCardSpec(
  comparison: ArenaComparisonResult,
  lang: Lang,
): ArenaVerdictCardSpec {
  const scopeTag = comparison.scope === 'all' ? 'all6' : comparison.scope;
  const fileName = `thumblab-arena-winner-${comparison.winnerId.toLowerCase()}-${scopeTag}.png`;

  const candidates = comparison.ranked.map((c) => {
    const winSet = new Set(c.dimensionWins);
    return {
      id: c.id,
      label: c.label,
      rank: c.rank,
      isWinner: c.isWinner,
      score: c.score,
      grade: c.grade,
      deltaBadge: lang === 'zh' ? c.deltaLabelZh : c.deltaLabelEn,
      dimensionWins: c.dimensionWins,
      metrics: [
        {
          key: 'safeZone' as const,
          label: lang === 'zh' ? '安全区净空' : 'Safe-Zone',
          valueText: `${c.dimensions.safeZone}/100`,
          pct: Math.max(0, Math.min(100, c.dimensions.safeZone)),
          isWin: winSet.has('safeZone'),
          isRisk: c.dimensions.safeZone < 65,
        },
        {
          key: 'squint' as const,
          label: lang === 'zh' ? '120px 眯眼' : 'Squint 120px',
          valueText: `${c.dimensions.squint}/100`,
          pct: Math.max(0, Math.min(100, c.dimensions.squint)),
          isWin: winSet.has('squint'),
          isRisk: c.dimensions.squint < 58,
        },
        {
          key: 'wcag' as const,
          label: lang === 'zh' ? 'WCAG 对比' : 'WCAG Contrast',
          valueText: `${c.dimensions.wcag}:1`,
          pct: Math.min(100, Math.round((c.dimensions.wcag / 10) * 100)),
          isWin: winSet.has('wcag'),
          isRisk: c.dimensions.wcag < 4.5,
        },
        {
          key: 'darkPop' as const,
          label: lang === 'zh' ? '深色防融边' : 'Dark-Mode Pop',
          valueText: `${c.dimensions.darkPop}:1`,
          pct: Math.min(100, Math.round((c.dimensions.darkPop / 5) * 100)),
          isWin: winSet.has('darkPop'),
          isRisk: c.dimensions.darkMeltRisk,
        },
      ],
    };
  });

  const platformWinners = comparison.platformWinners.map((pw) => ({
    platformId: pw.platformId,
    label: lang === 'zh' ? pw.platformNameZh : pw.platformName,
    winnerId: pw.winnerId,
    isTie: pw.isTie,
    scoreText: pw.isTie
      ? `TIE ${pw.scores[pw.winnerId] ?? 0}`
      : `${pw.winnerId} · ${pw.scores[pw.winnerId] ?? 0} (+${pw.delta})`,
  }));

  return {
    width: 1200,
    height: 675,
    fileName,
    scopeLabel: lang === 'zh' ? comparison.scopeLabelZh : comparison.scopeLabelEn,
    winnerId: comparison.winnerId,
    isTie: comparison.isTie,
    summary: lang === 'zh' ? comparison.summaryZh : comparison.summaryEn,
    candidates,
    platformWinners,
  };
}

/** Human-readable CLI table formatter for `thumblab compare <a> <b> [c]`. */
export function formatArenaTerminalReport(comparison: ArenaComparisonResult): string {
  const lines: string[] = [];
  lines.push(`ThumbLab v${comparison.version} · Cover A/B Arena (${comparison.scopeLabelEn})`);
  lines.push(`Verdict: ${comparison.summaryEn}`);
  lines.push('─'.repeat(76));

  const dimShort: Record<ArenaDimensionKey, string> = {
    safeZone: 'Safe-Zone',
    squint: 'Squint',
    wcag: 'WCAG',
    darkPop: 'Dark-Pop',
  };

  for (const c of comparison.ranked) {
    const tag = c.isWinner ? 'WINNER' : `  #${c.rank}  `;
    const wins =
      c.dimensionWins.length > 0
        ? ` | Wins: ${c.dimensionWins.map((d) => dimShort[d]).join(', ')}`
        : '';
    lines.push(
      `[${tag}] Cover ${c.id} (${c.label})  Grade ${c.grade} · ${String(c.score).padStart(3)}/100  (${c.deltaLabelEn})${wins}`,
    );
    lines.push(
      `         SafeZone ${c.dimensions.safeZone}/100 · Squint ${c.dimensions.squint}/100 · WCAG ${c.dimensions.wcag}:1 · DarkPop ${c.dimensions.darkPop}:1${c.dimensions.darkMeltRisk ? ' [MELT RISK]' : ''}`,
    );
  }

  if (comparison.platformWinners.length > 1) {
    lines.push('─'.repeat(76));
    lines.push('Per-Platform Breakdown:');
    for (const pw of comparison.platformWinners) {
      const scoreParts = Object.entries(pw.scores)
        .map(([k, v]) => `${k}:${v}`)
        .join('  ');
      const winLabel = pw.isTie ? 'TIE' : `${pw.winnerId} (+${pw.delta})`;
      lines.push(
        `  • ${pw.platformName.padEnd(13)} (${pw.ratioLabel.padEnd(11)})  Winner: ${winLabel.padEnd(10)}  [${scoreParts}]`,
      );
    }
  }

  return lines.join('\n');
}
