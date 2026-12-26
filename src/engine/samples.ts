import type { PeerCard, RgbaImage } from './types.js';

export type SamplePresetId = 'before-cluttered' | 'after-fixed' | 'xhs-vertical';

// Compact crisp 5x7 uppercase bitmap font for pure-TS deterministic rasterization (Node + Web)
const FONT_5X7: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '%': ['11001', '11010', '00100', '00100', '01011', '10011', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function setPx(data: Uint8ClampedArray, w: number, h: number, x: number, y: number, r: number, g: number, b: number, a = 1) {
  if (x < 0 || x >= w || y < 0 || y >= h) return;
  const i = (y * w + x) * 4;
  if (a >= 0.999) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  } else {
    data[i] = Math.round(data[i] * (1 - a) + r * a);
    data[i + 1] = Math.round(data[i + 1] * (1 - a) + g * a);
    data[i + 2] = Math.round(data[i + 2] * (1 - a) + b * a);
    data[i + 3] = 255;
  }
}

function fillRect(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  r: number,
  g: number,
  b: number,
  a = 1
) {
  const sx = Math.max(0, Math.floor(x0));
  const sy = Math.max(0, Math.floor(y0));
  const ex = Math.min(w, Math.ceil(x0 + rw));
  const ey = Math.min(h, Math.ceil(y0 + rh));
  for (let y = sy; y < ey; y++) {
    for (let x = sx; x < ex; x++) {
      setPx(data, w, h, x, y, r, g, b, a);
    }
  }
}

function fillCircle(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
  r: number,
  g: number,
  b: number,
  a = 1
) {
  const sx = Math.max(0, Math.floor(cx - radius));
  const ex = Math.min(w - 1, Math.ceil(cx + radius));
  const sy = Math.max(0, Math.floor(cy - radius));
  const ey = Math.min(h - 1, Math.ceil(cy + radius));
  const r2 = radius * radius;
  for (let y = sy; y <= ey; y++) {
    for (let x = sx; x <= ex; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        setPx(data, w, h, x, y, r, g, b, a);
      }
    }
  }
}

function drawBitmapText(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  text: string,
  startX: number,
  startY: number,
  scale: number,
  r: number,
  g: number,
  b: number
) {
  let cursorX = Math.round(startX);
  const up = text.toUpperCase();
  for (const ch of up) {
    const glyph = FONT_5X7[ch] ?? FONT_5X7[' '];
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] === '1') {
          fillRect(data, w, h, cursorX + gx * scale, startY + gy * scale, scale, scale, r, g, b, 1);
        }
      }
    }
    cursorX += 6 * scale;
  }
}

/** Deterministic PRNG for procedural demo covers. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates pure-TS deterministic sample RgbaImages:
 * - 'before-cluttered': triggers real safe-zone occlusion failures, dark-mode border melt, and low squint score.
 * - 'after-fixed': scores S/A (90+) across safe-zones, 120px squint test, WCAG contrast, and dark-feed edge pop.
 * - 'xhs-vertical': crisp 3:4 editorial guide cover.
 */
