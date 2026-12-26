import React, { useEffect, useRef, useState } from 'react';
import {
  formatAuditBytes,
  startLivePrivacyAudit,
  type Lang,
  type PrivacyAuditSummary,
} from '../engine/privacy-audit';
import { COPY } from '../i18n';

interface PrivacyAuditPillProps {
  lang: Lang;
}

export const PrivacyAuditPill: React.FC<PrivacyAuditPillProps> = ({ lang }) => {
  const t = COPY[lang];
  const [open, setOpen] = useState(false);
  const [audit, setAudit] = useState<PrivacyAuditSummary>({
    uploadedBytes: 0,
    externalRequests: 0,
    localRequests: 0,
    externalHosts: [],
    lastCheckedAt: Date.now(),
  });
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return startLivePrivacyAudit((summary) => {
      setAudit(summary);
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const clean = audit.uploadedBytes === 0 && audit.externalRequests === 0;

  return (
    <div className="privacy-audit-anchor" ref={anchorRef}>
      <button
        type="button"
        className={`brand-badge brand-badge-btn mono ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={t.privacyPopoverTitle}
      >
        <span className={`status-dot ${clean ? 'pass' : 'warn'}`} />
        <span className="badge-full">{t.offlineBadge}</span>
        <span className="badge-short">{t.privacyShortBadge}</span>
      </button>

      {open && (
        <div
          className="privacy-popover"
          role="dialog"
          aria-label={t.privacyPopoverTitle}
        >
          <div className="privacy-popover-head">
            <span className="privacy-popover-title">
              <span className="status-dot pass" />
              <strong>{t.privacyPopoverTitle}</strong>
            </span>
            <button
              type="button"
              className="privacy-close-btn"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              ×
            </button>
          </div>

          <div className="privacy-metric-line mono">
            <span>{t.privacyUploadedBytes}</span>
            <strong style={{ color: 'var(--signal-emerald)' }}>
              {formatAuditBytes(audit.uploadedBytes)}
            </strong>
            <span style={{ color: 'var(--ink-muted)' }}>·</span>
            <span>{t.privacyExternalReqs}</span>
            <strong
              style={{
                color:
                  audit.externalRequests === 0
                    ? 'var(--signal-emerald)'
                    : 'var(--signal-amber)',
              }}
            >
              {audit.externalRequests}
            </strong>
          </div>

          <div className="privacy-meta-grid mono">
            <div>
              <span className="privacy-k">{t.privacyObserverLabel}</span>
              <span className="privacy-v" style={{ color: 'var(--signal-emerald)' }}>
                {t.privacyObserverLive}
              </span>
            </div>
            <div>
              <span className="privacy-k">{t.privacyLocalLoads}</span>
              <span className="privacy-v">{audit.localRequests}</span>
            </div>
          </div>

          <p className="privacy-tip">{t.privacyAirplaneTip}</p>
        </div>
      )}
    </div>
  );
};
