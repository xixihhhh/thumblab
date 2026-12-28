# ThumbLab (封测实验室)

<p align="center">
  <strong>Layout &amp; Safe-Zone Check · Preview your thumbnail in eight simulated feeds.</strong><br/>
  Scores are layout heuristics for occlusion, readability and contrast. They do not predict impressions, click-through rate (CTR) or gains in clicks.
</p>

<p align="center">
  <a href="https://xixihhhh.github.io/thumblab/"><strong>Launch Offline Web App (PWA)</strong></a> ·
  <a href="./README.zh-CN.md"><strong>简体中文文档</strong></a> ·
  <a href="#cli--mcp-usage"><strong>CLI &amp; MCP Server</strong></a> ·
  <a href="https://github.com/xixihhhh/thumblab/releases"><strong>Releases</strong></a>
</p>

<p align="center">
  <a href="https://github.com/xixihhhh/thumblab/actions/workflows/ci.yml"><img src="https://github.com/xixihhhh/thumblab/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/license-MIT-111113.svg" alt="MIT License" />
  <img src="https://img.shields.io/badge/offline-100%25%20local%20RAM-22C55E.svg" alt="100% Local" />
  <img src="https://img.shields.io/badge/platforms-8%20feeds-EF4444.svg" alt="8 Platforms" />
</p>

<p align="center">
  <img src="./docs/assets/demo.gif" alt="ThumbLab real-feed simulator, safe-zone X-ray, 120px squint test, and cover composer demo" width="100%" />
</p>

---

## Why ThumbLab?

Check whether a duration badge covers your headline, a platform crops your subject, or a dark border disappears into the feed.

**ThumbLab** runs a pure deterministic computer-vision engine directly in your browser RAM (or Node.js CLI / stdio MCP) — **no images or videos ever leave your machine**.

### Core Capabilities

1. **8 Feed & Safe-Zone Simulations**
   - **Twitch VOD** (`twitch-vod`, 16:9, top-left duration, lower-left views and watch progress)
   - **YouTube Shorts Grid** (`youtube-shorts`, 9:16, overflow menu and a bottom title/views scrim)
   - **YouTube Home Feed** (`16:9` Desktop + Mobile, Dark & Light, duration badge + hover actions + progress bar)
   - **Bilibili 2-Column Feed** (`16:10`, bottom play/danmaku/duration strip + top-right tag + 2-line title clamp)
   - **Xiaohongshu Waterfall** (`3:4`, top-right video/carousel badge + bottom seam + author/like bar)
   - **Douyin Profile 3-Column Grid** (`3:4` crop + bottom-left heart/like badge + top-left pinned tag)
   - **TikTok / Reels / Shorts** (`9:16` full-screen phone frame with right action rail + lower 23% caption/audio dead zone)
   - **WeChat Official Account Dual Cover** (`2.35:1` headline scrim + center `1:1` share card crop preview)
   - **Simulated feed** — Compare your cover with eight sample cards. Their headlines and view counts are fictional.

2. **Layout & Safe-Zone Check**
   - **Safe-Zone Occlusion Audit**: Sobel edge & high-frequency stroke density inside every platform dead zone (e.g. `"34% high-contrast detail falls behind YouTube duration badge"`).
   - **120px Mobile Squint-Test**: downsamples to 120px + separable Gaussian blur to score focal contrast (`P95–P05`), subject separation, and Shannon clutter entropy (`0–100`).
   - **WCAG 2.1 Contrast & Border-Melt Detection**: measures foreground/backdrop contrast (`AAA`/`AA`/`FAIL`) plus outer-edge contrast against Dark Mode (`#0F0F0F`) and Light Mode (`#FFFFFF`) feeds.
   - **Layout score (0–100) and grade (`S/A/B/C/D`)** — Use the findings to adjust your cover. A/B/C rankings compare static images without viewer traffic. A point difference is a layout score difference.

3. **Multi-Ratio Cover Composer + Video Sharpness Frame Grabber**
   - Drop a local photo OR drop a local video (`MP4`/`WebM`/`MOV`) — scans candidate frames in RAM and auto-picks the **Laplacian sharpness peak** frame.
   - Drag/zoom framing, studio rim glow, anti-dark-mode-melt border, vignette, background depth blur, 5 editorial 2026 title presets, callout badge/arrow, and **1-click export `16:9` + `3:4` + `9:16` PNG pack**.

4. **A/B/C Head-to-Head Cover Arena Mode & 1-Click `1200×675` Battle Verdict Card PNG**
   - Drop or `Cmd+V` paste 2–3 candidate covers side-by-side (`A`, `B`, optional `C`), score every candidate on a selected platform or all 8 platforms simultaneously, rank them with exact delta badges (`+14 pts vs B`), highlight per-dimension wins (Safe-Zone / Squint / WCAG / Dark-Melt), award a crisp **WINNER** badge, and export a shareable **`1200×675` A/B Battle Verdict Card PNG**.

