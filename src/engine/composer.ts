import { scoreFrameSharpness } from './image-ops.js';
import type { ComposerState, PlatformId, RgbaImage, TitlePresetId } from './types.js';

export const DEFAULT_COMPOSER_STATE: ComposerState = {
  title: '3× CTR COVER',
  subtitle: 'ZERO OCCLUSION · 120PX CLEAR',
  metricValue: '94',
  preset: 'vermilion-stamp',
  offsetX: 0,
  offsetY: 0,
  zoom: 1.04,
  rimGlow: 42,
  borderRim: true,
  vignette: 34,
  bgBlur: 0,
  contrastBoost: 14,
  calloutEnabled: true,
  calloutText: 'SAFE ZONE',
  calloutX: 0.62,
  calloutY: 0.22,
  arrowEnabled: true,
  safeZoneLock: true,
};

export interface TitlePresetMeta {
  id: TitlePresetId;
  nameEn: string;
  nameZh: string;
  tagEn: string;
  tagZh: string;
}

export const TITLE_PRESETS: TitlePresetMeta[] = [
  {
    id: 'vermilion-stamp',
    nameEn: 'Signal Stamp',
    nameZh: '朱红信号标',
    tagEn: 'HIGH CTR',
    tagZh: '高点击',
  },
  {
    id: 'editorial-stark',
    nameEn: 'Stark Headline',
    nameZh: '暗房粗黑体',
    tagEn: 'EDITORIAL',
    tagZh: '杂志感',
  },
  {
    id: 'split-comparison',
    nameEn: 'Before / After Split',
    nameZh: '前后对照分割',
    tagEn: 'COMPARE',
    tagZh: '强对比',
  },
  {
    id: 'minimal-magazine',
    nameEn: 'Magazine Masthead',
    nameZh: '小红书画报',
    tagEn: '3:4 READY',
    tagZh: '竖版优',
  },
  {
    id: 'data-metric',
    nameEn: 'Metric Callout',
    nameZh: '巨型数据锚点',
    tagEn: 'NUMERAL',
    tagZh: '数据核',
  },
];

export interface VideoFrameCandidate {
  timeSec: number;
  sharpness: number;
  dataUrl: string;
  width: number;
  height: number;
}

/** Draw an RgbaImage into an HTMLCanvasElement. */
export function drawRgbaToCanvas(canvas: HTMLCanvasElement, img: RgbaImage): void {
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imageData = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
  ctx.putImageData(imageData, 0, 0);
}

/** Extract an RgbaImage from an HTMLCanvasElement. */
export function canvasToRgba(canvas: HTMLCanvasElement): RgbaImage {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { width: 1, height: 1, data: new Uint8ClampedArray(4) };
  }
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: imgData.width,
    height: imgData.height,
    data: new Uint8ClampedArray(imgData.data),
  };
}

/**
 * Render rich HD studio demo covers in browser Canvas (with crisp editorial fonts & lighting)
 * preserving the exact spatial dead-zone / safe-zone signature of the pure-TS auditor!
 */
