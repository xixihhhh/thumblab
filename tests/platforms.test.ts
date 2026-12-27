import { describe, expect, it } from 'vitest';
import {
  ALL_PLATFORM_IDS,
  getPlatformSpec,
  isPlatformId,
  parsePlatformList,
  PLATFORM_SPECS,
  truncateTitleForPlatform,
} from '../src/engine/platforms.js';

describe('Platform safe-zone specifications', () => {
  it('defines exactly 8 supported creator platforms', () => {
    expect(ALL_PLATFORM_IDS).toEqual([
      'youtube',
      'bilibili',
      'xiaohongshu',
      'douyin',
      'tiktok',
      'wechat',
      'twitch-vod',
      'youtube-shorts',
    ]);
    expect(Object.keys(PLATFORM_SPECS)).toHaveLength(8);
  });

  it.each(ALL_PLATFORM_IDS)(
    'validates normalized [0..1] safe-zone geometry bounds for %s',
    (pid) => {
      const spec = getPlatformSpec(pid);
      expect(spec.aspectRatio).toBeGreaterThan(0.4);
      expect(spec.aspectRatio).toBeLessThan(3.0);
      expect(spec.safeZones.length).toBeGreaterThanOrEqual(2);

      for (const z of spec.safeZones) {
        expect(z.rect.x).toBeGreaterThanOrEqual(0);
        expect(z.rect.y).toBeGreaterThanOrEqual(0);
        expect(z.rect.w).toBeGreaterThan(0);
        expect(z.rect.h).toBeGreaterThan(0);
        expect(z.rect.x + z.rect.w).toBeLessThanOrEqual(1.001);
        expect(z.rect.y + z.rect.h).toBeLessThanOrEqual(1.001);
        expect(z.failThreshold).toBeGreaterThan(z.warnThreshold);
        expect(z.label.length).toBeGreaterThan(3);
        expect(z.labelZh.length).toBeGreaterThan(2);
      }
    }
  );

  it('keeps VOD pills on the left and the Shorts caption across the bottom', () => {
    const vod = getPlatformSpec('twitch-vod');
    expect(vod.aspectRatio).toBe(16 / 9);
    const [duration, views] = vod.safeZones.map((zone) => zone.rect);
    expect(duration.x).toBeLessThan(0.05);
    expect(duration.y + duration.h).toBeLessThan(0.25);
    expect(views.x).toBe(duration.x);
    expect(views.y).toBeGreaterThan(0.75);
    const shorts = getPlatformSpec('youtube-shorts');
    expect(shorts.aspectRatio).toBe(9 / 16);
    expect(shorts.safeZones[0].rect).toEqual({ x: 0, y: 0.72, w: 1, h: 0.28 });
  });

  it('defines WeChat 1:1 center share card secondary crop inside 2.35:1', () => {
    const wx = getPlatformSpec('wechat');
    expect(wx.aspectRatio).toBeCloseTo(2.35, 2);
    expect(wx.secondaryCrop).toBeDefined();
    expect(wx.secondaryCrop!.rect.w).toBeCloseTo(1 / 2.35, 2);
    expect(wx.secondaryCrop!.rect.x + wx.secondaryCrop!.rect.w / 2).toBeCloseTo(0.5, 2);
  });

  it('parses comma-separated platform lists and rejects invalid ids', () => {
    expect(parsePlatformList(undefined)).toEqual([...ALL_PLATFORM_IDS]);
    expect(parsePlatformList('all')).toEqual([...ALL_PLATFORM_IDS]);
    expect(parsePlatformList('youtube,bilibili,youtube')).toEqual(['youtube', 'bilibili']);
    expect(() => parsePlatformList('youtube,unknown')).toThrow(/Unknown platform/);
    expect(isPlatformId('xiaohongshu')).toBe(true);
    expect(isPlatformId('instagram')).toBe(false);
  });

  it('truncates English and Chinese titles accurately per platform limits', () => {
    const longEn = 'A'.repeat(90);
    const ytEn = truncateTitleForPlatform(longEn, 'youtube', 'en');
    expect(ytEn.truncated).toBe(true);
    expect(ytEn.preview.endsWith('…')).toBe(true);
    expect(ytEn.preview.length).toBeLessThanOrEqual(ytEn.maxChars);

    const shortZh = '短标题测试';
    const xhsZh = truncateTitleForPlatform(shortZh, 'xiaohongshu', 'zh');
    expect(xhsZh.truncated).toBe(false);
    expect(xhsZh.preview).toBe(shortZh);

    const longZh = '这是一个非常非常非常非常非常非常非常长的小红书封面标题用于测试截断逻辑效果';
    const xhsLong = truncateTitleForPlatform(longZh, 'xiaohongshu', 'zh');
    expect(xhsLong.truncated).toBe(true);
    expect(xhsLong.maxChars).toBe(24);
  });
});
