import React from 'react';
import {
  Eye,
  Heart,
  MessageCircle,
  Moon,
  Play,
  Share2,
  Shuffle,
  Sun,
} from 'lucide-react';
import {
  ALL_PLATFORM_IDS,
  getPlatformSpec,
  truncateTitleForPlatform,
} from '../engine/platforms';
import type {
  FeedTheme,
  PeerCard,
  PlatformAuditResult,
  PlatformId,
} from '../engine/types';
import { COPY, type Lang } from '../i18n';
import type { VisionMode } from '../engine/vision-sim';
import { PeerThumb } from './PeerThumb';
import { VisionFilterBar, VisionSvgFilters } from './VisionFilterBar';

interface FeedSimulatorProps {
  lang: Lang;
  platform: PlatformId;
  onSelectPlatform: (p: PlatformId) => void;
  feedTheme: FeedTheme;
  onToggleFeedTheme: () => void;
  showSafeZones: boolean;
  onToggleSafeZones: () => void;
  visionMode: VisionMode;
  onChangeVisionMode: (m: VisionMode) => void;
  coverUrl: string;
  title: string;
  onTitleChange: (val: string) => void;
  peerCards: PeerCard[];
  candidateSlot: number;
  onShuffle: () => void;
  auditByPlatform: Record<PlatformId, PlatformAuditResult>;
}

const SafeZoneOverlayLayer: React.FC<{ result: PlatformAuditResult }> = ({ result }) => (
  <div className="safezone-overlay">
    {result.findings.map((f) => (
      <div
        key={f.zoneId}
        className={`sz-box ${f.status}`}
        style={{
          left: `${f.rect.x * 100}%`,
          top: `${f.rect.y * 100}%`,
          width: `${f.rect.w * 100}%`,
          height: `${f.rect.h * 100}%`,
        }}
      >
        <span className="sz-tag mono">{f.occlusionPercent}%</span>
      </div>
    ))}
  </div>
);

