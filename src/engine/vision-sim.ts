import type { RgbaImage } from './types.js';

export type VisionMode =
  | 'normal'
  | 'grayscale'
  | 'deuteranopia'
  | 'protanopia'
  | 'tritanopia';

export const VISION_MODES: readonly VisionMode[] = [
  'normal',
  'grayscale',
  'deuteranopia',
  'protanopia',
  'tritanopia',
] as const;

export type Matrix3x3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

export interface VisionModeInfo {
  id: VisionMode;
  labelEn: string;
  labelZh: string;
  shortEn: string;
  shortZh: string;
  hintEn: string;
  hintZh: string;
}

export const VISION_MODE_META: Record<VisionMode, VisionModeInfo> = {
  normal: {
    id: 'normal',
    labelEn: 'Normal Vision',
    labelZh: '正常视觉',
    shortEn: 'Normal',
    shortZh: '正常',
    hintEn: 'Full trichromatic sRGB preview.',
    hintZh: '标准全彩 sRGB 视觉预览。',
  },
  grayscale: {
    id: 'grayscale',
    labelEn: 'Grayscale Value (Rec.709)',
    labelZh: '灰度明度 (Grayscale)',
    shortEn: 'Grayscale',
    shortZh: '灰度明度',
    hintEn: 'Checks pure luminance hierarchy — strong covers read instantly without hue.',
    hintZh: '剥离色相仅检验明暗层次：高点击率封面在纯灰度下依然一眼抓主次。',
  },
  deuteranopia: {
    id: 'deuteranopia',
    labelEn: 'Deuteranopia (Green-Blind)',
    labelZh: '绿色盲 (Deuteranopia)',
    shortEn: 'Deuteranopia',
    shortZh: '绿色盲',
    hintEn: 'M-cone loss (~6% of male viewers) — Viénot/Brettel linear-RGB transform.',
    hintZh: 'M 视锥细胞缺失（最常见红绿色觉异常）— Viénot/Brettel 线性 RGB 矩阵模拟。',
  },
  protanopia: {
    id: 'protanopia',
    labelEn: 'Protanopia (Red-Blind)',
    labelZh: '红色盲 (Protanopia)',
    shortEn: 'Protanopia',
    shortZh: '红色盲',
    hintEn: 'L-cone loss (red looks dark olive) — Viénot/Brettel linear-RGB transform.',
    hintZh: 'L 视锥细胞缺失（红色显得偏暗沉）— Viénot/Brettel 线性 RGB 矩阵模拟。',
  },
  tritanopia: {
    id: 'tritanopia',
    labelEn: 'Tritanopia (Blue-Blind)',
    labelZh: '蓝色盲 (Tritanopia)',
    shortEn: 'Tritanopia',
    shortZh: '蓝色盲',
    hintEn: 'S-cone loss (blue-yellow axis collapse) — Brettel/Machado linear-RGB transform.',
    hintZh: 'S 视锥细胞缺失（蓝黄色轴混淆）— Brettel/Machado 线性 RGB 矩阵模拟。',
  },
};

/**
 * Colorimetrically faithful linear-RGB 3×3 simulation matrices.
 * Every row sums to 1.000000 so neutral grays and white [255,255,255] are strictly invariant.
 * - Grayscale: ITU-R BT.709 relative luminance weights
 * - Protanopia & Deuteranopia: Viénot, Brettel & Mollon (1999) linear-RGB sRGB matrices
 * - Tritanopia: Machado, Oliveira & Fernandes (2009) / Brettel linear-RGB matrix (severity 1.0)
 */
export const VISION_LINEAR_MATRICES: Record<VisionMode, Matrix3x3> = {
  normal: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  grayscale: [
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047414],
    [-0.01182, 0.04294, 0.96888],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204869],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

// Precomputed sRGB [0..255] -> linear [0..1] lookup table for fast per-pixel transforms
const SRGB_TO_LINEAR_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LINEAR_LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function srgbByteToLinear(channelByte: number): number {
  const idx = channelByte <= 0 ? 0 : channelByte >= 255 ? 255 : Math.round(channelByte);
  return SRGB_TO_LINEAR_LUT[idx];
}