export function renderStudioDemoToCanvas(
  canvas: HTMLCanvasElement,
  mode: 'before-cluttered' | 'after-fixed' | 'xhs-vertical',
  lang: 'en' | 'zh' = 'en'
): void {
  const isVertical = mode === 'xhs-vertical';
  const w = isVertical ? 720 : 1280;
  const h = isVertical ? 960 : 720;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (mode === 'before-cluttered') {
    // Muddy low-contrast dark frame that melts into Dark Mode
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#141518');
    bg.addColorStop(0.5, '#2b2d34');
    bg.addColorStop(1, '#121316');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Cluttered noisy overlapping cards (high visual entropy)
    const clutterCoords = [
      [80, 70, 210, 120], [320, 90, 190, 110], [540, 60, 230, 130], [810, 110, 200, 110],
      [110, 230, 240, 130], [390, 260, 220, 120], [660, 230, 210, 140], [920, 260, 230, 130],
      [150, 410, 200, 110], [410, 430, 240, 100], [700, 420, 220, 120],
    ];
    clutterCoords.forEach(([x, y, rw, rh], idx) => {
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(92,98,112,0.52)' : 'rgba(68,72,82,0.58)';
      ctx.fillRect(x, y, rw, rh);
      ctx.strokeStyle = 'rgba(185,190,202,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, rw, rh);
      ctx.fillStyle = 'rgba(205,210,220,0.6)';
      ctx.fillRect(x + 12, y + 18, rw * 0.65, 8);
      ctx.fillRect(x + 12, y + 36, rw * 0.48, 8);
      ctx.fillRect(x + 12, y + 54, rw * 0.72, 8);
    });

    // Weak low-contrast center title (fails squint test)
    ctx.fillStyle = '#8b909c';
    ctx.font = '700 42px Inter, "PingFang SC", system-ui, sans-serif';
    ctx.fillText(
      lang === 'zh' ? '2026年我的剪辑工作流分享总结(上集)' : 'My 2026 Editing Workflow Review Part 1',
      210,
      340
    );

    // Deliberate dead-zone collisions!
    // 1. Bottom-right (YouTube duration badge collision)
    ctx.fillStyle = '#F4F4F5';
    ctx.fillRect(w * 0.78, h * 0.79, w * 0.20, h * 0.17);
    ctx.fillStyle = '#111113';
    ctx.font = '900 34px Inter, "PingFang SC", sans-serif';
    ctx.fillText(lang === 'zh' ? '必看干货!' : 'MUST WATCH', w * 0.795, h * 0.865);
    ctx.fillStyle = '#EF4444';
    ctx.font = '800 26px ui-monospace, monospace';
    ctx.fillText('EP.04 · 4K', w * 0.795, h * 0.925);

    // 2. Bottom strip (Bilibili stats / Douyin likes collision)
    ctx.fillStyle = 'rgba(24,24,28,0.95)';
    ctx.fillRect(w * 0.03, h * 0.82, w * 0.71, h * 0.13);
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 2;
    ctx.strokeRect(w * 0.03, h * 0.82, w * 0.71, h * 0.13);
    ctx.fillStyle = '#FAFAFA';
    ctx.font = '800 30px Inter, "PingFang SC", sans-serif';
    ctx.fillText(
      lang === 'zh' ? '全流程参数设置 + 免费工程文件下载链接在评论区' : 'FULL SETTINGS + FREE PROJECT FILES IN COMMENTS',
      w * 0.05,
      h * 0.90
    );

    // 3. Top-right (XHS / YouTube hover collision)
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(w * 0.79, h * 0.04, w * 0.18, h * 0.13);
    ctx.fillStyle = '#09090B';
    ctx.font = '900 32px Inter, "PingFang SC", sans-serif';
    ctx.fillText(lang === 'zh' ? '最新更新' : 'NEW 2026', w * 0.805, h * 0.125);

    // 4. Right rail stickers (TikTok right rail collision)
    for (let i = 0; i < 4; i++) {
      const sy = h * (0.43 + i * 0.085);
      ctx.fillStyle = '#FAFAFA';
      ctx.fillRect(w * 0.82, sy, w * 0.15, h * 0.058);
      ctx.fillStyle = '#18181B';
      ctx.font = '800 20px ui-monospace, monospace';
      ctx.fillText(`TIP #0${i + 1}`, w * 0.835, sy + 28);
    }

    // Dark outer edge ring (triggers real Dark Mode border melt warning)
    ctx.strokeStyle = '#0E0E10';
    ctx.lineWidth = 36;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    return;
  }

  if (mode === 'xhs-vertical') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#F5F2EB');
    bg.addColorStop(1, '#E6E1D5');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Clean editorial darkroom focal card inside safe margins
    ctx.fillStyle = '#111113';
    ctx.fillRect(w * 0.10, h * 0.22, w * 0.80, h * 0.52);

    // Vermilion optical ring cleanly balanced on right half
    ctx.beginPath();
    ctx.arc(w * 0.73, h * 0.50, 86, 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * 0.73, h * 0.50, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#FAFAFA';
    ctx.fill();

    ctx.fillStyle = '#FAFAFA';
    ctx.font = '900 62px Inter, "PingFang SC", sans-serif';
    ctx.fillText(lang === 'zh' ? '封面提效' : '3× CTR', w * 0.14, h * 0.42);
    ctx.fillStyle = '#F59E0B';
    ctx.font = '800 46px Inter, "PingFang SC", sans-serif';
    ctx.fillText(lang === 'zh' ? '安全区铁律' : 'SAFE ZONE', w * 0.14, h * 0.54);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 22px ui-monospace, monospace';
    ctx.fillText('120PX SQUINT VERIFIED · 3:4', w * 0.14, h * 0.66);
    return;
  }

  // 'after-fixed': High-Craft Darkroom Editorial Cover (clean safe-zones, high WCAG contrast, anti-melt rim!)
  const rad = ctx.createRadialGradient(w * 0.54, h * 0.44, 40, w * 0.54, h * 0.44, w * 0.62);
  rad.addColorStop(0, '#32343D');
  rad.addColorStop(0.55, '#191A1F');
  rad.addColorStop(1, '#121216');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Clean lifted outer studio rim border (anti-dark-mode melt!)
  ctx.strokeStyle = '#626570';
  ctx.lineWidth = 42;
  ctx.strokeRect(21, 21, w - 42, h - 42);
  ctx.strokeStyle = '#18181D';
  ctx.lineWidth = 20;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  // Subtle architectural viewfinder ticks inside safe region only
  ctx.strokeStyle = 'rgba(250,250,250,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(w * 0.30, h * 0.16, w * 0.42, h * 0.56);

  // Crisp luminous focal editorial block centered safely inside multi-platform sweet spot
  const cx = w * 0.33;
  const cy = h * 0.20;
  const cw = w * 0.36;
  const ch = h * 0.48;

  ctx.fillStyle = '#F7F6F2';
  ctx.fillRect(cx, cy, cw, ch);

  // Signal Vermilion stamp pill
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(cx + 28, cy + 28, 178, 42);
  ctx.fillStyle = '#FAFAFA';
  ctx.font = '800 21px ui-monospace, monospace';
  ctx.fillText(lang === 'zh' ? '实测通过 · A+' : 'VERIFIED · A+', cx + 44, cy + 56);

  // Bold editorial headline
  ctx.fillStyle = '#09090B';
  ctx.font = '900 84px Inter, "PingFang SC", sans-serif';
  ctx.fillText(lang === 'zh' ? '3倍' : '3×', cx + 26, cy + 166);
  ctx.font = '900 68px Inter, "PingFang SC", sans-serif';
  ctx.fillText(lang === 'zh' ? '点击率' : 'CTR', cx + 26, cy + 244);

  // Crisp lens graphic inside focal card
  ctx.beginPath();
  ctx.arc(cx + cw - 92, cy + ch - 110, 68, 0, Math.PI * 2);
  ctx.fillStyle = '#111113';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + cw - 92, cy + ch - 110, 42, 0, Math.PI * 2);
  ctx.strokeStyle = '#3F3F46';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + cw - 92, cy + ch - 110, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#F59E0B';
  ctx.fill();

  ctx.fillStyle = '#52525B';
  ctx.font = '700 20px ui-monospace, monospace';
  ctx.fillText('ZERO OCCLUSION', cx + 28, cy + ch - 30);
}

