import { getPlatformSpec } from './platforms.js';
import type { PlatformAuditResult } from './types.js';

function escXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a self-contained darkroom SVG safe-zone blueprint + telemetry report
 * for CLI / MCP `render_safezone_report`.
 */
export function renderSafeZoneSvgReport(
  result: PlatformAuditResult,
  imageDataUri?: string
): string {
  const spec = getPlatformSpec(result.platformId);
  const frameW = 640;
  const frameH = Math.max(220, Math.round(frameW / spec.aspectRatio));
  const pad = 28;
  const headerH = 64;
  const footerH = 112;
  const totalW = frameW + pad * 2;
  const totalH = headerH + frameH + footerH + pad;

  const gradeColor =
    result.grade === 'S' || result.grade === 'A'
      ? '#22C55E'
      : result.grade === 'B'
      ? '#F59E0B'
      : '#EF4444';

  const zoneNodes = result.findings
    .map((f) => {
      const rx = pad + f.rect.x * frameW;
      const ry = headerH + f.rect.y * frameH;
      const rw = f.rect.w * frameW;
      const rh = f.rect.h * frameH;
      const stroke =
        f.status === 'fail' ? '#EF4444' : f.status === 'warn' ? '#F59E0B' : '#22C55E';
      const fillOpacity = f.status === 'fail' ? '0.32' : f.status === 'warn' ? '0.22' : '0.12';
      const labelX = Math.min(pad + frameW - 140, Math.max(pad + 6, rx + 6));
      const labelY = Math.max(headerH + 18, ry + 18);

      return `
      <g>
        <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}"
          fill="${stroke}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="2" stroke-dasharray="6 4" />
        <rect x="${labelX.toFixed(1)}" y="${(labelY - 13).toFixed(1)}" width="134" height="18" rx="3" fill="#09090B" fill-opacity="0.88" stroke="${stroke}" stroke-width="1"/>
        <text x="${(labelX + 6).toFixed(1)}" y="${labelY.toFixed(1)}" fill="#FAFAFA" font-family="ui-monospace, monospace" font-size="10.5" font-weight="600">
          ${escXml(`${f.occlusionPercent}% · ${f.status.toUpperCase()}`)}
        </text>
      </g>`;
    })
    .join('\n');

  const secondaryGuide = spec.secondaryCrop
    ? `<rect x="${(pad + spec.secondaryCrop.rect.x * frameW).toFixed(1)}" y="${headerH}" width="${(spec.secondaryCrop.rect.w * frameW).toFixed(1)}" height="${frameH}" fill="none" stroke="#FAFAFA" stroke-width="1.5" stroke-dasharray="5 5"/>`
    : '';

  const imgLayer = imageDataUri
    ? `<image href="${escXml(imageDataUri)}" x="${pad}" y="${headerH}" width="${frameW}" height="${frameH}" preserveAspectRatio="xMidYMid slice" />`
    : `<rect x="${pad}" y="${headerH}" width="${frameW}" height="${frameH}" fill="#141417" />`;

  const footerY = headerH + frameH + 26;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <rect width="${totalW}" height="${totalH}" fill="#09090B"/>
  <rect x="0.5" y="0.5" width="${totalW - 1}" height="${totalH - 1}" fill="none" stroke="#222226"/>
  <text x="${pad}" y="32" fill="#FAFAFA" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="700">
    ThumbLab Safe-Zone Audit · ${escXml(spec.name)} (${escXml(spec.ratioLabel)})
  </text>
  <text x="${pad}" y="50" fill="#A1A1AA" font-family="ui-monospace, monospace" font-size="11">
    100% Local Deterministic Vision Audit · Safe-Zone ${result.safeZoneScore}/100 · Squint ${result.squint.score}/100 · WCAG ${result.contrast.foregroundWcagRatio}:1
  </text>
  <rect x="${totalW - pad - 88}" y="16" width="88" height="34" rx="4" fill="#141417" stroke="${gradeColor}" stroke-width="1.5"/>
  <text x="${totalW - pad - 44}" y="38" text-anchor="middle" fill="${gradeColor}" font-family="ui-monospace, monospace" font-size="16" font-weight="700">
    ${result.grade} · ${result.score}
  </text>
  ${imgLayer}
  <rect x="${pad}" y="${headerH}" width="${frameW}" height="${frameH}" fill="none" stroke="#2A2A30" stroke-width="1"/>
  ${secondaryGuide}
  ${zoneNodes}
  <text x="${pad}" y="${footerY}" fill="#FAFAFA" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="600">
    Findings (${result.failedZones} fail · ${result.warnedZones} warn · Max occlusion ${result.maxOcclusionPercent}%)
  </text>
  ${result.findings
    .slice(0, 3)
    .map(
      (f, idx) =>
        `<text x="${pad}" y="${footerY + 20 + idx * 18}" fill="${
          f.status === 'fail' ? '#EF4444' : f.status === 'warn' ? '#F59E0B' : '#A1A1AA'
        }" font-family="ui-monospace, monospace" font-size="11">• ${escXml(f.messageEn)}</text>`
    )
    .join('\n  ')}
</svg>`;
}

export function renderSafeZoneMarkdownSummary(result: PlatformAuditResult): string {
  const lines = [
    `## ThumbLab Safe-Zone Audit — ${result.platformName} (${result.ratioLabel})`,
    '',
    `- **CTR Readiness Grade**: \`${result.grade}\` (**${result.score}/100**)`,
    `- **Safe-Zone Clearance**: ${result.safeZoneScore}/100 (max occlusion: ${result.maxOcclusionPercent}%)`,
    `- **120px Mobile Squint Legibility**: ${result.squint.score}/100 (focal contrast ${result.squint.focalContrast}, clutter entropy ${result.squint.clutterEntropy})`,
    `- **WCAG Contrast**: ${result.contrast.foregroundWcagRatio}:1 (${result.contrast.foregroundLevel}) | Dark-feed border ${result.contrast.darkFeedBorderContrast}:1${
      result.contrast.darkModeMeltRisk ? ' ⚠️ Dark-mode edge melt risk' : ''
    }`,
    '',
    '### Zone Findings',
    ...result.findings.map(
      (f) => `- [${f.status.toUpperCase()}] **${f.label}**: ${f.messageEn}`
    ),
  ];
  if (result.suggestions.length > 0) {
    lines.push('', '### Recommended Auto-Fixes');
    for (const s of result.suggestions) {
      lines.push(`- **${s.titleEn}** — ${s.detailEn}`);
    }
  }
  return lines.join('\n');
}