5. **Pro Vision Inspector: Grayscale Luminance Value + Color-Blindness Simulator**
   - Toggle live preview between **`Normal / Grayscale (Rec.709) / Deuteranopia / Protanopia / Tritanopia`** directly inside the Feed Simulator & Squint Lab using colorimetrically faithful linear-RGB Viénot/Brettel matrices.

6. **1-Click Shareable Audit Card PNG, Browser network activity & Mobile 390px UX**
   - Click **Export Audit Card PNG** in the layout inspector to render a crisp `1200×675` shareable editorial darkroom Safe-Zone & 8-Platform Grade report card PNG locally in browser RAM.
   - The network panel counts cross-origin resources observed by the browser. It cannot measure upload bytes. Files are processed locally.
   - Open [xixihhhh.github.io/thumblab](https://xixihhhh.github.io/thumblab/) on desktop or phone — automatic browser language detection (`EN / 中文`), touch-friendly swipeable 8-platform bar on mobile, and offline PWA Service Worker install.

---

## Screenshots

| YouTube Dark Feed + Safe-Zone Red Warnings | Safe-Zone X-Ray + 120px Mobile Squint-Test |
| :---: | :---: |
| ![Feed Simulator Before](./docs/assets/shot-1-feed-before.png) | ![Safe-Zone & Squint Auditor](./docs/assets/shot-2-audit-squint.png) |

| After layout changes | Multi-Ratio Cover Composer |
| :---: | :---: |
| ![Feed Simulator After](./docs/assets/shot-3-feed-after.png) | ![Cover Composer](./docs/assets/shot-6-composer.png) |

---

## CLI & MCP Usage

The v0.4.0 CLI and older screenshots use labels such as `CTR Readiness`. These refer to the layout score. Sample headlines are illustrative. Measure actual impressions and clicks in your platform’s analytics.

### CLI (CI / Batch / Local Terminal)

```bash
# Audit a local cover across YouTube, Twitch VOD, Shorts Grid, Bilibili, Xiaohongshu, and Douyin
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit cover.png --platform youtube,bilibili,xiaohongshu,douyin

# CLI and MCP read WebP, AVIF, PNG and JPEG locally. Bundled WASM codecs need no native build.
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit cover.webp --platform twitch-vod,youtube-shorts --json

# Head-to-head A/B or A/B/C cover comparison across all 8 platforms (or one platform)
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab compare cover-a.png cover-b.png [cover-c.png] --platform all
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab compare --samples before,after --platform youtube --json

# Machine-readable JSON + CI quality gate (exits 1 on failure)
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit cover.png --platform youtube,tiktok --min-score 80 --fail-on-occlusion --json

# Try immediately with built-in demo covers (zero assets required)
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit --sample before --platform youtube,bilibili
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit --sample after --platform all

# Export visual safe-zone overlay diagnostics (PNG or SVG)
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab render cover.png --platform youtube --out yt-safezone.png
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab render cover.png --platform wechat --out wechat-safezone.svg
```

### Stdio MCP Server (Claude Code / Cursor / Codex / Antigravity)

ThumbLab ships a built-in zero-dependency stdio JSON-RPC 2.0 MCP server (`thumblab mcp`) exposing:
- `audit_thumbnail` — eight-platform layout and safe-zone JSON report from local file path, base64, or built-in sample
- `compare_thumbnails` — deterministic A/B or A/B/C head-to-head ranking, exact point deltas, per-dimension wins, and per-platform winners
- `render_safezone_report` — renders SVG, PNG, or Markdown safe-zone diagnostic report

```json
{
  "mcpServers": {
    "thumblab": {
      "command": "npx",
      "args": [
        "-y",
        "--package",
        "https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz",
        "thumblab",
        "mcp"
      ]
    }
  }
}
```

---

## Comparison

| Capability | ThumbLab (MIT) | Pikzels ($14–$40/mo) | 1of10 ($19–$89/mo) | ThumbsUp |
| :--- | :---: | :---: | :---: | :---: |
| 100% Local / Zero Cloud Upload | ✅ | ❌ | ❌ | ❌ |
| Offline Installable PWA | ✅ | ❌ | ❌ | ❌ |
| 8 Platforms (YT/Bili/XHS/Douyin/TT/WeChat/Twitch/Shorts) | ✅ | YT only | YT only | YT only |
| Deterministic Safe-Zone Occlusion `%` | ✅ | ❌ | ❌ | Visual only |
| 120px Mobile Squint & Dark-Melt Audit | ✅ | ❌ | ❌ | ❌ |
| CLI + Stdio MCP Server | ✅ | ❌ | ❌ | ❌ |
| Price | **Free (MIT)** | $14–$40/mo | $19–$89/mo | Freemium |

---

## Development

```bash
git clone https://github.com/xixihhhh/thumblab.git
cd thumblab
npm install
npm run dev        # Start Vite dev server
npm run typecheck  # Strict TypeScript check (web + CLI)
npm run build      # Build CLI (dist/) + Offline PWA (docs/)
npm test           # Run full Vitest suite
```

## License

[MIT](./LICENSE) © 2026 [xixihhhh](https://github.com/xixihhhh)
