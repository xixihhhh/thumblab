import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {
  ARENA_SLOT_IDS,
  compareThumbnails,
  type ArenaCandidateInput,
} from '../engine/ab-arena.js';
import { auditPlatform, auditThumbnail, ENGINE_VERSION } from '../engine/auditor.js';
import { renderSafeZoneOverlayRgba } from '../engine/image-ops.js';
import {
  ALL_PLATFORM_IDS,
  getPlatformSpec,
  isPlatformId,
  parsePlatformList,
} from '../engine/platforms.js';
import {
  renderSafeZoneMarkdownSummary,
  renderSafeZoneSvgReport,
} from '../engine/report-svg.js';
import type { FeedTheme, PlatformId, RgbaImage } from '../engine/types.js';
import {
  decodeBase64Image,
  encodePngBuffer,
  loadSampleImage,
  readImageFile,
} from './image-io.js';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export const MCP_TOOLS = [
  {
    name: 'audit_thumbnail',
    description:
      'Run deterministic 100% local CTR visual audit on a thumbnail image across YouTube, Twitch VOD, Shorts Grid, Bilibili, Xiaohongshu, Douyin, TikTok/Reels, and WeChat safe-zones, 120px mobile squint-test legibility, WCAG contrast, and dark/light feed edge blending.',
    annotations: {
      title: 'Audit Thumbnail CTR',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        imagePath: {
          type: 'string',
          description: 'Absolute or relative path to a local PNG/JPEG/WebP/AVIF thumbnail image.',
        },
        imageBase64: {
          type: 'string',
          description: 'Optional base64-encoded PNG/JPEG/WebP/AVIF image (or data URI) if not using imagePath.',
        },
        sample: {
          type: 'string',
          enum: ['before', 'after', 'xhs'],
          description: 'Optional built-in sample cover preset for testing without an image file.',
        },
        platforms: {
          type: 'array',
          items: { type: 'string', enum: [...ALL_PLATFORM_IDS] },
          description: 'Target platforms to audit. Defaults to all 8 platforms.',
        },
        title: {
          type: 'string',
          description: 'Optional video/post title to audit truncation across platforms.',
        },
        theme: {
          type: 'string',
          enum: ['dark', 'light'],
          description: 'Feed surface theme context (default: dark).',
        },
      },
    },
  },
  {
    name: 'render_safezone_report',
    description:
      'Render a deterministic platform safe-zone overlay report (SVG, PNG, or Markdown summary) highlighting exact UI dead-zones and occlusion risk percentages. Optionally writes the output artifact to outputPath.',
    annotations: {
      title: 'Render Safe-Zone Report',
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        imagePath: {
          type: 'string',
          description: 'Path to a local PNG/JPEG/WebP/AVIF thumbnail image.',
        },
        imageBase64: {
          type: 'string',
          description: 'Optional base64-encoded PNG/JPEG/WebP/AVIF image.',
        },
        sample: {
          type: 'string',
          enum: ['before', 'after', 'xhs'],
          description: 'Optional built-in sample cover preset.',
        },
        platform: {
          type: 'string',
          enum: [...ALL_PLATFORM_IDS],
          description: 'Target platform for the safe-zone diagnostic diagram.',
        },
        format: {
          type: 'string',
          enum: ['svg', 'png', 'markdown'],
          description: 'Output report format (default: svg).',
        },
        outputPath: {
          type: 'string',
          description: 'Optional local file path to save the rendered SVG/PNG/Markdown report.',
        },
      },
      required: ['platform'],
    },
  },
  {
    name: 'compare_thumbnails',
    description:
      'Run deterministic A/B or A/B/C head-to-head cover comparison across a single platform or all 8 platforms simultaneously, returning ranked candidates, exact point delta badges, per-dimension wins (Safe-Zone / Squint / WCAG / Dark-Pop), per-platform winners, and the overall WINNER.',
    annotations: {
      title: 'Compare Thumbnail Candidates',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        candidates: {
          type: 'array',
          minItems: 2,
          maxItems: 3,
          description: '2 or 3 candidate covers to compare side-by-side (A, B, optional C).',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', enum: ['A', 'B', 'C'] },
              label: { type: 'string' },
              imagePath: { type: 'string' },
              imageBase64: { type: 'string' },
              sample: { type: 'string', enum: ['before', 'after', 'xhs'] },
              title: { type: 'string' },
            },
          },
        },
        platforms: {
          type: 'array',
          items: { type: 'string', enum: [...ALL_PLATFORM_IDS] },
          description: 'Target platforms to evaluate (defaults to all 8 platforms simultaneously).',
        },
        focusPlatform: {
          type: 'string',
          enum: ['all', ...ALL_PLATFORM_IDS],
          description: 'Ranking scope: "all" (default) or a specific platform ID.',
        },
        title: {
          type: 'string',
          description: 'Optional shared video/post title.',
        },
        theme: {
          type: 'string',
          enum: ['dark', 'light'],
          description: 'Feed surface theme context (default: dark).',
        },
        lang: {
          type: 'string',
          enum: ['en', 'zh'],
          description: 'Summary language preference (default: en).',
        },
      },
      required: ['candidates'],
    },
  },
];

