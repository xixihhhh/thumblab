export type Lang = 'en' | 'zh';

export interface CopyDict {
  brandSub: string;
  offlineBadge: string;
  tabFeed: string;
  tabAudit: string;
  tabArena: string;
  tabComposer: string;
  sampleBefore: string;
  sampleAfter: string;
  sampleXhs: string;
  uploadBtn: string;
  installCta: string;
  installedCta: string;
  themeObsidian: string;
  themeAlabaster: string;
  feedSurfaceDark: string;
  feedSurfaceLight: string;
  overlaySafeZones: string;
  shufflePeers: string;
  titleInputLabel: string;
  titlePlaceholder: string;
  yourCoverTag: string;
  inspectorHeading: string;
  overallGrade: string;
  safeZoneClearance: string;
  squintLegibility: string;
  wcagContrast: string;
  borderSeparation: string;
  darkMeltWarn: string;
  darkMeltOk: string;
  lightMeltWarn: string;
  findingsHeading: string;
  autoFixHeading: string;
  applyFix: string;
  privacyLine: string;
  squintTitle: string;
  squintSubtitle: string;
  xrayTitle: string;
  xraySubtitle: string;
  matrixHeading: string;
  edgeHeatmap: string;
  squintBlurView: string;
  composerUploadHint: string;
  composerDragHint: string;
  composerVideoScanning: string;
  composerBestFrame: string;
  composerExportPack: string;
  composerApplyToAudit: string;
  composerPresets: string;
  composerTitleField: string;
  composerSubField: string;
  composerMetricField: string;
  composerZoom: string;
  composerRimGlow: string;
  composerVignette: string;
  composerBgBlur: string;
  composerContrast: string;
  composerBorderRim: string;
  composerCallout: string;
  composerArrow: string;
  composerSafeLock: string;
  installModalTitle: string;
  installModalDesc: string;
  installModalCli: string;
  installModalClose: string;
  wechatHeadline: string;
  wechatShareCard: string;
  titleTruncatedWarn: string;
  titleFitsOk: string;
  copyCmd: string;
  copied: string;
  exportAuditCard: string;
  exportedAuditCard: string;
  privacyShortBadge: string;
  privacyPopoverTitle: string;
  privacyUploadedBytes: string;
  privacyExternalReqs: string;
  privacyObserverLabel: string;
  privacyObserverLive: string;
  privacyLocalLoads: string;
  privacyAirplaneTip: string;
  mobileNavFeed: string;
  mobileNavXray: string;
  mobileNavArena: string;
  mobileNavStudio: string;
  mobileNavReport: string;
  arenaAllPlatforms: string;
  arenaAddC: string;
  arenaRemoveC: string;
  arenaExportVerdict: string;
  arenaVerdictExported: string;
  arenaWinnerBadge: string;
  arenaReplaceSlot: string;
  arenaSendToFeed: string;
  arenaPlatformMatrix: string;
  arenaPasteToast: string;
  webviewGuardText: string;
  webviewCopyLink: string;
  webviewCopiedLink: string;
  webviewDismiss: string;
  pasteSuccessToast: string;
  heicDecodingToast: string;
  heicDecodedToast: string;
}

