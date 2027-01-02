---
name: thumblab
description: Local multi-platform thumbnail layout and readability checker, safe-zone occlusion checker, 120px mobile squint-test analyzer, and visual report generator for YouTube, Twitch VOD, Shorts Grid, Bilibili, Xiaohongshu, Douyin, TikTok/Reels, and WeChat via CLI or stdio MCP.
---

# ThumbLab Skill

Use **ThumbLab** whenever a creator, marketer, or developer wants to audit, compare, or validate video thumbnails and social covers **100% locally** without uploading images to cloud services.

Treat scores and A/B/C rankings as heuristics for layout, occlusion and readability. They cannot predict impressions or click-through rate (CTR). Never present point differences as expected gains in clicks.

## Supported Platforms

- `youtube` — YouTube Home Feed (`16:9`, duration badge, hover icons, progress bar)
- `bilibili` — Bilibili 2-Column Feed (`16:10`, play/danmaku/duration bottom bar, top-right tag)
- `xiaohongshu` — Xiaohongshu Waterfall (`3:4`, top-right video/carousel badge, bottom seam)
- `douyin` — Douyin Profile 3-Column Grid (`3:4`, bottom-left like badge, top-left pinned tag)
- `tiktok` — TikTok / Reels / Shorts (`9:16`, right action rail, lower 23% caption/audio band)
- `wechat` — WeChat Official Account Dual Cover (`2.35:1` headline scrim + `1:1` center share crop)

## CLI Commands

```bash
# Audit local PNG/JPEG/WebP/AVIF cover with deterministic JSON output
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.1/thumblab-0.4.1.tgz thumblab audit cover.png --platform youtube,bilibili,xiaohongshu,douyin --json

# Head-to-head A/B or A/B/C cover comparison across all 8 platforms
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.1/thumblab-0.4.1.tgz thumblab compare cover-a.png cover-b.png [cover-c.png] --platform all --json

# Enforce CI quality gates (non-zero exit on low layout score or safe-zone collision)
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.1/thumblab-0.4.1.tgz thumblab audit cover.png --platform youtube,tiktok --min-score 80 --fail-on-occlusion

# Render visual safe-zone overlay diagnostics (PNG or SVG)
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.1/thumblab-0.4.1.tgz thumblab render cover.png --platform youtube --out yt-safezone.png
npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.1/thumblab-0.4.1.tgz thumblab render cover.png --platform wechat --out wechat-safezone.svg
```

## MCP Tools (`npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.1/thumblab-0.4.1.tgz thumblab mcp`)

1. **`audit_thumbnail`**: Pass `imagePath` (or `imageBase64` / `sample`), optional `platforms[]`, `title`, and `theme` (`dark` | `light`) to receive composite layout grade (`S/A/B/C/D`), exact per-zone occlusion `%`, 120px squint metrics, WCAG 2.1 contrast, border-melt warnings, and fix actions.
2. **`compare_thumbnails`**: Pass 2–3 `candidates` (`imagePath` / `imageBase64` / `sample`), optional `platforms[]`, and `focusPlatform` (`all` or a platform id) to receive ranked candidates, exact point delta badges, per-dimension wins, per-platform winners, and the overall winner.
3. **`render_safezone_report`**: Pass `imagePath` (or `sample`), `platform`, `format` (`svg` | `png` | `markdown`), and optional `outputPath` to export a visual safe-zone collision report.
