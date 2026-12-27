export type PlatformId =
  | 'youtube'
  | 'bilibili'
  | 'xiaohongshu'
  | 'douyin'
  | 'tiktok'
  | 'wechat'
  | 'twitch-vod'
  | 'youtube-shorts';

export type FeedTheme = 'dark' | 'light';

export type Severity = 'critical' | 'warning' | 'info';

export type AuditStatus = 'pass' | 'warn' | 'fail';

export type AuditGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Normalized rectangle in [0..1] coordinates relative to the cropped platform frame. */
export interface RectNorm {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SafeZoneRect {
  id: string;
  label: string;
  labelZh: string;
  description: string;
  descriptionZh: string;
  severity: Severity;
  rect: RectNorm;
  /** Edge density threshold (%) above which this zone warns. */
  warnThreshold: number;
  /** Edge density threshold (%) above which this zone fails. */
  failThreshold: number;
}

export interface PlatformSpec {
  id: PlatformId;
  name: string;
  nameZh: string;
  shortName: string;
  shortNameZh: string;
  aspectRatio: number;
  ratioLabel: string;
  exportSize: { width: number; height: number };
  maxTitleCharsEn: number;
  maxTitleCharsZh: number;
  titleLines: number;
  feedColumnsDesktop: number;
  feedColumnsMobile: number;
  defaultDarkBg: string;
  defaultLightBg: string;
  safeZones: SafeZoneRect[];
  /** Optional secondary crop guide (e.g., WeChat 1:1 center share card inside 2.35:1). */
  secondaryCrop?: {
    label: string;
    labelZh: string;
    rect: RectNorm;
  };
}

export interface OcclusionFinding {
  zoneId: string;
  label: string;
  labelZh: string;
  severity: Severity;
  status: AuditStatus;
  occlusionPercent: number;
  edgeDensity: number;
  textActivity: number;
  rect: RectNorm;
  messageEn: string;
  messageZh: string;
}

export interface SquintMetrics {
  /** 0..100 overall 120px mobile squint legibility score. */
  score: number;
  status: AuditStatus;
  /** 0..100 P95-P05 luminance separation after 120px Gaussian blur. */
  focalContrast: number;
  /** 0..100 center/subject salience separation vs surround. */
  subjectSeparation: number;
  /** 0..100 normalized Shannon visual clutter entropy (lower = cleaner). */
  clutterEntropy: number;
  /** Average edge density at 120px glance scale (0..100). */
  glanceBusyness: number;
}

export interface ContrastMetrics {
  /** Estimated WCAG 2.1 contrast ratio between foreground focal highlights and backdrop. */
  foregroundWcagRatio: number;
  foregroundLevel: 'AAA' | 'AA' | 'FAIL';
  /** Average relative luminance of the outer 4% border ring (0..1). */
  borderLuminance: number;
  /** WCAG contrast of outer border against Dark feed (#0F0F0F). */
  darkFeedBorderContrast: number;
  /** WCAG contrast of outer border against Light feed (#FFFFFF). */
  lightFeedBorderContrast: number;
  darkModeMeltRisk: boolean;
  lightModeMeltRisk: boolean;
  /** Overall dynamic range score (0..100). */
  score: number;
}

export type AutoFixAction =
  | 'shift-safe-area'
  | 'add-rim-border'
  | 'boost-contrast'
  | 'simplify-bg-blur'
  | 'add-vignette'
  | 'load-after-demo';

export interface AutoFixSuggestion {
  id: string;
  action: AutoFixAction;
  priority: 'high' | 'medium' | 'low';
  titleEn: string;
  titleZh: string;
  detailEn: string;
  detailZh: string;
}

export interface PlatformAuditResult {
  platformId: PlatformId;
  platformName: string;
  platformNameZh: string;
  ratioLabel: string;
  score: number;
  grade: AuditGrade;
  safeZoneScore: number;
  maxOcclusionPercent: number;
  failedZones: number;
  warnedZones: number;
  findings: OcclusionFinding[];
  squint: SquintMetrics;
  contrast: ContrastMetrics;
  titleAudit: {
    length: number;
    maxChars: number;
    truncated: boolean;
    preview: string;
  };
  suggestions: AutoFixSuggestion[];
}

export interface AuditReport {
  version: string;
  timestamp: string;
  imageSize: { width: number; height: number };
  theme: FeedTheme;
  overallScore: number;
  overallGrade: AuditGrade;
  platforms: PlatformAuditResult[];
  topSuggestions: AutoFixSuggestion[];
}

export type TitlePresetId =
  | 'editorial-stark'
  | 'vermilion-stamp'
  | 'split-comparison'
  | 'minimal-magazine'
  | 'data-metric';

export interface ComposerState {
  title: string;
  subtitle: string;
  metricValue: string;
  preset: TitlePresetId;
  offsetX: number; // -0.4..0.4
  offsetY: number; // -0.4..0.4
  zoom: number; // 1.0..2.2
  rimGlow: number; // 0..100
  borderRim: boolean;
  vignette: number; // 0..100
  bgBlur: number; // 0..100
  contrastBoost: number; // 0..100
  calloutEnabled: boolean;
  calloutText: string;
  calloutX: number; // 0.1..0.85
  calloutY: number; // 0.1..0.75
  arrowEnabled: boolean;
  safeZoneLock: boolean;
}

export interface PeerCard {
  id: string;
  titleEn: string;
  titleZh: string;
  channelEn: string;
  channelZh: string;
  viewsEn: string;
  viewsZh: string;
  ageEn: string;
  ageZh: string;
  duration: string;
  likes: string;
  tagEn: string;
  tagZh: string;
  palette: [string, string, string];
  accent: string;
  badgeText: string;
  style: 'studio' | 'tech' | 'vlog' | 'chart' | 'split' | 'editorial' | 'minimal' | 'warm';
}
