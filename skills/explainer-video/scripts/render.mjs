// Render <workdir>/scenes.html to <workdir>/explainer.mp4 using durs.json and audio/narration.wav.
// Usage: node render.mjs <workdir> [--stills]
// --stills writes stills/sceneNN.png near the end of each scene, plus stills/sheet.png, and skips the video.
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const workdir = resolve(process.argv[2] ?? '');
const stills = process.argv.includes('--stills');
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cache = join(homedir(), '.cache', 'explainer-video');

if (!existsSync(join(cache, 'node_modules', 'puppeteer-core'))) {
  mkdirSync(cache, { recursive: true });
  execFileSync('npm', ['install', '--prefix', cache, '--no-save', 'puppeteer-core'], { stdio: 'inherit' });
}
const puppeteer = createRequire(join(cache, 'package.json'))('puppeteer-core');

const durs = JSON.parse(readFileSync(join(workdir, 'durs.json'), 'utf8'));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--force-device-scale-factor=1'] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
await page.goto('file://' + join(workdir, 'scenes.html'));
const total = await page.evaluate((d) => setup(d), durs);

if (stills) {
  const dir = join(workdir, 'stills');
  mkdirSync(dir, { recursive: true });
  let start = 0;
  const files = [];
  for (const [i, d] of durs.entries()) {
    await page.evaluate((t) => render(t), start + d - 0.6);
    const file = join(dir, `scene${String(i).padStart(2, '0')}.png`);
    await page.screenshot({ path: file });
    files.push(file);
    start += d;
  }
  await browser.close();
  const cols = Math.min(2, files.length);
  const rows = Math.ceil(files.length / cols);
  const layout = files.map((_, i) => `${(i % cols) * 1920}_${Math.floor(i / cols) * 1080}`).join('|');
  const args = files.flatMap((f) => ['-i', f]);
  const filter = files.length > 1
    ? `${files.map((_, i) => `[${i}]`).join('')}xstack=inputs=${files.length}:layout=${layout}:fill=black,scale=${cols * 480}:${rows * 270}`
    : 'scale=960:540';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, '-filter_complex', filter, join(dir, 'sheet.png')]);
  console.log(`STILLS_DONE ${dir}/sheet.png`);
  process.exit(0);
}

const fps = 30;
const frames = Math.ceil(total * fps);
const silent = join(workdir, 'video-silent.mp4');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < frames; f++) {
  await page.evaluate((t) => render(t), f / fps);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (f % 300 === 0) console.log(`frame ${f}/${frames}`);
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await browser.close();

const out = join(workdir, 'explainer.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', join(workdir, 'audio', 'narration.wav'),
  '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out]);
console.log(`RENDER_DONE ${out}`);