function resolveToolImage(args: Record<string, unknown>): RgbaImage {
  if (typeof args.imagePath === 'string' && args.imagePath.trim() !== '') {
    return readImageFile(args.imagePath);
  }
  if (typeof args.imageBase64 === 'string' && args.imageBase64.trim() !== '') {
    return decodeBase64Image(args.imageBase64);
  }
  if (typeof args.sample === 'string' && args.sample.trim() !== '') {
    return loadSampleImage(args.sample);
  }
  throw new Error('Provide one of: imagePath, imageBase64, or sample ("before" | "after" | "xhs").');
}

export function handleMcpRequest(req: JsonRpcRequest): JsonRpcResponse | null {
  const id = req.id ?? null;

  // Notifications have no id and expect no response
  if (req.method === 'notifications/initialized' || req.method.startsWith('notifications/')) {
    return null;
  }

  try {
    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: {
            name: 'thumblab',
            version: ENGINE_VERSION,
          },
        },
      };
    }

    if (req.method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (req.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      };
    }

    if (req.method === 'tools/call') {
      const params = req.params ?? {};
      const toolName = String(params.name ?? '');
      const args = (params.arguments ?? {}) as Record<string, unknown>;

      if (toolName === 'audit_thumbnail') {
        const img = resolveToolImage(args);
        let platforms: PlatformId[] | undefined;
        if (Array.isArray(args.platforms)) {
          platforms = parsePlatformList(args.platforms.map(String).join(','));
        } else if (typeof args.platforms === 'string') {
          platforms = parsePlatformList(args.platforms);
        }
        const theme: FeedTheme = args.theme === 'light' ? 'light' : 'dark';
        const title = typeof args.title === 'string' ? args.title : '';
        const report = auditThumbnail(img, { platforms, title, theme });

        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(report, null, 2),
              },
            ],
            structuredContent: report,
          },
        };
      }

      if (toolName === 'render_safezone_report') {
        const rawPlatform = String(args.platform ?? '').toLowerCase();
        if (!isPlatformId(rawPlatform)) {
          throw new Error(
            `Invalid platform "${rawPlatform}". Expected one of: ${ALL_PLATFORM_IDS.join(', ')}`
          );
        }
        const img = resolveToolImage(args);
        const format = String(args.format ?? 'svg').toLowerCase();
        const result = auditPlatform(img, rawPlatform);
        const markdown = renderSafeZoneMarkdownSummary(result);
        const outputPath =
          typeof args.outputPath === 'string' && args.outputPath.trim() !== ''
            ? path.resolve(args.outputPath)
            : undefined;

        if (format === 'png') {
          const spec = getPlatformSpec(rawPlatform);
          const overlayImg = renderSafeZoneOverlayRgba(img, spec, result);
          const pngBuf = encodePngBuffer(overlayImg);
          if (outputPath) {
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.writeFileSync(outputPath, pngBuf);
          }
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                { type: 'text', text: outputPath ? `${markdown}\n\nSaved PNG: ${outputPath}` : markdown },
                { type: 'image', data: pngBuf.toString('base64'), mimeType: 'image/png' },
              ],
            },
          };
        }

        if (format === 'markdown') {
          if (outputPath) {
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.writeFileSync(outputPath, markdown, 'utf8');
          }
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: markdown }],
            },
          };
        }

        // Default: svg
        const pngDataUri = `data:image/png;base64,${encodePngBuffer(img).toString('base64')}`;
        const svg = renderSafeZoneSvgReport(result, pngDataUri);
        if (outputPath) {
          fs.mkdirSync(path.dirname(outputPath), { recursive: true });
          fs.writeFileSync(outputPath, svg, 'utf8');
        }
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: outputPath
                  ? `${markdown}\n\nSaved SVG report: ${outputPath}`
                  : `${markdown}\n\n\`\`\`svg\n${svg}\n\`\`\``,
              },
            ],
          },
        };
      }

      if (toolName === 'compare_thumbnails') {
        const rawCandidates = args.candidates;
        if (!Array.isArray(rawCandidates) || rawCandidates.length < 2 || rawCandidates.length > 3) {
          throw new Error('`candidates` must be an array of 2 or 3 candidate cover objects.');
        }

        const parsedCandidates: ArenaCandidateInput[] = rawCandidates.map((item, idx) => {
          const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          const rawId = typeof rec.id === 'string' ? rec.id.toUpperCase() : '';
          const id =
            rawId === 'A' || rawId === 'B' || rawId === 'C' ? rawId : ARENA_SLOT_IDS[idx];
          const label =
            typeof rec.label === 'string' && rec.label.trim() !== ''
              ? rec.label.trim()
              : typeof rec.imagePath === 'string' && rec.imagePath.trim() !== ''
              ? path.basename(rec.imagePath)
              : typeof rec.sample === 'string' && rec.sample.trim() !== ''
              ? `sample:${rec.sample}`
              : `Cover ${id}`;
          return {
            id,
            label,
            image: resolveToolImage(rec),
            title: typeof rec.title === 'string' ? rec.title : undefined,
          };
        });

        let platforms: PlatformId[] | undefined;
        if (Array.isArray(args.platforms)) {
          platforms = parsePlatformList(args.platforms.map(String).join(','));
        } else if (typeof args.platforms === 'string') {
          platforms = parsePlatformList(args.platforms);
        }

        const rawFocus = typeof args.focusPlatform === 'string' ? args.focusPlatform.toLowerCase() : 'all';
        const focusPlatform: PlatformId | 'all' =
          rawFocus === 'all'
            ? 'all'
            : isPlatformId(rawFocus)
            ? rawFocus
            : 'all';

        const theme: FeedTheme = args.theme === 'light' ? 'light' : 'dark';
        const title = typeof args.title === 'string' ? args.title : '';
        const lang = args.lang === 'zh' ? 'zh' : 'en';

        const comparison = compareThumbnails(parsedCandidates, {
          platforms,
          focusPlatform,
          title,
          theme,
          lang,
        });

        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(comparison, null, 2),
              },
            ],
            structuredContent: comparison,
          },
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${req.method}` },
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32000,
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

export function startMcpStdioServer(): void {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed) as JsonRpcRequest;
      const response = handleMcpRequest(parsed);
      if (response) {
        process.stdout.write(`${JSON.stringify(response)}\n`);
      }
    } catch (err) {
      const parseErr: JsonRpcResponse = {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32700,
          message: `Parse error: ${err instanceof Error ? err.message : String(err)}`,
        },
      };
      process.stdout.write(`${JSON.stringify(parseErr)}\n`);
    }
  });
}
