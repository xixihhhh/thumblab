import {
  clamp,
  computeRelativeLuminance,
  computeSobelEdgeMap,
  computeVisualEntropy,
  cropCoverRgba,
  gaussianBlurRgba,
  hexToRgb,
  resizeRgba,
  toGrayscale,
  wcagContrastRatio,
} from './image-ops.js';
import {
  ALL_PLATFORM_IDS,
  getPlatformSpec,
  truncateTitleForPlatform,
} from './platforms.js';
import type {
  AuditGrade,
  AuditReport,
  AuditStatus,
  AutoFixSuggestion,
  ContrastMetrics,
  FeedTheme,
  OcclusionFinding,
  PlatformAuditResult,
  PlatformId,
  RgbaImage,
  SquintMetrics,
} from './types.js';

export const ENGINE_VERSION = '0.2.0';

export interface AuditOptions {
  platforms?: PlatformId[];
  title?: string;
  theme?: FeedTheme;
  lang?: 'en' | 'zh';
}

export function scoreToGrade(score: number): AuditGrade {
  if (score >= 90) return 'S';
  if (score >= 80) return 'A';
  if (score >= 68) return 'B';
  if (score >= 54) return 'C';
  return 'D';
}

/** Measure safe-zone edge & high-contrast detail density inside each UI dead-zone. */
function analyzeSafeZones(
  workImg: RgbaImage,
  edges: Uint8Array,
  gray: Uint8Array,
  platformId: PlatformId
): { findings: OcclusionFinding[]; safeZoneScore: number; maxOcclusionPercent: number } {
  const spec = getPlatformSpec(platformId);
  const { width, height } = workImg;
  const findings: OcclusionFinding[] = [];
  let penalty = 0;
  let maxOcclusionPercent = 0;

  for (const zone of spec.safeZones) {
    const x0 = clamp(Math.floor(zone.rect.x * width), 1, width - 2);
    const y0 = clamp(Math.floor(zone.rect.y * height), 1, height - 2);
    const x1 = clamp(Math.ceil((zone.rect.x + zone.rect.w) * width), x0 + 1, width - 1);
    const y1 = clamp(Math.ceil((zone.rect.y + zone.rect.h) * height), y0 + 1, height - 1);

    let totalPixels = 0;
    let strongEdgePixels = 0;
    let textTransitionPixels = 0;

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = y * width + x;
        totalPixels++;
        if (edges[idx] >= 36) {
          strongEdgePixels++;
        }
        // High-frequency local luma jump typical of text strokes, logos, and sharp UI details
        const dh = Math.abs(gray[idx] - gray[idx - 1]);
        const dv = Math.abs(gray[idx] - gray[idx - width]);
        if (dh >= 34 || dv >= 34) {
          textTransitionPixels++;
        }
      }
    }

    const edgeDensity = totalPixels > 0 ? (strongEdgePixels / totalPixels) * 100 : 0;
    const textActivity = totalPixels > 0 ? (textTransitionPixels / totalPixels) * 100 : 0;
    // Composite occlusion risk % blends Sobel edge density and sharp stroke transition density
    const occlusionPercent = Math.round(clamp(edgeDensity * 0.65 + textActivity * 0.75, 0, 100));
    maxOcclusionPercent = Math.max(maxOcclusionPercent, occlusionPercent);

    let status: AuditStatus = 'pass';
    if (occlusionPercent >= zone.failThreshold) {
      status = 'fail';
      penalty += zone.severity === 'critical' ? 30 : zone.severity === 'warning' ? 16 : 8;
    } else if (occlusionPercent >= zone.warnThreshold) {
      status = 'warn';
      penalty += zone.severity === 'critical' ? 14 : zone.severity === 'warning' ? 8 : 4;
    }

    const messageEn =
      status === 'pass'
        ? `${occlusionPercent}% detail in ${zone.label} — clean clearance.`
        : `${occlusionPercent}% high-contrast detail falls behind ${zone.label}.`;

    const messageZh =
      status === 'pass'
        ? `${zone.labelZh}内仅 ${occlusionPercent}% 细节 — 避让安全。`
        : `${occlusionPercent}% 高对比度视觉细节落入「${zone.labelZh}」遮挡区。`;

    findings.push({
      zoneId: zone.id,
      label: zone.label,
      labelZh: zone.labelZh,
      severity: zone.severity,
      status,
      occlusionPercent,
      edgeDensity: Math.round(edgeDensity * 10) / 10,
      textActivity: Math.round(textActivity * 10) / 10,
      rect: zone.rect,
      messageEn,
      messageZh,
    });
  }

  const safeZoneScore = Math.round(clamp(100 - penalty, 0, 100));
  return { findings, safeZoneScore, maxOcclusionPercent };
}

