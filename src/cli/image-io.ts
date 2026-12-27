import fs from 'node:fs';
import { createRequire } from 'node:module';
import initWebp from '@jsquash/webp/codec/dec/webp_dec.js';
import initAvif from '@jsquash/avif/codec/dec/avif_dec.js';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import { generateSampleRgba, type SamplePresetId } from '../engine/samples.js';
import type { RgbaImage } from '../engine/types.js';

// Load the shipped binaries directly from disk. Emscripten otherwise tries
// fetch(file://…), which fails offline under Node. The sync CLI and MCP
// share one initialized instance per codec.
const resolve = createRequire(import.meta.url).resolve;
const binary = (id: string) => ({ wasmBinary: fs.readFileSync(resolve(id)) });
const [webp, avif] = await Promise.all([
  initWebp(binary('@jsquash/webp/codec/dec/webp_dec.wasm')),
  initAvif(binary('@jsquash/avif/codec/dec/avif_dec.wasm')),
]);

function isAvif(buf: Buffer): boolean {
  if (buf.length < 16 || buf.toString('ascii', 4, 8) !== 'ftyp') return false;
  // Some encoders use mif1 as the major brand and avif as a compatible brand.
  const end = Math.min(buf.length, buf.readUInt32BE(0));
  for (let offset = 8; offset + 4 <= end; offset += 4) {
    if (offset !== 12 && ['avif', 'avis'].includes(buf.toString('ascii', offset, offset + 4))) return true;
  }
  return false;
}

export function decodeImageBuffer(buf: Buffer): RgbaImage {
  // PNG magic header: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    const parsed = PNG.sync.read(buf);
    return {
      width: parsed.width,
      height: parsed.height,
      data: new Uint8ClampedArray(parsed.data.buffer, parsed.data.byteOffset, parsed.data.byteLength),
    };
  }

  // JPEG magic header: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    const decoded = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true });
    return {
      width: decoded.width,
      height: decoded.height,
      data: new Uint8ClampedArray(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength),
    };
  }

  const isWebp = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  if (isWebp || isAvif(buf)) {
    // Buffer views may be slices of a shared Node slab. Pass only the file bytes.
    const bytes = Uint8Array.from(buf);
    const image = isWebp ? webp.decode(bytes) : avif.decode(bytes, 8);
    if (!image || !image.width || !image.height || image.data.length !== image.width * image.height * 4) {
      throw new Error(`Could not decode this ${isWebp ? 'WebP' : 'AVIF'} image.`);
    }
    return { width: image.width, height: image.height, data: new Uint8ClampedArray(image.data) };
  }

  throw new Error('Unsupported image format. Please provide PNG, JPEG, WebP or AVIF.');
}

export function readImageFile(filePath: string): RgbaImage {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Image file not found: ${filePath}`);
  }
  const buf = fs.readFileSync(filePath);
  return decodeImageBuffer(buf);
}

export function decodeBase64Image(base64Input: string): RgbaImage {
  const cleaned = base64Input.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
  const buf = Buffer.from(cleaned, 'base64');
  return decodeImageBuffer(buf);
}

export function encodePngBuffer(img: RgbaImage): Buffer {
  const png = new PNG({ width: img.width, height: img.height });
  png.data = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength);
  return PNG.sync.write(png);
}

export function writePngFile(filePath: string, img: RgbaImage): void {
  const buf = encodePngBuffer(img);
  fs.writeFileSync(filePath, buf);
}

export function resolveSamplePreset(name: string): SamplePresetId {
  const norm = name.trim().toLowerCase();
  if (norm === 'before' || norm === 'before-cluttered' || norm === 'fail') {
    return 'before-cluttered';
  }
  if (norm === 'after' || norm === 'after-fixed' || norm === 'pass') {
    return 'after-fixed';
  }
  if (norm === 'xhs' || norm === 'xhs-vertical' || norm === 'vertical') {
    return 'xhs-vertical';
  }
  throw new Error(`Unknown sample preset "${name}". Use: before, after, or xhs.`);
}

export function loadSampleImage(name: string): RgbaImage {
  const preset = resolveSamplePreset(name);
  if (preset === 'xhs-vertical') {
    return generateSampleRgba(preset, 540, 720);
  }
  return generateSampleRgba(preset, 640, 360);
}
