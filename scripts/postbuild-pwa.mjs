import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const docsDir = path.resolve('docs');
fs.mkdirSync(docsDir, { recursive: true });

// 1. Generate bespoke PNG PWA icons (icon-192.png & icon-512.png) matching ThumbLab viewfinder mark
function writeViewfinderIcon(size, outPath) {
  const png = new PNG({ width: size, height: size });
  const setPx = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const i = (y * size + x) * 4;
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = a;
  };
  const rect = (x0, y0, w, h, r, g, b) => {
    for (let y = Math.floor(y0); y < Math.ceil(y0 + h); y++) {
      for (let x = Math.floor(x0); x < Math.ceil(x0 + w); x++) {
        setPx(x, y, r, g, b);
      }
    }
  };
  const circle = (cx, cy, rad, r, g, b) => {
    const r2 = rad * rad;
    for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++) {
      for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) setPx(x, y, r, g, b);
      }
    }
  };

  // Pure Studio Obsidian background (#09090B)
  rect(0, 0, size, size, 9, 9, 11);

  // Subtle 1px-scaled inner frame (#27272A)
  const pad = size * 0.12;
  const stroke = Math.max(4, Math.round(size * 0.045));
  rect(pad, pad, size - pad * 2, stroke, 250, 250, 250);
  rect(pad, size - pad - stroke, size - pad * 2, stroke, 250, 250, 250);
  rect(pad, pad, stroke, size - pad * 2, 250, 250, 250);
  rect(size - pad - stroke, pad, stroke, size - pad * 2, 250, 250, 250);

  // Inner viewfinder corner ticks
  const inPad = size * 0.25;
  const tick = size * 0.11;
  const tStroke = Math.max(3, Math.round(size * 0.032));
  // Top-left
  rect(inPad, inPad, tick, tStroke, 161, 161, 170);
  rect(inPad, inPad, tStroke, tick, 161, 161, 170);
  // Top-right
  rect(size - inPad - tick, inPad, tick, tStroke, 161, 161, 170);
  rect(size - inPad - tStroke, inPad, tStroke, tick, 161, 161, 170);
  // Bottom-left
  rect(inPad, size - inPad - tStroke, tick, tStroke, 161, 161, 170);
  rect(inPad, size - inPad - tick, tStroke, tick, 161, 161, 170);

  // Center monochrome focal plate
  rect(size * 0.34, size * 0.37, size * 0.32, size * 0.26, 250, 250, 250);

  // Signal Vermilion dead-zone indicator dot (#EF4444)
  circle(size * 0.72, size * 0.72, size * 0.095, 239, 68, 68);

  fs.writeFileSync(outPath, PNG.sync.write(png));
}

writeViewfinderIcon(192, path.join(docsDir, 'icon-192.png'));
writeViewfinderIcon(512, path.join(docsDir, 'icon-512.png'));

// 2. manifest.webmanifest with PWA file_handlers for images + iPhone HEIC/HEIF
const manifest = {
  name: 'ThumbLab — Layout & Safe-Zone Check',
  short_name: 'ThumbLab',
  description:
    'Offline layout and safe-zone checks for thumbnails. Scores estimate occlusion, readability and contrast. They do not predict impressions or click-through rate (CTR).',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#09090B',
  theme_color: '#09090B',
  icons: [
    { src: './icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
  file_handlers: [
    {
      action: './',
      accept: {
        'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.avif', '.heic', '.heif'],
        'image/heic': ['.heic'],
        'image/heif': ['.heif'],
      },
    },
  ],
};
fs.writeFileSync(
  path.join(docsDir, 'manifest.webmanifest'),
  `${JSON.stringify(manifest, null, 2)}\n`,
  'utf8',
);

// 3. Cache-first Service Worker (sw.js) pre-caching all entry JS/CSS assets from docs/index.html
//    (keeps lazy-loaded libheif-bundle chunk out of initial precache so first load has zero bloat;
//     runtime fetch handler caches libheif-bundle automatically on first HEIC decode!)
const indexHtmlPath = path.join(docsDir, 'index.html');
const indexHtml = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : '';

const entryAssetSet = new Set();
const refRegex = /(?:src|href)=["'](\.?\/?assets\/[^"']+\.(?:js|css))["']/g;
for (const match of indexHtml.matchAll(refRegex)) {
  const raw = match[1];
  const normalized = raw.startsWith('./')
    ? raw
    : raw.startsWith('/')
      ? `.${raw}`
      : `./${raw}`;
  entryAssetSet.add(normalized);
}

// Fallback scan if index.html had no matches
const assetsDir = path.join(docsDir, 'assets');
if (entryAssetSet.size === 0 && fs.existsSync(assetsDir)) {
  for (const f of fs.readdirSync(assetsDir).sort()) {
    if (/^index-.*\.(js|css)$/.test(f)) {
      entryAssetSet.add(`./assets/${f}`);
    }
  }
}

const precacheList = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  ...Array.from(entryAssetSet).sort(),
];

