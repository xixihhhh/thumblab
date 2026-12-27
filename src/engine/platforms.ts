import type { PlatformId, PlatformSpec } from './types.js';

export const ALL_PLATFORM_IDS: readonly PlatformId[] = [
  'youtube',
  'bilibili',
  'xiaohongshu',
  'douyin',
  'tiktok',
  'wechat',
  'twitch-vod',
  'youtube-shorts',
] as const;

export const PLATFORM_SPECS: Record<PlatformId, PlatformSpec> = {
  'twitch-vod': {
    id: 'twitch-vod',
    name: 'Twitch VOD Library', nameZh: 'Twitch 直播回放',
    shortName: 'Twitch VOD', shortNameZh: 'Twitch 回放',
    aspectRatio: 16 / 9, ratioLabel: '16:9',
    exportSize: { width: 1280, height: 720 },
    maxTitleCharsEn: 48, maxTitleCharsZh: 24, titleLines: 2,
    feedColumnsDesktop: 3, feedColumnsMobile: 1,
    defaultDarkBg: '#0E0E10', defaultLightBg: '#F7F7F8',
    safeZones: [
      {
        id: 'vod-duration', label: 'VOD duration', labelZh: '左上角回放时长',
        description: 'Leave room for the hours, minutes and seconds at the top left.',
        descriptionZh: '左上角会显示完整回放时长，标题和标志要避开。',
        severity: 'critical', rect: { x: 0.025, y: 0.045, w: 0.26, h: 0.145 },
        warnThreshold: 14, failThreshold: 24,
      },
      {
        id: 'vod-views', label: 'Viewer count', labelZh: '左下角观看数',
        description: 'The view count covers the bottom-left corner of the replay.',
        descriptionZh: '左下角观看次数会遮挡小字。',
        severity: 'critical', rect: { x: 0.025, y: 0.81, w: 0.32, h: 0.145 },
        warnThreshold: 14, failThreshold: 24,
      },
      {
        id: 'vod-progress', label: 'Watch progress', labelZh: '底部进度条',
        description: 'Playback progress overlaps the bottom edge.',
        descriptionZh: '底边会显示播放进度。',
        severity: 'info', rect: { x: 0, y: 0.97, w: 1, h: 0.03 },
        warnThreshold: 28, failThreshold: 45,
      },
    ],
  },
  'youtube-shorts': {
    id: 'youtube-shorts',
    name: 'YouTube Shorts Grid', nameZh: 'YouTube Shorts 网格',
    shortName: 'Shorts Grid', shortNameZh: 'Shorts 网格',
    aspectRatio: 9 / 16, ratioLabel: '9:16',
    exportSize: { width: 1080, height: 1920 },
    maxTitleCharsEn: 40, maxTitleCharsZh: 20, titleLines: 2,
    feedColumnsDesktop: 3, feedColumnsMobile: 2,
    defaultDarkBg: '#0F0F0F', defaultLightBg: '#FFFFFF',
    safeZones: [
      {
        id: 'shorts-title', label: 'Shorts title and views', labelZh: '底部标题与观看数',
        description: 'Two title lines and views share the dark gradient at the foot of the tile.',
        descriptionZh: '网格底部渐变区叠加两行标题和观看次数。',
        severity: 'critical', rect: { x: 0, y: 0.72, w: 1, h: 0.28 },
        warnThreshold: 14, failThreshold: 24,
      },
      {
        id: 'shorts-menu', label: 'More options', labelZh: '右上角菜单',
        description: 'Keep the upper-right menu clear of important details.',
        descriptionZh: '避开右上角的更多操作按钮。',
        severity: 'warning', rect: { x: 0.8, y: 0.025, w: 0.17, h: 0.105 },
        warnThreshold: 18, failThreshold: 30,
      },
    ],
  },
  youtube: {
    id: 'youtube',
    name: 'YouTube Home Feed',
    nameZh: 'YouTube 首页推荐流',
    shortName: 'YouTube',
    shortNameZh: 'YouTube',
    aspectRatio: 16 / 9,
    ratioLabel: '16:9',
    exportSize: { width: 1280, height: 720 },
    maxTitleCharsEn: 60,
    maxTitleCharsZh: 32,
    titleLines: 2,
    feedColumnsDesktop: 3,
    feedColumnsMobile: 1,
    defaultDarkBg: '#0F0F0F',
    defaultLightBg: '#FFFFFF',
    safeZones: [
      {
        id: 'yt-duration',
        label: 'YouTube duration badge',
        labelZh: 'YouTube 右下角时长角标',
        description: 'Bottom-right timestamp pill (e.g. 14:28) permanently covers corner text and logos.',
        descriptionZh: '右下角视频时长标签会永久遮挡角落文字与角标。',
        severity: 'critical',
        rect: { x: 0.79, y: 0.80, w: 0.19, h: 0.16 },
        warnThreshold: 14,
        failThreshold: 24,
      },
      {
        id: 'yt-hover-actions',
        label: 'YouTube hover action icons',
        labelZh: 'YouTube 右上角悬停按钮',
        description: 'Watch Later and Add to Queue icons appear top-right on desktop hover.',
        descriptionZh: '桌面端悬停时右上角会浮现「稍后观看」与「加入队列」图标。',
        severity: 'warning',
        rect: { x: 0.86, y: 0.04, w: 0.12, h: 0.30 },
        warnThreshold: 18,
        failThreshold: 32,
      },
      {
        id: 'yt-progress',
        label: 'YouTube watch progress bar',
        labelZh: 'YouTube 底部红色进度条',
        description: 'Returning viewers see a red progress strip across the bottom edge.',
        descriptionZh: '回访观众会在封面底边看到红色播放进度条。',
        severity: 'info',
        rect: { x: 0.0, y: 0.95, w: 1.0, h: 0.05 },
        warnThreshold: 28,
        failThreshold: 45,
      },
    ],
  },
  bilibili: {
    id: 'bilibili',
    name: 'Bilibili 2-Column Feed',
    nameZh: 'B站双列推荐流',
    shortName: 'Bilibili',
    shortNameZh: 'B站',
    aspectRatio: 16 / 10,
    ratioLabel: '16:10',
    exportSize: { width: 1280, height: 800 },
    maxTitleCharsEn: 56,
    maxTitleCharsZh: 30,
    titleLines: 2,
    feedColumnsDesktop: 3,
    feedColumnsMobile: 2,
    defaultDarkBg: '#17181A',
    defaultLightBg: '#FFFFFF',
    safeZones: [
      {
        id: 'bili-stats-bar',
        label: 'Bilibili play / danmaku / duration bar',
        labelZh: 'B站底部播放量/弹幕/时长栏',
        description: 'Dark bottom gradient displays play count, danmaku count, and duration across the full lower strip.',
        descriptionZh: '底部深色渐变条覆盖整行播放量、弹幕数与视频时长，切忌将核心标题放到底部。',
        severity: 'critical',
        rect: { x: 0.0, y: 0.79, w: 1.0, h: 0.21 },
        warnThreshold: 14,
        failThreshold: 23,
      },
      {
        id: 'bili-top-badge',
        label: 'Bilibili top-right corner tag',
        labelZh: 'B站右上角标签位',
        description: 'Top-right hosts 4K / Union / Vertical / Live badges on feed cards.',
        descriptionZh: '右上角常驻 4K / 联合投稿 / 竖屏等角标。',
        severity: 'warning',
        rect: { x: 0.77, y: 0.04, w: 0.20, h: 0.14 },
        warnThreshold: 18,
        failThreshold: 30,
      },
    ],
  },
  xiaohongshu: {
    id: 'xiaohongshu',
    name: 'Xiaohongshu Waterfall',
    nameZh: '小红书双列瀑布流',
    shortName: 'Xiaohongshu',
    shortNameZh: '小红书',
    aspectRatio: 3 / 4,
    ratioLabel: '3:4',
    exportSize: { width: 1080, height: 1440 },
    maxTitleCharsEn: 44,
    maxTitleCharsZh: 24,
    titleLines: 2,
    feedColumnsDesktop: 4,
    feedColumnsMobile: 2,
    defaultDarkBg: '#121214',
    defaultLightBg: '#F8F8F8',
    safeZones: [
      {
        id: 'xhs-top-pill',
        label: 'Xiaohongshu top-right media badge',
        labelZh: '小红书右上角视频/多图角标',
        description: 'Video play pill or multi-slide indicator sits in the top-right corner.',
        descriptionZh: '右上角悬浮视频播放图标或多图计数胶囊。',
        severity: 'critical',
        rect: { x: 0.78, y: 0.03, w: 0.19, h: 0.10 },
        warnThreshold: 14,
        failThreshold: 24,
      },
      {
        id: 'xhs-bottom-seam',
        label: 'Xiaohongshu bottom carousel dots & seam',
        labelZh: '小红书底部指示点与卡片接缝',
        description: 'Bottom edge hosts carousel indicators and tight title card transitions.',
        descriptionZh: '底边靠近分页指示点与标题栏接缝，文字过贴边易显拥挤。',
        severity: 'warning',
        rect: { x: 0.0, y: 0.88, w: 1.0, h: 0.12 },
        warnThreshold: 18,
        failThreshold: 30,
      },
    ],
  },
  douyin: {
    id: 'douyin',
    name: 'Douyin Profile 3-Col Grid',
    nameZh: '抖音主页三列网格',
    shortName: 'Douyin',
    shortNameZh: '抖音',
    aspectRatio: 3 / 4,
    ratioLabel: '3:4',
    exportSize: { width: 1080, height: 1440 },
    maxTitleCharsEn: 36,
    maxTitleCharsZh: 20,
    titleLines: 1,
    feedColumnsDesktop: 3,
    feedColumnsMobile: 3,
    defaultDarkBg: '#161823',
    defaultLightBg: '#FFFFFF',
    safeZones: [
      {
        id: 'dy-like-badge',
        label: 'Douyin bottom-left like badge',
        labelZh: '抖音左下角点赞数角标',
        description: 'Heart icon and like count sit permanently at the bottom-left of every 3-column grid tile.',
        descriptionZh: '主页三列网格左下角永久叠加爱心与点赞数。',
        severity: 'critical',
        rect: { x: 0.03, y: 0.84, w: 0.48, h: 0.13 },
        warnThreshold: 14,
        failThreshold: 24,
      },
      {
        id: 'dy-pinned-badge',
        label: 'Douyin top-left pinned / series pill',
        labelZh: '抖音左上角置顶/合集标',
        description: 'Pinned or Series badges cover the top-left corner on profile grids.',
        descriptionZh: '置顶或合集标签会遮挡封面左上角。',
        severity: 'warning',
        rect: { x: 0.03, y: 0.03, w: 0.36, h: 0.10 },
        warnThreshold: 18,
        failThreshold: 30,
      },
    ],
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok / Reels / Shorts',
    nameZh: 'TikTok / Reels / Shorts 9:16',
    shortName: 'TikTok/Reels',
    shortNameZh: '竖屏9:16',
    aspectRatio: 9 / 16,
    ratioLabel: '9:16',
    exportSize: { width: 1080, height: 1920 },
    maxTitleCharsEn: 52,
    maxTitleCharsZh: 26,
    titleLines: 2,
    feedColumnsDesktop: 1,
    feedColumnsMobile: 1,
    defaultDarkBg: '#000000',
    defaultLightBg: '#09090B',
    safeZones: [
      {
        id: 'tt-right-rail',
        label: 'TikTok / Reels right action rail',
        labelZh: '右侧头像点赞评论分享栏',
        description: 'Avatar, like, comment, bookmark, and share icons block the lower-right column.',
        descriptionZh: '右侧悬浮创作者头像、点赞、评论、收藏、分享一整列操作按钮。',
        severity: 'critical',
        rect: { x: 0.80, y: 0.42, w: 0.20, h: 0.44 },
        warnThreshold: 13,
        failThreshold: 22,
      },
      {
        id: 'tt-bottom-caption',
        label: 'TikTok / Reels bottom caption & audio zone',
        labelZh: '底部账号文案与音乐滚动区',
        description: 'Username, expandable caption, and scrolling audio track cover the bottom 23%.',
        descriptionZh: '底部 23% 区域被作者名、正文描述及背景音乐条完全覆盖。',
        severity: 'critical',
        rect: { x: 0.0, y: 0.77, w: 0.82, h: 0.23 },
        warnThreshold: 13,
        failThreshold: 22,
      },
      {
        id: 'tt-top-nav',
        label: 'Top navigation bar (Following / For You)',
        labelZh: '顶部推荐/关注导航栏',
        description: 'Status bar and feed navigation tabs occupy the top 11%.',
        descriptionZh: '顶部状态栏与推荐切换栏占据上方 11%。',
        severity: 'warning',
        rect: { x: 0.0, y: 0.0, w: 1.0, h: 0.11 },
        warnThreshold: 18,
        failThreshold: 30,
      },
    ],
  },
  wechat: {
    id: 'wechat',
    name: 'WeChat Official Dual Cover',
    nameZh: '公众号双尺寸封面',
    shortName: 'WeChat OA',
    shortNameZh: '公众号',
    aspectRatio: 2.35,
    ratioLabel: '2.35:1 + 1:1',
    exportSize: { width: 900, height: 383 },
    maxTitleCharsEn: 48,
    maxTitleCharsZh: 26,
    titleLines: 2,
    feedColumnsDesktop: 2,
    feedColumnsMobile: 1,
    defaultDarkBg: '#191919',
    defaultLightBg: '#EDEDED',
    safeZones: [
      {
        id: 'wx-headline-scrim',
        label: 'WeChat headline title scrim',
        labelZh: '公众号头条底部标题遮罩',
        description: 'Bottom 28% is covered by the dark headline scrim and white article title.',
        descriptionZh: '头条卡片底部 28% 区域会被暗色渐变与文章标题覆盖。',
        severity: 'critical',
        rect: { x: 0.0, y: 0.72, w: 1.0, h: 0.28 },
        warnThreshold: 15,
        failThreshold: 24,
      },
      {
        id: 'wx-left-crop',
        label: 'Left wing cropped in 1:1 share card',
        labelZh: '1:1 转发卡片左侧裁切盲区',
        description: 'Content on the far left disappears when shared to Moments or chats as a 1:1 thumbnail.',
        descriptionZh: '转发至朋友圈或会话时仅保留中间 1:1 区域，左侧 28.7% 会被直接裁掉。',
        severity: 'warning',
        rect: { x: 0.0, y: 0.0, w: 0.287, h: 1.0 },
        warnThreshold: 22,
        failThreshold: 36,
      },
      {
        id: 'wx-right-crop',
        label: 'Right wing cropped in 1:1 share card',
        labelZh: '1:1 转发卡片右侧裁切盲区',
        description: 'Content on the far right disappears when shared as a 1:1 square thumbnail.',
        descriptionZh: '转发至朋友圈或会话时右侧 28.7% 会被直接裁切，关键主体请居中。',
        severity: 'warning',
        rect: { x: 0.713, y: 0.0, w: 0.287, h: 1.0 },
        warnThreshold: 22,
        failThreshold: 36,
      },
    ],
    secondaryCrop: {
      label: '1:1 Share Card Center Safe Window',
      labelZh: '1:1 分享卡片居中保留区',
      rect: { x: 0.287, y: 0.0, w: 0.426, h: 1.0 },
    },
  },
};

