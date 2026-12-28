import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Copy,
  Download,
  Grid2x2,
  Moon,
  ScanEye,
  SlidersHorizontal,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { ArenaSlotId } from '../engine/ab-arena';
import { auditThumbnail } from '../engine/auditor';
import {
  canvasToRgba,
  DEFAULT_COMPOSER_STATE,
  renderComposedCover,
  renderStudioDemoToCanvas,
} from '../engine/composer';
import { decodeHeicBuffer, getHeicFallbackTip, isHeicFile } from '../engine/heic';
import { isPlatformId } from '../engine/platforms';
import {
  detectInitialLang,
  extractPastedImageFile,
  isEditableTarget,
  isInAppWebView,
  THUMBLAB_NPX_BASE,
} from '../engine/privacy-audit';
import { PEER_FEED_CARDS, type SamplePresetId } from '../engine/samples';
import { isVisionMode, type VisionMode } from '../engine/vision-sim';
import type {
  AutoFixAction,
  ComposerState,
  FeedTheme,
  PeerCard,
  PlatformAuditResult,
  PlatformId,
  RgbaImage,
} from '../engine/types';
import { COPY, type Lang } from '../i18n';
import { AuditWorkbench } from './AuditWorkbench';
import { downloadAuditCardPng } from './audit-card-export';
import { Composer } from './Composer';
import { CoverArena, type ArenaSlotItem } from './CoverArena';
import { FeedSimulator } from './FeedSimulator';
import { InspectorRail } from './InspectorRail';
import { ThumbLabLogo } from './Logo';
import { PrivacyAuditPill } from './PrivacyAuditPill';

type ModeTab = 'feed' | 'audit' | 'arena' | 'composer';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface LaunchQueueConsumerParams {
  files?: Array<{ getFile: () => Promise<File> }>;
}

interface WindowWithLaunchQueue extends Window {
  launchQueue?: {
    setConsumer: (consumer: (params: LaunchQueueConsumerParams) => void | Promise<void>) => void;
  };
}

function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopyText(text));
  }
  return Promise.resolve(fallbackCopyText(text));
}

