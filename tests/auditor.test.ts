import { describe, expect, it } from 'vitest';
import {
  analyzeContrastAndBorders,
  analyzeSquintLegibility,
  auditPlatform,
  auditThumbnail,
  scoreToGrade,
} from '../src/engine/auditor.js';
import { ALL_PLATFORM_IDS, getPlatformSpec } from '../src/engine/platforms.js';
import {
  renderSafeZoneMarkdownSummary,
  renderSafeZoneSvgReport,
} from '../src/engine/report-svg.js';
import { generateSampleRgba, PEER_FEED_CARDS } from '../src/engine/samples.js';
import type { PlatformId, RectNorm, RgbaImage } from '../src/engine/types.js';

function createCleanStudioBase(w = 640, h = 360): RgbaImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const isBorder = x < 18 || x >= w - 18 || y < 12 || y >= h - 12;
      const v = isBorder ? 110 : 24;
      data[p] = v;
      data[p + 1] = v;
      data[p + 2] = v + 4;
      data[p + 3] = 255;
    }
  }
  return { width: w, height: h, data };
}

function paintDenseStripes(img: RgbaImage, rect: RectNorm): void {
  const x0 = Math.floor(rect.x * img.width);
  const y0 = Math.floor(rect.y * img.height);
  const x1 = Math.min(img.width, Math.ceil((rect.x + rect.w) * img.width));
  const y1 = Math.min(img.height, Math.ceil((rect.y + rect.h) * img.height));
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const bright = ((x >> 1) + (y >> 1)) % 2 === 0;
      const v = bright ? 250 : 10;
      const p = (y * img.width + x) * 4;
      img.data[p] = v;
      img.data[p + 1] = v;
      img.data[p + 2] = v;
      img.data[p + 3] = 255;
    }
  }
}

