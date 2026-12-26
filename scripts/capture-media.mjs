import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FFMPEG = '/opt/homebrew/bin/ffmpeg';
const DOCS_DIR = path.resolve('docs');
const ASSETS_DIR = path.join(DOCS_DIR, 'assets');
const BRAIN_SCREENSHOT =
  '/Users/mikewang/.gemini/antigravity-cli/brain/d5c7ae4b-ee4c-4e69-99ea-69bb29f43d28/thumblab-v010-studio.png';

fs.mkdirSync(ASSETS_DIR, { recursive: true });
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thumblab-capture-'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.join(DOCS_DIR, rel);
  if (fs.existsSync(full) && fs.statSync(full).isFile()) {
    const ext = path.extname(full);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      Connection: 'close',
    });
    fs.createReadStream(full).pipe(res);
  } else {
    res.writeHead(404, { Connection: 'close' });
    res.end('Not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/`;

function captureChrome(url, outPath, width = 1440, height = 900) {
  const profileDir = path.join(tmpDir, `profile-${Math.random().toString(36).slice(2)}`);
  fs.mkdirSync(profileDir, { recursive: true });
  return new Promise((resolve, reject) => {
    const child = spawn(
      CHROME,
      [
        '--headless=new',
        '--use-mock-keychain',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--disable-extensions',
        '--disable-sync',
        '--hide-scrollbars',
        `--user-data-dir=${profileDir}`,
        `--window-size=${width},${height}`,
        '--force-device-scale-factor=1',
        `--screenshot=${outPath}`,
        url,
      ],
      { stdio: 'pipe' }
    );
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`Chrome capture timed out for ${url}`));
    }, 25000);
    child.on('exit', (code) => {
      clearTimeout(timer);
      fs.rmSync(profileDir, { recursive: true, force: true });
      if (code === 0 && fs.existsSync(outPath)) {
        resolve();
      } else {
        reject(new Error(`Chrome capture failed (code=${code}) for ${url}`));
      }
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      fs.rmSync(profileDir, { recursive: true, force: true });
      reject(err);
    });
  });
}