export function linearToSrgbByte(linear: number): number {
  const clamped = linear <= 0 ? 0 : linear >= 1 ? 1 : linear;
  const srgb =
    clamped <= 0.0031308
      ? clamped * 12.92
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(srgb * 255)));
}

export function isVisionMode(value: string): value is VisionMode {
  return (VISION_MODES as readonly string[]).includes(value);
}

/** Transform a single sRGB pixel through the linear-RGB vision simulation matrix. */
export function transformRgbPixel(
  r: number,
  g: number,
  b: number,
  mode: VisionMode,
): [number, number, number] {
  if (mode === 'normal') {
    return [
      Math.max(0, Math.min(255, Math.round(r))),
      Math.max(0, Math.min(255, Math.round(g))),
      Math.max(0, Math.min(255, Math.round(b))),
    ];
  }

  const rl = srgbByteToLinear(r);
  const gl = srgbByteToLinear(g);
  const bl = srgbByteToLinear(b);

  if (mode === 'grayscale') {
    const lum = 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
    const out = linearToSrgbByte(lum);
    return [out, out, out];
  }

  const m = VISION_LINEAR_MATRICES[mode];
  const or = m[0][0] * rl + m[0][1] * gl + m[0][2] * bl;
  const og = m[1][0] * rl + m[1][1] * gl + m[1][2] * bl;
  const ob = m[2][0] * rl + m[2][1] * gl + m[2][2] * bl;

  return [linearToSrgbByte(or), linearToSrgbByte(og), linearToSrgbByte(ob)];
}

/**
 * Pure non-mutating RGBA image filter applying linear-RGB Grayscale or
 * Brettel/Viénot color-blindness simulation directly on pixel buffers.
 */
export function simulateVisionRgba(img: RgbaImage, mode: VisionMode): RgbaImage {
  const src = img.data;
  const out = new Uint8ClampedArray(src.length);

  if (mode === 'normal') {
    out.set(src);
    return { width: img.width, height: img.height, data: out };
  }

  if (mode === 'grayscale') {
    for (let i = 0; i < src.length; i += 4) {
      const lum =
        0.2126 * SRGB_TO_LINEAR_LUT[src[i]] +
        0.7152 * SRGB_TO_LINEAR_LUT[src[i + 1]] +
        0.0722 * SRGB_TO_LINEAR_LUT[src[i + 2]];
      const v = linearToSrgbByte(lum);
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
      out[i + 3] = src[i + 3];
    }
    return { width: img.width, height: img.height, data: out };
  }

  const m = VISION_LINEAR_MATRICES[mode];
  const m00 = m[0][0], m01 = m[0][1], m02 = m[0][2];
  const m10 = m[1][0], m11 = m[1][1], m12 = m[1][2];
  const m20 = m[2][0], m21 = m[2][1], m22 = m[2][2];

  for (let i = 0; i < src.length; i += 4) {
    const rl = SRGB_TO_LINEAR_LUT[src[i]];
    const gl = SRGB_TO_LINEAR_LUT[src[i + 1]];
    const bl = SRGB_TO_LINEAR_LUT[src[i + 2]];

    out[i] = linearToSrgbByte(m00 * rl + m01 * gl + m02 * bl);
    out[i + 1] = linearToSrgbByte(m10 * rl + m11 * gl + m12 * bl);
    out[i + 2] = linearToSrgbByte(m20 * rl + m21 * gl + m22 * bl);
    out[i + 3] = src[i + 3];
  }

  return { width: img.width, height: img.height, data: out };
}

/**
 * Formats the exact linear-RGB 3×3 matrix into the 20-number SVG `<feColorMatrix values="...">` string
 * so SVG `color-interpolation-filters="linearRGB"` matches `simulateVisionRgba` pixel-for-pixel.
 */
export function getVisionSvgColorMatrix(mode: VisionMode): string {
  const m = VISION_LINEAR_MATRICES[mode];
  return [
    `${m[0][0]} ${m[0][1]} ${m[0][2]} 0 0`,
    `${m[1][0]} ${m[1][1]} ${m[1][2]} 0 0`,
    `${m[2][0]} ${m[2][1]} ${m[2][2]} 0 0`,
    '0 0 0 1 0',
  ].join(' ');
}
