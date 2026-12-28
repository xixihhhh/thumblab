import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { auditThumbnail } from '../src/engine/auditor.js';
import {
  decodeHeicBuffer,
  downscaleRgbaImage,
  getHeicFallbackTip,
  hasHeicMagicBytes,
  HeicDecodeError,
  isHeicFile,
  isHeicFileName,
  isHeicMimeType,
  type HeicDecoderModule,
} from '../src/engine/heic.js';
import {
  extractPastedImageFile,
  isEditableTarget,
  isInAppWebView,
} from '../src/engine/privacy-audit.js';
import { needsHeicDecoder } from '../src/ui/cover-decoder.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DOCS = path.join(ROOT, 'docs');

// Real 16x16 iPhone-compatible HEIC (ftypheic) fixture — 503 bytes, RGB ~(240, 120, 40)
const REAL_16X16_HEIC_BASE64 =
  'AAAAJGZ0eXBoZWljAAAAAG1pZjFNaVBybWlhZk1pSEJoZWljAAABhm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAHBpY3QAAAAAAAAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAAADnBpdG0AAAAAAAEAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABodmMxAAAAAOZpcHJwAAAAxWlwY28AAAATY29scm5jbHgAAgACAAaAAAAADGNsbGkAywBAAAAAFGlzcGUAAAAAAAAAEAAAABAAAAAJaXJvdAAAAAAQcGl4aQAAAAADCAgIAAAAcWh2Y0MBA3AAAACwAAAAAAAe8AD8/fj4AAALA6AAAQAXQAEMAf//A3AAAAMAsAAAAwAAAwAecCShAAEAI0IBAQNwAAADALAAAAMAAAMAHqAUIEHAkwziHuRZVNwICBgCogABAAlEAcBhcshEU2QAAAAZaXBtYQAAAAAAAAABAAEGgQIDBYaEAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAAboAAAA9AAAAAW1kYXQAAAAAAAAATQAAADkoAa+i9kaBfMX55Z//5QvsvpJ71f/ygfI+1ui/1Uj3TLJn+iD5w/+fBkOz07+6dCL2FfgrcISbIrg=';