/** 120px mobile squint-test simulation: downsample to 120px + Gaussian blur + salience/clutter scoring. */
export function analyzeSquintLegibility(workImg: RgbaImage): {
  metrics: SquintMetrics;
  squintImage: RgbaImage;
} {
  const squintW = 120;
  const squintH = Math.max(24, Math.round((squintW * workImg.height) / workImg.width));
  const downsampled = resizeRgba(workImg, squintW, squintH);
  const squintImage = gaussianBlurRgba(downsampled, 1.85);
  const gray = toGrayscale(squintImage);
  const edges = computeSobelEdgeMap(squintImage);

  // Percentile luminance spread (P95 - P05)
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length || 1;
  const percentile = (p: number) => {
    const target = total * p;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= target) return i;
    }
    return 255;
  };
  const p05 = percentile(0.05);
  const p95 = percentile(0.95);
  const focalContrast = Math.round(clamp(((p95 - p05) / 215) * 100, 0, 100));

  // Divide blurred image into a 4x3 coarse grid to measure whether 1-2 clear focal blocks stand out
  const cols = 4;
  const rows = 3;
  const cellMeans: number[] = [];
  const cellW = squintW / cols;
  const cellH = squintH / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor(c * cellW);
      const x1 = Math.min(squintW, Math.ceil((c + 1) * cellW));
      const y0 = Math.floor(r * cellH);
      const y1 = Math.min(squintH, Math.ceil((r + 1) * cellH));
      let s = 0;
      let cnt = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          s += gray[y * squintW + x];
          cnt++;
        }
      }
      cellMeans.push(cnt > 0 ? s / cnt : 0);
    }
  }
  const avgCell = cellMeans.reduce((a, b) => a + b, 0) / cellMeans.length;
  const variance =
    cellMeans.reduce((acc, v) => acc + (v - avgCell) * (v - avgCell), 0) / cellMeans.length;
  const stdDev = Math.sqrt(variance);
  // Ideal thumbnail has strong macro-region separation (stdDev ~42-68)
  const subjectSeparation = Math.round(clamp((stdDev / 52) * 100, 0, 100));

  // Clutter: measure high-frequency noise at full work scale vs blurred squint scale
  const fullGray = toGrayscale(workImg);
  const fullEdges = computeSobelEdgeMap(workImg);
  let busyPixels = 0;
  for (let i = 0; i < fullEdges.length; i++) {
    if (fullEdges[i] >= 40) busyPixels++;
  }
  const fullBusyPct = (busyPixels / (fullEdges.length || 1)) * 100;

  let squintEdgePixels = 0;
  for (let i = 0; i < edges.length; i++) {
    if (edges[i] >= 18) squintEdgePixels++;
  }
  const glanceBusyness = Math.round(clamp((squintEdgePixels / (edges.length || 1)) * 100, 0, 100));

  const shannon = computeVisualEntropy(fullGray);
  // Excess micro-detail (>26% edge pixels across whole canvas) means clutter; combine with entropy
  const clutterPenaltyRaw = clamp((fullBusyPct - 18) * 2.2, 0, 55);
  const clutterEntropy = Math.round(clamp(shannon * 0.55 + clutterPenaltyRaw * 0.85, 0, 100));

  // Cleanliness score is inverse of excessive clutter
  const cleanliness = clamp(100 - Math.max(0, clutterEntropy - 42) * 1.45, 20, 100);
  const score = Math.round(
    clamp(focalContrast * 0.42 + subjectSeparation * 0.34 + cleanliness * 0.24, 0, 100)
  );
  const status: AuditStatus = score >= 74 ? 'pass' : score >= 54 ? 'warn' : 'fail';

  return {
    metrics: {
      score,
      status,
      focalContrast,
      subjectSeparation,
      clutterEntropy,
      glanceBusyness,
    },
    squintImage,
  };
}

