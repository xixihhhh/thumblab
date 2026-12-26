import type { PlatformAuditResult, PlatformSpec, RgbaImage } from './types.js';

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** WCAG 2.1 relative luminance for 8-bit sRGB channels [0..255]. */
export function computeRelativeLuminance(r: number, g: number, b: number): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2.1 contrast ratio between two relative luminance values in [0..1]. */
export function wcagContrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Parse hex color (#RRGGBB) to [r, g, b]. */
export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Bilinear resize for RgbaImage. */
export function resizeRgba(img: RgbaImage, targetW: number, targetH: number): RgbaImage {
  const w = Math.max(1, Math.round(targetW));
  const h = Math.max(1, Math.round(targetH));
  const out = new Uint8ClampedArray(w * h * 4);
  const xRatio = img.width / w;
  const yRatio = img.height / h;

  for (let y = 0; y < h; y++) {
    const srcY = (y + 0.5) * yRatio - 0.5;
    const y0 = clamp(Math.floor(srcY), 0, img.height - 1);
    const y1 = clamp(y0 + 1, 0, img.height - 1);
    const wy = clamp(srcY - y0, 0, 1);

    for (let x = 0; x < w; x++) {
      const srcX = (x + 0.5) * xRatio - 0.5;
      const x0 = clamp(Math.floor(srcX), 0, img.width - 1);
      const x1 = clamp(x0 + 1, 0, img.width - 1);
      const wx = clamp(srcX - x0, 0, 1);

      const i00 = (y0 * img.width + x0) * 4;
      const i10 = (y0 * img.width + x1) * 4;
      const i01 = (y1 * img.width + x0) * 4;
      const i11 = (y1 * img.width + x1) * 4;
      const dst = (y * w + x) * 4;

      for (let c = 0; c < 4; c++) {
        const top = img.data[i00 + c] * (1 - wx) + img.data[i10 + c] * wx;
        const bot = img.data[i01 + c] * (1 - wx) + img.data[i11 + c] * wx;
        out[dst + c] = Math.round(top * (1 - wy) + bot * wy);
      }
    }
  }
  return { width: w, height: h, data: out };
}

/** Center-cover crop an RgbaImage to match a target aspect ratio, optionally scaling to maxWidth. */
export function cropCoverRgba(
  img: RgbaImage,
  targetAspect: number,
  targetWidth?: number
): RgbaImage {
  const srcAspect = img.width / img.height;
  let cropW = img.width;
  let cropH = img.height;
  let offsetX = 0;
  let offsetY = 0;

  if (srcAspect > targetAspect) {
    cropW = Math.max(1, Math.round(img.height * targetAspect));
    offsetX = Math.floor((img.width - cropW) / 2);
  } else if (srcAspect < targetAspect) {
    cropH = Math.max(1, Math.round(img.width / targetAspect));
    offsetY = Math.floor((img.height - cropH) / 2);
  }

  const outW = targetWidth ? Math.max(16, Math.round(targetWidth)) : cropW;
  const outH = Math.max(16, Math.round(outW / targetAspect));
  const out = new Uint8ClampedArray(outW * outH * 4);

  const xRatio = cropW / outW;
  const yRatio = cropH / outH;

  for (let y = 0; y < outH; y++) {
    const sy = clamp(offsetY + Math.floor((y + 0.5) * yRatio), 0, img.height - 1);
    for (let x = 0; x < outW; x++) {
      const sx = clamp(offsetX + Math.floor((x + 0.5) * xRatio), 0, img.width - 1);
      const srcIdx = (sy * img.width + sx) * 4;
      const dstIdx = (y * outW + x) * 4;
      out[dstIdx] = img.data[srcIdx];
      out[dstIdx + 1] = img.data[srcIdx + 1];
      out[dstIdx + 2] = img.data[srcIdx + 2];
      out[dstIdx + 3] = img.data[srcIdx + 3];
    }
  }

  return { width: outW, height: outH, data: out };
}

/** Fast separable 1D Gaussian blur for 120px mobile squint-test simulation. */
export function gaussianBlurRgba(img: RgbaImage, sigma = 2.0): RgbaImage {
  const radius = Math.max(1, Math.ceil(sigma * 2.5));
  const kernelSize = radius * 2 + 1;
  const kernel = new Float32Array(kernelSize);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const val = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = val;
    sum += val;
  }
  for (let i = 0; i < kernelSize; i++) kernel[i] /= sum;

  const { width, height, data } = img;
  const temp = new Float32Array(width * height * 4);
  const out = new Uint8ClampedArray(width * height * 4);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = -radius; k <= radius; k++) {
        const sx = clamp(x + k, 0, width - 1);
        const idx = (y * width + sx) * 4;
        const w = kernel[k + radius];
        r += data[idx] * w;
        g += data[idx + 1] * w;
        b += data[idx + 2] * w;
        a += data[idx + 3] * w;
      }
      const dst = (y * width + x) * 4;
      temp[dst] = r;
      temp[dst + 1] = g;
      temp[dst + 2] = b;
      temp[dst + 3] = a;
    }
  }

  // Vertical pass
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = -radius; k <= radius; k++) {
        const sy = clamp(y + k, 0, height - 1);
        const idx = (sy * width + x) * 4;
        const w = kernel[k + radius];
        r += temp[idx] * w;
        g += temp[idx + 1] * w;
        b += temp[idx + 2] * w;
        a += temp[idx + 3] * w;
      }
      const dst = (y * width + x) * 4;
      out[dst] = Math.round(r);
      out[dst + 1] = Math.round(g);
      out[dst + 2] = Math.round(b);
      out[dst + 3] = Math.round(a);
    }
  }

  return { width, height, data: out };
}

