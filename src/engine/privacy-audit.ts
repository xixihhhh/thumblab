export type Lang = 'en' | 'zh';

export const THUMBLAB_NPX_BASE =
  'npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.3.0/thumblab-0.3.0.tgz thumblab';

/**
 * Automatic browser language detection order (P0-2):
 * 1. Explicit URL `?lang=zh|en`
 * 2. Persisted `localStorage` lang
 * 3. Browser `navigator.language` (`zh*` -> `'zh'`, otherwise `'en'`)
 */
export function detectInitialLang(
  search: string | null | undefined,
  storedLang: string | null | undefined,
  navigatorLanguage: string | null | undefined,
): Lang {
  if (search) {
    const qLang = new URLSearchParams(search).get('lang')?.toLowerCase();
    if (qLang === 'zh' || qLang === 'en') {
      return qLang;
    }
  }
  if (storedLang === 'zh' || storedLang === 'en') {
    return storedLang;
  }
  if (navigatorLanguage && navigatorLanguage.toLowerCase().startsWith('zh')) {
    return 'zh';
  }
  return 'en';
}

export interface PrivacyResourceEntryLike {
  name: string;
  initiatorType?: string;
}

export interface PrivacyAuditSummary {
  uploadedBytes: number;
  externalRequests: number;
  localRequests: number;
  externalHosts: string[];
  lastCheckedAt: number;
}

export function isExternalResourceUrl(entryUrl: string, pageOrigin: string): boolean {
  const trimmed = entryUrl.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('file:') ||
    trimmed.startsWith('about:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./')
  ) {
    return false;
  }
  try {
    const parsed = new URL(trimmed, pageOrigin || 'http://localhost');
    if (parsed.protocol === 'blob:' || parsed.protocol === 'data:' || parsed.protocol === 'file:') {
      return false;
    }
    if (!pageOrigin || pageOrigin === 'null') {
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }
    return parsed.origin !== pageOrigin;
  } catch {
    return false;
  }
}

export function summarizePrivacyAudit(
  entries: readonly PrivacyResourceEntryLike[],
  pageOrigin: string,
  extraUploadedBytes = 0,
): PrivacyAuditSummary {
  let externalRequests = 0;
  let localRequests = 0;
  const hosts = new Set<string>();

  for (const entry of entries) {
    if (!entry || !entry.name) continue;
    if (isExternalResourceUrl(entry.name, pageOrigin)) {
      externalRequests += 1;
      try {
        hosts.add(new URL(entry.name).host);
      } catch {
        // ignore
      }
    } else {
      localRequests += 1;
    }
  }

  return {
    uploadedBytes: Math.max(0, Math.round(extraUploadedBytes)),
    externalRequests,
    localRequests,
    externalHosts: Array.from(hosts),
    lastCheckedAt: Date.now(),
  };
}

export function formatAuditBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface BrowserLikeGlobal {
  location?: { origin?: string };
  performance?: {
    getEntriesByType?: (type: string) => unknown[];
  };
  PerformanceObserver?: new (
    callback: (list: { getEntries: () => unknown[] }) => void,
  ) => {
    observe: (options: { type?: string; buffered?: boolean; entryTypes?: string[] }) => void;
    disconnect: () => void;
  };
}

export function startLivePrivacyAudit(
  onUpdate: (summary: PrivacyAuditSummary) => void,
): () => void {
  const g = globalThis as unknown as BrowserLikeGlobal;
  if (!g.location || !g.performance) {
    onUpdate(summarizePrivacyAudit([], ''));
    return () => {};
  }

  const pageOrigin = g.location.origin ?? '';
  const seen = new Map<string, PrivacyResourceEntryLike>();

  const collect = (list: readonly PrivacyResourceEntryLike[]) => {
    for (const item of list) {
      if (!item?.name) continue;
      if (!seen.has(item.name)) {
        seen.set(item.name, item);
      } else if (isExternalResourceUrl(item.name, pageOrigin)) {
        seen.set(`${item.name}#${seen.size}`, item);
      }
    }
    onUpdate(summarizePrivacyAudit(Array.from(seen.values()), pageOrigin, 0));
  };

  try {
    const existing = (g.performance.getEntriesByType?.('resource') ??
      []) as PrivacyResourceEntryLike[];
    collect(existing); // The observer below must not replay these entries.
  } catch {
    onUpdate(summarizePrivacyAudit([], pageOrigin, 0));
  }

  let observer: { disconnect: () => void } | null = null;
  if (typeof g.PerformanceObserver === 'function') {
    const ObsCtor = g.PerformanceObserver;
    try {
      const obs = new ObsCtor((entryList) => {
        collect(entryList.getEntries() as PrivacyResourceEntryLike[]);
      });
      obs.observe({ type: 'resource', buffered: false });
      observer = obs;
    } catch {
      try {
        const obs = new ObsCtor((entryList) => {
          collect(entryList.getEntries() as PrivacyResourceEntryLike[]);
        });
        obs.observe({ entryTypes: ['resource'] });
        observer = obs;
      } catch {
        observer = null;
      }
    }
  }

  return () => {
    try {
      observer?.disconnect();
    } catch {
      // ignore
    }
  };
}

export const IN_APP_WEBVIEW_RE = /MicroMessenger|XiaoHongShu|xhs|QQ\/|Weibo|Lark/i;

/**
 * Detects restricted mobile in-app WebViews (WeChat, Xiaohongshu, QQ, Weibo, Lark)
 * or explicit `?webview=1` preview query flag.
 */
export function isInAppWebView(
  userAgent: string | null | undefined,
  search: string | null | undefined,
): boolean {
  if (search) {
    const sp = new URLSearchParams(search);
    if (sp.get('webview') === '1') return true;
  }
  return Boolean(userAgent && IN_APP_WEBVIEW_RE.test(userAgent));
}

export interface EditableTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
}

export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as EditableTargetLike;
  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export interface ClipboardDataLike {
  files?: ArrayLike<File> | null;
  items?: ArrayLike<{ kind?: string; type?: string; getAsFile?: () => File | null }> | null;
}

const IMAGE_OR_HEIC_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i;

export function isSupportedImageFile(file: { name?: string; type?: string }): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return Boolean(file.name && IMAGE_OR_HEIC_EXT_RE.test(file.name));
}

export function extractPastedImageFile(
  clipboardData: ClipboardDataLike | null | undefined,
): File | null {
  if (!clipboardData) return null;

  if (clipboardData.files && clipboardData.files.length > 0) {
    for (let i = 0; i < clipboardData.files.length; i += 1) {
      const f = clipboardData.files[i];
      if (f && isSupportedImageFile(f)) return f;
    }
  }

  if (clipboardData.items && clipboardData.items.length > 0) {
    for (let i = 0; i < clipboardData.items.length; i += 1) {
      const item = clipboardData.items[i];
      if (item && item.kind === 'file' && typeof item.getAsFile === 'function') {
        const f = item.getAsFile();
        if (f && isSupportedImageFile(f)) return f;
      }
    }
  }

  return null;
}
