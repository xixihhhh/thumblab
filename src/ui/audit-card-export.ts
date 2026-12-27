import { buildAuditCardSpec, gradeToTone, type AuditCardSpec } from '../engine/audit-card';
import type { Lang } from '../engine/privacy-audit';
import type { AuditReport, FeedTheme, PlatformId } from '../engine/types';

function toneHex(tone: 'pass' | 'warn' | 'fail', theme: FeedTheme): string {
  if (theme === 'light') {
    return tone === 'pass' ? '#16A34A' : tone === 'warn' ? '#D97706' : '#DC2626';
  }
  return tone === 'pass' ? '#22C55E' : tone === 'warn' ? '#F59E0B' : '#EF4444';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Renders a crisp 1200x675 shareable Editorial Contact-Sheet Safe-Zone Report PNG locally in browser RAM.
 */
export async function renderAuditCardPngBlob(
  coverUrl: string,
  report: AuditReport,
  platformId: PlatformId,
  lang: Lang,
  theme: FeedTheme = 'dark',
): Promise<{ blob: Blob; fileName: string; spec: AuditCardSpec }> {
  const spec = buildAuditCardSpec(report, platformId, lang);
  const result =
    report.platforms.find((p) => p.platformId === platformId) ?? report.platforms[0];

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load cover image for Audit Card PNG'));
    el.src = coverUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D Canvas context unavailable');

  const isLight = theme === 'light';
  const bg = isLight ? '#F7F6F2' : '#09090B';
  const surface = isLight ? '#FFFFFF' : '#111113';
  const elevated = isLight ? '#EFEDE7' : '#18181B';
  const hairline = isLight ? '#DCD8CE' : '#222226';
  const ink = isLight ? '#111113' : '#FAFAFA';
  const inkSec = isLight ? '#52525B' : '#A1A1AA';
  const inkMuted = '#71717A';
  const sans = "'Inter', -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  const mono = "'JetBrains Mono', ui-monospace, Menlo, monospace";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, spec.width, spec.height);

  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, spec.width - 2, spec.height - 2);

  // Header
  ctx.fillStyle = ink;
  ctx.font = `700 20px ${sans}`;
  ctx.fillText('ThumbLab', 36, 46);

  ctx.fillStyle = inkSec;
  ctx.font = `500 13px ${mono}`;
  ctx.fillText(
    lang === 'zh'
      ? `安全区 & CTR 体检报告 · ${spec.platformTitle} (${spec.ratioLabel})`
      : `SAFE-ZONE & CTR AUDIT CARD · ${spec.platformTitle.toUpperCase()} (${spec.ratioLabel})`,
    152,
    45,
  );

  const pillText = lang === 'zh' ? '本机生成' : 'Created locally';
  ctx.font = `600 11px ${mono}`;
  const pillW = ctx.measureText(pillText).width + 26;
  drawRoundedRect(ctx, spec.width - 36 - pillW, 24, pillW, 28, 4);
  ctx.fillStyle = elevated;
  ctx.fill();
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = toneHex('pass', theme);
  ctx.beginPath();
  ctx.arc(spec.width - 36 - pillW + 12, 38, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = inkSec;
  ctx.fillText(pillText, spec.width - 36 - pillW + 22, 42);

  ctx.strokeStyle = hairline;
  ctx.beginPath();
  ctx.moveTo(36, 66);
  ctx.lineTo(spec.width - 36, 66);
  ctx.stroke();

  // Left Pane: Cover + Safe-Zone Masks
  const boxX = 36;
  const boxY = 86;
  const boxW = 690;
  const boxH = 446;

  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 8);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.strokeStyle = hairline;
  ctx.stroke();

  const pad = 18;
  const availW = boxW - pad * 2;
  const availH = boxH - pad * 2;
  const imgAspect = (img.naturalWidth || 1280) / Math.max(1, img.naturalHeight || 720);
  let drawW = availW;
  let drawH = drawW / imgAspect;
  if (drawH > availH) {
    drawH = availH;
    drawW = drawH * imgAspect;
  }
  const drawX = boxX + (boxW - drawW) / 2;
  const drawY = boxY + (boxH - drawH) / 2;

  ctx.save();
  drawRoundedRect(ctx, drawX, drawY, drawW, drawH, 6);
  ctx.clip();
  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  for (const f of result.findings) {
    const zx = drawX + f.rect.x * drawW;
    const zy = drawY + f.rect.y * drawH;
    const zw = f.rect.w * drawW;
    const zh = f.rect.h * drawH;
    const col = toneHex(f.status, 'dark');
    ctx.fillStyle =
      f.status === 'fail'
        ? 'rgba(239, 68, 68, 0.30)'
        : f.status === 'warn'
        ? 'rgba(245, 158, 11, 0.24)'
        : 'rgba(34, 197, 94, 0.14)';
    ctx.fillRect(zx, zy, zw, zh);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(zx + 1, zy + 1, Math.max(1, zw - 2), Math.max(1, zh - 2));
    ctx.setLineDash([]);

    const tag = `${f.occlusionPercent}%`;
    ctx.font = `700 11px ${mono}`;
    const tw = ctx.measureText(tag).width + 10;
    ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
    ctx.fillRect(zx + 4, zy + 4, tw, 18);
    ctx.fillStyle = '#FAFAFA';
    ctx.fillText(tag, zx + 9, zy + 16);
  }
  ctx.restore();

  drawRoundedRect(ctx, drawX, drawY, drawW, drawH, 6);
  ctx.strokeStyle = toneHex(gradeToTone(spec.grade), theme);
  ctx.lineWidth = 2;
  ctx.stroke();

  // Right Pane: Grade + Meters + Findings
  const rightX = 746;
  const rightY = 86;
  const rightW = 418;
  const rightH = 446;

  drawRoundedRect(ctx, rightX, rightY, rightW, rightH, 8);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = toneHex(gradeToTone(spec.grade), theme);
  ctx.font = `800 54px ${mono}`;
  ctx.fillText(spec.grade, rightX + 20, rightY + 62);

  ctx.fillStyle = ink;
  ctx.font = `700 28px ${mono}`;
  ctx.fillText(`${spec.score}`, rightX + 76, rightY + 46);
  ctx.fillStyle = inkMuted;
  ctx.font = `500 14px ${mono}`;
  ctx.fillText('/100', rightX + 76 + ctx.measureText(`${spec.score}`).width + 3, rightY + 46);

  ctx.fillStyle = inkSec;
  ctx.font = `600 12px ${sans}`;
  ctx.fillText(spec.platformTitle, rightX + 76, rightY + 67);

  const compTxt = `6-PLAT ${spec.overallGrade} · ${spec.overallScore}`;
  ctx.font = `700 11px ${mono}`;
  const compW = ctx.measureText(compTxt).width + 16;
  drawRoundedRect(ctx, rightX + rightW - 20 - compW, rightY + 22, compW, 24, 4);
  ctx.fillStyle = elevated;
  ctx.fill();
  ctx.strokeStyle = hairline;
  ctx.stroke();
  ctx.fillStyle = inkSec;
  ctx.fillText(compTxt, rightX + rightW - 20 - compW + 8, rightY + 38);

  let curY = rightY + 94;
  for (const m of spec.metrics) {
    ctx.fillStyle = inkSec;
    ctx.font = `500 12px ${sans}`;
    ctx.fillText(m.label, rightX + 20, curY);

    ctx.fillStyle = ink;
    ctx.font = `600 12px ${mono}`;
    const vw = ctx.measureText(m.valueText).width;
    ctx.fillText(m.valueText, rightX + rightW - 20 - vw, curY);

    const trackY = curY + 8;
    const trackW = rightW - 40;
    drawRoundedRect(ctx, rightX + 20, trackY, trackW, 6, 3);
    ctx.fillStyle = elevated;
    ctx.fill();

    drawRoundedRect(ctx, rightX + 20, trackY, Math.max(6, (trackW * m.pct) / 100), 6, 3);
    ctx.fillStyle = toneHex(m.tone, theme);
    ctx.fill();

    curY += 40;
  }

  curY += 6;
  ctx.fillStyle = inkMuted;
  ctx.font = `700 11px ${mono}`;
  ctx.fillText(lang === 'zh' ? '安全区明细' : 'ZONE DIAGNOSTICS', rightX + 20, curY);
  curY += 12;

  for (const f of spec.findings) {
    drawRoundedRect(ctx, rightX + 20, curY, rightW - 40, 34, 4);
    ctx.fillStyle = elevated;
    ctx.fill();
    ctx.fillStyle = toneHex(f.status, theme);
    ctx.fillRect(rightX + 20, curY, 4, 34);

    ctx.fillStyle = ink;
    ctx.font = `600 12px ${sans}`;
    ctx.fillText(f.label, rightX + 34, curY + 21);

    const pctTxt = `${f.occlusionPercent}%`;
    ctx.fillStyle = toneHex(f.status, theme);
    ctx.font = `700 12px ${mono}`;
    const pw = ctx.measureText(pctTxt).width;
    ctx.fillText(pctTxt, rightX + rightW - 30 - pw, curY + 21);
    curY += 40;
  }

  // Bottom 8-platform strip
  const stripY = 550;
  const stripGap = 10;
  const totalStripW = spec.width - 72;
  const count = spec.platformStrip.length;
  const cellW = (totalStripW - stripGap * (count - 1)) / count;

  spec.platformStrip.forEach((cell, idx) => {
    const cx = 36 + idx * (cellW + stripGap);
    drawRoundedRect(ctx, cx, stripY, cellW, 74, 6);
    ctx.fillStyle = cell.active ? elevated : surface;
    ctx.fill();
    ctx.strokeStyle = cell.active ? ink : hairline;
    ctx.lineWidth = cell.active ? 1.5 : 1;
    ctx.stroke();

    ctx.fillStyle = inkSec;
    ctx.font = `600 11.5px ${sans}`;
    ctx.fillText(cell.label, cx + 12, stripY + 24);

    ctx.fillStyle = toneHex(cell.tone, theme);
    ctx.font = `800 22px ${mono}`;
    ctx.fillText(cell.grade, cx + 12, stripY + 56);

    ctx.fillStyle = inkMuted;
    ctx.font = `600 12px ${mono}`;
    ctx.fillText(`${cell.score}/100`, cx + 44, stripY + 54);
  });

  ctx.fillStyle = inkMuted;
  ctx.font = `500 11px ${mono}`;
  ctx.fillText(
    'xixihhhh.github.io/thumblab · Deterministic Local CV Audit · Zero Cloud Upload',
    36,
    652,
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode Audit Card PNG'))),
      'image/png',
    );
  });

  return { blob, fileName: spec.fileName, spec };
}

export async function downloadAuditCardPng(
  coverUrl: string,
  report: AuditReport,
  platformId: PlatformId,
  lang: Lang,
  theme: FeedTheme = 'dark',
): Promise<string> {
  const { blob, fileName } = await renderAuditCardPngBlob(coverUrl, report, platformId, lang, theme);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}
