import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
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
      'Run deterministic 100% local CTR visual audit on a thumbnail image across YouTube, Bilibili, Xiaohongshu, Douyin, TikTok/Reels, and WeChat safe-zones, 120px mobile squint-test legibility, WCAG contrast, and dark/light feed edge blending.',
    inputSchema: {
      type: 'object',
      properties: {
        imagePath: {
          type: 'string',
          description: 'Absolute or relative path to a local PNG/JPEG thumbnail image.',
        },
        imageBase64: {
          type: 'string',
          description: 'Optional base64-encoded PNG/JPEG image (or data URI) if not using imagePath.',
        },
        sample: {
          type: 'string',
          enum: ['before', 'after', 'xhs'],
          description: 'Optional built-in sample cover preset for testing without an image file.',
        },
        platforms: {
          type: 'array',
          items: { type: 'string', enum: [...ALL_PLATFORM_IDS] },
          description: 'Target platforms to audit. Defaults to all 6 platforms.',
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
    inputSchema: {
      type: 'object',
      properties: {
        imagePath: {
          type: 'string',
          description: 'Path to a local PNG/JPEG thumbnail image.',
        },
        imageBase64: {
          type: 'string',
          description: 'Optional base64-encoded PNG/JPEG image.',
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
