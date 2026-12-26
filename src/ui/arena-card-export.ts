import {
  buildArenaVerdictCardSpec,
  type ArenaComparisonResult,
  type ArenaSlotId,
  type ArenaVerdictCardSpec,
} from '../engine/ab-arena';
import { gradeToTone } from '../engine/audit-card';
import type { Lang } from '../engine/privacy-audit';
import type { FeedTheme } from '../engine/types';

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

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load candidate thumbnail for Verdict Card PNG'));
    el.src = src;
  });
}

/**
 * Renders a crisp 1200×675 shareable A/B/C Battle Verdict Card PNG locally in browser RAM.
 */
export async function renderArenaVerdictCardPngBlob(
  comparison: ArenaComparisonResult,
  imageUrlBySlot: Partial<Record<ArenaSlotId, string>>,
  lang: Lang,
  theme: FeedTheme = 'dark',
): Promise<{ blob: Blob; fileName: string; spec: ArenaVerdictCardSpec }> {
  const spec = buildArenaVerdictCardSpec(comparison, lang);

  const loadedImages: Partial<Record<ArenaSlotId, HTMLImageElement>> = {};
  for (const c of spec.candidates) {
    const src = imageUrlBySlot[c.id];
    if (src) {
      try {
        loadedImages[c.id] = await loadImageElement(src);
      } catch {
        // leave blank placeholder if unavailable
      }
    }
  }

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
  const emerald = toneHex('pass', theme);
  const amber = toneHex('warn', theme);
  const vermilion = toneHex('fail', theme);
  const sans = "'Inter', -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  const mono = "'JetBrains Mono', ui-monospace, Menlo, monospace";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, spec.width, spec.height);
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, spec.width - 2, spec.height - 2);

  // Header bar
  ctx.fillStyle = ink;
  ctx.font = `700 20px ${sans}`;
  ctx.fillText('ThumbLab', 36, 44);

  ctx.fillStyle = inkSec;
  ctx.font = `600 12.5px ${mono}`;
  ctx.fillText(
    lang === 'zh'
      ? `封面 A/B 对决裁决卡 · ${spec.scopeLabel}`
      : `A/B COVER ARENA VERDICT · ${spec.scopeLabel.toUpperCase()}`,
    150,
    43,
  );

  const pillText = lang === 'zh' ? '100% 本地零上传 · 0 B' : '100% LOCAL · 0 B UPLOADED';
  ctx.font = `600 11px ${mono}`;
  const pillW = ctx.measureText(pillText).width + 26;
  drawRoundedRect(ctx, spec.width - 36 - pillW, 22, pillW, 28, 4);
  ctx.fillStyle = elevated;
  ctx.fill();
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = emerald;
  ctx.beginPath();
  ctx.arc(spec.width - 36 - pillW + 12, 36, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = inkSec;
  ctx.fillText(pillText, spec.width - 36 - pillW + 22, 40);

  ctx.strokeStyle = hairline;
  ctx.beginPath();
  ctx.moveTo(36, 62);
  ctx.lineTo(spec.width - 36, 62);
  ctx.stroke();

  // Verdict Summary Strip
  ctx.fillStyle = ink;
  ctx.font = `600 13.5px ${sans}`;
  ctx.fillText(spec.summary, 36, 86);

  // Candidate Columns (2 or 3 side-by-side)
  const count = spec.candidates.length;
  const colGap = 18;
  const totalW = spec.width - 72;
  const colW = (totalW - colGap * (count - 1)) / count;
  const cardY = 102;
  const cardH = 444;

  spec.candidates.forEach((cand, idx) => {
    const cx = 36 + idx * (colW + colGap);
    drawRoundedRect(ctx, cx, cardY, colW, cardH, 8);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.strokeStyle = cand.isWinner ? emerald : hairline;
    ctx.lineWidth = cand.isWinner ? 2 : 1;
    ctx.stroke();

    // Top badge row inside card
    const badgeText = cand.isWinner
      ? lang === 'zh'
        ? `★ 胜出 WINNER · 封面 ${cand.id}`
        : `★ WINNER · COVER ${cand.id}`
      : lang === 'zh'
      ? `#${cand.rank} · 封面 ${cand.id}`
      : `#${cand.rank} · COVER ${cand.id}`;

    ctx.font = `700 11.5px ${mono}`;
    const bW = ctx.measureText(badgeText).width + 18;
    drawRoundedRect(ctx, cx + 14, cardY + 14, bW, 24, 4);
    ctx.fillStyle = cand.isWinner ? (isLight ? '#DCFCE7' : 'rgba(34, 197, 94, 0.16)') : elevated;
    ctx.fill();
    ctx.fillStyle = cand.isWinner ? emerald : inkSec;
    ctx.fillText(badgeText, cx + 23, cardY + 30);

    // Delta pill top-right
    ctx.font = `700 11px ${mono}`;
    const dW = ctx.measureText(cand.deltaBadge).width + 14;
    drawRoundedRect(ctx, cx + colW - 14 - dW, cardY + 14, dW, 24, 4);
    ctx.fillStyle = cand.isWinner ? emerald : elevated;
    ctx.fill();
    ctx.fillStyle = cand.isWinner ? '#09090B' : inkMuted;
    ctx.fillText(cand.deltaBadge, cx + colW - 14 - dW + 7, cardY + 30);

    // Cover thumbnail box (16:9 letterboxed cleanly inside)
    const imgPad = 14;
    const imgBoxX = cx + imgPad;
    const imgBoxY = cardY + 48;
    const imgBoxW = colW - imgPad * 2;
    const imgBoxH = count === 2 ? 196 : 168;

    drawRoundedRect(ctx, imgBoxX, imgBoxY, imgBoxW, imgBoxH, 6);
    ctx.fillStyle = elevated;
    ctx.fill();

    const imgEl = loadedImages[cand.id];
    if (imgEl && imgEl.naturalWidth > 0) {
      ctx.save();
      drawRoundedRect(ctx, imgBoxX, imgBoxY, imgBoxW, imgBoxH, 6);
      ctx.clip();
      const aspect = imgEl.naturalWidth / Math.max(1, imgEl.naturalHeight);
      const boxAspect = imgBoxW / imgBoxH;
      let dw = imgBoxW;
      let dh = imgBoxH;
      let dx = imgBoxX;
      let dy = imgBoxY;
      if (aspect > boxAspect) {
        dh = imgBoxW / aspect;
        dy = imgBoxY + (imgBoxH - dh) / 2;
      } else {
        dw = imgBoxH * aspect;
        dx = imgBoxX + (imgBoxW - dw) / 2;
      }
      ctx.drawImage(imgEl, dx, dy, dw, dh);
      ctx.restore();
    }
    drawRoundedRect(ctx, imgBoxX, imgBoxY, imgBoxW, imgBoxH, 6);
    ctx.strokeStyle = hairline;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Grade + Score row
    const scoreY = imgBoxY + imgBoxH + 34;
    ctx.fillStyle = toneHex(gradeToTone(cand.grade), theme);
    ctx.font = `800 34px ${mono}`;
    ctx.fillText(cand.grade, cx + 16, scoreY);

    ctx.fillStyle = ink;
    ctx.font = `700 22px ${mono}`;
    ctx.fillText(`${cand.score}`, cx + 52, scoreY - 4);
    ctx.fillStyle = inkMuted;
    ctx.font = `500 12px ${mono}`;
    ctx.fillText('/100', cx + 52 + ctx.measureText(`${cand.score}`).width + 3, scoreY - 4);

    ctx.fillStyle = inkSec;
    ctx.font = `500 11px ${sans}`;
    const truncLabel = cand.label.length > 26 ? `${cand.label.slice(0, 25)}…` : cand.label;
    const lw = ctx.measureText(truncLabel).width;
    ctx.fillText(truncLabel, cx + colW - 16 - lw, scoreY - 6);

    // 4 Dimension Metric Bars with WIN indicators
    let my = scoreY + 18;
    for (const m of cand.metrics) {
      ctx.fillStyle = m.isWin ? emerald : inkSec;
      ctx.font = `${m.isWin ? 700 : 500} 11.5px ${sans}`;
      ctx.fillText(m.isWin ? `★ ${m.label}` : m.label, cx + 16, my);

      ctx.fillStyle = m.isWin ? emerald : m.isRisk ? vermilion : ink;
      ctx.font = `700 11.5px ${mono}`;
      const vw = ctx.measureText(m.valueText).width;
      ctx.fillText(m.valueText, cx + colW - 16 - vw, my);

      const barY = my + 6;
      const barW = colW - 32;
      drawRoundedRect(ctx, cx + 16, barY, barW, 5, 3);
      ctx.fillStyle = elevated;
      ctx.fill();

      drawRoundedRect(ctx, cx + 16, barY, Math.max(5, (barW * m.pct) / 100), 5, 3);
      ctx.fillStyle = m.isWin ? emerald : m.isRisk ? vermilion : amber;
      ctx.fill();

      my += count === 2 ? 32 : 36;
    }
  });

  // Bottom 6-Platform Head-to-Head Strip
  const stripY = 562;
  const stripGap = 10;
  const pCount = Math.max(1, spec.platformWinners.length);
  const pCellW = (totalW - stripGap * (pCount - 1)) / pCount;

  spec.platformWinners.forEach((pw, idx) => {
    const px = 36 + idx * (pCellW + stripGap);
    drawRoundedRect(ctx, px, stripY, pCellW, 64, 6);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.strokeStyle = pw.winnerId === spec.winnerId && !pw.isTie ? emerald : hairline;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = inkSec;
    ctx.font = `600 11px ${sans}`;
    ctx.fillText(pw.label, px + 10, stripY + 22);

    ctx.fillStyle = pw.isTie ? amber : emerald;
    ctx.font = `700 13px ${mono}`;
    ctx.fillText(pw.scoreText, px + 10, stripY + 46);
  });

  // Footer
  ctx.fillStyle = inkMuted;
  ctx.font = `500 11px ${mono}`;
  ctx.fillText(
    'xixihhhh.github.io/thumblab · Deterministic A/B/C Cover Arena Verdict · Zero Cloud Upload',
    36,
    654,
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode Arena Verdict Card PNG'))),
      'image/png',
    );
  });

  return { blob, fileName: spec.fileName, spec };
}

export async function downloadArenaVerdictCardPng(
  comparison: ArenaComparisonResult,
  imageUrlBySlot: Partial<Record<ArenaSlotId, string>>,
  lang: Lang,
  theme: FeedTheme = 'dark',
): Promise<string> {
  const { blob, fileName } = await renderArenaVerdictCardPngBlob(
    comparison,
    imageUrlBySlot,
    lang,
    theme,
  );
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
