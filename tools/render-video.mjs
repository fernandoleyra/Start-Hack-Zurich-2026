// Renders the whole presentation (slides, the full demo at its own pace, the close) to an MP4.
// It drives the page with a fake clock, one frame at a time, so the video is smooth and the timing
// is exactly as live, however fast or slow the machine is.
//
//   npm run video                              -> export/u-save-demo.mp4, 1280x720, 30 fps
//   WIDTH=1920 HEIGHT=1080 npm run video       -> full HD
//
// Needs: ffmpeg (Mac: brew install ffmpeg) and either Google Chrome installed,
// or Playwright's browser (npx playwright install chromium).
import { chromium } from 'playwright';
import { preview } from 'vite';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const W = +(process.env.WIDTH || 1280), H = +(process.env.HEIGHT || 720), FPS = +(process.env.FPS || 30);
const OUT = process.env.OUT || 'export/u-save-demo.mp4';
const PORT = +(process.env.PORT || 4199);
const MAX = +(process.env.MAX_SECONDS || 1e9); // for a quick test: MAX_SECONDS=3 npm run video

// Slides first (chapter index, seconds on screen), then the demo, then the closing slide.
const INTRO_S = [3.5, 4, 4.5, 4.5, 2.5], OUTRO_S = [4.5, 4.5, 4, 4, 5]; // seconds per slide

async function launch() {
  const opts = { headless: true, args: process.env.SOFTWARE_GL ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist', '--enable-gpu'] };
  if (process.env.CHROME_PATH) return chromium.launch({ ...opts, executablePath: process.env.CHROME_PATH });
  try { return await chromium.launch({ ...opts, channel: 'chrome' }); } // installed Google Chrome
  catch { return chromium.launch(opts); }                              // Playwright's own Chromium
}

const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'warn' });
const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('[page]', e.message));
await page.clock.install();
await page.goto(`http://localhost:${PORT}/`);
await page.clock.runFor(600);
await page.waitForFunction(() => window.lotse);

mkdirSync(OUT.split('/').slice(0, -1).join('/') || '.', { recursive: true });
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
ff.on('error', (e) => { console.error('ffmpeg not found. On a Mac: brew install ffmpeg'); process.exit(1); });
const encoded = new Promise((r) => ff.on('close', r));

let frames = 0; const t0 = Date.now();
async function shoot(seconds) {
  for (let i = 0, n = Math.round(seconds * FPS); i < n && frames < MAX * FPS; i++) {
    await page.clock.runFor(1000 / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (++frames % (FPS * 5) === 0) process.stdout.write(`\r${(frames / FPS).toFixed(0)} s of video rendered (${((Date.now() - t0) / 1000).toFixed(0)} s)   `);
  }
}

const { N, P } = await page.evaluate(() => ({ N: window.lotse.N, P: window.lotse.P }));
for (let i = 0; i < INTRO_S.length; i++) { await page.evaluate((c) => window.lotse.go(c), i); await shoot(INTRO_S[i]); }
await page.evaluate((c) => window.lotse.go(c), N); // demo starts playing
for (let k = 0; k < 400; k++) { await shoot(0.5); if (await page.evaluate(() => window.lotse.state.t >= 91.5)) break; }
await shoot(2);
for (let i = 0; i < OUTRO_S.length; i++) { await page.evaluate((c) => window.lotse.go(c), N + P + i); await shoot(OUTRO_S[i]); }

ff.stdin.end(); await encoded;
await browser.close(); await new Promise((r) => server.httpServer.close(r));
console.log(`\nDone: ${OUT}  (${(frames / FPS).toFixed(1)} s, ${W}x${H}, ${FPS} fps)`);