try {
  // 1. Capture 6 real 1440x900 interactive views
  const views = [
    {
      name: 'shot-1-feed-before.png',
      query: '?nosw=1&tab=feed&sample=before&platform=youtube&theme=dark&lang=en&overlay=1',
      hold: 2.2,
    },
    {
      name: 'shot-2-audit-squint.png',
      query: '?nosw=1&tab=audit&sample=before&platform=youtube&theme=dark&lang=en',
      hold: 2.2,
    },
    {
      name: 'shot-3-feed-after.png',
      query: '?nosw=1&tab=feed&sample=after&platform=youtube&theme=dark&lang=en&overlay=1',
      hold: 2.2,
    },
    {
      name: 'shot-4-xhs-zh-alabaster.png',
      query: '?nosw=1&tab=feed&sample=xhs&platform=xiaohongshu&theme=light&lang=zh&overlay=1',
      hold: 2.0,
    },
    {
      name: 'shot-5-tiktok-safezone.png',
      query: '?nosw=1&tab=feed&sample=before&platform=tiktok&theme=dark&lang=en&overlay=1',
      hold: 1.9,
    },
    {
      name: 'shot-6-composer.png',
      query: '?nosw=1&tab=composer&sample=after&platform=youtube&theme=dark&lang=en',
      hold: 2.1,
    },
  ];

  for (const v of views) {
    const out = path.join(ASSETS_DIR, v.name);
    await captureChrome(`${baseUrl}${v.query}`, out, 1440, 900);
    console.log(`[capture] ${v.name}`);
  }

  // Copy flagship screenshot (Feed Simulator + Safe-Zone Red Warnings + CTR Auditor) to brain dir
  fs.mkdirSync(path.dirname(BRAIN_SCREENSHOT), { recursive: true });
  fs.copyFileSync(path.join(ASSETS_DIR, 'shot-1-feed-before.png'), BRAIN_SCREENSHOT);
  console.log(`[capture] Flagship copied -> ${BRAIN_SCREENSHOT}`);

  // 2. Render bespoke 1280x640 Social Preview Card embedding the real flagship screenshot
  const heroB64 = fs.readFileSync(path.join(ASSETS_DIR, 'shot-1-feed-before.png')).toString('base64');
  const socialHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px; height: 640px; overflow: hidden;
    background: #09090B; color: #FAFAFA;
    font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif;
    display: grid; grid-template-columns: 500px 1fr;
    border: 1px solid #222226;
  }
  .left {
    padding: 52px 44px;
    display: flex; flex-direction: column; justify-content: space-between;
    border-right: 1px solid #222226;
  }
  .badge {
    display: inline-flex; align-items: center; gap: 8px;
    font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700;
    letter-spacing: 0.06em; color: #A1A1AA;
    border: 1px solid #2A2A30; padding: 5px 10px; border-radius: 4px; width: fit-content;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #EF4444; }
  h1 { font-size: 52px; font-weight: 800; letter-spacing: -0.04em; line-height: 1.02; margin-top: 22px; }
  .sub { font-size: 18px; color: #A1A1AA; margin-top: 16px; line-height: 1.45; }
  .metrics {
    display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 26px;
  }
  .m {
    border: 1px solid #222226; background: #111113; border-radius: 6px; padding: 12px 14px;
  }
  .m-val { font-family: ui-monospace, monospace; font-size: 20px; font-weight: 800; }
  .m-lbl { font-size: 11.5px; color: #71717A; margin-top: 3px; }
  .foot { font-family: ui-monospace, monospace; font-size: 12px; color: #71717A; }
  .right {
    background: #111113; padding: 28px; display: flex; align-items: center; justify-content: center;
  }
  .shot {
    width: 100%; border-radius: 8px; border: 1px solid #2A2A30;
    box-shadow: 0 24px 60px rgba(0,0,0,0.65); display: block;
  }
</style>
</head>
<body>
  <div class="left">
    <div>
      <div class="badge"><span class="dot"></span>100% LOCAL · ZERO CLOUD UPLOAD</div>
      <h1>ThumbLab</h1>
      <p class="sub">Offline multi-platform thumbnail feed simulator, safe-zone X-ray, 120px squint auditor, CLI &amp; MCP.</p>
      <div class="metrics">
        <div class="m"><div class="m-val" style="color:#EF4444">6 Platforms</div><div class="m-lbl">YT · Bili · XHS · Douyin · TT · WX</div></div>
        <div class="m"><div class="m-val" style="color:#22C55E">120px Squint</div><div class="m-lbl">Deterministic CTR Vision</div></div>
        <div class="m"><div class="m-val" style="color:#F59E0B">CLI + MCP</div><div class="m-lbl">npx thumblab audit &amp; mcp</div></div>
        <div class="m"><div class="m-val">Offline PWA</div><div class="m-lbl">EN / 中文 · MIT License</div></div>
      </div>
    </div>
    <div class="foot">xixihhhh.github.io/thumblab · MIT Open Source</div>
  </div>
  <div class="right">
    <img class="shot" src="data:image/png;base64,${heroB64}" />
  </div>
</body>
</html>`;

  const socialHtmlPath = path.join(tmpDir, 'social.html');
  fs.writeFileSync(socialHtmlPath, socialHtml, 'utf8');
  await captureChrome(
    `file://${socialHtmlPath}`,
    path.join(ASSETS_DIR, 'social-preview.png'),
    1280,
    640
  );
  console.log('[capture] social-preview.png (1280x640)');

  // 3. Build crisp <1.5MB animated demo.gif with 2-pass FFmpeg palettegen + paletteuse
  const concatLines = [];
  for (const v of views) {
    const abs = path.join(ASSETS_DIR, v.name);
    concatLines.push(`file '${abs}'`);
    concatLines.push(`duration ${v.hold}`);
  }
  // Repeat last frame for concat demuxer spec
  concatLines.push(`file '${path.join(ASSETS_DIR, views[views.length - 1].name)}'`);
  const concatFile = path.join(tmpDir, 'frames.txt');
  fs.writeFileSync(concatFile, concatLines.join('\n') + '\n', 'utf8');

  const palettePath = path.join(tmpDir, 'palette.png');
  const gifOut = path.join(ASSETS_DIR, 'demo.gif');

  // Pass 1: palettegen (1040px wide, crisp Lanczos, 160 colors for super sharp text + compact size)
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatFile,
      '-vf',
      'fps=2,scale=1040:-1:flags=lanczos,palettegen=max_colors=160:stats_mode=diff',
      palettePath,
    ],
    { stdio: 'pipe' }
  );

  // Pass 2: paletteuse
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatFile,
      '-i',
      palettePath,
      '-lavfi',
      'fps=2,scale=1040:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle',
      '-loop',
      '0',
      gifOut,
    ],
    { stdio: 'pipe' }
  );

  const gifBytes = fs.statSync(gifOut).size;
  console.log(`[capture] demo.gif -> ${(gifBytes / 1024).toFixed(1)} KB`);
} finally {
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
