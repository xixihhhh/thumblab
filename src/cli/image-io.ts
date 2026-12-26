import fs from 'node:fs';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import { generateSampleRgba, type SamplePresetId } from '../engine/samples.js';
import type { RgbaImage } from '../engine/types.js';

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

  throw new Error('Unsupported image format. Please provide a PNG or JPEG image.');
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
