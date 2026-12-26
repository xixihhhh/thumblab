import type { RgbaImage } from './types.js';

const HEIC_EXT_RE = /\.(heic|heif)$/i;
const HEIC_MIME_SET = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
]);
const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

export type HeicDecodeErrorCode =
  | 'EMPTY_BUFFER'
  | 'NO_IMAGES'
  | 'UNSUPPORTED_VARIANT'
  | 'DECODER_UNAVAILABLE'
  | 'DISPLAY_FAILED';

export class HeicDecodeError extends Error {
  readonly code: HeicDecodeErrorCode;

  constructor(code: HeicDecodeErrorCode, message: string) {
    super(message);
    this.name = 'HeicDecodeError';
    this.code = code;
  }
}

export interface HeifDecodedImageHandle {
  get_width(): number;
  get_height(): number;
  display(
    imageData: { data: Uint8ClampedArray; width: number; height: number },
    callback: (displayData: { data: Uint8ClampedArray; width: number; height: number } | null) => void,
  ): void;
  free?: () => void;
}

export interface HeicDecoderModule {
  HeifDecoder: new () => {
    decode(data: Uint8Array | ArrayBuffer): HeifDecodedImageHandle[];
  };
}

export interface DecodedHeicResult {
  image: RgbaImage;
  fullImage: RgbaImage;
  naturalWidth: number;
  naturalHeight: number;
}

export function isHeicFileName(name: string): boolean {
  return HEIC_EXT_RE.test(name.trim());
}

export function isHeicMimeType(mime: string): boolean {
  return HEIC_MIME_SET.has(mime.trim().toLowerCase());
}

function readFourCC(bytes: Uint8Array, offset: number): string {
  if (offset < 0 || offset + 4 > bytes.byteLength) return '';
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  );
}

/**
 * Inspects ISO Base Media File Format `ftyp` header box to detect HEIC/HEIF containers
 * regardless of file extension or missing browser MIME type.
 */
export function hasHeicMagicBytes(buffer: Uint8Array | ArrayBuffer): boolean {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength < 12) return false;
  if (readFourCC(bytes, 4) !== 'ftyp') return false;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const declaredBoxSize = view.getUint32(0, false);
  const boxEnd =
    declaredBoxSize >= 12
      ? Math.min(bytes.byteLength, declaredBoxSize)
      : Math.min(bytes.byteLength, 64);

  const majorBrand = readFourCC(bytes, 8).toLowerCase();
  if (HEIC_BRANDS.has(majorBrand)) return true;

  for (let offset = 16; offset + 4 <= boxEnd; offset += 4) {
    const brand = readFourCC(bytes, offset).toLowerCase();
    if (HEIC_BRANDS.has(brand)) return true;
  }
  return false;
}

export function isHeicFile(
  file: { name?: string; type?: string },
  headerBytes?: Uint8Array | ArrayBuffer,
): boolean {
  if (file.type && isHeicMimeType(file.type)) return true;
  if (file.name && isHeicFileName(file.name)) return true;
  if (headerBytes && hasHeicMagicBytes(headerBytes)) return true;
  return false;
}

/**
 * Downscales RGBA buffer to fit `maxLongEdge` cleanly in pure JS (works in browser RAM & Node).
 */
export function downscaleRgbaImage(image: RgbaImage, maxLongEdge: number): RgbaImage {
  if (maxLongEdge <= 0) return image;
  const longEdge = Math.max(image.width, image.height);
  if (longEdge <= maxLongEdge) return image;

  const scale = maxLongEdge / longEdge;
  const targetW = Math.max(16, Math.round(image.width * scale));
  const targetH = Math.max(16, Math.round(image.height * scale));
  const out = new Uint8ClampedArray(targetW * targetH * 4);
  const src = image.data;
  const xRatio = image.width / targetW;
  const yRatio = image.height / targetH;

  for (let y = 0; y < targetH; y++) {
    const srcY = Math.min(image.height - 1, Math.floor(y * yRatio));
    const rowOff = srcY * image.width;
    const dstRowOff = y * targetW;
    for (let x = 0; x < targetW; x++) {
      const srcX = Math.min(image.width - 1, Math.floor(x * xRatio));
      const si = (rowOff + srcX) * 4;
      const di = (dstRowOff + x) * 4;
      out[di] = src[si];
      out[di + 1] = src[si + 1];
      out[di + 2] = src[si + 2];
      out[di + 3] = src[si + 3];
    }
  }

  return { width: targetW, height: targetH, data: out };
}

let cachedDecoderPromise: Promise<HeicDecoderModule> | null = null;

/**
 * Lazy-loads the pure-local bundled `libheif-js` WASM chunk on demand (ZERO external CDN,
 * ZERO initial bundle bloat when user never uploads HEIC).
 */