export function generateSampleRgba(
  preset: SamplePresetId,
  width = 640,
  height = 360
): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);

  if (preset === 'before-cluttered') {
    const rand = mulberry32(4207);
    // Muddy low-contrast dark background that melts into Dark Mode (#0F0F0F)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const edgeFade =
          Math.min(x / (width * 0.08), (width - 1 - x) / (width * 0.08), y / (height * 0.08), (height - 1 - y) / (height * 0.08), 1);
        const n = Math.floor((rand() - 0.5) * 44 * edgeFade);
        const base = 18 + Math.floor(38 * edgeFade);
        const r = Math.max(8, Math.min(130, base + n + Math.floor((x / width) * 24)));
        const g = Math.max(8, Math.min(125, base + n + Math.floor((y / height) * 18)));
        const b = Math.max(10, Math.min(135, base + n + 8));
        setPx(data, width, height, x, y, r, g, b, 1);
      }
    }

    // Busy cluttered background blocks creating high entropy & low squint separation
    for (let i = 0; i < 42; i++) {
      const rx = Math.floor(rand() * (width * 0.9));
      const ry = Math.floor(rand() * (height * 0.9));
      const rw = 14 + Math.floor(rand() * 48);
      const rh = 10 + Math.floor(rand() * 34);
      const v = 55 + Math.floor(rand() * 75);
      fillRect(data, width, height, rx, ry, rw, rh, v, v + 8, v + 14, 0.72);
      // Sharp noisy inner lines
      fillRect(data, width, height, rx + 2, ry + 2, rw - 4, 2, 165, 165, 175, 0.8);
    }

    // Deliberately put dense high-contrast text & badges directly inside platform dead-zones!
    // 1. YouTube bottom-right duration dead-zone & Bilibili bottom bar
    const brX = Math.floor(width * 0.78);
    const brY = Math.floor(height * 0.80);
    fillRect(data, width, height, brX, brY, width * 0.21, height * 0.16, 225, 225, 225, 1);
    drawBitmapText(data, width, height, 'PART 4!', brX + 8, brY + 8, Math.max(2, Math.round(width / 210)), 18, 18, 22);
    drawBitmapText(data, width, height, 'CLICK', brX + 10, brY + Math.round(height * 0.08), Math.max(2, Math.round(width / 220)), 220, 42, 42);

    // 2. Bilibili / Douyin bottom strip + left like badge
    const blY = Math.floor(height * 0.83);
    fillRect(data, width, height, Math.floor(width * 0.03), blY, width * 0.72, height * 0.13, 35, 38, 44, 0.95);
    drawBitmapText(data, width, height, 'FULL TUTORIAL 2026 SETUP', Math.floor(width * 0.05), blY + 10, Math.max(2, Math.round(width / 260)), 245, 245, 245);

    // 3. Top-right XHS / YouTube hover dead-zone clutter
    const trX = Math.floor(width * 0.79);
    const trY = Math.floor(height * 0.04);
    fillRect(data, width, height, trX, trY, width * 0.19, height * 0.13, 242, 200, 40, 1);
    drawBitmapText(data, width, height, 'NEW!', trX + 10, trY + 8, Math.max(2, Math.round(width / 210)), 15, 15, 18);

    // 4. Right rail (TikTok / WeChat right crop) busy sticker column
    for (let k = 0; k < 5; k++) {
      const sy = Math.floor(height * (0.44 + k * 0.075));
      fillRect(data, width, height, Math.floor(width * 0.82), sy, Math.floor(width * 0.15), Math.floor(height * 0.05), 240, 240, 240, 0.95);
      drawBitmapText(data, width, height, 'TIP', Math.floor(width * 0.84), sy + 4, Math.max(1, Math.round(width / 320)), 20, 20, 24);
    }

    // Muddy low-contrast center title
    drawBitmapText(data, width, height, 'MY WORKFLOW REVIEW', Math.floor(width * 0.18), Math.floor(height * 0.42), Math.max(2, Math.round(width / 185)), 125, 130, 138);

    // Pure dark outer 3% border to ensure realistic Dark Mode edge melt
    const bx = Math.max(4, Math.round(width * 0.035));
    const by = Math.max(4, Math.round(height * 0.035));
    fillRect(data, width, height, 0, 0, width, by, 14, 14, 16, 1);
    fillRect(data, width, height, 0, height - by, width, by, 14, 14, 16, 1);
    fillRect(data, width, height, 0, 0, bx, height, 14, 14, 16, 1);
    fillRect(data, width, height, width - bx, 0, bx, height, 14, 14, 16, 1);

    return { width, height, data };
  }

  if (preset === 'xhs-vertical') {
    const vw = width;
    const vh = height;
    // Warm editorial paper canvas with crisp framing — zero clutter in corners
    for (let y = 0; y < vh; y++) {
      for (let x = 0; x < vw; x++) {
        const grad = (y / vh) * 14;
        setPx(data, vw, vh, x, y, Math.round(244 - grad), Math.round(241 - grad), Math.round(234 - grad), 1);
      }
    }
    // High-contrast studio editorial dark centerpiece cleanly inside safe margins
    const cardX = Math.round(vw * 0.12);
    const cardY = Math.round(vh * 0.24);
    const cardW = Math.round(vw * 0.76);
    const cardH = Math.round(vh * 0.50);
    fillRect(data, vw, vh, cardX, cardY, cardW, cardH, 16, 16, 20, 1);
    // Warm spotlight glow inside centerpiece
    fillCircle(data, vw, vh, cardX + cardW * 0.68, cardY + cardH * 0.52, Math.min(cardW, cardH) * 0.32, 239, 68, 68, 0.92);
    fillCircle(data, vw, vh, cardX + cardW * 0.68, cardY + cardH * 0.52, Math.min(cardW, cardH) * 0.16, 250, 250, 250, 0.98);
    // Bold editorial headline in clean safe zone
    const sc = Math.max(3, Math.round(vw / 120));
    drawBitmapText(data, vw, vh, '3X CTR', cardX + Math.round(cardW * 0.08), cardY + Math.round(cardH * 0.22), sc, 250, 250, 250);
    drawBitmapText(data, vw, vh, 'CLEAN', cardX + Math.round(cardW * 0.08), cardY + Math.round(cardH * 0.55), sc, 245, 158, 11);
    return { width: vw, height: vh, data };
  }

  // Default: 'after-fixed' — Editorial Contact-Sheet High-CTR Showcase (scores 90+ / Grade S-A)
  // Smooth studio obsidian backdrop with lifted warm studio rim edge so it never melts into Dark Mode
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const ny = y / height;
      // Soft radial studio key light behind right-center focal subject (centered safely for 3:4/1:1 crops too)
      const dx = (nx - 0.56) * 1.4;
      const dy = (ny - 0.46) * 1.6;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const glow = Math.max(0, 1 - dist * 1.35);
      const r = Math.round(24 + glow * 44);
      const g = Math.round(25 + glow * 42);
      const b = Math.round(30 + glow * 48);
      setPx(data, width, height, x, y, r, g, b, 1);
    }
  }

  // Crisp subtle warm-alabaster outer frame border (anti-dark-mode melt — lifts outer 3% border luminance cleanly)
  const rim = Math.max(5, Math.round(Math.min(width, height) * 0.032));
  fillRect(data, width, height, 0, 0, width, rim, 98, 100, 110, 1);
  fillRect(data, width, height, 0, height - rim, width, rim, 98, 100, 110, 1);
  fillRect(data, width, height, 0, 0, rim, height, 98, 100, 110, 1);
  fillRect(data, width, height, width - rim, 0, rim, height, 98, 100, 110, 1);

  // Clean high-contrast studio focal hero positioned safely inside center-safe window (x: 0.34..0.72, y: 0.18..0.68)
  // — avoids YouTube bottom-right, Bilibili bottom bar, XHS top-right, Douyin bottom-left, TikTok right rail, and WeChat 1:1 wings!
  const heroX = Math.round(width * 0.36);
  const heroY = Math.round(height * 0.22);
  const heroW = Math.round(width * 0.34);
  const heroH = Math.round(height * 0.46);

  // Luminous crisp editorial card/camera hero with bold bright contrast
  fillRect(data, width, height, heroX, heroY, heroW, heroH, 248, 246, 240, 1);
  // Signal Vermilion editorial accent pill at top of safe zone
  fillRect(
    data,
    width,
    height,
    heroX + Math.round(heroW * 0.08),
    heroY + Math.round(heroH * 0.12),
    Math.round(heroW * 0.44),
    Math.round(heroH * 0.16),
    239,
    68,
    68,
    1
  );
  // Crisp focal camera/lens geometric circle on right half of hero
  fillCircle(
    data,
    width,
    height,
    heroX + Math.round(heroW * 0.76),
    heroY + Math.round(heroH * 0.56),
    Math.round(Math.min(heroW, heroH) * 0.22),
    18,
    18,
    22,
    1
  );
  fillCircle(
    data,
    width,
    height,
    heroX + Math.round(heroW * 0.76),
    heroY + Math.round(heroH * 0.56),
    Math.round(Math.min(heroW, heroH) * 0.10),
    245,
    158,
    11,
    1
  );

  // Bold high-contrast headline cleanly inside the safe optical box
  const scale = Math.max(3, Math.round(width / 155));
  drawBitmapText(
    data,
    width,
    height,
    '3X',
    heroX + Math.round(heroW * 0.08),
    heroY + Math.round(heroH * 0.36),
    scale + 1,
    12,
    12,
    15
  );
  drawBitmapText(
    data,
    width,
    height,
    'CTR',
    heroX + Math.round(heroW * 0.08),
    heroY + Math.round(heroH * 0.66),
    scale,
    12,
    12,
    15
  );

  return { width, height, data };
}

