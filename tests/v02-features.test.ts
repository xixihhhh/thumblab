import { describe, expect, it } from 'vitest';
import { auditThumbnail, ENGINE_VERSION } from '../src/engine/auditor.js';
import { buildAuditCardSpec, gradeToTone } from '../src/engine/audit-card.js';
import {
  detectInitialLang,
  formatAuditBytes,
  isExternalResourceUrl,
  summarizePrivacyAudit,
  THUMBLAB_NPX_BASE,
} from '../src/engine/privacy-audit.js';
import { generateSampleRgba } from '../src/engine/samples.js';

describe('ThumbLab v0.2.0 language detection, live privacy audit & shareable Audit Card PNG spec', () => {
  it('resolves language order: URL ?lang > localStorage > navigator.language', () => {
    expect(detectInitialLang('?lang=zh', 'en', 'en-US')).toBe('zh');
    expect(detectInitialLang('?lang=en', 'zh', 'zh-CN')).toBe('en');
    expect(detectInitialLang('', 'zh', 'en-US')).toBe('zh');
    expect(detectInitialLang('', 'en', 'zh-CN')).toBe('en');
    expect(detectInitialLang('', null, 'zh-CN')).toBe('zh');
    expect(detectInitialLang('', undefined, 'zh-SG')).toBe('zh');
    expect(detectInitialLang('', null, 'en-US')).toBe('en');
    expect(detectInitialLang('', null, 'fr-FR')).toBe('en');
  });

  it('audits resource URLs cleanly and reports 0 B uploaded & 0 external requests for local assets', () => {
    const origin = 'https://xixihhhh.github.io';
    expect(isExternalResourceUrl('https://xixihhhh.github.io/thumblab/assets/index.js', origin)).toBe(false);
    expect(isExternalResourceUrl('blob:https://xixihhhh.github.io/cover', origin)).toBe(false);
    expect(isExternalResourceUrl('data:image/png;base64,iVBOR', origin)).toBe(false);
    expect(isExternalResourceUrl('https://analytics.example.com/collect', origin)).toBe(true);

    const summary = summarizePrivacyAudit(
      [
        { name: 'https://xixihhhh.github.io/thumblab/index.html' },
        { name: 'data:image/png;base64,abc' },
      ],
      origin,
    );
    expect(summary.uploadedBytes).toBe(0);
    expect(summary.externalRequests).toBe(0);
    expect(summary.localRequests).toBe(2);
    expect(formatAuditBytes(summary.uploadedBytes)).toBe('0 B');
  });

  it('builds a complete 1200x675 bilingual shareable Audit Card PNG spec across all 8 platforms', () => {
    const img = generateSampleRgba('after-fixed', 640, 360);
    const report = auditThumbnail(img, { lang: 'en', theme: 'dark' });

    const enSpec = buildAuditCardSpec(report, 'youtube', 'en');
    expect(enSpec.width).toBe(1200);
    expect(enSpec.height).toBe(675);
    expect(enSpec.fileName).toMatch(/^thumblab-audit-youtube-grade-[sabcd]\.png$/);
    expect(enSpec.metrics).toHaveLength(4);
    expect(enSpec.platformStrip).toHaveLength(8);
    expect(enSpec.platformStrip.filter((p) => p.active)).toHaveLength(1);
    expect(enSpec.findings.length).toBeGreaterThan(0);

    const zhSpec = buildAuditCardSpec(report, 'xiaohongshu', 'zh');
    expect(zhSpec.platformId).toBe('xiaohongshu');
    expect(zhSpec.metrics[0].label).toContain('安全区');
    expect(gradeToTone('S')).toBe('pass');
    expect(gradeToTone('B')).toBe('warn');
    expect(gradeToTone('D')).toBe('fail');
  });

  it('uses v0.4.1 version and zero-404 GitHub Release tarball URL for npx commands', () => {
    expect(ENGINE_VERSION).toBe('0.4.1');
    expect(THUMBLAB_NPX_BASE).toBe(
      'npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.1/thumblab-0.4.1.tgz thumblab',
    );
  });
});