const buildId = createHash('sha256').update(indexHtml).digest('hex').slice(0, 12);
const swSource = `const CACHE_PREFIX = 'thumblab-';
const CACHE_NAME = 'thumblab-v0.4.0-${buildId}';
const PRECACHE_URLS = ${JSON.stringify(precacheList, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(
        PRECACHE_URLS.map((path) => new Request(new URL(path, self.registration.scope), { cache: 'reload' }))
      ))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  // Never store a deep link, error page or query result over the installed shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(new Request(request, { cache: 'reload' })).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('./index.html')) || offline();
      })
    );
    return;
  }

  // Match this app's cache only. A missing asset must never receive HTML.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(request);
    if (hit) return hit;
    try {
      const response = await fetch(request);
      if (response.status === 200 && response.type === 'basic' && !response.redirected && !url.search) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      return offline();
    }
  })());
});

function offline() {
  return new Response('Unavailable offline', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
`;
fs.writeFileSync(path.join(docsDir, 'sw.js'), swSource, 'utf8');

// 4. robots.txt, sitemap.xml, llms.txt, .nojekyll
fs.writeFileSync(
  path.join(docsDir, 'robots.txt'),
  `User-agent: *\nAllow: /\nSitemap: https://xixihhhh.github.io/thumblab/sitemap.xml\n`,
  'utf8',
);

fs.writeFileSync(
  path.join(docsDir, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://xixihhhh.github.io/thumblab/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`,
  'utf8',
);

fs.writeFileSync(
  path.join(docsDir, 'llms.txt'),
  `# ThumbLab (封测实验室) v0.4.0

> Layout & Safe-Zone Check. Scores are visual heuristics. They do not predict impressions, click-through rate (CTR) or click gains. Sample feeds and A/B/C comparisons use no live audience data.

## Live Offline PWA
- https://xixihhhh.github.io/thumblab/

## Repository
- https://github.com/xixihhhh/thumblab (MIT License)

## Capabilities
- 8-Platform Feed & Safe-Zone Simulator: Twitch VOD (16:9), YouTube Shorts Grid (9:16), YouTube (16:9), Bilibili (16:10), Xiaohongshu (3:4), Douyin (3:4), TikTok/Reels/Shorts (9:16), WeChat Official Account (2.35:1 + 1:1).
- A/B/C Head-to-Head Cover Arena Mode: Drop or Cmd+V paste 2–3 covers side-by-side, score across 1 platform or all 8 platforms simultaneously, view exact delta badges (\`+14 pts vs B\`), per-dimension wins (Safe-Zone / Squint / WCAG / Dark-Melt), WINNER badge, and 1-click export \`1200×675\` A/B Battle Verdict Card PNG.
- Pro Vision Inspector: Pure linear-RGB Rec.709 Grayscale Luminance Value + Brettel/Viénot Color-Blindness Simulator (Normal / Grayscale / Deuteranopia / Protanopia / Tritanopia) live inside both Feed Simulator & Squint Lab.
- Layout & Safe-Zone Check covers safe-zone occlusion %, 120px mobile squint-test legibility, WCAG 2.1 contrast, Dark/Light feed border-melt detection, composite S/A/B/C/D grade.
- Instant Global Ctrl+V / Cmd+V Clipboard Image Paste & Pure-Local Lazy-Loaded iPhone .HEIC/.HEIF Decoding (zero external CDN, zero cloud upload).
- Built-in Multi-Ratio Cover Composer with local video sharpness-peak frame extraction and 1-click 16:9 + 3:4 + 9:16 PNG export.
- 1-Click Shareable Mobile/Desktop Safe-Zone Report PNG Export (\`Export Audit Card PNG\`) + touch-friendly 8-platform swipeable mobile rail (\`390×844\`).
- The network panel counts cross-origin resources observed by the browser. It cannot measure upload bytes. Files are processed locally.
- CLI: \`npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab audit cover.png --platform youtube,bilibili,xiaohongshu,douyin --json\`
- CLI A/B Compare: \`npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab compare cover-a.png cover-b.png [cover-c.png] --platform all --json\`
- Stdio MCP Server: \`npx -y --package https://github.com/xixihhhh/thumblab/releases/download/v0.4.0/thumblab-0.4.0.tgz thumblab mcp\` exposing \`audit_thumbnail\`, \`compare_thumbnails\`, and \`render_safezone_report\`.
`,
  'utf8',
);

fs.writeFileSync(path.join(docsDir, '.nojekyll'), '', 'utf8');
console.log(
  '[postbuild-pwa] Generated icon-192.png, icon-512.png, manifest.webmanifest, sw.js (entry assets:',
  Array.from(entryAssetSet).join(', '),
  '), robots.txt, sitemap.xml, llms.txt',
);