/** Clean text-free studio camera subject backdrop for Composer when no custom photo is uploaded yet. */
export function createCleanComposerBackdrop(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const w = 1280;
  const h = 720;
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Deep obsidian darkroom backdrop with subtle warm right-side key light
  const bg = ctx.createRadialGradient(w * 0.72, h * 0.46, 30, w * 0.68, h * 0.48, w * 0.68);
  bg.addColorStop(0, '#38322E');
  bg.addColorStop(0.42, '#1E1D21');
  bg.addColorStop(1, '#0F0F12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural darkroom grid hairlines
  ctx.strokeStyle = 'rgba(250,250,250,0.045)';
  ctx.lineWidth = 1;
  for (let x = 160; x < w; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 120; y < h; y += 120) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Right-side tactile cinema camera / lens silhouette subject
  const cx = w * 0.74;
  const cy = h * 0.50;
  // Rim aura behind subject
  const aura = ctx.createRadialGradient(cx, cy, 40, cx, cy, 240);
  aura.addColorStop(0, 'rgba(245, 158, 11, 0.30)');
  aura.addColorStop(0.55, 'rgba(239, 68, 68, 0.10)');
  aura.addColorStop(1, 'rgba(9, 9, 11, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(cx - 260, cy - 260, 520, 520);

  // Camera body chassis
  ctx.fillStyle = '#141417';
  ctx.strokeStyle = '#52525B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cx - 170, cy - 118, 340, 236, 22);
  ctx.fill();
  ctx.stroke();

  // Top viewfinder hump
  ctx.fillStyle = '#1A1A1F';
  ctx.beginPath();
  ctx.roundRect(cx - 72, cy - 156, 144, 42, 10);
  ctx.fill();
  ctx.stroke();

  // Tactile vermilion record shutter button
  ctx.beginPath();
  ctx.arc(cx + 114, cy - 126, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#EF4444';
  ctx.fill();

  // Multi-ring anodized lens barrel
  const rings = [
    { r: 102, fill: '#0C0C0F', stroke: '#71717A', lw: 3 },
    { r: 80, fill: '#18181D', stroke: '#3F3F46', lw: 2 },
    { r: 58, fill: '#09090B', stroke: '#F59E0B', lw: 2.5 },
    { r: 30, fill: '#1F1B18', stroke: '#52525B', lw: 1.5 },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy + 4, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.strokeStyle = ring.stroke;
    ctx.lineWidth = ring.lw;
    ctx.stroke();
  }

  // Optical glass specular catchlight
  ctx.beginPath();
  ctx.arc(cx - 22, cy - 18, 13, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(250, 250, 250, 0.85)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 16, cy + 20, 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
  ctx.fill();

  return c;
}

/** Compose a multi-ratio cover onto a target canvas using source image + ComposerState. */
export function renderComposedCover(
  canvas: HTMLCanvasElement,
  source: HTMLImageElement | HTMLCanvasElement | null,
  state: ComposerState,
  targetW: number,
  targetH: number,
  platformHint?: PlatformId
): void {
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Darkroom base backdrop
  const bgGrad = ctx.createRadialGradient(
    targetW * 0.5,
    targetH * 0.45,
    targetW * 0.05,
    targetW * 0.5,
    targetH * 0.5,
    targetW * 0.78
  );
  bgGrad.addColorStop(0, '#27272D');
  bgGrad.addColorStop(1, '#101014');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, targetW, targetH);

  // 2. Source photo / video frame with drag offset, zoom, contrast & optional bg blur
  if (source) {
    const srcW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
    const srcH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
    if (srcW > 0 && srcH > 0) {
      const coverScale = Math.max(targetW / srcW, targetH / srcH) * state.zoom;
      const drawW = srcW * coverScale;
      const drawH = srcH * coverScale;
      const drawX = (targetW - drawW) / 2 + state.offsetX * targetW;
      const drawY = (targetH - drawH) / 2 + state.offsetY * targetH;

      ctx.save();
      const filters: string[] = [];
      if (state.bgBlur > 0) filters.push(`blur(${(state.bgBlur / 100) * 14}px)`);
      if (state.contrastBoost > 0) {
        const c = 100 + state.contrastBoost * 0.65;
        const s = 100 + state.contrastBoost * 0.3;
        filters.push(`contrast(${c}%) saturate(${s}%)`);
      }
      if (filters.length > 0) ctx.filter = filters.join(' ');
      ctx.drawImage(source, drawX, drawY, drawW, drawH);
      ctx.restore();
    }
  }

  // 3. Editorial vignette
  if (state.vignette > 0) {
    const vig = ctx.createRadialGradient(
      targetW * 0.5,
      targetH * 0.45,
      Math.min(targetW, targetH) * 0.25,
      targetW * 0.5,
      targetH * 0.5,
      Math.max(targetW, targetH) * 0.72
    );
    vig.addColorStop(0, 'rgba(9,9,11,0)');
    vig.addColorStop(1, `rgba(9,9,11,${(state.vignette / 100) * 0.78})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  // 4. Clean studio rim glow behind safe center
  if (state.rimGlow > 0) {
    const glow = ctx.createRadialGradient(
      targetW * 0.52,
      targetH * 0.44,
      10,
      targetW * 0.52,
      targetH * 0.44,
      Math.min(targetW, targetH) * 0.48
    );
    glow.addColorStop(0, `rgba(250,250,250,${(state.rimGlow / 100) * 0.24})`);
    glow.addColorStop(1, 'rgba(250,250,250,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  // 5. Anti-dark-mode-melt outer rim border
  if (state.borderRim) {
    const rimPx = Math.max(4, Math.round(Math.min(targetW, targetH) * 0.028));
    ctx.strokeStyle = 'rgba(130, 134, 146, 0.85)';
    ctx.lineWidth = rimPx;
    ctx.strokeRect(rimPx / 2, rimPx / 2, targetW - rimPx, targetH - rimPx);
  }

  // 6. Safe-zone aware typography anchor
  const aspect = targetW / targetH;
  const isVertical = aspect < 0.9;
  const safeLeft = state.safeZoneLock
    ? platformHint === 'wechat'
      ? targetW * 0.31
      : targetW * (isVertical ? 0.10 : 0.08)
    : targetW * 0.06;
  const safeTop = state.safeZoneLock
    ? targetH * (isVertical ? 0.22 : 0.18)
    : targetH * 0.12;
  const baseFont = Math.round(Math.min(targetW, targetH) * (isVertical ? 0.105 : 0.125));

  ctx.save();
  ctx.textBaseline = 'top';

  const titleText = (state.title || 'THUMBLAB').trim();
  const subText = (state.subtitle || '').trim();

  if (state.preset === 'vermilion-stamp') {
    const pillH = Math.round(baseFont * 0.48);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(safeLeft, safeTop, Math.round(targetW * 0.34), pillH);
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `800 ${Math.round(pillH * 0.56)}px ui-monospace, monospace`;
    ctx.fillText(subText.slice(0, 22) || 'SAFE ZONE VERIFIED', safeLeft + 14, safeTop + pillH * 0.22);

    ctx.shadowColor = 'rgba(0,0,0,0.82)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `900 ${baseFont}px Inter, "PingFang SC", system-ui, sans-serif`;
    ctx.fillText(titleText, safeLeft, safeTop + pillH + 14, targetW * 0.68);
  } else if (state.preset === 'editorial-stark') {
    ctx.fillStyle = 'rgba(9,9,11,0.86)';
    const boxW = Math.min(targetW * 0.64, Math.max(targetW * 0.40, titleText.length * baseFont * 0.66));
    const boxH = Math.round(baseFont * 1.68);
    ctx.fillRect(safeLeft - 14, safeTop - 12, boxW, boxH);
    ctx.strokeStyle = '#FAFAFA';
    ctx.lineWidth = 2;
    ctx.strokeRect(safeLeft - 14, safeTop - 12, boxW, boxH);
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `900 ${baseFont}px Inter, "PingFang SC", system-ui, sans-serif`;
    ctx.fillText(titleText, safeLeft, safeTop, boxW - 24);
    if (subText) {
      ctx.fillStyle = '#A1A1AA';
      ctx.font = `700 ${Math.round(baseFont * 0.28)}px ui-monospace, monospace`;
      ctx.fillText(subText, safeLeft, safeTop + baseFont * 1.15, boxW - 24);
    }
  } else if (state.preset === 'split-comparison') {
    // Crisp vertical divider + Before/After labels clear of bottom dead-zones
    ctx.strokeStyle = '#FAFAFA';
    ctx.lineWidth = Math.max(3, Math.round(targetW * 0.004));
    ctx.beginPath();
    ctx.moveTo(targetW * 0.5, targetH * 0.14);
    ctx.lineTo(targetW * 0.5, targetH * 0.72);
    ctx.stroke();

    const pillFont = Math.round(baseFont * 0.34);
    ctx.font = `800 ${pillFont}px ui-monospace, monospace`;
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(targetW * 0.14, safeTop, Math.round(targetW * 0.22), Math.round(pillFont * 1.8));
    ctx.fillStyle = '#FAFAFA';
    ctx.fillText('BEFORE', targetW * 0.16, safeTop + pillFont * 0.38);

    ctx.fillStyle = '#22C55E';
    ctx.fillRect(targetW * 0.56, safeTop, Math.round(targetW * 0.22), Math.round(pillFont * 1.8));
    ctx.fillStyle = '#09090B';
    ctx.fillText('AFTER', targetW * 0.58, safeTop + pillFont * 0.38);

    ctx.shadowColor = 'rgba(0,0,0,0.88)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `900 ${Math.round(baseFont * 0.88)}px Inter, "PingFang SC", sans-serif`;
    ctx.fillText(titleText, safeLeft, safeTop + pillFont * 2.5, targetW * 0.68);
  } else if (state.preset === 'minimal-magazine') {
    const mastW = targetW * 0.76;
    const mastX = (targetW - mastW) / 2;
    ctx.fillStyle = 'rgba(247,246,242,0.95)';
    ctx.fillRect(mastX, safeTop, mastW, Math.round(baseFont * 1.75));
    ctx.fillStyle = '#09090B';
    ctx.font = `900 ${Math.round(baseFont * 0.86)}px Inter, "PingFang SC", sans-serif`;
    ctx.fillText(titleText, mastX + 24, safeTop + 16, mastW - 48);
    if (subText) {
      ctx.fillStyle = '#52525B';
      ctx.font = `700 ${Math.round(baseFont * 0.26)}px ui-monospace, monospace`;
      ctx.fillText(subText, mastX + 24, safeTop + baseFont * 1.15, mastW - 48);
    }
  } else if (state.preset === 'data-metric') {
    const bigFont = Math.round(baseFont * 1.75);
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#F59E0B';
    ctx.font = `900 ${bigFont}px ui-monospace, Inter, monospace`;
    ctx.fillText(state.metricValue || '94', safeLeft, safeTop);
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `900 ${Math.round(baseFont * 0.72)}px Inter, "PingFang SC", sans-serif`;
    ctx.fillText(titleText, safeLeft, safeTop + bigFont * 0.96, targetW * 0.64);
  }
  ctx.restore();

  // 7. Optional callout badge & crisp editorial arrow
  if (state.calloutEnabled && state.calloutText.trim()) {
    const cx = targetW * Math.min(0.72, Math.max(0.12, state.calloutX));
    const cy = targetH * Math.min(0.68, Math.max(0.14, state.calloutY));
    const badgeFont = Math.max(16, Math.round(Math.min(targetW, targetH) * 0.036));
    ctx.save();
    ctx.font = `800 ${badgeFont}px ui-monospace, monospace`;
    const tw = ctx.measureText(state.calloutText).width;
    const bw = tw + 28;
    const bh = badgeFont + 18;
    ctx.fillStyle = '#FAFAFA';
    ctx.fillRect(cx, cy, bw, bh);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx, cy, bw, bh);
    ctx.fillStyle = '#09090B';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.calloutText, cx + 14, cy + bh / 2);

    if (state.arrowEnabled) {
      const ax = cx + bw * 0.25;
      const ay = cy + bh + 8;
      const tx = cx - bw * 0.18;
      const ty = cy + bh + Math.round(targetH * 0.11);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = Math.max(4, Math.round(targetW * 0.005));
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Arrowhead
      const angle = Math.atan2(ty - ay, tx - ax);
      const head = Math.max(12, Math.round(targetW * 0.018));
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - head * Math.cos(angle - 0.45), ty - head * Math.sin(angle - 0.45));
      ctx.lineTo(tx - head * Math.cos(angle + 0.45), ty - head * Math.sin(angle + 0.45));
      ctx.closePath();
      ctx.fillStyle = '#EF4444';
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Sample frames from a local <video> file in browser RAM and auto-pick
 * the sharpest peak frame using Laplacian variance!
 */
export async function extractSharpestVideoFrames(
  file: File,
  sampleCount = 6
): Promise<{ frames: VideoFrameCandidate[]; bestIndex: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('Unable to decode video file in browser.'));
  });

  const duration = Number.isFinite(video.duration) && video.duration > 0.2 ? video.duration : 1;
  const w = video.videoWidth || 1280;
  const h = video.videoHeight || 720;
  const workCanvas = document.createElement('canvas');
  workCanvas.width = Math.min(1280, w);
  workCanvas.height = Math.round((workCanvas.width * h) / w);
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });

  const frames: VideoFrameCandidate[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const t = Math.min(duration - 0.05, ((i + 0.5) / sampleCount) * duration);
    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      video.addEventListener('seeked', onSeeked);
      video.currentTime = Math.max(0, t);
    });
    if (ctx) {
      ctx.drawImage(video, 0, 0, workCanvas.width, workCanvas.height);
      const rgba = canvasToRgba(workCanvas);
      const sharpness = Math.round(scoreFrameSharpness(rgba));
      frames.push({
        timeSec: Math.round(t * 10) / 10,
        sharpness,
        dataUrl: workCanvas.toDataURL('image/png'),
        width: workCanvas.width,
        height: workCanvas.height,
      });
    }
  }

  URL.revokeObjectURL(url);
  let bestIndex = 0;
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].sharpness > frames[bestIndex].sharpness) {
      bestIndex = i;
    }
  }
  return { frames, bestIndex };
}
