import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli/index.js';
import { writePngFile } from '../src/cli/image-io.js';
import { handleMcpRequest } from '../src/cli/mcp-server.js';
import {
  buildArenaVerdictCardSpec,
  compareThumbnails,
  formatArenaTerminalReport,
} from '../src/engine/ab-arena.js';
import { generateSampleRgba } from '../src/engine/samples.js';
import type { RgbaImage } from '../src/engine/types.js';
import {
  getVisionSvgColorMatrix,
  isVisionMode,
  linearToSrgbByte,
  simulateVisionRgba,
  srgbByteToLinear,
  transformRgbPixel,
  VISION_LINEAR_MATRICES,
  VISION_MODES,
} from '../src/engine/vision-sim.js';

let tmpDir = '';
let coverA = '';
let coverB = '';
let coverC = '';

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thumblab-arena-test-'));
  coverA = path.join(tmpDir, 'cover-a-before.png');
  coverB = path.join(tmpDir, 'cover-b-after.png');
  coverC = path.join(tmpDir, 'cover-c-xhs.png');
  writePngFile(coverA, generateSampleRgba('before-cluttered', 480, 270));
  writePngFile(coverB, generateSampleRgba('after-fixed', 480, 270));
  writePngFile(coverC, generateSampleRgba('xhs-vertical', 360, 480));
});