export const COPY: Record<Lang, CopyDict> = {
  en: {
    brandSub: 'Cover Darkroom',
    offlineBadge: 'v0.3.0 · 100% LOCAL',
    tabFeed: 'Feed Simulator',
    tabAudit: 'Safe-Zone & Squint',
    tabArena: 'A/B Arena',
    tabComposer: 'Cover Composer',
    sampleBefore: 'Before (Fail)',
    sampleAfter: 'After (A+)',
    sampleXhs: '3:4 Cover',
    uploadBtn: 'Upload Image / Video',
    installCta: 'Install Offline App',
    installedCta: 'Offline Ready',
    themeObsidian: 'Obsidian',
    themeAlabaster: 'Alabaster',
    feedSurfaceDark: 'Dark Feed',
    feedSurfaceLight: 'Light Feed',
    overlaySafeZones: 'Safe-Zone Masks',
    shufflePeers: 'Shuffle Feed',
    titleInputLabel: 'Live Title Check',
    titlePlaceholder: 'Enter your video or post title...',
    yourCoverTag: 'YOUR COVER',
    inspectorHeading: 'CTR Readiness Audit',
    overallGrade: 'CTR Grade',
    safeZoneClearance: 'Safe-Zone Clearance',
    squintLegibility: '120px Squint Test',
    wcagContrast: 'WCAG Contrast',
    borderSeparation: 'Feed Edge Separation',
    darkMeltWarn: 'Edges melt into Dark Mode feed',
    darkMeltOk: 'Crisp Dark Mode edge pop',
    lightMeltWarn: 'Edges wash out on Light feed',
    findingsHeading: 'Zone Diagnostics',
    autoFixHeading: '1-Click Auto-Fix',
    applyFix: 'Apply',
    privacyLine: 'Runs 100% in browser RAM · Zero cloud upload',
    squintTitle: '120px Mobile Squint-Test',
    squintSubtitle: 'Downsampled + Gaussian glance check',
    xrayTitle: 'Safe-Zone X-Ray',
    xraySubtitle: 'Official UI dead-zone collision map',
    matrixHeading: 'All 6 Platforms Matrix',
    edgeHeatmap: 'Edge Map',
    squintBlurView: '120px Squint',
    composerUploadHint: 'Drop or Ctrl+V/⌘V PNG/JPG/HEIC or local MP4/WebM video (auto-picks sharpest frame)',
    composerDragHint: 'Drag canvas to frame subject',
    composerVideoScanning: 'Scanning video frames for peak sharpness...',
    composerBestFrame: 'Peak Sharpness Pick',
    composerExportPack: 'Export 16:9 + 3:4 + 9:16 PNG Pack',
    composerApplyToAudit: 'Send to Feed & Audit',
    composerPresets: 'Editorial Title Presets',
    composerTitleField: 'Headline',
    composerSubField: 'Kicker / Subtitle',
    composerMetricField: 'Metric Numeral',
    composerZoom: 'Zoom',
    composerRimGlow: 'Studio Rim Glow',
    composerVignette: 'Darkroom Vignette',
    composerBgBlur: 'Background Blur',
    composerContrast: 'Contrast Lift',
    composerBorderRim: 'Anti-Melt Rim Border',
    composerCallout: 'Callout Badge',
    composerArrow: 'Pointer Arrow',
    composerSafeLock: 'Safe-Zone Lock',
    installModalTitle: 'Install ThumbLab Offline Desktop App',
    installModalDesc:
      'ThumbLab caches all assets via Service Worker so you can audit covers on flights or offline studios with zero cloud uploads.',
    installModalCli: 'Or run deterministic CI/terminal audits & MCP locally:',
    installModalClose: 'Done',
    wechatHeadline: '2.35:1 Headline Card',
    wechatShareCard: '1:1 Share Card Crop',
    titleTruncatedWarn: 'Truncated in feed',
    titleFitsOk: 'Fits cleanly',
    copyCmd: 'Copy',
    copied: 'Copied',
    exportAuditCard: 'Export Audit Card PNG',
    exportedAuditCard: 'Audit Card PNG Saved',
    privacyShortBadge: '0 B Local',
    privacyPopoverTitle: 'Live Zero-Upload Privacy Audit',
    privacyUploadedBytes: 'Uploaded Bytes:',
    privacyExternalReqs: 'External Requests:',
    privacyObserverLabel: 'Monitor',
    privacyObserverLive: 'PerformanceObserver Live',
    privacyLocalLoads: 'Same-Origin Local Loads',
    privacyAirplaneTip:
      'Verification tip: Turn on Airplane Mode or disconnect Wi-Fi before uploading thumbnails or videos — 6-platform safe-zone checks, squint test & PNG export still run 100% locally.',
    mobileNavFeed: 'Feed',
    mobileNavXray: 'X-Ray',
    mobileNavArena: 'A/B',
    mobileNavStudio: 'Studio',
    mobileNavReport: 'Audit',
    arenaAllPlatforms: 'All 6 Platforms',
    arenaAddC: 'Add Cover C',
    arenaRemoveC: 'Remove C',
    arenaExportVerdict: 'Export Verdict PNG',
    arenaVerdictExported: 'Verdict PNG Saved',
    arenaWinnerBadge: 'WINNER',
    arenaReplaceSlot: 'Upload / Drop',
    arenaSendToFeed: 'Inspect in Feed',
    arenaPlatformMatrix: 'Per-Platform Head-to-Head Matrix',
    arenaPasteToast: 'Pasted cover into Arena Slot',
    webviewGuardText:
      'In-app browser detected — open in Safari / Chrome for offline install & full PNG exports.',
    webviewCopyLink: 'Copy Link',
    webviewCopiedLink: 'Link Copied',
    webviewDismiss: 'Dismiss',
    pasteSuccessToast: 'Pasted cover from clipboard — 6-platform CTR audit updated',
    heicDecodingToast: 'Decoding local iPhone HEIC cover in browser RAM…',
    heicDecodedToast: 'Decoded local HEIC cover — 6-platform CTR audit ready',
  },
  zh: {
    brandSub: '封测实验室',
    offlineBadge: 'v0.3.0 · 纯本地离线',
    tabFeed: '真实信息流模拟',
    tabAudit: '遮挡与眯眼体检',
    tabArena: 'A/B 对决',
    tabComposer: '多比例封面合成',
    sampleBefore: '反面教材(报错)',
    sampleAfter: '优化范例(A+)',
    sampleXhs: '小红书3:4',
    uploadBtn: '上传图片 / 视频抽帧',
    installCta: '安装离线桌面版',
    installedCta: '已支持离线',
    themeObsidian: '暗房黑',
    themeAlabaster: '暖宣白',
    feedSurfaceDark: '深色信息流',
    feedSurfaceLight: '浅色信息流',
    overlaySafeZones: '显示安全区遮罩',
    shufflePeers: '换一批竞品',
    titleInputLabel: '标题截断实测',
    titlePlaceholder: '输入视频或图文标题，实时检测各平台截断...',
    yourCoverTag: '你的候选封面',
    inspectorHeading: 'CTR 视觉就绪体检',
    overallGrade: '综合评级',
    safeZoneClearance: '安全区净空',
    squintLegibility: '120px 眯眼可读性',
    wcagContrast: 'WCAG 明暗对比',
    borderSeparation: '信息流边缘分离度',
    darkMeltWarn: '边缘易融进深色模式背景',
    darkMeltOk: '深色信息流边缘清晰跳出',
    lightMeltWarn: '浅色背景下边缘发虚融合',
    findingsHeading: '遮挡热区明细',
    autoFixHeading: '一键修复建议',
    applyFix: '一键应用',
    privacyLine: '100% 浏览器本地内存计算 · 零云端上传',
    squintTitle: '120px 手机眯眼测试',
    squintSubtitle: '下采样 + 高斯模糊模拟首眼扫视',
    xrayTitle: '安全区 X 光透视',
    xraySubtitle: '官方角标与互动栏精准遮挡检测',
    matrixHeading: '六大平台全景评分矩阵',
    edgeHeatmap: '边缘热力图',
    squintBlurView: '120px 眯眼图',
    composerUploadHint: '拖入或 Ctrl+V/⌘V 粘贴 PNG/JPG/HEIC 图片或本地视频（自动计算拉普拉斯清晰度峰值抽帧）',
    composerDragHint: '拖动画面微调主体构图',
    composerVideoScanning: '正在扫描视频关键帧并挑选最清晰画面...',
    composerBestFrame: '清晰度峰值帧',
    composerExportPack: '一键导出 16:9 + 3:4 + 9:16 套装',
    composerApplyToAudit: '同步到信息流实测',
    composerPresets: '2026 编辑部标题预设',
    composerTitleField: '主标题',
    composerSubField: '副标 / 标签',
    composerMetricField: '核心数字',
    composerZoom: '缩放',
    composerRimGlow: '暗房轮廓光',
    composerVignette: '压角暗晕',
    composerBgBlur: '背景景深虚化',
    composerContrast: '反差强化',
    composerBorderRim: '防融边细框',
    composerCallout: '重点标注框',
    composerArrow: '指示箭头',
    composerSafeLock: '锁定安全区',
    installModalTitle: '安装 ThumbLab 离线桌面版',
    installModalDesc:
      '本工具已通过 Service Worker 缓存全量前端资源，断网环境也可秒开使用，所有图片与视频仅在本地内存处理。',
    installModalCli: '也可在终端或 Agent (MCP) 中批量自动化检测：',
    installModalClose: '完成',
    wechatHeadline: '2.35:1 头条大图',
    wechatShareCard: '1:1 转发分享卡片裁切',
    titleTruncatedWarn: '信息流将被截断',
    titleFitsOk: '完整展示无截断',
    copyCmd: '复制',
    copied: '已复制',
    exportAuditCard: '导出体检报告图 PNG',
    exportedAuditCard: '已保存报告卡片 PNG',
    privacyShortBadge: '0 B 零上传',
    privacyPopoverTitle: '实时零上传隐私审计',
    privacyUploadedBytes: '已上传字节:',
    privacyExternalReqs: '外部请求:',
    privacyObserverLabel: '审计引擎',
    privacyObserverLive: 'PerformanceObserver 实时监测',
    privacyLocalLoads: '同源本地资源',
    privacyAirplaneTip:
      '验证小贴士：上传封面图片或本地视频前可先断开 Wi-Fi 或开启飞行模式，六大平台安全区检测、眯眼测试与报告图导出照常 100% 离线运行。',
    mobileNavFeed: '信息流',
    mobileNavXray: '遮挡',
    mobileNavArena: 'A/B',
    mobileNavStudio: '合成',
    mobileNavReport: '体检',
    arenaAllPlatforms: '全 6 平台综合',
    arenaAddC: '添加封面 C',
    arenaRemoveC: '移除 C',
    arenaExportVerdict: '导出裁决图 PNG',
    arenaVerdictExported: '已保存裁决图 PNG',
    arenaWinnerBadge: '胜出',
    arenaReplaceSlot: '上传 / 拖入',
    arenaSendToFeed: '送入信息流实测',
    arenaPlatformMatrix: '六大平台逐项对决战绩',
    arenaPasteToast: '已粘贴剪贴板封面至对决槽位',
    webviewGuardText:
      '当前处于应用内浏览器，建议点击右上角「在默认浏览器打开」以启用离线安装与完整 PNG 报告导出。',
    webviewCopyLink: '复制链接',
    webviewCopiedLink: '已复制链接',
    webviewDismiss: '关闭',
    pasteSuccessToast: '已粘贴剪贴板封面 — 6 平台 CTR 体检已实时更新',
    heicDecodingToast: '正在本地内存解码 iPhone HEIC 封面…',
    heicDecodedToast: '本地 HEIC 封面解码完成 — 6 平台体检已就绪',
  },
};