/** WCAG contrast between salient foreground & backdrop + dark/light feed border blending check. */
export function analyzeContrastAndBorders(
  workImg: RgbaImage,
  platformId: PlatformId
): ContrastMetrics {
  const spec = getPlatformSpec(platformId);
  const { width, height, data } = workImg;
  const total = width * height;
  const lums = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    lums[i] = computeRelativeLuminance(data[p], data[p + 1], data[p + 2]);
  }

  // Sort sample of luminances to estimate backdrop (P12) vs foreground focal highlights (P93)
  const sorted = Float32Array.from(lums).sort();
  const bgLum = sorted[Math.floor(total * 0.12)] ?? 0;
  const fgLum = sorted[Math.floor(total * 0.93)] ?? 0;
  const foregroundWcagRatio = Math.round(wcagContrastRatio(fgLum, bgLum) * 10) / 10;
  const foregroundLevel =
    foregroundWcagRatio >= 7.0 ? 'AAA' : foregroundWcagRatio >= 4.5 ? 'AA' : 'FAIL';

  // Outer 3% border ring luminance (check whether edges melt into Dark or Light feed cards)
  const borderX = Math.max(2, Math.round(width * 0.03));
  const borderY = Math.max(2, Math.round(height * 0.03));
  let borderLumSum = 0;
  let borderCount = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < borderX || x >= width - borderX || y < borderY || y >= height - borderY) {
        borderLumSum += lums[y * width + x];
        borderCount++;
      }
    }
  }
  const borderLuminance = borderCount > 0 ? borderLumSum / borderCount : 0;

  const [dr, dg, db] = hexToRgb(spec.defaultDarkBg);
  const darkSurfaceLum = computeRelativeLuminance(dr, dg, db);
  const [lr, lg, lb] = hexToRgb(spec.defaultLightBg);
  const lightSurfaceLum = computeRelativeLuminance(lr, lg, lb);

  const darkFeedBorderContrast =
    Math.round(wcagContrastRatio(borderLuminance, darkSurfaceLum) * 100) / 100;
  const lightFeedBorderContrast =
    Math.round(wcagContrastRatio(borderLuminance, lightSurfaceLum) * 100) / 100;

  const darkModeMeltRisk = darkFeedBorderContrast < 1.38;
  const lightModeMeltRisk = lightFeedBorderContrast < 1.32 && lightSurfaceLum > 0.7;

  let score = Math.round(clamp(((foregroundWcagRatio - 1) / 8.5) * 100, 0, 100));
  if (darkModeMeltRisk) score = Math.max(0, score - 14);
  if (lightModeMeltRisk) score = Math.max(0, score - 10);

  return {
    foregroundWcagRatio,
    foregroundLevel,
    borderLuminance: Math.round(borderLuminance * 1000) / 1000,
    darkFeedBorderContrast,
    lightFeedBorderContrast,
    darkModeMeltRisk,
    lightModeMeltRisk,
    score,
  };
}

function buildSuggestions(
  findings: OcclusionFinding[],
  squint: SquintMetrics,
  contrast: ContrastMetrics
): AutoFixSuggestion[] {
  const suggestions: AutoFixSuggestion[] = [];
  const failedOrWarned = findings.filter((f) => f.status !== 'pass');

  if (failedOrWarned.length > 0) {
    const worst = failedOrWarned.sort((a, b) => b.occlusionPercent - a.occlusionPercent)[0];
    suggestions.push({
      id: `fix-safezone-${worst.zoneId}`,
      action: 'shift-safe-area',
      priority: worst.status === 'fail' ? 'high' : 'medium',
      titleEn: 'Shift Headline & Subject Into Safe Optical Zone',
      titleZh: '将标题与主体移入平台安全视觉区',
      detailEn: `Clear ${worst.occlusionPercent}% visual collision behind ${worst.label}.`,
      detailZh: `清除落入「${worst.labelZh}」的 ${worst.occlusionPercent}% 遮挡冲突。`,
    });
  }

  if (contrast.darkModeMeltRisk) {
    suggestions.push({
      id: 'fix-rim-border',
      action: 'add-rim-border',
      priority: 'high',
      titleEn: 'Add 2px Subtle Rim Lift (Anti-Dark-Mode Melt)',
      titleZh: '添加防融边轮廓光（避免深色模式隐身）',
      detailEn: `Outer border contrast is only ${contrast.darkFeedBorderContrast}:1 against Dark Mode feeds.`,
      detailZh: `封面边缘与深色信息流对比度仅 ${contrast.darkFeedBorderContrast}:1，边缘容易融进背景。`,
    });
  }

  if (squint.score < 74 || contrast.foregroundWcagRatio < 5.0) {
    suggestions.push({
      id: 'fix-boost-contrast',
      action: 'boost-contrast',
      priority: 'high',
      titleEn: 'Boost Focal Contrast & Headline Separation',
      titleZh: '强化主体反差与 120px 眯眼辨识度',
      detailEn: `Squint score ${squint.score}/100 (WCAG ${contrast.foregroundWcagRatio}:1). Increase highlight-backdrop spread.`,
      detailZh: `120px 眯眼可读分 ${squint.score}/100（WCAG ${contrast.foregroundWcagRatio}:1），建议拉大明暗反差。`,
    });
  }

  if (squint.clutterEntropy >= 66) {
    suggestions.push({
      id: 'fix-bg-blur',
      action: 'simplify-bg-blur',
      priority: 'medium',
      titleEn: 'Soften Busy Background With Depth Blur',
      titleZh: '虚化杂乱背景以突出核心主体',
      detailEn: `Background clutter entropy is ${squint.clutterEntropy}/100 — simplify secondary texture.`,
      detailZh: `画面杂乱度熵值高达 ${squint.clutterEntropy}/100，适度景深虚化可大幅提升手机端首眼抓力。`,
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: 'fix-vignette-polish',
      action: 'add-vignette',
      priority: 'low',
      titleEn: 'Optional Editorial Vignette Polish',
      titleZh: '可选：轻度暗房压角聚焦',
      detailEn: 'All safe-zones and squint checks pass. Subtle corner vignette further locks eye focus.',
      detailZh: '全部安全区与眯眼指标已通过，可按需微调暗角增强中心聚光感。',
    });
  }

  return suggestions;
}