function fallbackCopyText(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function getInitialQueryParams() {
  const sp = new URLSearchParams(window.location.search);
  const tabRaw = sp.get('tab');
  const tab: ModeTab =
    tabRaw === 'audit' || tabRaw === 'arena' || tabRaw === 'composer' || tabRaw === 'feed'
      ? tabRaw
      : 'feed';

  const sampleRaw = sp.get('sample');
  const sample: SamplePresetId =
    sampleRaw === 'after' || sampleRaw === 'after-fixed'
      ? 'after-fixed'
      : sampleRaw === 'xhs' || sampleRaw === 'xhs-vertical'
      ? 'xhs-vertical'
      : 'before-cluttered';

  const platRaw = sp.get('platform') ?? 'youtube';
  const platform: PlatformId = isPlatformId(platRaw) ? platRaw : 'youtube';

  const themeRaw = sp.get('theme');
  const appTheme: FeedTheme = themeRaw === 'light' ? 'light' : 'dark';

  const visionRaw = sp.get('vision') ?? 'normal';
  const visionMode: VisionMode = isVisionMode(visionRaw) ? visionRaw : 'normal';

  const savedLang = (() => {
    try {
      return localStorage.getItem('thumblab-lang');
    } catch {
      return null;
    }
  })();
  const lang: Lang = detectInitialLang(
    window.location.search,
    savedLang,
    typeof navigator !== 'undefined' ? navigator.language : '',
  );

  const overlay = sp.get('overlay') !== '0';

  return { tab, sample, platform, appTheme, visionMode, lang, overlay };
}

function createSampleSnapshot(
  preset: SamplePresetId,
  lang: Lang
): { rgba: RgbaImage; url: string; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  renderStudioDemoToCanvas(canvas, preset, lang);
  return {
    rgba: canvasToRgba(canvas),
    url: canvas.toDataURL('image/png'),
    canvas,
  };
}

export const App: React.FC = () => {
  const init = useMemo(() => getInitialQueryParams(), []);

  const [lang, setLang] = useState<Lang>(init.lang);
  const [appTheme, setAppTheme] = useState<FeedTheme>(init.appTheme);
  const [feedTheme, setFeedTheme] = useState<FeedTheme>('dark');
  const [tab, setTab] = useState<ModeTab>(init.tab);
  const [platform, setPlatform] = useState<PlatformId>(init.platform);
  const [visionMode, setVisionMode] = useState<VisionMode>(init.visionMode);
  const [showSafeZones, setShowSafeZones] = useState<boolean>(init.overlay);
  const [activeSample, setActiveSample] = useState<SamplePresetId | 'custom'>(init.sample);

  const initialSnap = useMemo(
    () => createSampleSnapshot(init.sample, init.lang),
    [init.sample, init.lang]
  );

  const [arenaScope, setArenaScope] = useState<PlatformId | 'all'>('all');
  const [arenaActiveSlot, setArenaActiveSlot] = useState<ArenaSlotId>('A');
  const [arenaSlots, setArenaSlots] = useState<ArenaSlotItem[]>(() => {
    const snapA = createSampleSnapshot('before-cluttered', init.lang);
    const snapB = createSampleSnapshot('after-fixed', init.lang);
    return [
      {
        id: 'A',
        label: init.lang === 'zh' ? '候选 A · 原版草稿' : 'Candidate A · Before',
        rgba: snapA.rgba,
        url: snapA.url,
      },
      {
        id: 'B',
        label: init.lang === 'zh' ? '候选 B · 优化版本' : 'Candidate B · After',
        rgba: snapB.rgba,
        url: snapB.url,
      },
    ];
  });

  const [coverRgba, setCoverRgba] = useState<RgbaImage>(initialSnap.rgba);
  const [coverUrl, setCoverUrl] = useState<string>(initialSnap.url);
  const [sourceMedia, setSourceMedia] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [title, setTitle] = useState<string>(
    init.lang === 'zh'
      ? '时长角标会挡住标题吗？对比八种信息流里的封面安全区'
      : 'Will the duration badge cover your headline? A look at eight feed layouts'
  );
  const [peerCards, setPeerCards] = useState<PeerCard[]>(() =>
    PEER_FEED_CARDS.map((card) => card.id === 'peer-3'
      ? { ...card, titleEn: 'Five ways to make thumbnail text easier to read', titleZh: '让封面文字更易读的 5 个排版技巧' }
      : card)
  );
  const [candidateSlot, setCandidateSlot] = useState<number>(1);
  const [composerState, setComposerState] = useState<ComposerState>(DEFAULT_COMPOSER_STATE);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [mobilePane, setMobilePane] = useState<'stage' | 'inspector'>('stage');
  const [webviewBannerVisible, setWebviewBannerVisible] = useState<boolean>(() =>
    isInAppWebView(
      typeof navigator !== 'undefined' ? navigator.userAgent : '',
      window.location.search,
    ),
  );
  const [webviewCopied, setWebviewCopied] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'warn' | 'info' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadHandlerRef = useRef<(file: File, source?: 'upload' | 'paste' | 'launch') => Promise<void>>(
    async () => {},
  );
  const t = COPY[lang];

  const showToast = (text: string, tone: 'ok' | 'warn' | 'info' = 'ok', durationMs = 2800) => {
    setToast({ text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  // Sync theme attribute on documentElement
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', appTheme);
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [appTheme, lang]);

  // Listen for PWA beforeinstallprompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Global Ctrl+V / Cmd+V clipboard image paste (ignores <input>/<textarea>/<select> focus)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target)) return;
      const pasted = extractPastedImageFile(e.clipboardData);
      if (!pasted) return;
      e.preventDefault();
      void uploadHandlerRef.current(pasted, 'paste');
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  // PWA Launch Handler API (Open image / HEIC directly into ThumbLab from OS)
  useEffect(() => {
    const winWithLaunch = window as WindowWithLaunchQueue;
    winWithLaunch.launchQueue?.setConsumer(async (launchParams) => {
      const firstHandle = launchParams?.files?.[0];
      if (!firstHandle || typeof firstHandle.getFile !== 'function') return;
      try {
        const file = await firstHandle.getFile();
        if (file) {
          await uploadHandlerRef.current(file, 'launch');
        }
      } catch {
        // ignore unreadable launch handle
      }
    });
  }, []);

  // Re-run deterministic 8-platform CTR audit whenever cover or title changes
  const auditReport = useMemo(
    () => auditThumbnail(coverRgba, { title, theme: feedTheme, lang }),
    [coverRgba, title, feedTheme, lang]
  );

  const auditByPlatform = useMemo(() => {
    const map = {} as Record<PlatformId, PlatformAuditResult>;
    for (const p of auditReport.platforms) {
      map[p.platformId] = p;
    }
    return map;
  }, [auditReport]);

  const currentResult = auditByPlatform[platform];

  const loadSample = (preset: SamplePresetId, targetLang: Lang = lang) => {
    const snap = createSampleSnapshot(preset, targetLang);
    setActiveSample(preset);
    setCoverRgba(snap.rgba);
    setCoverUrl(snap.url);
    setSourceMedia(null);
    if (preset === 'xhs-vertical') {
      setPlatform('xiaohongshu');
    }
  };

  const handleToggleLang = () => {
    const next: Lang = lang === 'en' ? 'zh' : 'en';
    setLang(next);
    localStorage.setItem('thumblab-lang', next);
    setTitle(
      next === 'zh'
        ? '时长角标会挡住标题吗？对比八种信息流里的封面安全区'
        : 'Will the duration badge cover your headline? A look at eight feed layouts'
    );
    if (activeSample !== 'custom') {
      loadSample(activeSample, next);
    }
  };

  const decodeLocalImageFile = async (
    file: File,
  ): Promise<{ rgba: RgbaImage; url: string; media: HTMLImageElement | HTMLCanvasElement; isHeic: boolean } | null> => {
    let headerBytes: Uint8Array | undefined;
    try {
      headerBytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    } catch {
      headerBytes = undefined;
    }

    if (isHeicFile(file, headerBytes)) {
      showToast(t.heicDecodingToast, 'info', 8000);
      try {
        const rawBuf = await file.arrayBuffer();
        const decoded = await decodeHeicBuffer(rawBuf, { maxLongEdge: 1280 });
        const c = document.createElement('canvas');
        c.width = decoded.image.width;
        c.height = decoded.image.height;
        const ctx = c.getContext('2d');
        if (!ctx) return null;
        const imgData = new ImageData(
          new Uint8ClampedArray(decoded.image.data),
          decoded.image.width,
          decoded.image.height,
        );
        ctx.putImageData(imgData, 0, 0);
        return {
          rgba: decoded.image,
          url: c.toDataURL('image/png'),
          media: c,
          isHeic: true,
        };
      } catch {
        showToast(getHeicFallbackTip(lang, file.name), 'warn', 6500);
        return null;
      }
    }

    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        c.width = Math.max(64, Math.round(img.naturalWidth * scale));
        c.height = Math.max(64, Math.round(img.naturalHeight * scale));
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve({
            rgba: canvasToRgba(c),
            url: c.toDataURL('image/png'),
            media: img,
            isHeic: false,
          });
        } else {
          resolve(null);
        }
        URL.revokeObjectURL(url);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  };

  const handleUploadToArenaSlot = async (
    slotId: ArenaSlotId,
    file: File,
    source: 'upload' | 'paste' = 'upload',
  ) => {
    const decoded = await decodeLocalImageFile(file);
    if (!decoded) return;
    setArenaSlots((prev) =>
      prev.map((slot) =>
        slot.id === slotId
          ? {
              ...slot,
              label: file.name || `Cover ${slotId}`,
              rgba: decoded.rgba,
              url: decoded.url,
            }
          : slot,
      ),
    );
    showToast(
      source === 'paste'
        ? `${t.arenaPasteToast} ${slotId}`
        : decoded.isHeic
        ? t.heicDecodedToast
        : `${slotId} ← ${file.name}`,
      'ok',
      2600,
    );
  };

  const handleUploadFile = async (
    file: File,
    source: 'upload' | 'paste' | 'launch' = 'upload',
  ) => {
    if (tab === 'arena' && source === 'paste' && !file.type.startsWith('video/')) {
      await handleUploadToArenaSlot(arenaActiveSlot, file, 'paste');
      return;
    }

    if (file.type.startsWith('video/')) {
      setTab('composer');
      return;
    }

    const decoded = await decodeLocalImageFile(file);
    if (!decoded) return;

    setCoverRgba(decoded.rgba);
    setCoverUrl(decoded.url);
    setSourceMedia(decoded.media);
    setActiveSample('custom');

    if (decoded.isHeic) {
      showToast(source === 'paste' ? t.pasteSuccessToast : t.heicDecodedToast, 'ok', 2800);
    } else if (source === 'paste') {
      showToast(t.pasteSuccessToast, 'ok', 2600);
    }
  };

  const handleAddArenaSlotC = () => {
    setArenaSlots((prev) => {
      if (prev.some((s) => s.id === 'C')) return prev;
      const snapC = createSampleSnapshot('xhs-vertical', lang);
      return [
        ...prev,
        {
          id: 'C',
          label: lang === 'zh' ? '候选 C · 3:4 竖版' : 'Candidate C · 3:4 Cover',
          rgba: snapC.rgba,
          url: snapC.url,
        },
      ];
    });
    setArenaActiveSlot('C');
  };

  const handleRemoveArenaSlotC = () => {
    setArenaSlots((prev) => prev.filter((s) => s.id !== 'C'));
    setArenaActiveSlot((prev) => (prev === 'C' ? 'B' : prev));
  };

  uploadHandlerRef.current = handleUploadFile;

  const handleApplyFix = (action: AutoFixAction) => {
    // If on the cluttered "Before" demo, applying a major safe-zone fix transitions cleanly into the verified fixed studio cover!
    if (activeSample === 'before-cluttered' && (action === 'shift-safe-area' || action === 'load-after-demo')) {
      loadSample('after-fixed');
      return;
    }

    const patch: Partial<ComposerState> = {};
    if (action === 'add-rim-border') patch.borderRim = true;
    if (action === 'boost-contrast') {
      patch.contrastBoost = Math.min(100, composerState.contrastBoost + 28);
      patch.rimGlow = Math.min(100, composerState.rimGlow + 20);
    }
    if (action === 'simplify-bg-blur') {
      patch.bgBlur = Math.max(38, composerState.bgBlur);
      patch.vignette = Math.max(46, composerState.vignette);
    }
    if (action === 'add-vignette') {
      patch.vignette = Math.min(100, Math.max(45, composerState.vignette + 18));
    }
    if (action === 'shift-safe-area') {
      patch.safeZoneLock = true;
      patch.borderRim = true;
      patch.contrastBoost = Math.max(24, composerState.contrastBoost);
    }

    const nextState = { ...composerState, ...patch };
    setComposerState(nextState);

    const offscreen = document.createElement('canvas');
    renderComposedCover(offscreen, sourceMedia, nextState, 1280, 720, platform);
    setCoverRgba(canvasToRgba(offscreen));
    setCoverUrl(offscreen.toDataURL('image/png'));
    setActiveSample('custom');
  };

  const handleShufflePeers = () => {
    setPeerCards((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    setCandidateSlot((prev) => (prev + 1) % 6);
  };

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
    } else {
      setShowInstallModal(true);
    }
  };

  const handleCopyWebviewLink = () => {
    void copyTextWithFallback(window.location.href).then(() => {
      setWebviewCopied(true);
      window.setTimeout(() => setWebviewCopied(false), 1800);
    });
  };

  return (
    <div className="app-shell">
      {/* In-App WebView Guard Banner (WeChat / XHS / QQ / Weibo / Lark / ?webview=1) */}
      {webviewBannerVisible && (
        <div
          id="webview-guard-banner"
          className="webview-guard-banner"
          role="region"
          aria-label="In-app browser notice"
        >
          <div className="webview-guard-copy">
            <span className="webview-guard-dot" aria-hidden="true" />
            <span>{t.webviewGuardText}</span>
          </div>
          <div className="webview-guard-actions">
            <button
              type="button"
              className="btn-primary webview-copy-btn"
              onClick={handleCopyWebviewLink}
            >
              {webviewCopied ? <Check size={12} /> : <Copy size={12} />}
              <span>{webviewCopied ? t.webviewCopiedLink : t.webviewCopyLink}</span>
            </button>
            <button
              type="button"
              className="btn-outline webview-dismiss-btn"
              onClick={() => setWebviewBannerVisible(false)}
              aria-label={t.webviewDismiss}
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Precision Top Bar */}
      <header className="topbar">
        <div className="brand">
          <ThumbLabLogo size={24} />
          <div className="brand-name">
            <span>ThumbLab</span>
            <PrivacyAuditPill lang={lang} />
          </div>
        </div>

        <nav className="mode-tabs" aria-label="Studio modes">
          <button
            type="button"
            className={`mode-tab ${tab === 'feed' ? 'active' : ''}`}
            onClick={() => setTab('feed')}
          >
            <Grid2x2 size={14} />
            <span>{t.tabFeed}</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${tab === 'audit' ? 'active' : ''}`}
            onClick={() => setTab('audit')}
          >
            <ScanEye size={14} />
            <span>{t.tabAudit}</span>
          </button>
          <button
            type="button"
            data-tab="arena"
            className={`mode-tab ${tab === 'arena' ? 'active' : ''}`}
            onClick={() => setTab('arena')}
          >
            <Columns2 size={14} />
            <span>{t.tabArena}</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${tab === 'composer' ? 'active' : ''}`}
            onClick={() => setTab('composer')}
          >
            <SlidersHorizontal size={14} />
            <span>{t.tabComposer}</span>
          </button>
        </nav>

        <div className="topbar-actions">
          {/* Instant Before / After Demo Switcher */}
          <div className="pill-group" role="group" aria-label="Demo samples">
            <button
              type="button"
              className={`pill-btn fail-dot ${activeSample === 'before-cluttered' ? 'active' : ''}`}
              onClick={() => loadSample('before-cluttered')}
            >
              {t.sampleBefore}
            </button>
            <button
              type="button"
              className={`pill-btn pass-dot ${activeSample === 'after-fixed' ? 'active' : ''}`}
              onClick={() => loadSample('after-fixed')}
            >
              {t.sampleAfter}
            </button>
            <button
              type="button"
              className={`pill-btn ${activeSample === 'xhs-vertical' ? 'active' : ''}`}
              onClick={() => loadSample('xhs-vertical')}
            >
              {t.sampleXhs}
            </button>
          </div>

          <button
            type="button"
            className="btn-outline topbar-upload-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={13} />
            <span>{t.uploadBtn}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,.heic,.heif"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadFile(f, 'upload');
              e.target.value = '';
            }}
          />

          <button
            type="button"
            className="btn-outline"
            onClick={() => setAppTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            aria-label="Toggle studio theme"
          >
            {appTheme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          </button>

          <button type="button" className="btn-outline mono" onClick={handleToggleLang}>
            {lang === 'en' ? '中文' : 'EN'}
          </button>

          <button type="button" className="btn-primary topbar-install-btn" onClick={handleInstallClick}>
            <Download size={13} />
            <span>{t.installCta}</span>
          </button>
        </div>
      </header>

      {/* Main Split Darkroom Workbench */}
      <main className="workspace" data-mobile-pane={mobilePane}>
        <section className="stage-pane">
          {tab === 'feed' && (
            <FeedSimulator
              lang={lang}
              platform={platform}
              onSelectPlatform={setPlatform}
              feedTheme={feedTheme}
              onToggleFeedTheme={() => setFeedTheme((p) => (p === 'dark' ? 'light' : 'dark'))}
              showSafeZones={showSafeZones}
              onToggleSafeZones={() => setShowSafeZones((v) => !v)}
              visionMode={visionMode}
              onChangeVisionMode={setVisionMode}
              coverUrl={coverUrl}
              title={title}
              onTitleChange={setTitle}
              peerCards={peerCards}
              candidateSlot={candidateSlot}
              onShuffle={handleShufflePeers}
              auditByPlatform={auditByPlatform}
            />
          )}

          {tab === 'audit' && (
            <AuditWorkbench
              lang={lang}
              platform={platform}
              onSelectPlatform={setPlatform}
              visionMode={visionMode}
              onChangeVisionMode={setVisionMode}
              coverRgba={coverRgba}
              coverUrl={coverUrl}
              auditByPlatform={auditByPlatform}
            />
          )}

          {tab === 'arena' && (
            <CoverArena
              lang={lang}
              appTheme={appTheme}
              feedTheme={feedTheme}
              title={title}
              platform={platform}
              scope={arenaScope}
              onChangeScope={setArenaScope}
              slots={arenaSlots}
              activeSlot={arenaActiveSlot}
              onSelectActiveSlot={setArenaActiveSlot}
              onUploadToSlot={(slotId, file) => {
                void handleUploadToArenaSlot(slotId, file, 'upload');
              }}
              onAddSlotC={handleAddArenaSlotC}
              onRemoveSlotC={handleRemoveArenaSlotC}
              onPromoteSlot={(slot) => {
                setCoverRgba(slot.rgba);
                setCoverUrl(slot.url);
                setActiveSample('custom');
                setTab('feed');
              }}
            />
          )}

          {tab === 'composer' && (
            <Composer
              lang={lang}
              platform={platform}
              state={composerState}
              onChangeState={(patch) => setComposerState((prev) => ({ ...prev, ...patch }))}
              sourceMedia={sourceMedia}
              onUploadFile={(f) => {
                void handleUploadFile(f, 'upload');
              }}
              onApplyComposed={(rgba, url) => {
                setCoverRgba(rgba);
                setCoverUrl(url);
                setActiveSample('custom');
                setTab('feed');
              }}
            />
          )}
        </section>

        <InspectorRail
          lang={lang}
          result={currentResult}
          overallScore={auditReport.overallScore}
          overallGrade={auditReport.overallGrade}
          onApplyFix={handleApplyFix}
          onExportAuditCard={() =>
            downloadAuditCardPng(coverUrl, auditReport, platform, lang, appTheme).then(() => {})
          }
        />
      </main>

      {/* Mobile (<900px) Touch-Safe Bottom Navigation Switcher */}
      <nav className="mobile-bottom-nav" aria-label="Mobile workspace navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === 'stage' && tab === 'feed' ? 'active' : ''}`}
          onClick={() => {
            setTab('feed');
            setMobilePane('stage');
          }}
        >
          <Grid2x2 size={15} />
          <span>{t.mobileNavFeed}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === 'stage' && tab === 'audit' ? 'active' : ''}`}
          onClick={() => {
            setTab('audit');
            setMobilePane('stage');
          }}
        >
          <ScanEye size={15} />
          <span>{t.mobileNavXray}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === 'stage' && tab === 'arena' ? 'active' : ''}`}
          onClick={() => {
            setTab('arena');
            setMobilePane('stage');
          }}
        >
          <Columns2 size={15} />
          <span>{t.mobileNavArena}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === 'stage' && tab === 'composer' ? 'active' : ''}`}
          onClick={() => {
            setTab('composer');
            setMobilePane('stage');
          }}
        >
          <SlidersHorizontal size={15} />
          <span>{t.mobileNavStudio}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === 'inspector' ? 'active' : ''}`}
          onClick={() => setMobilePane('inspector')}
        >
          <span
            className="mono"
            style={{
              fontSize: 12,
              fontWeight: 800,
              color:
                currentResult.grade === 'S' || currentResult.grade === 'A'
                  ? 'var(--signal-emerald)'
                  : currentResult.grade === 'B'
                  ? 'var(--signal-amber)'
                  : 'var(--signal-vermilion)',
            }}
          >
            {currentResult.grade} · {currentResult.score}
          </span>
          <span>{t.mobileNavReport}</span>
        </button>
      </nav>

      {toast && (
        <div
          className={`studio-toast tone-${toast.tone}`}
          role="status"
          aria-live="polite"
        >
          <span>{toast.text}</span>
          <button
            type="button"
            className="studio-toast-close"
            onClick={() => setToast(null)}
            aria-label={t.webviewDismiss}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Offline Install / CLI Modal */}
      {showInstallModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowInstallModal(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ThumbLabLogo size={24} />
              <div style={{ fontWeight: 700, fontSize: 15 }}>{t.installModalTitle}</div>
            </div>
            <p style={{ color: 'var(--ink-secondary)', fontSize: 12.5 }}>{t.installModalDesc}</p>
            <div style={{ fontSize: 12, fontWeight: 600 }}>{t.installModalCli}</div>
            <pre
              className="mono"
              style={{
                padding: 10,
                borderRadius: 5,
                background: 'var(--bg-canvas)',
                border: '1px solid var(--hairline)',
                fontSize: 11,
                overflowX: 'auto',
              }}
            >
{`${THUMBLAB_NPX_BASE} audit cover.png --platform youtube,bilibili,xiaohongshu,douyin
${THUMBLAB_NPX_BASE} compare cover-a.png cover-b.png --platform all
${THUMBLAB_NPX_BASE} mcp`}
            </pre>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setShowInstallModal(false)}
              >
                {t.installModalClose}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