describe('ThumbLab pure-local lazy HEIC/HEIF decoding', () => {
  it('detects .heic/.heif by extension, MIME type, and ISO-BMFF ftyp magic bytes', () => {
    expect(isHeicFileName('COVER_01.HEIC')).toBe(true);
    expect(isHeicFileName('portrait.heif')).toBe(true);
    expect(isHeicFileName('thumb.png')).toBe(false);

    expect(isHeicMimeType('image/heic')).toBe(true);
    expect(isHeicMimeType('IMAGE/HEIF')).toBe(true);
    expect(isHeicMimeType('image/png')).toBe(false);

    const realHeic = Uint8Array.from(Buffer.from(REAL_16X16_HEIC_BASE64, 'base64'));
    expect(hasHeicMagicBytes(realHeic)).toBe(true);
    expect(isHeicFile({ name: 'unnamed', type: '' }, realHeic)).toBe(true);

    const fakeMp4 = new Uint8Array([
      0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x00,
      0x00, 0x6d, 0x70, 0x34, 0x31,
    ]);
    expect(hasHeicMagicBytes(fakeMp4)).toBe(false);
    expect(isHeicFile({ name: 'clip.mp4', type: 'video/mp4' }, fakeMp4)).toBe(false);
  });

  it('keeps native AVIF previews offline when the file also claims the generic mif1 brand', () => {
    const header = fs.readFileSync(path.join(ROOT, 'tests/fixtures/cover.avif')).subarray(0, 64);
    expect(header.toString('ascii', 8, 12)).toBe('avif');
    expect(header.toString('ascii', 16, 20)).toBe('mif1');
    const file = { name: 'cover.avif', type: 'image/avif' };
    expect(needsHeicDecoder(file, header)).toBe(false);
    const compatible = Buffer.from(header);
    compatible.write('mif1', 8);
    compatible.write('avis', 20);
    expect(needsHeicDecoder({ name: 'image', type: '' }, compatible)).toBe(false);
    compatible.writeUInt32BE(20, 0); // The following brand is outside the ftyp box.
    expect(needsHeicDecoder({ name: 'image', type: '' }, compatible)).toBe(true);
    const heic = Buffer.from(REAL_16X16_HEIC_BASE64, 'base64');
    expect(needsHeicDecoder({ name: 'image', type: '' }, heic)).toBe(true);
    expect(needsHeicDecoder({ name: 'image.heic', type: '' })).toBe(true);
  });

  it('decodes a real 16x16 iPhone HEIC container locally via bundled libheif-js WASM and audits it', async () => {
    const realHeic = Uint8Array.from(Buffer.from(REAL_16X16_HEIC_BASE64, 'base64'));
    const decoded = await decodeHeicBuffer(realHeic, { maxLongEdge: 1280 });
    expect(decoded.naturalWidth).toBe(16);
    expect(decoded.naturalHeight).toBe(16);
    expect(decoded.image.width).toBe(16);
    expect(decoded.image.height).toBe(16);
    expect(decoded.image.data.length).toBe(16 * 16 * 4);
    expect(decoded.image.data[0]).toBeGreaterThan(220);
    expect(decoded.image.data[3]).toBe(255);

    // Pipe decoded HEIC directly into ThumbLab 8-platform CTR auditor
    const report = auditThumbnail(decoded.image, { lang: 'en', theme: 'dark' });
    expect(report.platforms).toHaveLength(8);
    expect(report.overallScore).toBeGreaterThanOrEqual(0);
    expect(report.overallScore).toBeLessThanOrEqual(100);
  });

  it('dispatches through injected lazy decoder, frees handles, and downscales large frames', async () => {
    const freeSpy = vi.fn();
    const mockLoader = vi.fn(
      async (): Promise<HeicDecoderModule> => ({
        HeifDecoder: class {
          decode() {
            return [
              {
                get_width: () => 2560,
                get_height: () => 1440,
                display(
                  imgData: { data: Uint8ClampedArray; width: number; height: number },
                  cb: (
                    displayData: { data: Uint8ClampedArray; width: number; height: number } | null,
                  ) => void,
                ) {
                  imgData.data.fill(200);
                  cb(imgData);
                },
                free: freeSpy,
              },
            ];
          }
        },
      }),
    );

    const res = await decodeHeicBuffer(new Uint8Array(32), {
      maxLongEdge: 1280,
      loadDecoder: mockLoader,
    });
    expect(mockLoader).toHaveBeenCalledTimes(1);
    expect(freeSpy).toHaveBeenCalledTimes(1);
    expect(res.naturalWidth).toBe(2560);
    expect(res.naturalHeight).toBe(1440);
    expect(res.image.width).toBe(1280);
    expect(res.image.height).toBe(720);

    expect(downscaleRgbaImage(res.image, 1280).width).toBe(1280);
  });

  it('throws structured HeicDecodeError and provides actionable bilingual tips on failure', async () => {
    await expect(decodeHeicBuffer(new Uint8Array(4))).rejects.toMatchObject({
      name: 'HeicDecodeError',
      code: 'EMPTY_BUFFER',
    });

    const failingLoader = async (): Promise<HeicDecoderModule> => ({
      HeifDecoder: class {
        decode() {
          return [
            {
              get_width: () => 64,
              get_height: () => 64,
              display(
                _imgData: { data: Uint8ClampedArray; width: number; height: number },
                cb: (
                  displayData: { data: Uint8ClampedArray; width: number; height: number } | null,
                ) => void,
              ) {
                cb(null);
              },
            },
          ];
        }
      },
    });

    await expect(
      decodeHeicBuffer(new Uint8Array(32), { loadDecoder: failingLoader }),
    ).rejects.toBeInstanceOf(HeicDecodeError);

    expect(getHeicFallbackTip('en', 'IMG_99.HEIC')).toContain('IMG_99.HEIC');
    expect(getHeicFallbackTip('zh', 'IMG_99.HEIC')).toContain('macOS');
  });
});