/** Audit a single platform deterministically. */
export function auditPlatform(
  img: RgbaImage,
  platformId: PlatformId,
  options: Omit<AuditOptions, 'platforms'> = {}
): PlatformAuditResult {
  const spec = getPlatformSpec(platformId);
  // Normalize working analysis width to 320px for fast, resolution-invariant determinism
  const workImg = cropCoverRgba(img, spec.aspectRatio, 320);
  const gray = toGrayscale(workImg);
  const edges = computeSobelEdgeMap(workImg);

  const { findings, safeZoneScore, maxOcclusionPercent } = analyzeSafeZones(
    workImg,
    edges,
    gray,
    platformId
  );
  const { metrics: squint } = analyzeSquintLegibility(workImg);
  const contrast = analyzeContrastAndBorders(workImg, platformId);

  const failedZones = findings.filter((f) => f.status === 'fail').length;
  const warnedZones = findings.filter((f) => f.status === 'warn').length;

  const title = options.title ?? '';
  const titleCheck = truncateTitleForPlatform(title, platformId, options.lang ?? 'en');

  // Composite CTR Readiness Score (weighted deterministic formula)
  let rawScore =
    safeZoneScore * 0.44 +
    squint.score * 0.34 +
    contrast.score * 0.22;

  const criticalFails = findings.filter(
    (f) => f.status === 'fail' && f.severity === 'critical'
  ).length;

  if (criticalFails > 0) {
    rawScore = Math.min(rawScore, 61 - (failedZones - 1) * 7);
  } else if (failedZones > 0) {
    rawScore = Math.min(rawScore, 72 - (failedZones - 1) * 6);
  }
  if (criticalFails > 0 && contrast.darkModeMeltRisk) {
    rawScore -= 6;
  }
  const score = Math.round(clamp(rawScore, 0, 100));
  const grade = scoreToGrade(score);
  const suggestions = buildSuggestions(findings, squint, contrast);

  return {
    platformId,
    platformName: spec.name,
    platformNameZh: spec.nameZh,
    ratioLabel: spec.ratioLabel,
    score,
    grade,
    safeZoneScore,
    maxOcclusionPercent,
    failedZones,
    warnedZones,
    findings,
    squint,
    contrast,
    titleAudit: {
      length: title.trim().length,
      maxChars: titleCheck.maxChars,
      truncated: titleCheck.truncated,
      preview: titleCheck.preview,
    },
    suggestions,
  };
}

/** Run full multi-platform deterministic CTR audit report. */
export function auditThumbnail(
  img: RgbaImage,
  options: AuditOptions = {}
): AuditReport {
  const platformIds =
    options.platforms && options.platforms.length > 0
      ? options.platforms
      : [...ALL_PLATFORM_IDS];

  const platforms = platformIds.map((pid) => auditPlatform(img, pid, options));
  const avgScore =
    platforms.length > 0
      ? Math.round(platforms.reduce((acc, p) => acc + p.score, 0) / platforms.length)
      : 0;

  // Deduplicate top suggestions across platforms by action
  const seen = new Set<string>();
  const topSuggestions: AutoFixSuggestion[] = [];
  for (const p of platforms) {
    for (const s of p.suggestions) {
      if (!seen.has(s.action)) {
        seen.add(s.action);
        topSuggestions.push(s);
      }
    }
  }

  return {
    version: ENGINE_VERSION,
    timestamp: new Date().toISOString(),
    imageSize: { width: img.width, height: img.height },
    theme: options.theme ?? 'dark',
    overallScore: avgScore,
    overallGrade: scoreToGrade(avgScore),
    platforms,
    topSuggestions: topSuggestions.slice(0, 4),
  };
}