export function isPlatformId(value: string): value is PlatformId {
  return (ALL_PLATFORM_IDS as readonly string[]).includes(value);
}

export function getPlatformSpec(id: PlatformId): PlatformSpec {
  return PLATFORM_SPECS[id];
}

export function parsePlatformList(input?: string): PlatformId[] {
  if (!input || input.trim() === '' || input.trim().toLowerCase() === 'all') {
    return [...ALL_PLATFORM_IDS];
  }
  const parts = input
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const valid: PlatformId[] = [];
  for (const part of parts) {
    if (isPlatformId(part)) {
      if (!valid.includes(part)) valid.push(part);
    } else {
      throw new Error(
        `Unknown platform "${part}". Supported platforms: ${ALL_PLATFORM_IDS.join(', ')}`
      );
    }
  }
  return valid.length > 0 ? valid : [...ALL_PLATFORM_IDS];
}

export function truncateTitleForPlatform(
  title: string,
  platformId: PlatformId,
  lang: 'en' | 'zh' = 'en'
): { preview: string; truncated: boolean; maxChars: number } {
  const spec = PLATFORM_SPECS[platformId];
  const hasCjk = /[\u4e00-\u9fff]/.test(title);
  const maxChars = hasCjk || lang === 'zh' ? spec.maxTitleCharsZh : spec.maxTitleCharsEn;
  const trimmed = title.trim();
  if (trimmed.length <= maxChars) {
    return { preview: trimmed, truncated: false, maxChars };
  }
  return {
    preview: `${trimmed.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`,
    truncated: true,
    maxChars,
  };
}
