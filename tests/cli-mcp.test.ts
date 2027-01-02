import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runCli } from '../src/cli/index.js';
import {
  decodeBase64Image,
  encodePngBuffer,
  readImageFile,
  writePngFile,
} from '../src/cli/image-io.js';
import { handleMcpRequest, MCP_TOOLS } from '../src/cli/mcp-server.js';
import { generateSampleRgba } from '../src/engine/samples.js';

let tmpDir = '';
let beforePng = '';
let afterPng = '';

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thumblab-test-'));
  beforePng = path.join(tmpDir, 'before.png');
  afterPng = path.join(tmpDir, 'after.png');
  writePngFile(beforePng, generateSampleRgba('before-cluttered', 480, 270));
  writePngFile(afterPng, generateSampleRgba('after-fixed', 480, 270));
});

afterAll(() => {
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe('CLI image I/O and audit commands', () => {
  it('round-trips PNG buffers and base64 data URIs accurately', () => {
    const loaded = readImageFile(afterPng);
    expect(loaded.width).toBe(480);
    expect(loaded.height).toBe(270);

    const b64 = `data:image/png;base64,${encodePngBuffer(loaded).toString('base64')}`;
    const decoded = decodeBase64Image(b64);
    expect(decoded.width).toBe(480);
    expect(decoded.height).toBe(270);
  });

  it.each(['webp', 'avif'])('decodes the synthetic %s cover in the CLI and both MCP inputs', (format) => {
    const file = path.resolve('tests/fixtures/cover.' + format);
    const image = readImageFile(file);
    expect([image.width, image.height]).toEqual([320, 180]);
    // The fixture has a gold circle on a dark ground. Check actual pixels after decoding.
    const pixel = (x: number, y: number) => image.data[(y * image.width + x) * 4];
    expect(pixel(200, 90)).toBeGreaterThan(220);
    expect(pixel(10, 10)).toBeLessThan(70);
    expect(decodeBase64Image(encodePngBuffer(image).toString('base64')).data).toEqual(image.data);
    const result = runCli(['audit', file, '--json']);
    expect(result.exitCode).toBe(0);
    const { platforms } = JSON.parse(result.stdout);
    expect(platforms).toHaveLength(8);
    expect(platforms[0].squint).toBeDefined();
    expect(platforms[0].findings.length).toBeGreaterThan(0);
    const imageBase64 = `data:image/${format};base64,${fs.readFileSync(file).toString('base64')}`;
    for (const args of [{ imagePath: file }, { imageBase64 }]) {
      const res = handleMcpRequest({ jsonrpc: '2.0', id: 7, method: 'tools/call',
        params: { name: 'audit_thumbnail', arguments: args } });
      const content = (res?.result as { content: Array<{ text: string }> }).content;
      expect(JSON.parse(content[0].text).platforms).toEqual(platforms);
    }
  });

  it('prints help and version with exit code 0', () => {
    const help = runCli(['--help']);
    expect(help.exitCode).toBe(0);
    expect(help.stdout).toContain('thumblab audit');
    expect(help.stdout).toContain('thumblab compare');
    expect(help.stdout).toContain('thumblab mcp');

    const ver = runCli(['--version']);
    expect(ver.exitCode).toBe(0);
    expect(ver.stdout).toContain('0.4.1');
  });

  it('audits real PNG files and outputs valid deterministic JSON', () => {
    const res = runCli([
      'audit',
      beforePng,
      '--platform',
      'youtube,bilibili,xiaohongshu,douyin',
      '--title',
      'Testing My Thumbnail Cover',
      '--json',
    ]);
    expect(res.exitCode).toBe(0);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.platforms).toHaveLength(4);
    expect(parsed.imageSize).toEqual({ width: 480, height: 270 });
    expect(parsed.platforms[0].platformId).toBe('youtube');
  });

  it('returns exit code 1 when --min-score or --fail-on-occlusion thresholds fail', () => {
    const failScore = runCli(['audit', beforePng, '--platform', 'youtube', '--min-score', '85']);
    expect(failScore.exitCode).toBe(1);

    const failOcc = runCli(['audit', beforePng, '--platform', 'youtube', '--fail-on-occlusion']);
    expect(failOcc.exitCode).toBe(1);

    const passAfter = runCli([
      'audit',
      afterPng,
      '--platform',
      'youtube',
      '--min-score',
      '80',
      '--fail-on-occlusion',
    ]);
    expect(passAfter.exitCode).toBe(0);
  });

  it('supports --sample before|after without external image files', () => {
    const res = runCli(['audit', '--sample', 'after', '--platform', 'youtube,wechat', '--json']);
    expect(res.exitCode).toBe(0);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.platforms).toHaveLength(2);
    expect(parsed.overallScore).toBeGreaterThanOrEqual(75);
  });

  it('renders both PNG and SVG safe-zone diagnostic artifacts via `thumblab render`', () => {
    const outPng = path.join(tmpDir, 'yt-report.png');
    const outSvg = path.join(tmpDir, 'yt-report.svg');

    const r1 = runCli(['render', beforePng, '--platform', 'youtube', '--out', outPng]);
    expect(r1.exitCode).toBe(0);
    expect(fs.existsSync(outPng)).toBe(true);
    expect(fs.statSync(outPng).size).toBeGreaterThan(2000);

    const r2 = runCli(['render', beforePng, '--platform', 'wechat', '--out', outSvg]);
    expect(r2.exitCode).toBe(0);
    expect(fs.readFileSync(outSvg, 'utf8')).toContain('<svg');
  });

  it('returns exit code 2 on missing file, invalid platform, or unknown command', () => {
    expect(runCli(['audit', '/nonexistent/cover.png']).exitCode).toBe(2);
    expect(runCli(['audit', afterPng, '--platform', 'invalid_plat']).exitCode).toBe(2);
    expect(runCli(['unknown-cmd']).exitCode).toBe(2);
    expect(runCli(['audit']).exitCode).toBe(2);
  });
});

