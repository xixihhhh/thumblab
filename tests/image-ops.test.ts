import { describe, expect, it } from 'vitest';
import {
  computeRelativeLuminance,
  computeSobelEdgeMap,
  computeVisualEntropy,
  cropCoverRgba,
  gaussianBlurRgba,
  renderSafeZoneOverlayRgba,
  resizeRgba,
  scoreFrameSharpness,
  toGrayscale,
  wcagContrastRatio,
} from '../src/engine/image-ops.js';
import { auditPlatform } from '../src/engine/auditor.js';
import { getPlatformSpec } from '../src/engine/platforms.js';
import type { RgbaImage } from '../src/engine/types.js';

function makeSolid(w: number, h: number, r: number, g: number, b: number): RgbaImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { width: w, height: h, data };
}

function makeCheckerboard(w: number, h: number, cell = 4): RgbaImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const bright = ((Math.floor(x / cell) + Math.floor(y / cell)) & 1) === 0;
      const v = bright ? 245 : 15;
      const p = (y * w + x) * 4;
      data[p] = v;
      data[p + 1] = v;
      data[p + 2] = v;
      data[p + 3] = 255;
    }
  }
  return { width: w, height: h, data };
}

describe('Deterministic image operations', () => {
  it('computes exact WCAG 2.1 relative luminance and 21:1 black-white contrast', () => {
    const lBlack = computeRelativeLuminance(0, 0, 0);
    const lWhite = computeRelativeLuminance(255, 255, 255);
    expect(lBlack).toBeCloseTo(0, 5);
    expect(lWhite).toBeCloseTo(1, 5);
    expect(wcagContrastRatio(lWhite, lBlack)).toBeCloseTo(21, 2);
    expect(wcagContrastRatio(lBlack, lBlack)).toBeCloseTo(1, 5);
  });

  it('resizes RgbaImage cleanly with bilinear sampling', () => {
    const src = makeSolid(100, 80, 120, 60, 200);
    const out = resizeRgba(src, 40, 20);
    expect(out.width).toBe(40);
    expect(out.height).toBe(20);
    expect(out.data[0]).toBe(120);
    expect(out.data[1]).toBe(60);
    expect(out.data[2]).toBe(200);
  });

  it('center-crops landscape images cleanly to 3:4, 9:16, and 2.35:1', () => {
    const src = makeSolid(640, 360, 40, 40, 40);
    const xhs = cropCoverRgba(src, 3 / 4, 240);
    expect(xhs.width).toBe(240);
    expect(xhs.height).toBe(320);

    const tt = cropCoverRgba(src, 9 / 16, 180);
    expect(tt.width).toBe(180);
    expect(tt.height).toBe(320);

    const wx = cropCoverRgba(src, 2.35, 235);
    expect(wx.width).toBe(235);
    expect(wx.height).toBe(100);
  });

  it('computes zero Sobel edges on flat frames and strong edges on checkerboards', () => {
    const flat = makeSolid(64, 64, 100, 100, 100);
    const flatEdges = computeSobelEdgeMap(flat);
    const maxFlat = Math.max(...flatEdges);
    expect(maxFlat).toBe(0);

    const checker = makeCheckerboard(64, 64, 4);
    const checkerEdges = computeSobelEdgeMap(checker);
    const strongCount = checkerEdges.filter((v) => v > 40).length;
    expect(strongCount).toBeGreaterThan(800);
  });

  it('ranks crisp frames significantly sharper than Gaussian-blurred frames', () => {
    const sharp = makeCheckerboard(128, 72, 4);
    const blurred = gaussianBlurRgba(sharp, 2.5);
    const sharpScore = scoreFrameSharpness(sharp);
    const blurScore = scoreFrameSharpness(blurred);
    expect(sharpScore).toBeGreaterThan(blurScore * 4);
  });

  it('computes low Shannon entropy on uniform images and higher entropy on gradients', () => {
    const flat = makeSolid(64, 64, 90, 90, 90);
    expect(computeVisualEntropy(toGrayscale(flat))).toBe(0);

    const gradData = new Uint8ClampedArray(64 * 64 * 4);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const v = Math.floor(((x + y) / 126) * 255);
        const p = (y * 64 + x) * 4;
        gradData[p] = v;
        gradData[p + 1] = v;
        gradData[p + 2] = v;
        gradData[p + 3] = 255;
      }
    }
    const entropy = computeVisualEntropy(toGrayscale({ width: 64, height: 64, data: gradData }));
    expect(entropy).toBeGreaterThan(75);
  });

  it('renders safe-zone overlay pixels without mutating source buffer', () => {
    const src = makeSolid(320, 180, 20, 20, 24);
    const spec = getPlatformSpec('youtube');
    const audit = auditPlatform(src, 'youtube');
    const overlay = renderSafeZoneOverlayRgba(src, spec, audit);
    expect(overlay.width).toBeGreaterThanOrEqual(480);
    expect(overlay.data.length).toBe(overlay.width * overlay.height * 4);
    // Source remains untouched
    expect(src.data[0]).toBe(20);
  });
});