export const FeedSimulator: React.FC<FeedSimulatorProps> = ({
  lang,
  platform,
  onSelectPlatform,
  feedTheme,
  onToggleFeedTheme,
  showSafeZones,
  onToggleSafeZones,
  visionMode,
  onChangeVisionMode,
  coverUrl,
  title,
  onTitleChange,
  peerCards,
  candidateSlot,
  onShuffle,
  auditByPlatform,
}) => {
  const t = COPY[lang];
  const spec = getPlatformSpec(platform);
  const currentAudit = auditByPlatform[platform];
  const titleCheck = truncateTitleForPlatform(title, platform, lang);

  const outlineClass =
    currentAudit.grade === 'S' || currentAudit.grade === 'A'
      ? 'candidate-outline grade-ok'
      : currentAudit.grade === 'B'
      ? 'candidate-outline grade-warn'
      : 'candidate-outline';

  // Insert candidate card into peer cards at candidateSlot
  const feedItems: Array<{ kind: 'candidate' } | { kind: 'peer'; card: PeerCard }> = [];
  const visiblePeers = platform === 'xiaohongshu' ? peerCards.slice(0, 7) : peerCards.slice(0, 5);
  const safeSlot = Math.min(candidateSlot, visiblePeers.length);
  for (let i = 0; i <= visiblePeers.length; i++) {
    if (i === safeSlot) {
      feedItems.push({ kind: 'candidate' });
    }
    if (i < visiblePeers.length) {
      feedItems.push({ kind: 'peer', card: visiblePeers[i] });
    }
  }

  return (
    <>
      <div className="toolbar-row">
        <div className="platform-strip" role="tablist" aria-label="Platforms">
          {ALL_PLATFORM_IDS.map((pid) => {
            const pSpec = getPlatformSpec(pid);
            const pAudit = auditByPlatform[pid];
            const dotState =
              pAudit.failedZones > 0 ? 'fail' : pAudit.warnedZones > 0 ? 'warn' : 'pass';
            return (
              <button
                key={pid}
                type="button"
                role="tab"
                aria-selected={platform === pid}
                className={`platform-chip ${platform === pid ? 'active' : ''}`}
                onClick={() => onSelectPlatform(pid)}
              >
                <span className={`status-dot ${dotState}`} />
                <span>{lang === 'zh' ? pSpec.shortNameZh : pSpec.shortName}</span>
                <span className="chip-ratio mono">{pSpec.ratioLabel}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" className="btn-outline" onClick={onToggleFeedTheme}>
            {feedTheme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
            <span>{feedTheme === 'dark' ? t.feedSurfaceDark : t.feedSurfaceLight}</span>
          </button>
          <button
            type="button"
            className="btn-outline"
            style={
              showSafeZones
                ? { borderColor: 'var(--signal-vermilion)', color: 'var(--signal-vermilion)' }
                : undefined
            }
            onClick={onToggleSafeZones}
          >
            <Eye size={13} />
            <span>{t.overlaySafeZones}</span>
          </button>
          {platform !== 'tiktok' && platform !== 'wechat' && (
            <button type="button" className="btn-outline" onClick={onShuffle}>
              <Shuffle size={13} />
              <span>{t.shufflePeers}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Title Truncation Input */}
      <div className="title-bar">
        <label htmlFor="live-title-input">{t.titleInputLabel}</label>
        <input
          id="live-title-input"
          className="title-input"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={t.titlePlaceholder}
        />
        <span className={`title-counter mono ${titleCheck.truncated ? 'warn' : 'ok'}`}>
          {title.trim().length}/{titleCheck.maxChars} ·{' '}
          {titleCheck.truncated ? t.titleTruncatedWarn : t.titleFitsOk}
        </span>
      </div>

      {/* Pro Vision Inspector: Grayscale Value & Color-Blindness Live Toggle */}
      <VisionSvgFilters />
      <VisionFilterBar lang={lang} mode={visionMode} onChangeMode={onChangeVisionMode} />

      {/* Authentic Multi-Platform Feed Stage */}
      <div
        className={`feed-frame ${feedTheme === 'dark' ? 'feed-dark' : 'feed-light'}`}
        data-vision-active={visionMode}
        style={
          visionMode !== 'normal'
            ? { filter: `url(#thumblab-vision-${visionMode})` }
            : undefined
        }
      >
        {(platform === 'twitch-vod' || platform === 'youtube-shorts') && (
          <div className={platform === 'twitch-vod' ? 'feed-grid-vod' : 'feed-grid-shorts'}>
            {feedItems.map((item) => {
              const peer = item.kind === 'peer' ? item.card : null;
              const caption = peer
                ? (lang === 'zh' ? peer.titleZh : peer.titleEn)
                : titleCheck.preview || t.titlePlaceholder;
              const views = peer
                ? (lang === 'zh' ? peer.viewsZh : peer.viewsEn)
                : (lang === 'zh' ? '1.2万次观看' : '12K views');
              return (
                <article key={peer?.id ?? 'candidate'} className={peer ? 'feed-card' : 'feed-card candidate-card'}>
                  <div className={`thumb-box feed-tile ${peer ? '' : outlineClass}`} style={{ aspectRatio: spec.aspectRatio }}>
                    {peer ? <PeerThumb card={peer} aspect={spec.aspectRatio} /> :
                      <img src={coverUrl} alt={t.yourCoverTag} className="thumb-media" />}
                    {/* Use the same normalized rectangles for the simulation and the auditor. */}
                    {spec.safeZones.map(({ id, rect }) => (
                      <div key={id} className={`tile-ui ${id}`} style={{
                        left: `${rect.x * 100}%`, top: `${rect.y * 100}%`,
                        width: `${rect.w * 100}%`, height: `${rect.h * 100}%`,
                      }}>
                        {id === 'vod-duration' && (peer?.duration ?? '2:14:28')}
                        {id === 'vod-views' && views}
                        {id === 'shorts-title' && <><strong>{caption}</strong><span>{views}</span></>}
                        {id === 'shorts-menu' && '⋮'}
                      </div>
                    ))}
                    {!peer && showSafeZones && <SafeZoneOverlayLayer result={currentAudit} />}
                  </div>
                  {platform === 'twitch-vod' && <div className="card-title">{caption}</div>}
                  {!peer && <div className="card-sub">{t.yourCoverTag} · {currentAudit.grade} ({currentAudit.score})</div>}
                </article>
              );
            })}
          </div>
        )}

        {/* YouTube Home Feed (16:9) */}
        {platform === 'youtube' && (
          <div className="feed-grid-yt">
            {feedItems.map((item, idx) =>
              item.kind === 'candidate' ? (
                <article key="candidate" className="feed-card candidate-card">
                  <div className={`thumb-box ${outlineClass}`} style={{ aspectRatio: '16 / 9' }}>
                    <img src={coverUrl} alt="Candidate cover" className="thumb-media" />
                    <span className="your-tag mono">
                      {t.yourCoverTag} · {currentAudit.grade} ({currentAudit.score})
                    </span>
                    <span className="yt-duration-pill mono">14:28</span>
                    {showSafeZones && <SafeZoneOverlayLayer result={currentAudit} />}
                  </div>
                  <div className="card-meta-row">
                    <div className="card-avatar" style={{ background: '#EF4444' }}>
                      TL
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="card-title">{titleCheck.preview || t.titlePlaceholder}</div>
                      <div className="card-sub">
                        {lang === 'zh' ? '你的频道 · 刚刚' : 'Your Channel · Just now'}
                      </div>
                    </div>
                  </div>
                </article>
              ) : (
                <article key={`${item.card.id}-${idx}`} className="feed-card">
                  <div className="thumb-box" style={{ aspectRatio: '16 / 9' }}>
                    <PeerThumb card={item.card} aspect={16 / 9} />
                    <span className="yt-duration-pill mono">{item.card.duration}</span>
                  </div>
                  <div className="card-meta-row">
                    <div className="card-avatar" style={{ background: item.card.palette[1] }}>
                      {item.card.channelEn.slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="card-title">
                        {lang === 'zh' ? item.card.titleZh : item.card.titleEn}
                      </div>
                      <div className="card-sub">
                        {lang === 'zh'
                          ? `${item.card.channelZh} · ${item.card.viewsZh} · ${item.card.ageZh}`
                          : `${item.card.channelEn} · ${item.card.viewsEn} · ${item.card.ageEn}`}
                      </div>
                    </div>
                  </div>
                </article>
              )
            )}
          </div>
        )}

        {/* Bilibili Feed (16:10) */}
        {platform === 'bilibili' && (
          <div className="feed-grid-bili">
            {feedItems.map((item, idx) =>
              item.kind === 'candidate' ? (
                <article key="candidate" className="feed-card candidate-card">
                  <div className={`thumb-box ${outlineClass}`} style={{ aspectRatio: '16 / 10' }}>
                    <img src={coverUrl} alt="Candidate cover" className="thumb-media" />
                    <span className="your-tag mono">
                      {t.yourCoverTag} · {currentAudit.grade} ({currentAudit.score})
                    </span>
                    <div className="bili-bottom-bar mono">
                      <span>▶ 12.8万 · 弹 642</span>
                      <span>14:28</span>
                    </div>
                    {showSafeZones && <SafeZoneOverlayLayer result={currentAudit} />}
                  </div>
                  <div>
                    <div className="card-title">{titleCheck.preview || t.titlePlaceholder}</div>
                    <div className="card-sub">
                      UP {lang === 'zh' ? '你的账号 · 2小时前' : 'Your Channel · 2h ago'}
                    </div>
                  </div>
                </article>
              ) : (
                <article key={`${item.card.id}-${idx}`} className="feed-card">
                  <div className="thumb-box" style={{ aspectRatio: '16 / 10' }}>
                    <PeerThumb card={item.card} aspect={16 / 10} />
                    <div className="bili-bottom-bar mono">
                      <span>▶ {item.card.likes} · 弹 418</span>
                      <span>{item.card.duration}</span>
                    </div>
                  </div>
                  <div>
                    <div className="card-title">
                      {lang === 'zh' ? item.card.titleZh : item.card.titleEn}
                    </div>
                    <div className="card-sub">
                      UP {lang === 'zh' ? item.card.channelZh : item.card.channelEn} ·{' '}
                      {lang === 'zh' ? item.card.ageZh : item.card.ageEn}
                    </div>
                  </div>
                </article>
              )
            )}
          </div>
        )}

        {/* Xiaohongshu 3:4 Waterfall */}
        {platform === 'xiaohongshu' && (
          <div className="feed-grid-xhs">
            {feedItems.map((item, idx) =>
              item.kind === 'candidate' ? (
                <article key="candidate" className="feed-card candidate-card">
                  <div className={`thumb-box ${outlineClass}`} style={{ aspectRatio: '3 / 4' }}>
                    <img src={coverUrl} alt="Candidate cover" className="thumb-media" />
                    <span className="your-tag mono">
                      {t.yourCoverTag} · {currentAudit.grade}
                    </span>
                    <span className="xhs-top-pill">
                      <Play size={10} fill="currentColor" />
                    </span>
                    {showSafeZones && <SafeZoneOverlayLayer result={currentAudit} />}
                  </div>
                  <div>
                    <div className="card-title">{titleCheck.preview || t.titlePlaceholder}</div>
                    <div
                      className="card-sub"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <span>{lang === 'zh' ? '你的小红书' : 'Your Note'}</span>
                      <span className="mono">♡ 1.8k</span>
                    </div>
                  </div>
                </article>
              ) : (
                <article key={`${item.card.id}-${idx}`} className="feed-card">
                  <div className="thumb-box" style={{ aspectRatio: '3 / 4' }}>
                    <PeerThumb card={item.card} aspect={3 / 4} />
                    <span className="xhs-top-pill">1/6</span>
                  </div>
                  <div>
                    <div className="card-title">
                      {lang === 'zh' ? item.card.titleZh : item.card.titleEn}
                    </div>
                    <div
                      className="card-sub"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <span>{lang === 'zh' ? item.card.channelZh : item.card.channelEn}</span>
                      <span className="mono">♡ {item.card.likes}</span>
                    </div>
                  </div>
                </article>
              )
            )}
          </div>
        )}

        {/* Douyin 3-Column Profile Grid (3:4) */}
        {platform === 'douyin' && (
          <div className="feed-grid-douyin">
            {feedItems.map((item, idx) =>
              item.kind === 'candidate' ? (
                <div
                  key="candidate"
                  className={`thumb-box ${outlineClass}`}
                  style={{ aspectRatio: '3 / 4', borderRadius: 2 }}
                >
                  <img src={coverUrl} alt="Candidate cover" className="thumb-media" />
                  <span className="your-tag mono">
                    {currentAudit.grade} · {currentAudit.score}
                  </span>
                  <span className="douyin-like-pill mono">
                    <Heart size={11} /> 12.4万
                  </span>
                  {showSafeZones && <SafeZoneOverlayLayer result={currentAudit} />}
                </div>
              ) : (
                <div
                  key={`${item.card.id}-${idx}`}
                  className="thumb-box"
                  style={{ aspectRatio: '3 / 4', borderRadius: 2 }}
                >
                  <PeerThumb card={item.card} aspect={3 / 4} />
                  <span className="douyin-like-pill mono">
                    <Heart size={11} /> {item.card.likes}
                  </span>
                </div>
              )
            )}
          </div>
        )}

        {/* TikTok / Reels / Shorts 9:16 Safe-Zone Simulator */}
        {platform === 'tiktok' && (
          <div className="tiktok-stage">
            <div className={`phone-shell ${outlineClass}`}>
              <img src={coverUrl} alt="TikTok 9:16 preview" className="thumb-media" />
              <div className="tt-top-chrome">
                <span style={{ opacity: 0.65 }}>{lang === 'zh' ? '关注' : 'Following'}</span>
                <span style={{ borderBottom: '2px solid #fff', paddingBottom: 2 }}>
                  {lang === 'zh' ? '推荐' : 'For You'}
                </span>
              </div>
              <div className="tt-right-chrome mono">
                <div className="tt-icon-circle" style={{ border: '1.5px solid #fff', background: '#EF4444' }}>
                  TL
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div className="tt-icon-circle">
                    <Heart size={15} />
                  </div>
                  <span>48.2K</span>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div className="tt-icon-circle">
                    <MessageCircle size={15} />
                  </div>
                  <span>1,204</span>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div className="tt-icon-circle">
                    <Share2 size={15} />
                  </div>
                  <span>3.9K</span>
                </div>
              </div>
              <div className="tt-bottom-chrome">
                <div style={{ fontWeight: 700, fontSize: 12 }}>@yourstudio</div>
                <div style={{ fontSize: 11, opacity: 0.9, marginTop: 3 }}>
                  {titleCheck.preview || t.titlePlaceholder}
                </div>
                <div className="mono" style={{ fontSize: 10, opacity: 0.72, marginTop: 5 }}>
                  ♪ Original Audio — Studio Darkroom
                </div>
              </div>
              {showSafeZones && <SafeZoneOverlayLayer result={currentAudit} />}
            </div>

            <div style={{ maxWidth: 260, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                {lang === 'zh' ? spec.nameZh : spec.name}
              </div>
              <p style={{ fontSize: 12, opacity: 0.78 }}>
                {lang === 'zh'
                  ? '右侧互动按钮栏与底部 23% 账号文案区属于重度遮挡盲区，请确保核心文字、人物眼睛和重点箭头落在中上部安全视窗。'
                  : 'The right action rail and lower 23% caption/audio band permanently occlude overlays. Keep faces, bold copy, and visual hooks inside the upper-center optical frame.'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                {currentAudit.findings.map((f) => (
                  <div
                    key={f.zoneId}
                    className="mono"
                    style={{
                      fontSize: 11,
                      padding: '6px 8px',
                      borderRadius: 4,
                      background: 'rgba(128,128,128,0.12)',
                      borderLeft: `3px solid ${
                        f.status === 'fail'
                          ? '#EF4444'
                          : f.status === 'warn'
                          ? '#F59E0B'
                          : '#22C55E'
                      }`,
                    }}
                  >
                    {f.occlusionPercent}% · {lang === 'zh' ? f.labelZh : f.label}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* WeChat Official Account Dual Cover (2.35:1 + 1:1 Share Crop) */}
        {platform === 'wechat' && (
          <div className="wechat-dual">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="mono" style={{ fontSize: 11, opacity: 0.75 }}>
                {t.wechatHeadline} (900×383)
              </div>
              <div className={`wechat-card ${outlineClass}`}>
                <div className="thumb-box" style={{ aspectRatio: '2.35 / 1', borderRadius: 0 }}>
                  <img src={coverUrl} alt="WeChat 2.35:1 headline" className="thumb-media" />
                  <div className="wechat-headline-scrim">
                    {titleCheck.preview || t.titlePlaceholder}
                  </div>
                  {/* Center 1:1 crop guide dashed box */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: '28.7%',
                      width: '42.6%',
                      borderLeft: '1.5px dashed rgba(255,255,255,0.85)',
                      borderRight: '1.5px dashed rgba(255,255,255,0.85)',
                      zIndex: 6,
                      pointerEvents: 'none',
                    }}
                  />
                  {showSafeZones && <SafeZoneOverlayLayer result={currentAudit} />}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="mono" style={{ fontSize: 11, opacity: 0.75 }}>
                {t.wechatShareCard} (1:1)
              </div>
              <div
                className="wechat-card"
                style={{
                  padding: 12,
                  background: feedTheme === 'dark' ? '#232326' : '#f7f7f7',
                  display: 'flex',
                  gap: 10,
                  alignItems: 'center',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="card-title">{titleCheck.preview || t.titlePlaceholder}</div>
                  <div className="card-sub" style={{ marginTop: 4 }}>
                    {lang === 'zh' ? '公众号转发卡片预览' : 'Moments / Chat Share Card'}
                  </div>
                </div>
                <div
                  className="thumb-box"
                  style={{ width: 72, height: 72, flexShrink: 0, borderRadius: 4 }}
                >
                  <img src={coverUrl} alt="WeChat 1:1 crop" className="thumb-media" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