export async function loadLocalHeicDecoder(): Promise<HeicDecoderModule> {
  if (!cachedDecoderPromise) {
    cachedDecoderPromise = import('libheif-js/libheif-wasm/libheif-bundle.mjs')
      .then((mod) => {
        const factory = mod.default;
        if (typeof factory !== 'function') {
          throw new HeicDecodeError(
            'DECODER_UNAVAILABLE',
            'Bundled local HEIC decoder module did not export a factory.',
          );
        }
        return factory();
      })
      .catch((err) => {
        cachedDecoderPromise = null;
        if (err instanceof HeicDecodeError) throw err;
        throw new HeicDecodeError(
          'DECODER_UNAVAILABLE',
          err instanceof Error ? err.message : 'Failed to initialize local HEIC WASM decoder.',
        );
      });
  }
  return cachedDecoderPromise;
}

/**
 * Decodes an iPhone `.HEIC` / `.HEIF` buffer 100% locally in RAM via lazy-loaded WASM `libheif-js`.
 */
export async function decodeHeicBuffer(
  buffer: Uint8Array | ArrayBuffer,
  options?: {
    maxLongEdge?: number;
    loadDecoder?: () => Promise<HeicDecoderModule>;
  },
): Promise<DecodedHeicResult> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength < 12) {
    throw new HeicDecodeError('EMPTY_BUFFER', 'HEIC file is empty or truncated.');
  }

  const loader = options?.loadDecoder ?? loadLocalHeicDecoder;
  const libheif = await loader();
  if (!libheif || typeof libheif.HeifDecoder !== 'function') {
    throw new HeicDecodeError('DECODER_UNAVAILABLE', 'Local HEIC decoder is unavailable.');
  }

  let images: HeifDecodedImageHandle[];
  try {
    const decoder = new libheif.HeifDecoder();
    images = decoder.decode(bytes);
  } catch (err) {
    throw new HeicDecodeError(
      'UNSUPPORTED_VARIANT',
      err instanceof Error
        ? err.message
        : 'Unsupported HEIC/HEIF bitstream variant (e.g. 10-bit HDR or damaged container).',
    );
  }

  if (!Array.isArray(images) || images.length === 0) {
    throw new HeicDecodeError(
      'NO_IMAGES',
      'No decodable primary image found in this HEIC/HEIF container.',
    );
  }

  const primary = images[0];
  try {
    const naturalWidth = primary.get_width();
    const naturalHeight = primary.get_height();
    if (
      !Number.isFinite(naturalWidth) ||
      !Number.isFinite(naturalHeight) ||
      naturalWidth <= 0 ||
      naturalHeight <= 0
    ) {
      throw new HeicDecodeError('UNSUPPORTED_VARIANT', 'HEIC frame reported invalid dimensions.');
    }

    const rgba = new Uint8ClampedArray(naturalWidth * naturalHeight * 4);
    const displayResult = await new Promise<{
      data: Uint8ClampedArray;
      width: number;
      height: number;
    }>((resolve, reject) => {
      try {
        primary.display({ data: rgba, width: naturalWidth, height: naturalHeight }, (out) => {
          if (!out) {
            reject(
              new HeicDecodeError(
                'DISPLAY_FAILED',
                'This HEIC variant (such as 10-bit ProRAW/HDR HEIF) could not be rasterized locally.',
              ),
            );
            return;
          }
          resolve(out);
        });
      } catch (err) {
        reject(
          new HeicDecodeError(
            'UNSUPPORTED_VARIANT',
            err instanceof Error ? err.message : 'HEIC rasterization failed.',
          ),
        );
      }
    });

    const fullImage: RgbaImage = {
      width: displayResult.width,
      height: displayResult.height,
      data: displayResult.data,
    };
    const maxLongEdge = options?.maxLongEdge ?? 1280;
    const analysisImage = downscaleRgbaImage(fullImage, maxLongEdge);

    return {
      image: analysisImage,
      fullImage,
      naturalWidth: displayResult.width,
      naturalHeight: displayResult.height,
    };
  } finally {
    for (const img of images) {
      try {
        img.free?.();
      } catch {
        // ignore double free
      }
    }
  }
}

export function getHeicFallbackTip(lang: 'en' | 'zh', fileName: string): string {
  const safeName = fileName || 'image.heic';
  if (lang === 'zh') {
    return `无法本地解码 HEIC 图片（${safeName}），可能是 10-bit ProRAW/HDR 变体或文件损坏。建议：在 macOS「预览」中导出为 PNG/JPG，或在 iPhone「设置 → 相机 → 格式」选择「兼容性最佳」。`;
  }
  return `Could not decode HEIC locally (${safeName}) — likely a 10-bit ProRAW/HDR variant or damaged file. Tip: export as PNG/JPG in macOS Preview, or set iPhone Settings → Camera → Formats → Most Compatible.`;
}