/** 8 realistic peer creator cards for authentic Competitor Feed Mix simulation. */
export const PEER_FEED_CARDS: PeerCard[] = [
  {
    id: 'peer-1',
    titleEn: 'I Tested 14 Local AI Coding Setups on a Base M4 Mac Mini',
    titleZh: '实测 14 套本地 AI 编程方案：基础版 M4 Mac Mini 够用吗？',
    channelEn: 'Silicon Bench',
    channelZh: '硅基评测室',
    viewsEn: '482K views',
    viewsZh: '48.2万次观看',
    ageEn: '2 days ago',
    ageZh: '2天前',
    duration: '18:42',
    likes: '2.4万',
    tagEn: 'HARDWARE',
    tagZh: '硬核测评',
    palette: ['#18181B', '#27272A', '#3F3F46'],
    accent: '#F59E0B',
    badgeText: 'M4 BENCH',
    style: 'tech',
  },
  {
    id: 'peer-2',
    titleEn: 'Why Minimal Desk Lighting Beats RGB Strips Every Time',
    titleZh: '为什么极简桌面布光比 RGB 灯带耐看十倍？实拍对比',
    channelEn: 'Frame & Warmth',
    channelZh: '光影案头',
    viewsEn: '195K views',
    viewsZh: '19.5万次观看',
    ageEn: '5 days ago',
    ageZh: '5天前',
    duration: '11:09',
    likes: '1.1万',
    tagEn: 'DESK TOUR',
    tagZh: '桌面美学',
    palette: ['#292018', '#4A3525', '#78563A'],
    accent: '#FBBF24',
    badgeText: 'WARM 3200K',
    style: 'warm',
  },
  {
    id: 'peer-3',
    titleEn: 'Stop Using Soft Drop Shadows: 5 Typography Rules That Convert',
    titleZh: '别再滥用模糊阴影了：让封面点击率翻倍的 5 条排版铁律',
    channelEn: 'Grid Studio',
    channelZh: '网格设计局',
    viewsEn: '310K views',
    viewsZh: '31.0万次观看',
    ageEn: '1 week ago',
    ageZh: '1周前',
    duration: '14:25',
    likes: '3.6万',
    tagEn: 'DESIGN',
    tagZh: '设计干货',
    palette: ['#F4F2EC', '#E5E1D6', '#D4CFC2'],
    accent: '#EF4444',
    badgeText: '5 RULES',
    style: 'editorial',
  },
  {
    id: 'peer-4',
    titleEn: '$0 to $12K MRR Building Offline-First Micro Tools Alone',
    titleZh: '一人独立开发离线小工具，从 0 做到月入 8 万复盘',
    channelEn: 'Indie Ledger',
    channelZh: '独立开发手记',
    viewsEn: '94K views',
    viewsZh: '9.4万次观看',
    ageEn: '19 hours ago',
    ageZh: '19小时前',
    duration: '22:15',
    likes: '8,420',
    tagEn: 'INDIE',
    tagZh: '独立开发',
    palette: ['#0F1714', '#162821', '#1F3A30'],
    accent: '#22C55E',
    badgeText: '+$12K/MO',
    style: 'chart',
  },
  {
    id: 'peer-5',
    titleEn: 'Sony FX30 vs Fujifilm X-M5: Low-Light Creator Shootout',
    titleZh: '索尼 FX30 对比富士 X-M5：暗光口播谁才是性价比之王',
    channelEn: 'Lens & Grain',
    channelZh: '胶片与镜头',
    viewsEn: '640K views',
    viewsZh: '64.0万次观看',
    ageEn: '3 weeks ago',
    ageZh: '3周前',
    duration: '16:50',
    likes: '4.8万',
    tagEn: 'CAMERA',
    tagZh: '影像对比',
    palette: ['#1C1917', '#332C28', '#574B44'],
    accent: '#F97316',
    badgeText: 'FX30 vs XM5',
    style: 'split',
  },
  {
    id: 'peer-6',
    titleEn: 'A Quiet 48 Hours in Kyoto: Shooting Only 35mm Monochrome',
    titleZh: '京都 48 小时漫步：只带一支 35mm 定焦拍黑白胶片',
    channelEn: 'Kuro Film',
    channelZh: '黑泽胶片志',
    viewsEn: '128K views',
    viewsZh: '12.8万次观看',
    ageEn: '4 days ago',
    ageZh: '4天前',
    duration: '09:34',
    likes: '1.9万',
    tagEn: 'VLOG',
    tagZh: '城市胶片',
    palette: ['#111111', '#262626', '#404040'],
    accent: '#FAFAFA',
    badgeText: '35MM B&W',
    style: 'minimal',
  },
  {
    id: 'peer-7',
    titleEn: 'How Top Creators Engineer Their First 3 Seconds & Title Hook',
    titleZh: '百万粉博主拆解：黄金前 3 秒与封面标题如何互相配合？',
    channelEn: 'Retention Lab',
    channelZh: '完播率实验室',
    viewsEn: '275K views',
    viewsZh: '27.5万次观看',
    ageEn: '6 days ago',
    ageZh: '6天前',
    duration: '13:18',
    likes: '2.1万',
    tagEn: 'GROWTH',
    tagZh: '自媒体运营',
    palette: ['#1B1918', '#2F2B28', '#443E3A'],
    accent: '#EAB308',
    badgeText: 'HOOK 3S',
    style: 'studio',
  },
  {
    id: 'peer-8',
    titleEn: 'Espresso Dial-In Guide: Fixing Sour Shots in 60 Seconds',
    titleZh: '家庭意式浓缩避坑指南：60 秒搞定萃取发酸发苦',
    channelEn: 'Roast Notes',
    channelZh: '咖啡手冲铺',
    viewsEn: '530K views',
    viewsZh: '53.0万次观看',
    ageEn: '2 weeks ago',
    ageZh: '2周前',
    duration: '08:47',
    likes: '5.3万',
    tagEn: 'COFFEE',
    tagZh: '咖啡攻略',
    palette: ['#241711', '#3E271C', '#613E2C'],
    accent: '#F59E0B',
    badgeText: '9 BAR',
    style: 'vlog',
  },
];