describe('Deterministic CTR Visual Auditor', () => {
  it.each(['twitch-vod', 'youtube-shorts'] as const)('checks each %s overlay independently', (id) => {
    const spec = getPlatformSpec(id);
    for (const zone of spec.safeZones) {
      const image = createCleanStudioBase(480, Math.round(480 / spec.aspectRatio));
      const measure = () => auditPlatform(image, id).findings.find(f => f.zoneId === zone.id)!;
      const baseline = measure().occlusionPercent;
      paintDenseStripes(image, zone.rect);
      expect(measure().occlusionPercent).toBeGreaterThan(baseline);
      expect(measure().occlusionPercent).toBeGreaterThanOrEqual(zone.failThreshold);
    }
  });

  it('maps scores to S/A/B/C/D grades deterministically', () => {
    expect(scoreToGrade(95)).toBe('S');
    expect(scoreToGrade(85)).toBe('A');
    expect(scoreToGrade(72)).toBe('B');
    expect(scoreToGrade(58)).toBe('C');
    expect(scoreToGrade(40)).toBe('D');
  });

  it.each(ALL_PLATFORM_IDS)(
    'detects critical safe-zone collision specifically inside primary dead-zone for %s',
    (pid: PlatformId) => {
      const spec = getPlatformSpec(pid);
      const w = 480;
      const h = Math.round(w / spec.aspectRatio);
      const clean = createCleanStudioBase(w, h);
      const primaryZone = spec.safeZones[0];

      const beforePaint = auditPlatform(clean, pid);
      const cleanFinding = beforePaint.findings.find((f) => f.zoneId === primaryZone.id)!;
      expect(cleanFinding.status).toBe('pass');

      paintDenseStripes(clean, primaryZone.rect);
      const afterPaint = auditPlatform(clean, pid);
      const failFinding = afterPaint.findings.find((f) => f.zoneId === primaryZone.id)!;
      expect(failFinding.status).toBe('fail');
      expect(failFinding.occlusionPercent).toBeGreaterThanOrEqual(primaryZone.failThreshold);
      expect(afterPaint.failedZones).toBeGreaterThanOrEqual(1);
    }
  );

  it('flags dark-mode edge melt on pure-black borders and passes lifted borders', () => {
    const darkMelt: RgbaImage = {
      width: 320,
      height: 180,
      data: new Uint8ClampedArray(320 * 180 * 4).fill(255),
    };
    for (let i = 0; i < 320 * 180; i++) {
      darkMelt.data[i * 4] = 12;
      darkMelt.data[i * 4 + 1] = 12;
      darkMelt.data[i * 4 + 2] = 14;
    }
    const meltMetrics = analyzeContrastAndBorders(darkMelt, 'youtube');
    expect(meltMetrics.darkModeMeltRisk).toBe(true);
    expect(meltMetrics.darkFeedBorderContrast).toBeLessThan(1.38);

    const lifted = createCleanStudioBase(320, 180);
    const liftedMetrics = analyzeContrastAndBorders(lifted, 'youtube');
    expect(liftedMetrics.darkModeMeltRisk).toBe(false);
    expect(liftedMetrics.darkFeedBorderContrast).toBeGreaterThan(2.0);
  });

  it('flags light-mode border washout on pure-white covers', () => {
    const allWhite: RgbaImage = {
      width: 320,
      height: 180,
      data: new Uint8ClampedArray(320 * 180 * 4).fill(252),
    };
    const metrics = analyzeContrastAndBorders(allWhite, 'youtube');
    expect(metrics.lightModeMeltRisk).toBe(true);
    expect(metrics.foregroundLevel).toBe('FAIL');
  });

  it('scores built-in before-cluttered sample as failing and after-fixed sample as A/S', () => {
    const beforeImg = generateSampleRgba('before-cluttered', 640, 360);
    const afterImg = generateSampleRgba('after-fixed', 640, 360);

    const beforeReport = auditThumbnail(beforeImg);
    const afterReport = auditThumbnail(afterImg);

    const beforeYt = beforeReport.platforms.find((p) => p.platformId === 'youtube')!;
    const afterYt = afterReport.platforms.find((p) => p.platformId === 'youtube')!;

    expect(beforeYt.failedZones).toBeGreaterThanOrEqual(1);
    expect(beforeYt.contrast.darkModeMeltRisk).toBe(true);
    expect(beforeYt.score).toBeLessThan(65);

    expect(afterYt.failedZones).toBe(0);
    expect(afterYt.contrast.darkModeMeltRisk).toBe(false);
    expect(afterYt.score).toBeGreaterThanOrEqual(84);
    expect(['S', 'A']).toContain(afterYt.grade);
    expect(afterReport.overallScore).toBeGreaterThan(beforeReport.overallScore + 25);
  });

  it('scores built-in xhs-vertical sample cleanly on Xiaohongshu 3:4', () => {
    const xhsImg = generateSampleRgba('xhs-vertical', 540, 720);
    const res = auditPlatform(xhsImg, 'xiaohongshu');
    expect(res.failedZones).toBe(0);
    expect(res.score).toBeGreaterThanOrEqual(80);
  });

  it('computes lower squint score on flat low-contrast frames than studio focal frames', () => {
    const flat: RgbaImage = {
      width: 320,
      height: 180,
      data: new Uint8ClampedArray(320 * 180 * 4),
    };
    for (let i = 0; i < 320 * 180; i++) {
      flat.data[i * 4] = 88;
      flat.data[i * 4 + 1] = 88;
      flat.data[i * 4 + 2] = 92;
      flat.data[i * 4 + 3] = 255;
    }
    const flatSquint = analyzeSquintLegibility(flat);
    const afterSquint = analyzeSquintLegibility(generateSampleRgba('after-fixed', 320, 180));
    expect(flatSquint.metrics.focalContrast).toBeLessThan(10);
    expect(flatSquint.metrics.status).toBe('fail');
    expect(afterSquint.metrics.score).toBeGreaterThan(flatSquint.metrics.score + 40);
  });

  it('generates valid SVG and Markdown safe-zone reports and ships 8 peer feed cards', () => {
    const res = auditPlatform(generateSampleRgba('before-cluttered', 640, 360), 'youtube');
    const svg = renderSafeZoneSvgReport(res);
    expect(svg).toContain('<svg');
    expect(svg).toContain('ThumbLab Safe-Zone Audit');
    expect(svg).toContain('#EF4444');

    const md = renderSafeZoneMarkdownSummary(res);
    expect(md).toContain('## ThumbLab Safe-Zone Audit');
    expect(md).toContain('CTR Readiness Grade');
    expect(PEER_FEED_CARDS).toHaveLength(8);
  });

  it.each(ALL_PLATFORM_IDS)(
    'evaluates secondary warning safe-zone geometry cleanly for %s',
    (pid: PlatformId) => {
      const spec = getPlatformSpec(pid);
      const secondaryZone = spec.safeZones[1];
      const w = 480;
      const h = Math.round(w / spec.aspectRatio);
      const img = createCleanStudioBase(w, h);
      paintDenseStripes(img, secondaryZone.rect);

      const res = auditPlatform(img, pid);
      const finding = res.findings.find((f) => f.zoneId === secondaryZone.id)!;
      expect(['warn', 'fail']).toContain(finding.status);
      expect(finding.occlusionPercent).toBeGreaterThanOrEqual(secondaryZone.warnThreshold);
    }
  );
});
