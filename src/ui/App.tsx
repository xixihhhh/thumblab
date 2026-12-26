import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Grid2x2,
  Moon,
  ScanEye,
  SlidersHorizontal,
  Sun,
  Upload,
} from 'lucide-react';
import { auditThumbnail } from '../engine/auditor';
import {
  canvasToRgba,
  DEFAULT_COMPOSER_STATE,
  renderComposedCover,
  renderStudioDemoToCanvas,
} from '../engine/composer';
import { isPlatformId } from '../engine/platforms';
import { detectInitialLang, THUMBLAB_NPX_BASE } from '../engine/privacy-audit';
import { PEER_FEED_CARDS, type SamplePresetId } from '../engine/samples';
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
import { FeedSimulator } from './FeedSimulator';
import { InspectorRail } from './InspectorRail';
import { ThumbLabLogo } from './Logo';
import { PrivacyAuditPill } from './PrivacyAuditPill';

type ModeTab = 'feed' | 'audit' | 'composer';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function getInitialQueryParams() {
  const sp = new URLSearchParams(window.location.search);
  const tabRaw = sp.get('tab');
  const tab: ModeTab =
    tabRaw === 'audit' || tabRaw === 'composer' || tabRaw === 'feed' ? tabRaw : 'feed';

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

  return { tab, sample, platform, appTheme, lang, overlay };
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
  const [showSafeZones, setShowSafeZones] = useState<boolean>(init.overlay);
  const [activeSample, setActiveSample] = useState<SamplePresetId | 'custom'>(init.sample);

  const initialSnap = useMemo(
    () => createSampleSnapshot(init.sample, init.lang),
    [init.sample, init.lang]
  );

  const [coverRgba, setCoverRgba] = useState<RgbaImage>(initialSnap.rgba);
  const [coverUrl, setCoverUrl] = useState<string>(initialSnap.url);
  const [sourceMedia, setSourceMedia] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [title, setTitle] = useState<string>(
    init.lang === 'zh'
      ? '实测 6 大平台封面安全区：为什么你的高赞视频总被角标挡住关键信息？'
      : 'I Audited 6 Platform Cover Safe-Zones: Why Your Best Thumbnail Loses Clicks'
  );
  const [peerCards, setPeerCards] = useState<PeerCard[]>(PEER_FEED_CARDS);
  const [candidateSlot, setCandidateSlot] = useState<number>(1);
  const [composerState, setComposerState] = useState<ComposerState>(DEFAULT_COMPOSER_STATE);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [mobilePane, setMobilePane] = useState<'stage' | 'inspector'>('stage');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const t = COPY[lang];

  // Sync theme attribute on documentElement
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', appTheme);
  }, [appTheme]);

  // Listen for PWA beforeinstallprompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Re-run deterministic 6-platform CTR audit whenever cover or title changes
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
        ? '实测 6 大平台封面安全区：为什么你的高赞视频总被角标挡住关键信息？'
        : 'I Audited 6 Platform Cover Safe-Zones: Why Your Best Thumbnail Loses Clicks'
    );
    if (activeSample !== 'custom') {
      loadSample(activeSample, next);
    }
  };

  const handleUploadFile = (file: File) => {
    if (file.type.startsWith('video/')) {
      setTab('composer');
      return;
    }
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
        setCoverRgba(canvasToRgba(c));
        setCoverUrl(c.toDataURL('image/png'));
        setSourceMedia(img);
        setActiveSample('custom');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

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

  return (
    <div className="app-shell">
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
            accept="image/*,video/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadFile(f);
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
              coverRgba={coverRgba}
              coverUrl={coverUrl}
              auditByPlatform={auditByPlatform}
            />
          )}

          {tab === 'composer' && (
            <Composer
              lang={lang}
              platform={platform}
              state={composerState}
              onChangeState={(patch) => setComposerState((prev) => ({ ...prev, ...patch }))}
              sourceMedia={sourceMedia}
              onUploadFile={handleUploadFile}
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
