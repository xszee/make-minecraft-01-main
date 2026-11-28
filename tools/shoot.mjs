// Development-only screenshot harness: drives headless Chrome over a virtual origin whose requests are
// answered from disk (the sandboxed browser has no network, and the game must make no request anyway),
// waits for window.__shotReady in each staged scene and writes the JPEGs the entry hands in. It is not
// part of the game and never ships under game/.
import { mkdir, readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(join(here, '..', 'game'));
const outDir = resolve(join(here, '..', 'screenshots'));
const origin = 'http://graviflip.local';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const SHOTS = [
  { name: '1-start.jpg', query: '?shot=start&seed=7' },
  { name: '2-play.jpg', query: '?shot=play&seed=7' },
  { name: '3-flip.jpg', query: '?shot=flip&seed=7' },
  { name: '4-win.jpg', query: '?shot=win&seed=7' },
];

await mkdir(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/opt/meta-chromium/chrome',
  headless: 'new',
  pipe: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--mute-audio',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--window-size=1280,720',
  ],
  defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 1 },
});

const problems = [];

async function answer(request) {
  const url = new URL(request.url());
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(root, normalize(pathname)));
  if (file !== root && !file.startsWith(root + sep)) {
    await request.respond({ status: 403, body: 'forbidden' });
    return;
  }
  try {
    const body = await readFile(file);
    await request.respond({ status: 200, contentType: MIME[extname(file)] ?? 'application/octet-stream', body });
  } catch {
    await request.respond({ status: 404, body: 'not found' });
  }
}

for (const shot of SHOTS) {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    if (request.url().startsWith(origin)) answer(request);
    else request.abort();
  });
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${shot.name} console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`${shot.name} pageerror: ${error.message}`));
  await page.goto(`${origin}/${shot.query}`, { waitUntil: 'load', timeout: 30000 });
  try {
    await page.waitForFunction('window.__shotReady === true', { timeout: 20000 });
  } catch {
    problems.push(`${shot.name}: window.__shotReady never set`);
  }
  await page.screenshot({ path: join(outDir, shot.name), type: 'jpeg', quality: 90 });
  const info = await stat(join(outDir, shot.name));
  console.log(`${shot.name} ${(info.size / 1024).toFixed(1)} KiB`);
  await page.close();
}

await browser.close();

if (problems.length) {
  console.log('--- problems ---');
  for (const problem of problems) console.log(problem);
  process.exitCode = 1;
}
