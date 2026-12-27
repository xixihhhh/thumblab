#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ARENA_SLOT_IDS,
  compareThumbnails,
  formatArenaTerminalReport,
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
import { renderSafeZoneSvgReport } from '../engine/report-svg.js';
import type { AuditReport, FeedTheme } from '../engine/types.js';
import {
  encodePngBuffer,
  loadSampleImage,
  readImageFile,
  writePngFile,
} from './image-io.js';
import { startMcpStdioServer } from './mcp-server.js';

export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const HELP_TEXT = `ThumbLab v${ENGINE_VERSION} — 100% Local-First Multi-Platform Thumbnail & CTR Visual Auditor

Usage:
  thumblab audit <image.png|jpg|webp|avif> [options]
  thumblab audit --sample <before|after|xhs> [options]
  thumblab compare <coverA> <coverB> [coverC] [options]
  thumblab render <image.png|jpg|webp|avif> --platform <id> --out <file.png|file.svg>
  thumblab mcp

Options (audit):
  --platform <list>     Comma-separated platforms: ${ALL_PLATFORM_IDS.join(',')} (default: all)
  --title <text>        Optional video/post title to audit character truncation
  --theme <dark|light>  Feed background mode context (default: dark)
  --json                Output deterministic JSON report
  --min-score <0-100>   Exit code 1 if overall CTR score is below threshold
  --fail-on-occlusion   Exit code 1 if any critical/warning safe-zone fails
  --sample <preset>     Audit a built-in demo cover (before, after, xhs)

Options (compare):
  <coverA> <coverB> [coverC]  2 or 3 local PNG/JPEG/WebP/AVIF files (or sample:before / sample:after / sample:xhs)
  --samples <a,b[,c]>   Compare built-in demo presets without files (e.g. before,after,xhs)
  --platform <list>     Single platform or comma-separated list (default: all 8 simultaneously)
  --title <text>        Optional video/post title shared across candidates
  --theme <dark|light>  Feed background mode context (default: dark)
  --json                Output deterministic JSON arena ranking & dimension deltas

Options (render):
  --platform <id>       Single platform id (${ALL_PLATFORM_IDS.join(' | ')})
  --out <path>          Output .png or .svg safe-zone diagnostic file
  --sample <preset>     Use built-in demo cover instead of an image path

MCP Server:
  thumblab mcp          Start stdio MCP server (tools: audit_thumbnail, compare_thumbnails, render_safezone_report)
`;

function formatHumanReport(report: AuditReport): string {
  const lines: string[] = [];
  lines.push(`ThumbLab v${report.version} · Deterministic CTR Audit (${report.imageSize.width}×${report.imageSize.height})`);
  lines.push(`Overall CTR Readiness: Grade ${report.overallGrade} (${report.overallScore}/100)`);
  lines.push('─'.repeat(72));

  for (const p of report.platforms) {
    const badge = p.failedZones > 0 ? 'FAIL' : p.warnedZones > 0 ? 'WARN' : 'PASS';
    lines.push(
      `[${badge}] ${p.platformName.padEnd(28)} (${p.ratioLabel.padEnd(11)})  Grade ${p.grade} · ${String(p.score).padStart(3)}/100  SafeZone ${p.safeZoneScore} · Squint ${p.squint.score} · WCAG ${p.contrast.foregroundWcagRatio}:1`
    );
    for (const f of p.findings) {
      if (f.status !== 'pass') {
        lines.push(`       ↳ [${f.status.toUpperCase()}] ${f.messageEn}`);
      }
    }
    if (p.contrast.darkModeMeltRisk) {
      lines.push(
        `       ↳ [WARN] Dark-mode border melt risk (${p.contrast.darkFeedBorderContrast}:1 vs Dark feed)`
      );
    }
  }

  if (report.topSuggestions.length > 0) {
    lines.push('─'.repeat(72));
    lines.push('Recommended Fixes:');
    for (const s of report.topSuggestions) {
      lines.push(`  • ${s.titleEn} — ${s.detailEn}`);
    }
  }
  return lines.join('\n');
}

function getFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  const prefixed = args.find((a) => a.startsWith(`${flag}=`));
  if (prefixed) {
    return prefixed.slice(flag.length + 1);
  }
  return undefined;
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function getPositionalArgs(args: string[]): string[] {
  const valueFlags = new Set([
    '--platform',
    '--title',
    '--theme',
    '--min-score',
    '--out',
    '--sample',
    '--samples',
  ]);
  const pos: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (valueFlags.has(a)) {
      i++;
      continue;
    }
    if (a.startsWith('-')) continue;
    pos.push(a);
  }
  return pos;
}

export function runCli(argv: string[]): CliResult {
  if (argv.length === 0 || hasFlag(argv, '--help') || hasFlag(argv, '-h')) {
    return { exitCode: 0, stdout: HELP_TEXT, stderr: '' };
  }

  if (hasFlag(argv, '--version') || hasFlag(argv, '-v')) {
    return { exitCode: 0, stdout: `thumblab ${ENGINE_VERSION}\n`, stderr: '' };
  }

  const [command, ...rest] = argv;

  try {
    if (command === 'audit') {
      const sampleFlag = getFlagValue(rest, '--sample');
      const positionals = getPositionalArgs(rest);
      const imagePath = positionals[0];

      if (!sampleFlag && !imagePath) {
        return {
          exitCode: 2,
          stdout: '',
          stderr: 'Error: missing image path. Run `thumblab audit cover.png` or `thumblab audit --sample before`.\n',
        };
      }

      const img = sampleFlag ? loadSampleImage(sampleFlag) : readImageFile(imagePath);
      const platforms = parsePlatformList(getFlagValue(rest, '--platform'));
      const title = getFlagValue(rest, '--title') ?? '';
      const rawTheme = getFlagValue(rest, '--theme');
      const theme: FeedTheme = rawTheme === 'light' ? 'light' : 'dark';
      const asJson = hasFlag(rest, '--json');
      const minScoreRaw = getFlagValue(rest, '--min-score');
      const minScore = minScoreRaw !== undefined ? Number(minScoreRaw) : undefined;
      const failOnOcclusion = hasFlag(rest, '--fail-on-occlusion');

      if (minScore !== undefined && (Number.isNaN(minScore) || minScore < 0 || minScore > 100)) {
        return { exitCode: 2, stdout: '', stderr: 'Error: --min-score must be a number between 0 and 100.\n' };
      }

      const report = auditThumbnail(img, { platforms, title, theme });
      const stdout = asJson ? `${JSON.stringify(report, null, 2)}\n` : `${formatHumanReport(report)}\n`;

      const anyFailedZone = report.platforms.some((p) => p.failedZones > 0);
      const failedScore = minScore !== undefined && report.overallScore < minScore;
      const exitCode = failedScore || (failOnOcclusion && anyFailedZone) ? 1 : 0;

      return { exitCode, stdout, stderr: '' };
    }

    if (command === 'compare') {
      const samplesFlag = getFlagValue(rest, '--samples');
      const positionals = getPositionalArgs(rest);
      const sources = samplesFlag
        ? samplesFlag
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((preset) => ({ kind: 'sample' as const, value: preset }))
        : positionals.map((p) =>
            p.startsWith('sample:')
              ? { kind: 'sample' as const, value: p.slice('sample:'.length) }
              : { kind: 'file' as const, value: p },
          );

      if (sources.length < 2 || sources.length > 3) {
        return {
          exitCode: 2,
          stdout: '',
          stderr:
            'Error: `thumblab compare` requires 2 or 3 cover images (or --samples before,after[,xhs]).\n',
        };
      }

      const candidates: ArenaCandidateInput[] = sources.map((src, idx) => {
        const slotId = ARENA_SLOT_IDS[idx];
        if (src.kind === 'sample') {
          return {
            id: slotId,
            label: `sample:${src.value}`,
            image: loadSampleImage(src.value),
          };
        }
        return {
          id: slotId,
          label: path.basename(src.value),
          image: readImageFile(src.value),
        };
      });

      const platforms = parsePlatformList(getFlagValue(rest, '--platform'));
      const title = getFlagValue(rest, '--title') ?? '';
      const rawTheme = getFlagValue(rest, '--theme');
      const theme: FeedTheme = rawTheme === 'light' ? 'light' : 'dark';
      const asJson = hasFlag(rest, '--json');

      const comparison = compareThumbnails(candidates, {
        platforms,
        focusPlatform: platforms.length === 1 ? platforms[0] : 'all',
        title,
        theme,
      });

      const stdout = asJson
        ? `${JSON.stringify(comparison, null, 2)}\n`
        : `${formatArenaTerminalReport(comparison)}\n`;
      return { exitCode: 0, stdout, stderr: '' };
    }

    if (command === 'render') {
      const sampleFlag = getFlagValue(rest, '--sample');
      const positionals = getPositionalArgs(rest);
      const imagePath = positionals[0];
      const platformRaw = (getFlagValue(rest, '--platform') ?? 'youtube').toLowerCase();
      const outPath = getFlagValue(rest, '--out');

      if (!sampleFlag && !imagePath) {
        return { exitCode: 2, stdout: '', stderr: 'Error: provide an image path or --sample <before|after|xhs>.\n' };
      }
      if (!isPlatformId(platformRaw)) {
        return {
          exitCode: 2,
          stdout: '',
          stderr: `Error: unknown platform "${platformRaw}". Use one of: ${ALL_PLATFORM_IDS.join(', ')}\n`,
        };
      }
      if (!outPath) {
        return { exitCode: 2, stdout: '', stderr: 'Error: --out <path.png|path.svg> is required.\n' };
      }

      const img = sampleFlag ? loadSampleImage(sampleFlag) : readImageFile(imagePath);
      const result = auditPlatform(img, platformRaw);
      const resolvedOut = path.resolve(outPath);
      fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });

      if (resolvedOut.toLowerCase().endsWith('.svg')) {
        const dataUri = `data:image/png;base64,${encodePngBuffer(img).toString('base64')}`;
        const svg = renderSafeZoneSvgReport(result, dataUri);
        fs.writeFileSync(resolvedOut, svg, 'utf8');
      } else {
        const spec = getPlatformSpec(platformRaw);
        const overlay = renderSafeZoneOverlayRgba(img, spec, result);
        writePngFile(resolvedOut, overlay);
      }

      return {
        exitCode: 0,
        stdout: `Rendered ${platformRaw} safe-zone report (Grade ${result.grade}, ${result.score}/100) -> ${resolvedOut}\n`,
        stderr: '',
      };
    }

    return {
      exitCode: 2,
      stdout: '',
      stderr: `Unknown command "${command}". Run \`thumblab --help\` for usage.\n`,
    };
  } catch (err) {
    return {
      exitCode: 2,
      stdout: '',
      stderr: `Error: ${err instanceof Error ? err.message : String(err)}\n`,
    };
  }
}

// Execute when invoked directly as CLI binary (resolving npm/npx bin symlinks across OSes)
function isDirectCliInvocation(): boolean {
  if (typeof process === 'undefined' || !process.argv[1]) return false;
  const arg = process.argv[1];
  if (arg.endsWith('index.js') || arg.endsWith('thumblab') || arg.endsWith('thumblab.cmd')) {
    return true;
  }
  try {
    return fs.realpathSync(arg) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectCliInvocation()) {
  const args = process.argv.slice(2);
  if (args[0] === 'mcp') {
    startMcpStdioServer();
  } else {
    const res = runCli(args);
    if (res.stdout) process.stdout.write(res.stdout);
    if (res.stderr) process.stderr.write(res.stderr);
    process.exit(res.exitCode);
  }
}