describe('Built-in stdio MCP server protocol', () => {
  it('handles initialize, ping, notifications, and tools/list', () => {
    const init = handleMcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    expect(init?.result).toMatchObject({
      protocolVersion: '2024-11-05',
      serverInfo: { name: 'thumblab' },
    });

    expect(handleMcpRequest({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull();
    expect(handleMcpRequest({ jsonrpc: '2.0', id: 2, method: 'ping' })?.result).toEqual({});

    const list = handleMcpRequest({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
    const tools = (list?.result as { tools: typeof MCP_TOOLS }).tools;
    expect(tools.map((t) => t.name)).toEqual([
      'audit_thumbnail',
      'render_safezone_report',
      'compare_thumbnails',
    ]);
    for (const tool of tools) {
      expect(typeof tool.annotations?.title).toBe('string');
      expect(tool.annotations.title.length).toBeGreaterThan(0);
      expect(typeof tool.annotations?.readOnlyHint).toBe('boolean');
      expect(typeof tool.annotations?.destructiveHint).toBe('boolean');
      expect(typeof tool.annotations?.idempotentHint).toBe('boolean');
      expect(typeof tool.annotations?.openWorldHint).toBe('boolean');
    }
  });

  it('executes audit_thumbnail tool with imagePath and imageBase64', () => {
    const res = handleMcpRequest({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'audit_thumbnail',
        arguments: {
          imagePath: afterPng,
          platforms: ['youtube', 'xiaohongshu'],
          title: 'MCP Audit Test',
        },
      },
    });
    expect(res?.error).toBeUndefined();
    const content = (res?.result as { content: Array<{ text: string }> }).content;
    const report = JSON.parse(content[0].text);
    expect(report.platforms).toHaveLength(2);
    expect(report.overallScore).toBeGreaterThanOrEqual(75);
  });

  it('executes render_safezone_report in svg, png, and markdown modes', () => {
    const svgOut = path.join(tmpDir, 'mcp-yt.svg');
    const svgRes = handleMcpRequest({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'render_safezone_report',
        arguments: {
          sample: 'before',
          platform: 'youtube',
          format: 'svg',
          outputPath: svgOut,
        },
      },
    });
    expect(svgRes?.error).toBeUndefined();
    expect(fs.readFileSync(svgOut, 'utf8')).toContain('<svg');

    const pngRes = handleMcpRequest({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'render_safezone_report',
        arguments: {
          sample: 'before',
          platform: 'tiktok',
          format: 'png',
        },
      },
    });
    const pngContent = (pngRes?.result as { content: Array<{ type: string; mimeType?: string }> }).content;
    expect(pngContent.some((c) => c.type === 'image' && c.mimeType === 'image/png')).toBe(true);

    const mdRes = handleMcpRequest({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: {
        name: 'render_safezone_report',
        arguments: {
          sample: 'after',
          platform: 'wechat',
          format: 'markdown',
        },
      },
    });
    const mdContent = (mdRes?.result as { content: Array<{ text: string }> }).content;
    expect(mdContent[0].text).toContain('WeChat Official Dual Cover');
  });

  it('returns JSON-RPC error on unknown tool or missing image input', () => {
    const unknownTool = handleMcpRequest({
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'does_not_exist', arguments: {} },
    });
    expect(unknownTool?.error?.code).toBe(-32601);

    const badArgs = handleMcpRequest({
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: { name: 'audit_thumbnail', arguments: {} },
    });
    expect(badArgs?.error?.code).toBe(-32000);
  });

  it('runs end-to-end over real stdio subprocess (`node dist/cli/index.js mcp`)', () => {
    const cliEntry = path.resolve('dist/cli/index.js');
    if (!fs.existsSync(cliEntry)) return;

    const payload = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'audit_thumbnail',
          arguments: { sample: 'after', platforms: ['youtube', 'bilibili'] },
        },
      }),
    ].join('\n') + '\n';

    const raw = execFileSync(process.execPath, [cliEntry, 'mcp'], {
      input: payload,
      encoding: 'utf8',
    });
    const lines = raw
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    expect(lines).toHaveLength(3);
    expect(lines[0].result.serverInfo.name).toBe('thumblab');
    expect(lines[1].result.tools).toHaveLength(3);
    for (const tool of lines[1].result.tools as Array<{ annotations?: Record<string, unknown> }>) {
      expect(typeof tool.annotations?.title).toBe('string');
      expect(typeof tool.annotations?.readOnlyHint).toBe('boolean');
      expect(typeof tool.annotations?.destructiveHint).toBe('boolean');
      expect(typeof tool.annotations?.idempotentHint).toBe('boolean');
      expect(typeof tool.annotations?.openWorldHint).toBe('boolean');
    }
    const parsedReport = JSON.parse(lines[2].result.content[0].text);
    expect(parsedReport.platforms).toHaveLength(2);
    expect(parsedReport.overallScore).toBeGreaterThanOrEqual(80);
  });

  it('produces readable human terminal audit report with recommendations', () => {
    const res = runCli(['audit', '--sample', 'before', '--platform', 'youtube,bilibili']);
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain('Overall CTR Readiness');
    expect(res.stdout).toContain('Recommended Fixes:');
    expect(res.stdout).toContain('[FAIL]');
  });
});
