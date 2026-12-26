# Changelog

All notable changes to **ThumbLab (封测实验室)** are documented in this file.

## [Unreleased]

### Added
- **Global `Ctrl+V / Cmd+V` Clipboard Image Paste**: Paste cover screenshots copied from Figma, Photoshop, or browsers anywhere outside text inputs for an instant 6-platform CTR safe-zone & squint-test audit.
- **Pure-Local Lazy-Loaded `.HEIC`/`.HEIF` Decoding (`src/engine/heic.ts`)**: Decode iPhone `.HEIC`/`.HEIF` covers 100% locally in browser RAM via a lazy-loaded bundled `libheif-js` WASM chunk (zero initial bundle bloat, zero external CDN) with structured error handling and actionable bilingual fallback tips.
- **In-App WebView Guard Banner**: Detects WeChat, Xiaohongshu (`xhs`), QQ, Weibo, and Lark in-app browsers (or `?webview=1`) and renders a dismissible bilingual top bar with a 1-click Copy Link button.
- **iPhone Safe-Area & PWA File Handlers**: Added `viewport-fit=cover`, declared `file_handlers` (`image/*`, `.heic`, `.heif`) in `manifest.webmanifest`, and wired `window.launchQueue.setConsumer(...)`.
- **Security & Repo Hygiene**: Upgraded `vitest` to `^5.1.2` (`0` high/critical vulnerabilities in `npm audit`), added `.github/workflows/security.yml`, enabled GitHub Vulnerability Alerts & Automated Security Fixes, and added branded `docs/404.html`.

### Fixed
- **Hardened Offline Service Worker (`docs/sw.js`)**: Restricted `./index.html` fallback strictly to `request.mode === 'navigate'` and same-origin requests; missing non-navigation assets offline now return a clean `503 Service Unavailable` response instead of HTML.

## [0.2.0] - 2026-12-26

### Added
- **1-Click Shareable Audit Card PNG Export** (`1200×675` editorial darkroom safe-zone & 6-platform grade report card rendered locally in Canvas).
- Interactive **Live Zero-Upload Privacy Audit** popover powered by `PerformanceObserver` (`Uploaded Bytes: 0 B · External Requests: 0`) with Airplane Mode verification tip.
- Automatic browser language detection (`URL ?lang > localStorage > navigator.language`).
- Touch-friendly swipeable 6-platform mobile rail and `390×844` mobile bottom navigation switcher with zero horizontal overflow.

## [0.1.0] - 2026-12-26

### Added
- Initial **ThumbLab** release: 6-Platform Real Feed & Safe-Zone Simulator (YouTube, Bilibili, Xiaohongshu, Douyin, TikTok/Reels/Shorts, WeChat Official Account).
- Deterministic CTR Visual Auditor: Safe-zone occlusion %, 120px mobile squint-test, WCAG 2.1 contrast, Dark/Light border-melt detection, composite `S/A/B/C/D` grade, and 1-click Auto-Fix suggestions.
- Multi-Ratio Cover Composer with local video Laplacian sharpness-peak frame extraction and `16:9` + `3:4` + `9:16` PNG pack export.
- Offline PWA (`sw.js`, `manifest.webmanifest`), Node CLI, and stdio MCP server (`audit_thumbnail`, `render_safezone_report`).