afterAll(() => {
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe('ThumbLab v0.3.0 A/B/C Head-to-Head Cover Arena Engine', () => {
  it('ranks A vs B deterministically across all 6 platforms with exact delta badges & per-dimension wins', () => {
    const imgA = generateSampleRgba('before-cluttered', 480, 270);
    const imgB = generateSampleRgba('after-fixed', 480, 270);

    const res = compareThumbnails(
      [
        { id: 'A', label: 'Draft A', image: imgA },
        { id: 'B', label: 'Refined B', image: imgB },
      ],
      { lang: 'en', theme: 'dark' },
    );

    expect(res.scope).toBe('all');
    expect(res.platforms).toHaveLength(6);
    expect(res.winnerId).toBe('B');
    expect(res.runnerUpId).toBe('A');
    expect(res.isTie).toBe(false);
    expect(res.ranked).toHaveLength(2);
    expect(res.ranked[0].id).toBe('B');
    expect(res.ranked[0].rank).toBe(1);
    expect(res.ranked[0].isWinner).toBe(true);
    expect(res.ranked[0].deltaPoints).toBeGreaterThan(0);
    expect(res.ranked[0].deltaLabelEn).toBe(`+${res.ranked[0].deltaPoints} pts vs A`);
    expect(res.ranked[0].deltaLabelZh).toContain(`+${res.ranked[0].deltaPoints}`);
    expect(res.ranked[1].deltaPoints).toBe(-res.ranked[0].deltaPoints);
    expect(res.ranked[0].dimensionWins.length).toBeGreaterThan(0);
    expect(res.platformWinners).toHaveLength(6);
  });

  it('supports 3-way A/B/C battles on a single platform and builds a 1200x675 Verdict Card spec', () => {
    const imgA = generateSampleRgba('before-cluttered', 480, 270);
    const imgB = generateSampleRgba('after-fixed', 480, 270);
    const imgC = generateSampleRgba('xhs-vertical', 360, 480);

    const res = compareThumbnails(
      [
        { id: 'A', image: imgA },
        { id: 'B', image: imgB },
        { id: 'C', image: imgC },
      ],
      { focusPlatform: 'youtube', lang: 'zh' },
    );

    expect(res.scope).toBe('youtube');
    expect(res.ranked).toHaveLength(3);
    expect(res.ranked.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(res.ranked[0].focusResult?.platformId).toBe('youtube');

    const spec = buildArenaVerdictCardSpec(res, 'zh');
    expect(spec.width).toBe(1200);
    expect(spec.height).toBe(675);
    expect(spec.candidates).toHaveLength(3);
    expect(spec.fileName).toMatch(/^thumblab-arena-winner-[abc]-youtube\.png$/);
    expect(spec.candidates[0].metrics).toHaveLength(4);

    const terminal = formatArenaTerminalReport(res);
    expect(terminal).toContain('WINNER');
    expect(terminal).toContain('Cover A/B Arena');
  });

  it('handles exact ties gracefully and rejects fewer than 2 or more than 3 candidates', () => {
    const img = generateSampleRgba('after-fixed', 320, 180);
    const tied = compareThumbnails([
      { id: 'A', image: img },
      { id: 'B', image: img },
    ]);
    expect(tied.isTie).toBe(true);
    expect(tied.ranked[0].deltaPoints).toBe(0);
    expect(tied.dimensionLeaders.safeZone.isTie).toBe(true);

    expect(() => compareThumbnails([{ id: 'A', image: img }])).toThrow();
    expect(() =>
      compareThumbnails([
        { id: 'A', image: img },
        { id: 'B', image: img },
        { id: 'C', image: img },
        { id: 'A', image: img },
      ]),
    ).toThrow();
  });
});

describe('ThumbLab v0.3.0 Pro Vision Inspector (Grayscale & Color-Blindness Simulator)', () => {
  it('ensures every linear-RGB simulation matrix preserves white and neutral gray invariance', () => {
    for (const mode of VISION_MODES) {
      expect(isVisionMode(mode)).toBe(true);
      const m = VISION_LINEAR_MATRICES[mode];
      for (const row of m) {
        const sum = row[0] + row[1] + row[2];
        expect(sum).toBeCloseTo(1.0, 5);
      }

      // White, black, and mid-gray must stay neutral across ALL vision modes
      expect(transformRgbPixel(0, 0, 0, mode)).toEqual([0, 0, 0]);
      expect(transformRgbPixel(255, 255, 255, mode)).toEqual([255, 255, 255]);
      const gray = transformRgbPixel(128, 128, 128, mode);
      expect(Math.abs(gray[0] - 128)).toBeLessThanOrEqual(1);
      expect(Math.abs(gray[1] - 128)).toBeLessThanOrEqual(1);
      expect(Math.abs(gray[2] - 128)).toBeLessThanOrEqual(1);

      const svgVals = getVisionSvgColorMatrix(mode).split(/\s+/);
      expect(svgVals).toHaveLength(20);
    }

    expect(isVisionMode('ultraviolet')).toBe(false);
    // sRGB <-> linear round-trip accuracy
    for (const v of [0, 10, 64, 128, 200, 255]) {
      expect(linearToSrgbByte(srgbByteToLinear(v))).toBe(v);
    }
  });

  it('produces accurate Rec.709 luminance grayscale and distinct dichromatic shifts while preserving alpha', () => {
    // 4-pixel test strip: pure Red, pure Green, pure Blue, semi-transparent Yellow
    const src: RgbaImage = {
      width: 4,
      height: 1,
      data: new Uint8ClampedArray([
        255, 0, 0, 255,
        0, 255, 0, 255,
        0, 0, 255, 255,
        255, 255, 0, 180,
      ]),
    };

    const gray = simulateVisionRgba(src, 'grayscale');
    // Grayscale pixels have R=G=B and Green luminance > Red luminance > Blue luminance (Rec.709)
    expect(gray.data[0]).toBe(gray.data[1]);
    expect(gray.data[1]).toBe(gray.data[2]);
    expect(gray.data[4]).toBeGreaterThan(gray.data[0]);
    expect(gray.data[0]).toBeGreaterThan(gray.data[8]);
    expect(gray.data[15]).toBe(180); // alpha preserved

    // Protanopia darkens pure red sharply vs normal
    const protan = simulateVisionRgba(src, 'protanopia');
    expect(protan.data[0]).toBeLessThan(130);
    expect(protan.data[10]).toBeGreaterThan(230); // blue preserved

    // Deuteranopia collapses red & green toward yellow-ochre while keeping blue high
    const deutan = simulateVisionRgba(src, 'deuteranopia');
    expect(deutan.data[1]).toBeGreaterThan(100); // red gains green component
    expect(deutan.data[4]).toBeGreaterThan(200); // green gains red component
    expect(deutan.data[10]).toBeGreaterThan(230); // blue preserved

    // Tritanopia shifts pure blue toward cyan-green and preserves red
    const tritan = simulateVisionRgba(src, 'tritanopia');
    expect(tritan.data[0]).toBeGreaterThan(245); // red preserved
    expect(tritan.data[9]).toBeGreaterThan(80); // pure blue gains green channel
    expect(tritan.data[10]).toBeLessThan(180); // pure blue loses blue intensity

    // Normal mode returns an identical non-mutated copy
    const normal = simulateVisionRgba(src, 'normal');
    expect(Array.from(normal.data)).toEqual(Array.from(src.data));
    expect(normal.data).not.toBe(src.data);
  });
});

describe('ThumbLab v0.3.0 CLI `compare` & MCP `compare_thumbnails`', () => {
  it('runs `thumblab compare <a> <b> [c]` on real PNG files with JSON and human output', () => {
    const jsonRes = runCli([
      'compare',
      coverA,
      coverB,
      coverC,
      '--platform',
      'youtube,bilibili,xiaohongshu',
      '--json',
    ]);
    expect(jsonRes.exitCode).toBe(0);
    const parsed = JSON.parse(jsonRes.stdout);
    expect(parsed.ranked).toHaveLength(3);
    expect(['B', 'C']).toContain(parsed.winnerId);
    expect(parsed.ranked[2].id).toBe('A');
    expect(parsed.ranked[0].score).toBeGreaterThan(parsed.ranked[2].score);
    expect(parsed.platforms).toEqual(['youtube', 'bilibili', 'xiaohongshu']);

    const humanRes = runCli(['compare', coverA, coverB, '--platform', 'youtube']);
    expect(humanRes.exitCode).toBe(0);
    expect(humanRes.stdout).toContain('[WINNER]');
    expect(humanRes.stdout).toContain('pts vs');

    const sampleRes = runCli(['compare', '--samples', 'before,after', '--json']);
    expect(sampleRes.exitCode).toBe(0);
    expect(JSON.parse(sampleRes.stdout).winnerId).toBe('B');

    // Invalid candidate count returns exit code 2
    expect(runCli(['compare', coverA]).exitCode).toBe(2);
  });

  it('executes MCP `compare_thumbnails` tool cleanly with local image paths and samples', () => {
    const res = handleMcpRequest({
      jsonrpc: '2.0',
      id: 42,
      method: 'tools/call',
      params: {
        name: 'compare_thumbnails',
        arguments: {
          candidates: [
            { id: 'A', label: 'Before', imagePath: coverA },
            { id: 'B', label: 'After', imagePath: coverB },
            { id: 'C', label: 'XHS', sample: 'xhs' },
          ],
          focusPlatform: 'all',
          lang: 'en',
        },
      },
    });
    expect(res?.error).toBeUndefined();
    const content = (res?.result as { content: Array<{ text: string }> }).content;
    const comparison = JSON.parse(content[0].text);
    expect(['B', 'C']).toContain(comparison.winnerId);
    expect(comparison.ranked).toHaveLength(3);
    expect(comparison.ranked[2].id).toBe('A');
    expect(comparison.ranked[0].score).toBeGreaterThan(comparison.ranked[2].score);
    expect(comparison.platformWinners).toHaveLength(6);
  });
});