/** Perceptual luma grayscale buffer [0..255]. */
export function toGrayscale(img: RgbaImage): Uint8Array {
  const n = img.width * img.height;
  const gray = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    gray[i] = Math.round(
      0.299 * img.data[p] + 0.587 * img.data[p + 1] + 0.114 * img.data[p + 2]
    );
  }
  return gray;
}

/** Compute Sobel gradient magnitude [0..255] per pixel. */
export function computeSobelEdgeMap(img: RgbaImage): Uint8Array {
  const { width, height } = img;
  const gray = toGrayscale(img);
  const edges = new Uint8Array(width * height);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const tl = gray[(y - 1) * width + (x - 1)];
      const tc = gray[(y - 1) * width + x];
      const tr = gray[(y - 1) * width + (x + 1)];
      const ml = gray[y * width + (x - 1)];
      const mr = gray[y * width + (x + 1)];
      const bl = gray[(y + 1) * width + (x - 1)];
      const bc = gray[(y + 1) * width + x];
      const br = gray[(y + 1) * width + (x + 1)];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.min(255, Math.round(Math.sqrt(gx * gx + gy * gy) * 0.35));
      edges[y * width + x] = mag;
    }
  }
  return edges;
}

/** Laplacian variance sharpness scorer for video frame auto-pick (higher = crisper focus). */
export function scoreFrameSharpness(img: RgbaImage): number {
  const work = img.width > 320 ? resizeRgba(img, 320, Math.round((320 * img.height) / img.width)) : img;
  const gray = toGrayscale(work);
  const { width, height } = work;
  let sum = 0;
  let sumSq = 0;
  let count = 0;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const c = gray[y * width + x];
      const lap =
        gray[(y - 1) * width + x] +
        gray[(y + 1) * width + x] +
        gray[y * width + (x - 1)] +
        gray[y * width + (x + 1)] -
        4 * c;
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  return Math.max(0, sumSq / count - mean * mean);
}

/** Shannon entropy of a 64-bin grayscale histogram, normalized to [0..100]. */
export function computeVisualEntropy(gray: Uint8Array): number {
  const bins = new Uint32Array(64);
  for (let i = 0; i < gray.length; i++) {
    bins[gray[i] >> 2]++;
  }
  let entropy = 0;
  const total = gray.length || 1;
  for (let i = 0; i < 64; i++) {
    if (bins[i] === 0) continue;
    const p = bins[i] / total;
    entropy -= p * Math.log2(p);
  }
  // Max entropy for 64 bins is log2(64) = 6 bits
  return clamp((entropy / 6) * 100, 0, 100);
}

/** Draw translucent safe-zone overlay + borders directly onto an RgbaImage (for CLI PNG export). */
export function renderSafeZoneOverlayRgba(
  img: RgbaImage,
  spec: PlatformSpec,
  result: PlatformAuditResult
): RgbaImage {
  const cropped = cropCoverRgba(img, spec.aspectRatio, Math.min(960, Math.max(480, img.width)));
  const out = new Uint8ClampedArray(cropped.data);
  const { width, height } = cropped;

  const blendPixel = (x: number, y: number, r: number, g: number, b: number, alpha: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = (y * width + x) * 4;
    out[idx] = Math.round(out[idx] * (1 - alpha) + r * alpha);
    out[idx + 1] = Math.round(out[idx + 1] * (1 - alpha) + g * alpha);
    out[idx + 2] = Math.round(out[idx + 2] * (1 - alpha) + b * alpha);
    out[idx + 3] = 255;
  };

  for (const finding of result.findings) {
    const x0 = Math.floor(finding.rect.x * width);
    const y0 = Math.floor(finding.rect.y * height);
    const x1 = Math.min(width - 1, Math.ceil((finding.rect.x + finding.rect.w) * width));
    const y1 = Math.min(height - 1, Math.ceil((finding.rect.y + finding.rect.h) * height));

    const [cr, cg, cb] =
      finding.status === 'fail'
        ? [239, 68, 68] // Signal Vermilion #EF4444
        : finding.status === 'warn'
        ? [245, 158, 11] // Signal Amber #F59E0B
        : [34, 197, 94]; // Verified Emerald #22C55E

    const fillAlpha = finding.status === 'fail' ? 0.34 : finding.status === 'warn' ? 0.24 : 0.14;

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const isBorder = x <= x0 + 2 || x >= x1 - 2 || y <= y0 + 2 || y >= y1 - 2;
        const isHatch = (x + y) % 10 < 2;
        if (isBorder) {
          blendPixel(x, y, cr, cg, cb, 0.92);
        } else if (isHatch) {
          blendPixel(x, y, cr, cg, cb, Math.min(0.65, fillAlpha + 0.18));
        } else {
          blendPixel(x, y, cr, cg, cb, fillAlpha);
        }
      }
    }
  }

  // Draw optional secondary crop guide (e.g. WeChat 1:1 square center window)
  if (spec.secondaryCrop) {
    const r = spec.secondaryCrop.rect;
    const x0 = Math.floor(r.x * width);
    const x1 = Math.min(width - 1, Math.ceil((r.x + r.w) * width));
    for (let y = 0; y < height; y++) {
      if (Math.floor(y / 8) % 2 === 0) {
        blendPixel(x0, y, 250, 250, 250, 0.95);
        blendPixel(x0 + 1, y, 250, 250, 250, 0.95);
        blendPixel(x1, y, 250, 250, 250, 0.95);
        blendPixel(x1 - 1, y, 250, 250, 250, 0.95);
      }
    }
  }

  return { width, height, data: out };
}