describe('ThumbLab PWA offline SW hardening, lazy chunk split, WebView guard & paste', () => {
  it('precaches all entry JS/CSS assets from docs/index.html while keeping libheif-bundle lazy', () => {
    const indexHtml = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
    const swCode = fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8');

    const refs = Array.from(
      indexHtml.matchAll(/(?:src|href)=["'](\.?\/?assets\/[^"']+\.(?:js|css))["']/g),
      (m) => {
        const raw = m[1];
        return raw.startsWith('./') ? raw : raw.startsWith('/') ? `.${raw}` : `./${raw}`;
      },
    );
    expect(refs.length).toBeGreaterThanOrEqual(2);
    for (const ref of refs) {
      expect(swCode, `Expected entry asset ${ref} in docs/sw.js`).toContain(`"${ref}"`);
      expect(fs.existsSync(path.join(DOCS, ref.replace(/^\.\//, '')))).toBe(true);
    }

    // Verify libheif-bundle is emitted as a separate lazy chunk (not loaded in index.html)
    const assetFiles = fs.readdirSync(path.join(DOCS, 'assets'));
    const heifChunk = assetFiles.find((f) => /libheif-bundle.*\.js$/i.test(f));
    expect(heifChunk, 'Expected separate lazy libheif-bundle JS chunk in docs/assets').toBeDefined();
    expect(indexHtml).not.toContain(heifChunk!);
  });

  it('guards ./index.html fallback with request.mode === navigate and returns 503 for missing offline assets', () => {
    const swCode = fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8');
    expect(swCode).toContain("request.mode === 'navigate'");
    expect(swCode).toContain('status: 503');

    const nonNavSection = swCode.split("return;\n  }\n")[1] ?? '';
    expect(nonNavSection.length).toBeGreaterThan(20);
    expect(nonNavSection).not.toContain("caches.match('./index.html')");
    expect(nonNavSection).toContain('status: 503');
  });

  it('ships viewport-fit=cover, PWA file_handlers with image/* + .heic/.heif, and branded 404.html', () => {
    const indexHtml = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
    expect(indexHtml).toContain('viewport-fit=cover');

    const manifest = JSON.parse(
      fs.readFileSync(path.join(DOCS, 'manifest.webmanifest'), 'utf8'),
    ) as {
      file_handlers?: Array<{ action: string; accept: Record<string, string[]> }>;
    };
    expect(Array.isArray(manifest.file_handlers)).toBe(true);
    const accept = manifest.file_handlers![0].accept;
    expect(accept['image/*']).toEqual(expect.arrayContaining(['.png', '.jpg', '.heic', '.heif']));

    const notFoundHtml = fs.readFileSync(path.join(DOCS, '404.html'), 'utf8');
    expect(notFoundHtml).toContain('ThumbLab');
    expect(notFoundHtml).toContain('404');
  });

  it('detects WeChat, XHS, QQ, Weibo, Lark in-app WebViews and ?webview=1 preview flag', () => {
    expect(isInAppWebView('Mozilla/5.0 MicroMessenger/8.0.48', '')).toBe(true);
    expect(isInAppWebView('Mozilla/5.0 XiaoHongShu/8.20', '')).toBe(true);
    expect(isInAppWebView('Mozilla/5.0 xhs_android', '')).toBe(true);
    expect(isInAppWebView('Mozilla/5.0 QQ/9.0', '')).toBe(true);
    expect(isInAppWebView('Mozilla/5.0 Weibo', '')).toBe(true);
    expect(isInAppWebView('Mozilla/5.0 Lark/7.12', '')).toBe(true);
    expect(isInAppWebView('Mozilla/5.0 Chrome/131.0', '?webview=1')).toBe(true);
    expect(isInAppWebView('Mozilla/5.0 Chrome/131.0 Safari/537.36', '')).toBe(false);
  });

  it('guards editable targets and extracts pasted image / HEIC files cleanly', () => {
    expect(isEditableTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isEditableTarget({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: 'MAIN', isContentEditable: false })).toBe(false);

    const png = new File([new Uint8Array([137, 80, 78, 71])], 'cover.png', { type: 'image/png' });
    const heicNoMime = new File([new Uint8Array([0, 0, 0, 24])], 'IMG_001.HEIC', { type: '' });
    const txt = new File(['title'], 'title.txt', { type: 'text/plain' });

    expect(extractPastedImageFile({ files: [txt, png] })?.name).toBe('cover.png');
    expect(extractPastedImageFile({ files: [heicNoMime] })?.name).toBe('IMG_001.HEIC');
    expect(
      extractPastedImageFile({
        files: [],
        items: [{ kind: 'file', type: 'image/png', getAsFile: () => png }],
      })?.name,
    ).toBe('cover.png');
    expect(extractPastedImageFile({ files: [txt] })).toBeNull();
  });
});
